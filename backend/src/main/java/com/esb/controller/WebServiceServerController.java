package com.esb.controller;

import com.esb.service.impl.WebServiceServerService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/webservice-server")
@CrossOrigin(origins = "*")
public class WebServiceServerController {

    private final WebServiceServerService serverService;

    public WebServiceServerController(WebServiceServerService serverService) {
        this.serverService = serverService;
    }

    @PostMapping("/start")
    public Map<String, Object> startServer(@RequestBody Map<String, Object> request) {
        try {
            int port = Integer.parseInt(request.get("port").toString());
            String soapResponse = request.get("soapResponse") != null ? request.get("soapResponse").toString() : null;
            
            serverService.start(port, soapResponse);
            
            return Map.of("success", true, "message", "WebService Server started on port " + port);
        } catch (Exception e) {
            return Map.of("success", false, "error", e.getMessage());
        }
    }

    @PostMapping("/stop")
    public Map<String, Object> stopServer() {
        serverService.stop();
        return Map.of("success", true, "message", "WebService Server stopped");
    }

    @GetMapping("/status")
    public Map<String, Object> getStatus() {
        return Map.of(
            "success", true,
            "running", serverService.isRunning(),
            "port", serverService.getPort()
        );
    }

    @GetMapping("/requests")
    public Map<String, Object> getRequests() {
        return Map.of("success", true, "data", serverService.getReceivedRequests());
    }
}
