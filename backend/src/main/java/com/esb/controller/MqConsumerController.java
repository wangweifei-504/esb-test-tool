package com.esb.controller;

import com.esb.service.impl.MqConsumerService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/mq-consumer")
@CrossOrigin(origins = "*")
public class MqConsumerController {

    private final MqConsumerService consumerService;

    public MqConsumerController(MqConsumerService consumerService) {
        this.consumerService = consumerService;
    }

    @PostMapping("/start")
    public Map<String, Object> startConsumer(@RequestBody Map<String, Object> request) {
        try {
            String brokerType = request.get("brokerType").toString().toLowerCase();
            String host = request.get("host").toString();
            int port = Integer.parseInt(request.get("port").toString());
            String username = request.get("username") != null ? request.get("username").toString() : null;
            String password = request.get("password") != null ? request.get("password").toString() : null;

            switch (brokerType) {
                case "rabbitmq":
                    String virtualHost = request.get("virtualHost") != null ? request.get("virtualHost").toString() : "/";
                    String queue = request.get("queue").toString();
                    boolean autoAck = request.get("autoAck") != null && Boolean.parseBoolean(request.get("autoAck").toString());
                    consumerService.startRabbitMQ(host, port, username, password, virtualHost, queue, autoAck);
                    break;

                case "kafka":
                    String topic = request.get("topic").toString();
                    consumerService.startKafka(host, port, topic, username, password);
                    break;

                case "rocketmq":
                    String rocketTopic = request.get("topic") != null ? request.get("topic").toString() : null;
                    String messageTag = request.get("messageTag") != null ? request.get("messageTag").toString() : null;
                    String groupId = request.get("groupId") != null ? request.get("groupId").toString() : null;
                    consumerService.startRocketMQ(host, port, rocketTopic, messageTag, groupId);
                    break;

                case "mqtt":
                    String mqttClientId = request.get("clientId") != null ? request.get("clientId").toString() : null;
                    String mqttTopic = request.get("topic").toString();
                    int qos = request.get("qos") != null ? Integer.parseInt(request.get("qos").toString()) : 0;
                    consumerService.startMQTT(host, port, mqttClientId, mqttTopic, qos, username, password);
                    break;

                case "amqp":
                    String amqpQueue = request.get("queue") != null ? request.get("queue").toString() : null;
                    String amqpTopic = request.get("topic") != null ? request.get("topic").toString() : null;
                    consumerService.startAMQP10(host, port, amqpQueue, amqpTopic, username, password);
                    break;

                case "nats":
                    String subject = request.get("topic") != null ? request.get("topic").toString() : null;
                    String queueGroup = request.get("queueGroup") != null ? request.get("queueGroup").toString() : null;
                    consumerService.startNATS(host, port, subject, queueGroup);
                    break;

                case "pulsar":
                    String pulsarTopic = request.get("topic").toString();
                    String subscriptionName = request.get("groupId") != null ? request.get("groupId").toString() : null;
                    consumerService.startPulsar(host, port, pulsarTopic, subscriptionName);
                    break;

                default:
                    return Map.of("success", false, "error", "Unsupported broker type: " + brokerType);
            }

            return Map.of("success", true, "message", brokerType.toUpperCase() + " Consumer started");
        } catch (Exception e) {
            return Map.of("success", false, "error", e.getMessage());
        }
    }

    @PostMapping("/stop")
    public Map<String, Object> stopConsumer() {
        consumerService.stop();
        return Map.of("success", true, "message", "Consumer stopped");
    }

    @GetMapping("/status")
    public Map<String, Object> getStatus() {
        return Map.of("success", true, "running", consumerService.isRunning());
    }

    @GetMapping("/requests")
    public Map<String, Object> getRequests() {
        return Map.of("success", true, "data", consumerService.getReceivedMessages());
    }
}
