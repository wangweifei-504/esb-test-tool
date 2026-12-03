package com.esb.controller;

import com.esb.service.impl.TcpServerService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/tcp-server")
@CrossOrigin(origins = "*")
public class TcpServerController {

    private final TcpServerService tcpServerService;

    public TcpServerController(TcpServerService tcpServerService) {
        this.tcpServerService = tcpServerService;
    }

    @PostMapping("/start")
    public Map<String, Object> startServer(@RequestBody Map<String, Object> request) {
        try {
            int port = Integer.parseInt(request.get("port").toString());
            String autoReply = request.get("autoReply") != null ? request.get("autoReply").toString() : "";
            boolean replyIsHex = request.get("replyIsHex") != null && Boolean.parseBoolean(request.get("replyIsHex").toString());
            String encoding = request.get("encoding") != null ? request.get("encoding").toString() : "UTF-8";
            
            tcpServerService.start(port, autoReply, replyIsHex, encoding);
            
            return Map.of("success", true, "message", "TCP Server started on port " + port);
        } catch (Exception e) {
            return Map.of("success", false, "error", e.getMessage());
        }
    }

    @PostMapping("/stop")
    public Map<String, Object> stopServer() {
        tcpServerService.stop();
        return Map.of("success", true, "message", "TCP Server stopped");
    }

    @GetMapping("/status")
    public Map<String, Object> getStatus() {
        return Map.of(
            "success", true,
            "running", tcpServerService.isRunning(),
            "port", tcpServerService.getPort()
        );
    }

    @GetMapping("/requests")
    public Map<String, Object> getRequests() {
        return Map.of("success", true, "data", tcpServerService.getReceivedRequests());
    }
}
