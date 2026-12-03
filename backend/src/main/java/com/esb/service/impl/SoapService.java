package com.esb.service.impl;

import com.esb.dto.SoapRequestDTO;
import org.springframework.stereotype.Service;

import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class SoapService {

    public Map<String, Object> parseWsdl(String wsdlUrl) throws Exception {
        Map<String, Object> result = new HashMap<>();
        URL url = new URL(wsdlUrl);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod("GET");
        conn.setConnectTimeout(10000);

        try (BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
            String content = reader.lines().reduce("", (a, b) -> a + b + "\n");
            List<String> operations = extractOperations(content);
            result.put("operations", operations);
            result.put("wsdlContent", content);
        } finally {
            conn.disconnect();
        }

        return result;
    }

    public String sendSoapRequest(SoapRequestDTO requestDTO) throws Exception {
        URL url = new URL(requestDTO.getWsdlUrl());
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod("POST");
        conn.setConnectTimeout(requestDTO.getTimeout() > 0 ? requestDTO.getTimeout() : 30000);
        conn.setReadTimeout(requestDTO.getTimeout() > 0 ? requestDTO.getTimeout() : 30000);

        conn.setRequestProperty("Content-Type", "text/xml; charset=utf-8");
        conn.setRequestProperty("SOAPAction", "\"" + requestDTO.getOperation() + "\"");
        conn.setDoOutput(true);

        // Send SOAP request
        try (OutputStream os = conn.getOutputStream()) {
            byte[] input = requestDTO.getSoapEnvelope().getBytes(StandardCharsets.UTF_8);
            os.write(input, 0, input.length);
        }

        // Read response
        InputStream responseStream = conn.getResponseCode() >= 400 ? conn.getErrorStream() : conn.getInputStream();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(responseStream, StandardCharsets.UTF_8))) {
            return reader.lines().reduce("", (a, b) -> a + b + "\n");
        }
    }

    private List<String> extractOperations(String wsdlContent) {
        List<String> operations = new ArrayList<>();
        // Extract operation names from WSDL
        Pattern pattern = Pattern.compile("<wsdl:operation\\s+name=\"([^\"]+)\"");
        Matcher matcher = pattern.matcher(wsdlContent);
        while (matcher.find()) {
            operations.add(matcher.group(1));
        }

        // Try alternative patterns
        if (operations.isEmpty()) {
            pattern = Pattern.compile("<operation\\s+name=\"([^\"]+)\"");
            matcher = pattern.matcher(wsdlContent);
            while (matcher.find()) {
                operations.add(matcher.group(1));
            }
        }

        return operations;
    }

    public String generateSoapTemplate(String operation, String wsdlContent) {
        return """
            <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tem="http://tempuri.org/">
               <soapenv:Header/>
               <soapenv:Body>
                  <tem:%s>
                      <!-- Add request parameters here -->
                  </tem:%s>
               </soapenv:Body>
            </soapenv:Envelope>
            """.formatted(operation, operation);
    }
}
