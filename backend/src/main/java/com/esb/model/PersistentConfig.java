package com.esb.model;

import java.time.LocalDateTime;

public class PersistentConfig {
    private String id;
    private String protocol;
    private String configType; // "server" or "client"
    private String configData;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // Constructors
    public PersistentConfig() {}

    public PersistentConfig(String id, String protocol, String configType, String configData) {
        this.id = id;
        this.protocol = protocol;
        this.configType = configType;
        this.configData = configData;
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getProtocol() { return protocol; }
    public void setProtocol(String protocol) { this.protocol = protocol; }

    public String getConfigType() { return configType; }
    public void setConfigType(String configType) { this.configType = configType; }

    public String getConfigData() { return configData; }
    public void setConfigData(String configData) { this.configData = configData; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}