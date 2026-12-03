package com.esb.dto;

import lombok.Data;

@Data
public class TcpRequestDTO {
    private String host;
    private int port;
    private String message;
    private boolean isHex;
    private String encoding; // UTF-8, GBK, ISO-8859-1
    private boolean keepAlive;
    private int connectTimeout;
    private int readTimeout;
    private String delimiter; // for packet splitting
    private int fixedLength; // for fixed length splitting
}
