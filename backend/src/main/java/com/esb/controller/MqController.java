package com.esb.controller;

import com.esb.dto.MqRequestDTO;
import com.esb.model.LogEntry;
import com.esb.service.LogService;
import com.esb.service.impl.MqService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/mq")
@CrossOrigin(origins = "*")
public class MqController {

    private final MqService mqService;
    private final LogService logService;

    public MqController(MqService mqService, LogService logService) {
        this.mqService = mqService;
        this.logService = logService;
    }

    @PostMapping("/publish")
    public Map<String, Object> publishMessage(@RequestBody MqRequestDTO requestDTO) {
        try {
            Map<String, Object> result = mqService.publishMessage(requestDTO);

            LogEntry log = new LogEntry();
            log.setDirection(LogEntry.Direction.OUT);
            log.setProtocol(LogEntry.Protocol.MQ);
            log.setSourceTarget(requestDTO.getBrokerType() + "://" + requestDTO.getHost() + ":" + requestDTO.getPort());
            log.setSummary("Published to " + (requestDTO.getQueue() != null ? requestDTO.getQueue() : requestDTO.getTopic()));
            log.setDetail("Message: " + requestDTO.getMessage());
            if (result.get("duration") != null) {
                log.setDuration(Long.valueOf(result.get("duration").toString()));
            }
            log.setStatus(LogEntry.Status.SUCCESS);
            logService.addLog(log);

            return Map.of("success", true, "data", result);
        } catch (Exception e) {
            LogEntry errorLog = new LogEntry();
            errorLog.setDirection(LogEntry.Direction.OUT);
            errorLog.setProtocol(LogEntry.Protocol.MQ);
            errorLog.setSourceTarget(requestDTO.getHost() + ":" + requestDTO.getPort());
            errorLog.setSummary("Error: " + e.getMessage());
            errorLog.setDetail(e.getMessage());
            errorLog.setStatus(LogEntry.Status.FAILURE);
            logService.addLog(errorLog);

            return Map.of("success", false, "error", e.getMessage());
        }
    }
}
