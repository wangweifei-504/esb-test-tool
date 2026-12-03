package com.esb.controller;

import com.esb.dto.DbRequestDTO;
import com.esb.model.LogEntry;
import com.esb.service.LogService;
import com.esb.service.impl.DatabaseService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/database")
@CrossOrigin(origins = "*")
public class DatabaseController {

    private final DatabaseService databaseService;
    private final LogService logService;

    public DatabaseController(DatabaseService databaseService, LogService logService) {
        this.databaseService = databaseService;
        this.logService = logService;
    }

    @PostMapping("/execute")
    public Map<String, Object> executeSql(@RequestBody DbRequestDTO requestDTO) {
        try {
            Map<String, Object> result = databaseService.executeSql(requestDTO);

            String dbTarget = String.format("%s://%s:%d/%s",
                    requestDTO.getDbType(), requestDTO.getHost(), requestDTO.getPort(), requestDTO.getDatabase());

            LogEntry log = new LogEntry();
            log.setDirection(LogEntry.Direction.OUT);
            log.setProtocol(LogEntry.Protocol.DB);
            log.setSourceTarget(dbTarget);
            log.setSummary("Executed " + requestDTO.getSqlStatements().size() + " SQL(s)");
            log.setDetail(String.join("; ", requestDTO.getSqlStatements()));
            if (result.get("duration") != null) {
                log.setDuration(Long.valueOf(result.get("duration").toString()));
            }
            log.setStatus(LogEntry.Status.SUCCESS);
            logService.addLog(log);

            return Map.of("success", true, "data", result);
        } catch (Exception e) {
            LogEntry errorLog = new LogEntry();
            errorLog.setDirection(LogEntry.Direction.OUT);
            errorLog.setProtocol(LogEntry.Protocol.DB);
            errorLog.setSourceTarget(requestDTO.getHost() + ":" + requestDTO.getPort());
            errorLog.setSummary("Error: " + e.getMessage());
            errorLog.setDetail(e.getMessage());
            errorLog.setStatus(LogEntry.Status.FAILURE);
            logService.addLog(errorLog);

            return Map.of("success", false, "error", e.getMessage());
        }
    }
}
