package com.esb.controller;

import com.esb.dto.TcpRequestDTO;
import com.esb.dto.TcpResponseDTO;
import com.esb.model.LogEntry;
import com.esb.service.LogService;
import com.esb.service.impl.TcpService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/tcp")
@CrossOrigin(origins = "*")
public class TcpController {

    private final TcpService tcpService;
    private final LogService logService;

    public TcpController(TcpService tcpService, LogService logService) {
        this.tcpService = tcpService;
        this.logService = logService;
    }

    @PostMapping("/send")
    public Map<String, Object> sendRequest(@RequestBody TcpRequestDTO requestDTO) {
        try {
            TcpResponseDTO response = tcpService.sendRequest(requestDTO);

            // Log
            LogEntry outLog = new LogEntry();
            outLog.setDirection(LogEntry.Direction.OUT);
            outLog.setProtocol(LogEntry.Protocol.TCP);
            outLog.setSourceTarget(requestDTO.getHost() + ":" + requestDTO.getPort());
            outLog.setSummary("Sent " + requestDTO.getMessage().length() + " bytes");
            outLog.setDetail("Message: " + requestDTO.getMessage());
            outLog.setDuration(response.getDuration());
            outLog.setStatus(LogEntry.Status.SUCCESS);
            logService.addLog(outLog);

            LogEntry inLog = new LogEntry();
            inLog.setDirection(LogEntry.Direction.IN);
            inLog.setProtocol(LogEntry.Protocol.TCP);
            inLog.setSourceTarget(requestDTO.getHost() + ":" + requestDTO.getPort());
            inLog.setSummary("Received " + response.getMessage().length() + " bytes");
            inLog.setDetail("Response: " + response.getMessage() + "\nHex: " + response.getHexDump());
            inLog.setDuration(response.getDuration());
            inLog.setStatus(LogEntry.Status.SUCCESS);
            logService.addLog(inLog);

            return Map.of("success", true, "data", response);
        } catch (Exception e) {
            LogEntry errorLog = new LogEntry();
            errorLog.setDirection(LogEntry.Direction.OUT);
            errorLog.setProtocol(LogEntry.Protocol.TCP);
            errorLog.setSourceTarget(requestDTO.getHost() + ":" + requestDTO.getPort());
            errorLog.setSummary("Error: " + e.getMessage());
            errorLog.setDetail(e.getMessage());
            errorLog.setStatus(LogEntry.Status.FAILURE);
            logService.addLog(errorLog);

            return Map.of("success", false, "error", e.getMessage());
        }
    }
}
