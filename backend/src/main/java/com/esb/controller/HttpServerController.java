package com.esb.controller;

import com.esb.service.impl.HttpServerService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/http-server")
@CrossOrigin(origins = "*")
public class HttpServerController {

    private final HttpServerService httpServerService;

    public HttpServerController(HttpServerService httpServerService) {
        this.httpServerService = httpServerService;
    }

    @PostMapping("/start")
    public Map<String, Object> startServer(@RequestBody Map<String, Object> request) {
        try {
            int port = Integer.parseInt(request.get("port").toString());
            String responseContent = request.get("responseContent") != null ? request.get("responseContent").toString() : "{\"status\":\"ok\"}";
            int statusCode = request.get("statusCode") != null ? Integer.parseInt(request.get("statusCode").toString()) : 200;
            @SuppressWarnings("unchecked")
            Map<String, String> headers = (Map<String, String>) request.get("headers");
            
            httpServerService.start(port, responseContent, statusCode, headers);
            
            return Map.of("success", true, "message", "HTTP Server started on port " + port);
        } catch (Exception e) {
            return Map.of("success", false, "error", e.getMessage());
        }
    }

    @PostMapping("/stop")
    public Map<String, Object> stopServer() {
        httpServerService.stop();
        return Map.of("success", true, "message", "HTTP Server stopped");
    }

    @GetMapping("/status")
    public Map<String, Object> getStatus() {
        return Map.of(
            "success", true,
            "running", httpServerService.isRunning(),
            "port", httpServerService.getPort()
        );
    }

    @GetMapping("/requests")
    public Map<String, Object> getRequests() {
        return Map.of("success", true, "data", httpServerService.getReceivedRequests());
    }
}
