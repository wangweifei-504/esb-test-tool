package com.esb.controller;

import com.esb.dto.SoapRequestDTO;
import com.esb.model.LogEntry;
import com.esb.service.LogService;
import com.esb.service.impl.SoapService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/webservice")
@CrossOrigin(origins = "*")
public class WebServiceController {

    private final SoapService soapService;
    private final LogService logService;

    public WebServiceController(SoapService soapService, LogService logService) {
        this.soapService = soapService;
        this.logService = logService;
    }

    @PostMapping("/parse-wsdl")
    public Map<String, Object> parseWsdl(@RequestBody Map<String, String> request) {
        try {
            String wsdlUrl = request.get("wsdlUrl");
            Map<String, Object> result = soapService.parseWsdl(wsdlUrl);

            LogEntry log = new LogEntry();
            log.setDirection(LogEntry.Direction.IN);
            log.setProtocol(LogEntry.Protocol.WEBSERVICE);
            log.setSourceTarget(wsdlUrl);
            log.setSummary("Parsed WSDL: " + result.get("operations") + " operations");
            log.setDetail("WSDL URL: " + wsdlUrl);
            log.setStatus(LogEntry.Status.SUCCESS);
            logService.addLog(log);

            return Map.of("success", true, "data", result);
        } catch (Exception e) {
            return Map.of("success", false, "error", e.getMessage());
        }
    }

    @PostMapping("/send")
    public Map<String, Object> sendRequest(@RequestBody SoapRequestDTO requestDTO) {
        try {
            String response = soapService.sendSoapRequest(requestDTO);

            LogEntry outLog = new LogEntry();
            outLog.setDirection(LogEntry.Direction.OUT);
            outLog.setProtocol(LogEntry.Protocol.WEBSERVICE);
            outLog.setSourceTarget(requestDTO.getWsdlUrl());
            outLog.setSummary("SOAP: " + requestDTO.getOperation());
            outLog.setDetail(requestDTO.getSoapEnvelope());
            outLog.setStatus(LogEntry.Status.SUCCESS);
            logService.addLog(outLog);

            LogEntry inLog = new LogEntry();
            inLog.setDirection(LogEntry.Direction.IN);
            inLog.setProtocol(LogEntry.Protocol.WEBSERVICE);
            inLog.setSourceTarget(requestDTO.getWsdlUrl());
            inLog.setSummary("Response: " + response.length() + " bytes");
            inLog.setDetail(response.length() > 2000 ? response.substring(0, 2000) : response);
            inLog.setStatus(LogEntry.Status.SUCCESS);
            logService.addLog(inLog);

            return Map.of("success", true, "data", Map.of("response", response));
        } catch (Exception e) {
            return Map.of("success", false, "error", e.getMessage());
        }
    }

    @PostMapping("/generate-template")
    public Map<String, Object> generateTemplate(@RequestBody Map<String, String> request) {
        String template = soapService.generateSoapTemplate(request.get("operation"), request.get("wsdlContent"));
        return Map.of("success", true, "data", Map.of("template", template));
    }
}
