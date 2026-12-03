package com.esb.controller;

import com.esb.dto.HttpRequestDTO;
import com.esb.dto.HttpResponseDTO;
import com.esb.model.LogEntry;
import com.esb.service.LogService;
import com.esb.service.impl.HttpService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/http")
@CrossOrigin(origins = "*")
public class HttpController {

    private final HttpService httpService;
    private final LogService logService;

    public HttpController(HttpService httpService, LogService logService) {
        this.httpService = httpService;
        this.logService = logService;
    }

    @PostMapping("/send")
    public Map<String, Object> sendRequest(@RequestBody HttpRequestDTO requestDTO) {
        try {
            HttpResponseDTO response = httpService.sendRequest(requestDTO);

            // Log the request
            LogEntry outLog = new LogEntry();
            outLog.setDirection(LogEntry.Direction.OUT);
            outLog.setProtocol(LogEntry.Protocol.HTTP);
            outLog.setSourceTarget(requestDTO.getMethod() + " " + requestDTO.getUrl());
            outLog.setSummary(requestDTO.getMethod() + " " + requestDTO.getUrl());
            outLog.setDetail("Request: " + requestDTO.getMethod() + " " + requestDTO.getUrl());
            outLog.setDuration(response.getDuration());
            outLog.setStatus(LogEntry.Status.SUCCESS);
            logService.addLog(outLog);

            // Log the response
            LogEntry inLog = new LogEntry();
            inLog.setDirection(LogEntry.Direction.IN);
            inLog.setProtocol(LogEntry.Protocol.HTTP);
            inLog.setSourceTarget(requestDTO.getUrl());
            inLog.setSummary(response.getStatusMessage() + " (" + response.getResponseSize() + " bytes)");
            inLog.setDetail(response.getBody() != null && response.getBody().length() > 2000
                    ? response.getBody().substring(0, 2000) : response.getBody());
            inLog.setDuration(response.getDuration());
            inLog.setStatus(LogEntry.Status.SUCCESS);
            logService.addLog(inLog);

            return Map.of("success", true, "data", response);
        } catch (Exception e) {
            LogEntry errorLog = new LogEntry();
            errorLog.setDirection(LogEntry.Direction.OUT);
            errorLog.setProtocol(LogEntry.Protocol.HTTP);
            errorLog.setSourceTarget(requestDTO.getUrl());
            errorLog.setSummary("Error: " + e.getMessage());
            errorLog.setDetail(e.getMessage());
            errorLog.setStatus(LogEntry.Status.FAILURE);
            logService.addLog(errorLog);

            return Map.of("success", false, "error", e.getMessage());
        }
    }
}
