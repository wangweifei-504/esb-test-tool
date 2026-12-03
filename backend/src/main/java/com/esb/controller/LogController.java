package com.esb.controller;

import com.esb.model.LogEntry;
import com.esb.service.LogService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/log")
@CrossOrigin(origins = "*")
public class LogController {

    private final LogService logService;

    public LogController(LogService logService) {
        this.logService = logService;
    }

    @GetMapping
    public Map<String, Object> getLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @RequestParam(required = false) String protocol,
            @RequestParam(required = false) String keyword) {
        List<LogEntry> logs = logService.getLogs(page, size, protocol, keyword);
        return Map.of(
                "success", true,
                "data", logs,
                "total", logService.getLogCount()
        );
    }

    @DeleteMapping("/clear")
    public Map<String, Object> clearLogs() {
        logService.clearLogs();
        return Map.of("success", true, "message", "Logs cleared");
    }
}
