package com.esb.controller;

import com.esb.util.StorageService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/storage")
@CrossOrigin(origins = "*")
public class PersistenceController {
    private final StorageService storage;

    public PersistenceController(StorageService storage) {
        this.storage = storage;
    }

    @PostMapping("/{category}/{key}")
    public Map<String, Object> save(@PathVariable String category, @PathVariable String key,
                                    @RequestBody Object data) {
        storage.save(category, key, data);
        return Map.of("success", true);
    }

    @GetMapping("/{category}/{key}")
    public Map<String, Object> load(@PathVariable String category, @PathVariable String key) {
        Object data = storage.load(category, key, Object.class);
        if (data == null) {
            return Map.of("success", false, "data", "not found");
        }
        return Map.of("success", true, "data", data);
    }

    @GetMapping("/{category}")
    public Map<String, Object> loadAll(@PathVariable String category) {
        Map<String, Object> all = storage.loadAll(category);
        if (all == null || all.isEmpty()) {
            return Map.of("success", true, "data", Map.of());
        }
        return Map.of("success", true, "data", all);
    }

    @DeleteMapping("/{category}/{key}")
    public Map<String, Object> delete(@PathVariable String category, @PathVariable String key) {
        storage.delete(category, key);
        return Map.of("success", true);
    }

    @GetMapping("/keys/{category}")
    public Map<String, Object> listKeys(@PathVariable String category) {
        List<String> keys = storage.listKeys(category);
        if (keys == null || keys.isEmpty()) {
            return Map.of("success", true, "data", List.of());
        }
        return Map.of("success", true, "data", keys);
    }
}
