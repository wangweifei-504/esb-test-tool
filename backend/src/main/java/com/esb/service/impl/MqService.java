package com.esb.service.impl;

import com.esb.dto.MqRequestDTO;
import com.rabbitmq.client.*;
import io.nats.client.Nats;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.pulsar.client.api.MessageId;
import org.apache.pulsar.client.api.Producer;
import org.apache.pulsar.client.api.PulsarClient;
import org.apache.rocketmq.client.producer.DefaultMQProducer;
import org.apache.rocketmq.client.producer.SendResult;
import org.apache.rocketmq.common.message.Message;
import org.eclipse.paho.client.mqttv3.MqttClient;
import org.eclipse.paho.client.mqttv3.MqttMessage;
import org.springframework.stereotype.Service;

import jakarta.jms.Connection;
import jakarta.jms.MessageProducer;
import jakarta.jms.Queue;
import jakarta.jms.Session;
import jakarta.jms.TextMessage;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import java.util.Properties;

@Service
public class MqService {

    public Map<String, Object> publishMessage(MqRequestDTO requestDTO) throws Exception {
        Map<String, Object> result;
        String brokerType = requestDTO.getBrokerType().toLowerCase();

        switch (brokerType) {
            case "rabbitmq":
                result = publishToRabbitMQ(requestDTO);
                break;
            case "kafka":
                result = publishToKafka(requestDTO);
                break;
            case "rocketmq":
                result = publishToRocketMQ(requestDTO);
                break;
            case "mqtt":
                result = publishToMQTT(requestDTO);
                break;
            case "amqp":
                result = publishToAMQP10(requestDTO);
                break;
            case "nats":
                result = publishToNATS(requestDTO);
                break;
            case "pulsar":
                result = publishToPulsar(requestDTO);
                break;
            default:
                throw new IllegalArgumentException("Unsupported broker type: " + brokerType);
        }

        result.putIfAbsent("success", true);
        return result;
    }

    // ===================== RabbitMQ (AMQP 0-9-1) =====================

    private Map<String, Object> publishToRabbitMQ(MqRequestDTO req) throws Exception {
        Map<String, Object> result = new HashMap<>();
        ConnectionFactory factory = new ConnectionFactory();
        factory.setHost(req.getHost());
        factory.setPort(req.getPort() > 0 ? req.getPort() : 5672);
        factory.setUsername(req.getUsername() != null ? req.getUsername() : "guest");
        factory.setPassword(req.getPassword() != null ? req.getPassword() : "guest");
        if (req.getVirtualHost() != null) {
            factory.setVirtualHost(req.getVirtualHost());
        }

        long startTime = System.currentTimeMillis();
        try (var connection = factory.newConnection();
             var channel = connection.createChannel()) {

            AMQP.BasicProperties.Builder propsBuilder = new AMQP.BasicProperties.Builder();
            if (req.getHeaders() != null && !req.getHeaders().isEmpty()) {
                propsBuilder.headers(new HashMap<>(req.getHeaders()));
            }
            if (req.getPriority() != null) {
                propsBuilder.priority(req.getPriority());
            }
            if (req.getExpiration() != null) {
                propsBuilder.expiration(req.getExpiration().toString());
            }

            channel.basicPublish(
                    req.getExchange() != null ? req.getExchange() : "",
                    req.getRoutingKey() != null ? req.getRoutingKey() : "",
                    propsBuilder.build(),
                    req.getMessage().getBytes()
            );

            result.put("duration", System.currentTimeMillis() - startTime);
            result.put("broker", "RabbitMQ");
        }
        return result;
    }

    // ===================== Kafka =====================

    private Map<String, Object> publishToKafka(MqRequestDTO req) {
        Map<String, Object> result = new HashMap<>();
        Properties props = new Properties();
        props.put(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, req.getHost() + ":" + req.getPort());
        props.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, "org.apache.kafka.common.serialization.StringSerializer");
        props.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, "org.apache.kafka.common.serialization.StringSerializer");

        if (req.getUsername() != null) {
            props.put("sasl.jaas.config", String.format(
                "org.apache.kafka.common.security.plain.PlainLoginModule required username=\"%s\" password=\"%s\";",
                req.getUsername(), req.getPassword()));
            props.put("security.protocol", "SASL_PLAINTEXT");
            props.put("sasl.mechanism", "PLAIN");
        }

        long startTime = System.currentTimeMillis();
        try (KafkaProducer<String, String> producer = new KafkaProducer<>(props)) {
            ProducerRecord<String, String> record = new ProducerRecord<>(
                    req.getTopic(), req.getMessage());
            if (req.getHeaders() != null) {
                req.getHeaders().forEach((k, v) -> record.headers().add(k, v.getBytes()));
            }
            producer.send(record).get();
            result.put("duration", System.currentTimeMillis() - startTime);
            result.put("broker", "Kafka");
        } catch (Exception e) {
            throw new RuntimeException("Failed to publish to Kafka", e);
        }
        return result;
    }

    // ===================== RocketMQ =====================

    private Map<String, Object> publishToRocketMQ(MqRequestDTO req) throws Exception {
        Map<String, Object> result = new HashMap<>();
        DefaultMQProducer producer = new DefaultMQProducer("esb-rocketmq-producer");
        producer.setNamesrvAddr(req.getHost() + ":" + req.getPort());
        producer.start();

        long startTime = System.currentTimeMillis();
        try {
            Message msg = new Message(
                    req.getTopic() != null ? req.getTopic() : "DefaultTopic",
                    req.getMessageTag() != null ? req.getMessageTag() : "*",
                    req.getMessage().getBytes()
            );
            SendResult sendResult = producer.send(msg);
            result.put("duration", System.currentTimeMillis() - startTime);
            result.put("broker", "RocketMQ");
            result.put("sendStatus", sendResult.getSendStatus().name());
            result.put("messageId", sendResult.getMsgId());
        } finally {
            producer.shutdown();
        }
        return result;
    }

    // ===================== MQTT =====================

    private Map<String, Object> publishToMQTT(MqRequestDTO req) throws Exception {
        Map<String, Object> result = new HashMap<>();
        String clientId = req.getClientId() != null ? req.getClientId()
                : "esb-mqtt-pub-" + System.currentTimeMillis();
        MqttClient client = new MqttClient(
                "tcp://" + req.getHost() + ":" + req.getPort(), clientId);

        if (req.getCleanSession() != null) {
            client.connect(new org.eclipse.paho.client.mqttv3.MqttConnectOptions() {{
                setCleanSession(req.getCleanSession());
                if (req.getUsername() != null) setUserName(req.getUsername());
                if (req.getPassword() != null) setPassword(req.getPassword().toCharArray());
            }});
        } else {
            client.connect();
        }

        long startTime = System.currentTimeMillis();
        try {
            MqttMessage mqMsg = new MqttMessage(req.getMessage().getBytes());
            mqMsg.setQos(req.getQos() != null ? req.getQos() : 0);
            if (req.getRetained() != null) mqMsg.setRetained(req.getRetained());
            client.publish(req.getTopic() != null ? req.getTopic() : "esb-test", mqMsg);
            result.put("duration", System.currentTimeMillis() - startTime);
            result.put("broker", "MQTT");
            result.put("qos", mqMsg.getQos());
        } finally {
            client.disconnect();
            client.close();
        }
        return result;
    }

    // ===================== AMQP 1.0 (Qpid JMS) =====================

    private Map<String, Object> publishToAMQP10(MqRequestDTO req) throws Exception {
        Map<String, Object> result = new HashMap<>();
        String uri = "amqp://" + req.getHost() + ":" + (req.getPort() > 0 ? req.getPort() : 5672);
        org.apache.qpid.jms.JmsConnectionFactory factory =
                new org.apache.qpid.jms.JmsConnectionFactory(uri);
        if (req.getUsername() != null) factory.setUsername(req.getUsername());
        if (req.getPassword() != null) factory.setPassword(req.getPassword());

        long startTime = System.currentTimeMillis();
        jakarta.jms.Connection connection = factory.createConnection();
        try {
            Session session = connection.createSession();
            Queue dest = req.getQueue() != null
                    ? session.createQueue(req.getQueue())
                    : session.createQueue(req.getTopic() != null ? req.getTopic() : "esb-queue");
            MessageProducer producer = session.createProducer(dest);
            TextMessage textMsg = session.createTextMessage(req.getMessage());
            producer.send(textMsg);
            producer.close();
            session.close();
            result.put("duration", System.currentTimeMillis() - startTime);
            result.put("broker", "AMQP 1.0");
        } finally {
            connection.close();
        }
        return result;
    }

    // ===================== NATS =====================

    private Map<String, Object> publishToNATS(MqRequestDTO req) throws Exception {
        Map<String, Object> result = new HashMap<>();
        io.nats.client.Connection nc = Nats.connect("nats://" + req.getHost() + ":" + (req.getPort() > 0 ? req.getPort() : 4222));

        long startTime = System.currentTimeMillis();
        try {
            nc.publish(req.getTopic() != null ? req.getTopic() : "esb.subject",
                       req.getMessage().getBytes());
            nc.flush(Duration.ofSeconds(5));
            result.put("duration", System.currentTimeMillis() - startTime);
            result.put("broker", "NATS");
        } finally {
            nc.close();
        }
        return result;
    }

    // ===================== Pulsar =====================

    private Map<String, Object> publishToPulsar(MqRequestDTO req) throws Exception {
        Map<String, Object> result = new HashMap<>();
        PulsarClient client = PulsarClient.builder()
                .serviceUrl("pulsar://" + req.getHost() + ":" + (req.getPort() > 0 ? req.getPort() : 6650))
                .build();

        long startTime = System.currentTimeMillis();
        try (Producer<byte[]> producer = client.newProducer()
                .topic(req.getTopic() != null ? req.getTopic() : "esb-topic")
                .create()) {
            MessageId msgId = producer.send(req.getMessage().getBytes());
            result.put("duration", System.currentTimeMillis() - startTime);
            result.put("broker", "Pulsar");
            result.put("messageId", msgId.toString());
        } finally {
            client.close();
        }
        return result;
    }
}
