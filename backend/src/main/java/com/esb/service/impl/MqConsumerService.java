package com.esb.service.impl;

import com.esb.model.LogEntry;
import com.esb.service.LogService;
import com.rabbitmq.client.*;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.ConsumerRecords;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.pulsar.client.api.PulsarClient;
import org.apache.pulsar.client.api.SubscriptionType;
import org.apache.rocketmq.client.consumer.DefaultMQPushConsumer;
import org.apache.rocketmq.client.consumer.listener.ConsumeConcurrentlyContext;
import org.apache.rocketmq.client.consumer.listener.ConsumeConcurrentlyStatus;
import org.apache.rocketmq.client.consumer.listener.MessageListenerConcurrently;
import org.apache.rocketmq.common.consumer.ConsumeFromWhere;
import org.apache.rocketmq.common.message.MessageExt;
import org.eclipse.paho.client.mqttv3.*;
import io.nats.client.Nats;

import org.springframework.stereotype.Service;

import jakarta.jms.JMSException;
import jakarta.jms.MessageConsumer;
import jakarta.jms.Queue;
import jakarta.jms.Session;
import jakarta.jms.TextMessage;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.List;

@Service
public class MqConsumerService {

    // RabbitMQ
    private com.rabbitmq.client.Connection rabbitConnection;
    private Channel rabbitChannel;

    // Kafka
    private KafkaConsumer<String, String> kafkaConsumer;

    // RocketMQ
    private DefaultMQPushConsumer rocketConsumer;

    // MQTT
    private MqttClient mqttClient;

    // AMQP 1.0
    private jakarta.jms.Connection amqpConnection;
    private jakarta.jms.Session amqpSession;
    private jakarta.jms.MessageConsumer amqpConsumer;

    // NATS
    private io.nats.client.Connection natsConnection;
    private io.nats.client.Subscription natsSubscription;

    // Pulsar
    private PulsarClient pulsarClient;
    private org.apache.pulsar.client.api.Consumer<byte[]> pulsarConsumer;

    private ExecutorService executor;
    private volatile boolean running = false;
    private String brokerType;
    private int port;
    private final LogService logService;

    private final ConcurrentLinkedDeque<Map<String, Object>> receivedMessages = new ConcurrentLinkedDeque<>();
    private static final int MAX_MESSAGES = 50;

    public MqConsumerService(LogService logService) {
        this.logService = logService;
    }

    // ===================== START METHODS =====================

    public void startRabbitMQ(String host, int port, String username, String password,
                              String virtualHost, String queue, boolean autoAck) throws Exception {
        if (running) stop();
        this.brokerType = "rabbitmq";
        this.port = port;

        ConnectionFactory factory = new ConnectionFactory();
        factory.setHost(host);
        factory.setPort(port);
        factory.setUsername(username != null ? username : "guest");
        factory.setPassword(password != null ? password : "guest");
        if (virtualHost != null) factory.setVirtualHost(virtualHost);

        rabbitConnection = factory.newConnection();
        rabbitChannel = rabbitConnection.createChannel();
        rabbitChannel.queueDeclare(queue, true, false, false, null);

        running = true;

        LogEntry log = new LogEntry();
        log.setDirection(LogEntry.Direction.IN);
        log.setProtocol(LogEntry.Protocol.MQ);
        log.setSourceTarget(host + ":" + port + "/" + queue);
        log.setSummary("RabbitMQ Consumer started");
        log.setDetail("Queue: " + queue + ", AutoAck: " + autoAck);
        log.setStatus(LogEntry.Status.SUCCESS);
        logService.addLog(log);

        boolean finalAutoAck = autoAck;
        DeliverCallback callback = (consumerTag, delivery) -> {
            handleRabbitMQMessage(queue, delivery, finalAutoAck);
        };
        rabbitChannel.basicConsume(queue, autoAck, callback, consumerTag -> {});
    }

    public void startKafka(String host, int port, String topic, String username, String password) {
        if (running) stop();
        this.brokerType = "kafka";
        this.port = port;

        Properties props = new Properties();
        props.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, host + ":" + port);
        props.put(ConsumerConfig.GROUP_ID_CONFIG, "esb-consumer-group");
        props.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, "org.apache.kafka.common.serialization.StringDeserializer");
        props.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, "org.apache.kafka.common.serialization.StringDeserializer");
        props.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "latest");

        if (username != null) {
            props.put("sasl.jaas.config", String.format(
                "org.apache.kafka.common.security.plain.PlainLoginModule required username=\"%s\" password=\"%s\";",
                username, password));
            props.put("security.protocol", "SASL_PLAINTEXT");
            props.put("sasl.mechanism", "PLAIN");
        }

        kafkaConsumer = new KafkaConsumer<>(props);
        kafkaConsumer.subscribe(Collections.singletonList(topic));

        executor = Executors.newSingleThreadExecutor();
        running = true;

        logConsumerStart("Kafka", host, port, topic, "Topic: " + topic);

        executor.submit(() -> consumeKafka(topic));
    }

    public void startRocketMQ(String host, int port, String topic, String messageTag,
                              String groupId) throws Exception {
        if (running) stop();
        this.brokerType = "rocketmq";
        this.port = port;

        String consumerGroup = groupId != null ? groupId : "esb-rocketmq-consumer";
        rocketConsumer = new DefaultMQPushConsumer(consumerGroup);
        rocketConsumer.setNamesrvAddr(host + ":" + port);
        rocketConsumer.setConsumeFromWhere(ConsumeFromWhere.CONSUME_FROM_LAST_OFFSET);
        rocketConsumer.subscribe(topic != null ? topic : "*",
                messageTag != null ? messageTag : "*");

        running = true;

        logConsumerStart("RocketMQ", host, port, topic,
                "Tag: " + (messageTag != null ? messageTag : "*") + ", Group: " + consumerGroup);

        rocketConsumer.registerMessageListener(new MessageListenerConcurrently() {
            @Override
            public ConsumeConcurrentlyStatus consumeMessage(List<MessageExt> msgs,
                    ConsumeConcurrentlyContext context) {
                for (MessageExt msg : msgs) {
                    handleRocketMQMessage(topic, msg);
                }
                return ConsumeConcurrentlyStatus.CONSUME_SUCCESS;
            }
        });
        rocketConsumer.start();
    }

    public void startMQTT(String host, int port, String clientId, String topic,
                          int qos, String username, String password) throws Exception {
        if (running) stop();
        this.brokerType = "mqtt";
        this.port = port;

        String cid = clientId != null ? clientId : "esb-mqtt-sub-" + System.currentTimeMillis();
        mqttClient = new MqttClient("tcp://" + host + ":" + port, cid);

        MqttConnectOptions options = new MqttConnectOptions();
        options.setCleanSession(true);
        options.setAutomaticReconnect(true);
        if (username != null) options.setUserName(username);
        if (password != null) options.setPassword(password.toCharArray());
        mqttClient.connect(options);

        running = true;

        logConsumerStart("MQTT", host, port, topic,
                "ClientId: " + cid + ", QoS: " + qos);

        mqttClient.setCallback(new MqttCallback() {
            @Override
            public void connectionLost(Throwable cause) {
                LogEntry log = new LogEntry();
                log.setDirection(LogEntry.Direction.IN);
                log.setProtocol(LogEntry.Protocol.MQ);
                log.setSourceTarget(host + ":" + port + "/" + topic);
                log.setSummary("MQTT connection lost: " + cause.getMessage());
                log.setStatus(LogEntry.Status.FAILURE);
                logService.addLog(log);
            }

            @Override
            public void messageArrived(String tpc, MqttMessage message) {
                handleMQTTMessage(tpc, message);
            }

            @Override
            public void deliveryComplete(IMqttDeliveryToken token) {}
        });
        mqttClient.subscribe(topic != null ? topic : "#", qos);
    }

    public void startAMQP10(String host, int port, String queue, String topic,
                            String username, String password) throws Exception {
        if (running) stop();
        this.brokerType = "amqp";
        this.port = port;

        String uri = "amqp://" + host + ":" + port;
        org.apache.qpid.jms.JmsConnectionFactory factory =
                new org.apache.qpid.jms.JmsConnectionFactory(uri);
        if (username != null) { factory.setUsername(username); }
        if (password != null) { factory.setPassword(password); }

        amqpConnection = factory.createConnection();
        amqpSession = amqpConnection.createSession(false, Session.AUTO_ACKNOWLEDGE);
        String destName = queue != null ? queue : topic;
        Queue dest = amqpSession.createQueue(destName != null ? destName : "esb-queue");
        amqpConsumer = amqpSession.createConsumer(dest);
        amqpConnection.start();

        running = true;

        logConsumerStart("AMQP 1.0", host, port, destName, "Queue: " + destName);

        // Use async listener vs sync poll - JMS supports MessageListener
        amqpConsumer.setMessageListener(message -> {
            handleAMQP10Message(destName, message);
        });
    }

    public void startNATS(String host, int port, String subject, String queueGroup) throws Exception {
        if (running) stop();
        this.brokerType = "nats";
        this.port = port;

        natsConnection = Nats.connect("nats://" + host + ":" + port);
        String subj = subject != null ? subject : "esb.subject";

        running = true;

        logConsumerStart("NATS", host, port, subj,
                "QueueGroup: " + (queueGroup != null ? queueGroup : "none"));

        if (queueGroup != null && !queueGroup.isEmpty()) {
            natsSubscription = natsConnection.subscribe(subj, queueGroup);
        } else {
            natsSubscription = natsConnection.subscribe(subj);
        }

        executor = Executors.newSingleThreadExecutor();
        executor.submit(() -> consumeNATS(subj));
    }

    public void startPulsar(String host, int port, String topic, String subscriptionName) throws Exception {
        if (running) stop();
        this.brokerType = "pulsar";
        this.port = port;

        pulsarClient = PulsarClient.builder()
                .serviceUrl("pulsar://" + host + ":" + port)
                .build();

        String subName = subscriptionName != null ? subscriptionName : "esb-pulsar-subscription";
        pulsarConsumer = pulsarClient.newConsumer()
                .topic(topic != null ? topic : "esb-topic")
                .subscriptionName(subName)
                .subscriptionType(SubscriptionType.Shared)
                .subscribe();

        running = true;

        logConsumerStart("Pulsar", host, port, topic, "Subscription: " + subName);

        executor = Executors.newSingleThreadExecutor();
        executor.submit(() -> consumePulsar(topic));
    }

    // ===================== CONSUME LOOPS =====================

    private void consumeKafka(String topic) {
        while (running && !Thread.currentThread().isInterrupted()) {
            try {
                ConsumerRecords<String, String> records = kafkaConsumer.poll(Duration.ofMillis(500));
                for (ConsumerRecord<String, String> record : records) {
                    storeMessage("Kafka", topic, record.value(),
                            "Key: " + record.key() + ", Partition: " + record.partition()
                            + ", Offset: " + record.offset());
                }
            } catch (Exception e) {
                if (running) logError("Kafka", topic, e.getMessage());
            }
        }
    }

    private void consumeNATS(String subject) {
        while (running && !Thread.currentThread().isInterrupted()) {
            try {
                io.nats.client.Message msg = natsSubscription.nextMessage(Duration.ofMillis(500));
                if (msg != null) {
                    String content = new String(msg.getData(), StandardCharsets.UTF_8);
                    storeMessage("NATS", subject, content,
                            "ReplyTo: " + (msg.getReplyTo() != null ? msg.getReplyTo() : "none"));
                }
            } catch (Exception e) {
                if (running) logError("NATS", subject, e.getMessage());
            }
        }
    }

    private void consumePulsar(String topic) {
        while (running && !Thread.currentThread().isInterrupted()) {
            try {
                org.apache.pulsar.client.api.Message<byte[]> msg = pulsarConsumer.receive();
                if (msg != null) {
                    String content = new String(msg.getData(), StandardCharsets.UTF_8);
                    storeMessage("Pulsar", topic, content,
                            "MessageId: " + msg.getMessageId()
                            + ", Key: " + (msg.getKey() != null ? msg.getKey() : "none"));
                    pulsarConsumer.acknowledge(msg);
                }
            } catch (Exception e) {
                if (running) logError("Pulsar", topic, e.getMessage());
            }
        }
    }

    // ===================== MESSAGE HANDLERS =====================

    private void handleRabbitMQMessage(String queue, Delivery delivery, boolean autoAck) {
        String message = new String(delivery.getBody());
        String detail = "Headers: " + (delivery.getProperties().getHeaders() != null
                ? delivery.getProperties().getHeaders() : "none");
        storeMessage("RabbitMQ", queue, message, detail);

        if (!autoAck) {
            try { rabbitChannel.basicAck(delivery.getEnvelope().getDeliveryTag(), false); } catch (IOException ignored) {}
        }
    }

    private void handleRocketMQMessage(String topic, MessageExt msg) {
        String content = new String(msg.getBody(), StandardCharsets.UTF_8);
        String detail = "MsgId: " + msg.getMsgId() + ", Tag: " + msg.getTags()
                + ", QueueId: " + msg.getQueueId();
        storeMessage("RocketMQ", topic != null ? topic : msg.getTopic(), content, detail);
    }

    private void handleMQTTMessage(String topic, MqttMessage message) {
        String content = new String(message.getPayload(), StandardCharsets.UTF_8);
        String detail = "QoS: " + message.getQos() + ", Retained: " + message.isRetained()
                + ", Duplicate: " + message.isDuplicate();
        storeMessage("MQTT", topic, content, detail);
    }

    private void handleAMQP10Message(String dest, jakarta.jms.Message message) {
        try {
            String content = (message instanceof TextMessage)
                    ? ((TextMessage) message).getText() : message.toString();
            storeMessage("AMQP 1.0", dest, content, "JMSMessageID: " + message.getJMSMessageID());
        } catch (JMSException e) {
            logError("AMQP 1.0", dest, e.getMessage());
        }
    }

    // ===================== COMMON HELPERS =====================

    private void storeMessage(String brokerLabel, String source, String content, String detail) {
        Map<String, Object> data = new HashMap<>();
        data.put("timestamp", LocalDateTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss.SSS")));
        data.put("source", source);
        data.put("brokerType", brokerLabel);
        data.put("content", content.length() > 5000 ? content.substring(0, 5000) : content);
        receivedMessages.addFirst(data);
        if (receivedMessages.size() > MAX_MESSAGES) receivedMessages.removeLast();

        LogEntry msgLog = new LogEntry();
        msgLog.setDirection(LogEntry.Direction.IN);
        msgLog.setProtocol(LogEntry.Protocol.MQ);
        msgLog.setSourceTarget(source);
        msgLog.setSummary("Received: " + content.substring(0, Math.min(content.length(), 100)));
        msgLog.setDetail("Message: " + content + "\n" + detail);
        msgLog.setStatus(LogEntry.Status.SUCCESS);
        logService.addLog(msgLog);
    }

    private void logConsumerStart(String broker, String host, int port, String dest, String detail) {
        LogEntry log = new LogEntry();
        log.setDirection(LogEntry.Direction.IN);
        log.setProtocol(LogEntry.Protocol.MQ);
        log.setSourceTarget(host + ":" + port + "/" + (dest != null ? dest : ""));
        log.setSummary(broker + " Consumer started");
        log.setDetail(detail);
        log.setStatus(LogEntry.Status.SUCCESS);
        logService.addLog(log);
    }

    private void logError(String broker, String source, String error) {
        LogEntry errorLog = new LogEntry();
        errorLog.setDirection(LogEntry.Direction.IN);
        errorLog.setProtocol(LogEntry.Protocol.MQ);
        errorLog.setSourceTarget(source);
        errorLog.setSummary(broker + " Error: " + error);
        errorLog.setDetail(error);
        errorLog.setStatus(LogEntry.Status.FAILURE);
        logService.addLog(errorLog);
    }

    // ===================== STATUS / CONTROL =====================

    public List<Map<String, Object>> getReceivedMessages() {
        return List.copyOf(receivedMessages);
    }

    public void stop() {
        running = false;

        closeQuietly(() -> { if (rabbitChannel != null) rabbitChannel.close(); });
        closeQuietly(() -> { if (rabbitConnection != null) rabbitConnection.close(); });

        closeQuietly(() -> { if (kafkaConsumer != null) kafkaConsumer.close(); });

        closeQuietly(() -> { if (rocketConsumer != null) rocketConsumer.shutdown(); });

        closeQuietly(() -> { if (mqttClient != null) { mqttClient.disconnectForcibly(1000); mqttClient.close(); }});

        closeQuietly(() -> { if (amqpConsumer != null) amqpConsumer.close(); });
        closeQuietly(() -> { if (amqpSession != null) amqpSession.close(); });
        closeQuietly(() -> { if (amqpConnection != null) amqpConnection.close(); });

        closeQuietly(() -> { if (natsSubscription != null) natsSubscription.unsubscribe(); });
        closeQuietly(() -> { if (natsConnection != null) natsConnection.close(); });

        closeQuietly(() -> { if (pulsarConsumer != null) pulsarConsumer.close(); });
        closeQuietly(() -> { if (pulsarClient != null) pulsarClient.close(); });

        if (executor != null) executor.shutdownNow();

        LogEntry log = new LogEntry();
        log.setDirection(LogEntry.Direction.IN);
        log.setProtocol(LogEntry.Protocol.MQ);
        log.setSourceTarget(brokerType + ":" + port);
        log.setSummary(brokerType.toUpperCase() + " Consumer stopped");
        log.setStatus(LogEntry.Status.SUCCESS);
        logService.addLog(log);
    }

    private void closeQuietly(AutoCloseableCloser closer) {
        try { closer.close(); } catch (Exception ignored) {}
    }

    @FunctionalInterface
    private interface AutoCloseableCloser {
        void close() throws Exception;
    }

    public boolean isRunning() {
        return running;
    }
}
