package com.esb.dto;

import lombok.Data;

@Data
public class TcpResponseDTO {
    private String message;
    private String hexDump;
    private String encoding;
    private long duration;
}
