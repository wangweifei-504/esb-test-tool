package com.esb.model;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class LogEntry {
    private String id;
    private LocalDateTime timestamp;
    private Direction direction;
    private Protocol protocol;
    private String sourceTarget;
    private String summary;
    private String detail;
    private Long duration;
    private Status status;

    public enum Direction {
        IN, OUT
    }

    public enum Protocol {
        HTTP, TCP, WEBSERVICE, MQ, DB
    }

    public enum Status {
        SUCCESS, FAILURE
    }
}
