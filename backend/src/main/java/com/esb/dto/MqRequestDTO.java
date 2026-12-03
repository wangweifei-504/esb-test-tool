package com.esb.dto;

import lombok.Data;
import java.util.Map;

@Data
public class MqRequestDTO {
    // Common
    private String brokerType; // rabbitmq, kafka, rocketmq, mqtt, amqp, nats, pulsar
    private String host;
    private int port;
    private String username;
    private String password;
    private String message;

    // RabbitMQ / AMQP 1.0
    private String virtualHost;
    private String exchange;
    private String queue;
    private String routingKey;
    private Integer priority;
    private Long expiration;

    // Kafka / RocketMQ / Pulsar / MQTT / NATS
    private String topic;

    // Kafka / RocketMQ / Pulsar
    private Map<String, String> headers;

    // MQTT
    private String clientId;
    private Integer qos;          // 0, 1, 2
    private Boolean retained;
    private Boolean cleanSession;

    // RocketMQ
    private String messageTag;    // rocketmq tag filter
    private String groupId;       // rocketmq consumer group / pulsar subscription
}
