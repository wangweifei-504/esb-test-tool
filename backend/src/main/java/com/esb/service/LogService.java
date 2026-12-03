package com.esb.service;

import com.esb.model.LogEntry;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Collectors;

@Service
public class LogService {
    private final List<LogEntry> logs = new CopyOnWriteArrayList<>();

    public void addLog(LogEntry entry) {
        entry.setId(UUID.randomUUID().toString());
        entry.setTimestamp(LocalDateTime.now());
        logs.add(0, entry);
        if (logs.size() > 10000) {
            logs.remove(logs.size() - 1);
        }
    }

    public List<LogEntry> getLogs(int page, int size, String protocol, String keyword) {
        List<LogEntry> filtered = logs.stream()
                .filter(log -> protocol == null || log.getProtocol().name().equals(protocol))
                .filter(log -> keyword == null || 
                        log.getSummary().toLowerCase().contains(keyword.toLowerCase()) ||
                        log.getSourceTarget().toLowerCase().contains(keyword.toLowerCase()))
                .toList();

        int start = page * size;
        int end = Math.min(start + size, filtered.size());
        return start < filtered.size() ? filtered.subList(start, end) : new ArrayList<>();
    }

    public void clearLogs() {
        logs.clear();
    }

    public int getLogCount() {
        return logs.size();
    }
}
