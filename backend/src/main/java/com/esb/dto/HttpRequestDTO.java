package com.esb.dto;

import lombok.Data;
import java.util.Map;

@Data
public class HttpRequestDTO {
    private String method;
    private String url;
    private Map<String, String> headers;
    private Map<String, String> queryParams;
    private String bodyType; // form-data, x-www-form-urlencoded, raw, binary
    private String body;
    private Map<String, Object> formData;
    private int timeout;
}
