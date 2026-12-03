package com.esb.dto;

import lombok.Data;

@Data
public class SoapRequestDTO {
    private String wsdlUrl;
    private String operation;
    private String soapEnvelope;
    private int timeout;
}
