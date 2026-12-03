package com.esb.dto;

import lombok.Data;

@Data
public class HttpResponseDTO {
    private int statusCode;
    private String statusMessage;
    private java.util.Map<String, String> headers;
    private String body;
    private long responseSize;
    private long duration;
}
