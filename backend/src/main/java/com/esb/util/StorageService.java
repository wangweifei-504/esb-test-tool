package com.esb.util;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class StorageService {
    private static final Logger log = LoggerFactory.getLogger(StorageService.class);
    private final ObjectMapper mapper;
    private final String dataDir;

    public StorageService() {
        this.mapper = new ObjectMapper();
        this.mapper.registerModule(new JavaTimeModule());
        String userHome = System.getProperty("user.home");
        this.dataDir = userHome + File.separator + ".esb-tool" + File.separator + "storage";
        try {
            Files.createDirectories(Path.of(dataDir));
        } catch (IOException e) {
            log.error("Failed to create data directory: {}", dataDir, e);
        }
    }

    @SuppressWarnings("unchecked")
    public <T> void save(String category, String key, T data) {
        try {
            Map<String, Object> all = loadAll(category);
            if (all == null) all = new HashMap<>();
            all.put(key, data);
            File file = new File(dataDir, category + ".json");
            mapper.writerWithDefaultPrettyPrinter().writeValue(file, all);
        } catch (IOException e) {
            log.error("Failed to save data: {}/{}", category, key, e);
        }
    }

    public <T> T load(String category, String key, Class<T> clazz) {
        try {
            Map<String, Object> all = loadAll(category);
            if (all == null) return null;
            Object val = all.get(key);
            if (val == null) return null;
            return mapper.convertValue(val, clazz);
        } catch (Exception e) {
            return null;
        }
    }

    public Map<String, Object> loadAll(String category) {
        try {
            File file = new File(dataDir, category + ".json");
            if (!file.exists()) return new ConcurrentHashMap<>();
            return mapper.readValue(file, new TypeReference<Map<String, Object>>() {});
        } catch (IOException e) {
            return new ConcurrentHashMap<>();
        }
    }

    public void delete(String category, String key) {
        Map<String, Object> all = loadAll(category);
        if (all != null) {
            all.remove(key);
            try {
                File file = new File(dataDir, category + ".json");
                mapper.writerWithDefaultPrettyPrinter().writeValue(file, all);
            } catch (IOException e) {
                log.error("Failed to delete data: {}/{}", category, key, e);
            }
        }
    }

    public List<String> listKeys(String category) {
        Map<String, Object> all = loadAll(category);
        if (all == null) return List.of();
        return List.copyOf(all.keySet());
    }
}
