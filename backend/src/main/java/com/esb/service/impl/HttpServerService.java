package com.esb.service.impl;

import com.esb.model.LogEntry;
import com.esb.service.LogService;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.*;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class HttpServerService {

    private ServerSocket serverSocket;
    private ExecutorService acceptLoop;
    private ExecutorService workerPool;
    private volatile boolean running = false;
    private int port;
    private String responseContent = "{\"status\":\"ok\"}";
    private int responseStatusCode = 200;
    private Map<String, String> responseHeaders = Map.of("Content-Type", "application/json");
    private final LogService logService;

    private final ConcurrentLinkedDeque<Map<String, Object>> receivedRequests = new ConcurrentLinkedDeque<>();
    private static final int MAX_REQUESTS = 50;

    public HttpServerService(LogService logService) {
        this.logService = logService;
    }

    public void start(int port, String responseContent, int statusCode, Map<String, String> headers) throws IOException {
        if (running) stop();
        
        this.port = port;
        this.responseContent = responseContent;
        this.responseStatusCode = statusCode;
        this.responseHeaders = headers != null ? headers : Map.of();
        
        serverSocket = new ServerSocket();
        serverSocket.setReuseAddress(true);
        serverSocket.bind(new InetSocketAddress(port));
        
        // Dedicated thread for accept loop + bounded worker pool
        acceptLoop = Executors.newSingleThreadExecutor(r -> new Thread(r, "http-server-accept"));
        workerPool = new ThreadPoolExecutor(
                0, 50, 60L, TimeUnit.SECONDS,
                new SynchronousQueue<>(),
                r -> new Thread(r, "http-server-worker"),
                new ThreadPoolExecutor.CallerRunsPolicy()
        );
        running = true;
        
        acceptLoop.submit(() -> {
            while (running && !Thread.currentThread().isInterrupted()) {
                try {
                    Socket clientSocket = serverSocket.accept();
                    workerPool.submit(() -> handleClient(clientSocket));
                } catch (IOException e) {
                    if (running) {
                        // Log error but continue
                    }
                }
            }
        });
        
        // Log server start
        LogEntry log = new LogEntry();
        log.setDirection(LogEntry.Direction.IN);
        log.setProtocol(LogEntry.Protocol.HTTP);
        log.setSourceTarget("localhost:" + port);
        log.setSummary("HTTP Server started on port " + port);
        log.setDetail("Response: " + responseContent);
        log.setStatus(LogEntry.Status.SUCCESS);
        logService.addLog(log);
    }

    private void handleClient(Socket socket) {
        try {
            // Read request
            byte[] buffer = new byte[8192];
            int bytesRead = socket.getInputStream().read(buffer);
            if (bytesRead <= 0) return;
            
            String request = new String(buffer, 0, bytesRead, StandardCharsets.UTF_8);
            String[] lines = request.split("\r\n");
            if (lines.length == 0) return;
            
            // Parse request line
            String[] requestLine = lines[0].split(" ");
            String method = requestLine.length > 0 ? requestLine[0] : "UNKNOWN";
            String path = requestLine.length > 1 ? requestLine[1] : "/";

            // Store received request
            Map<String, Object> reqData = new java.util.HashMap<>();
            reqData.put("timestamp", LocalDateTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss.SSS")));
            reqData.put("source", socket.getInetAddress().getHostAddress() + ":" + socket.getPort());
            reqData.put("method", method);
            reqData.put("path", path);
            reqData.put("content", request.length() > 5000 ? request.substring(0, 5000) : request);
            receivedRequests.addFirst(reqData);
            if (receivedRequests.size() > MAX_REQUESTS) receivedRequests.removeLast();

            // Log request
            LogEntry log = new LogEntry();
            log.setDirection(LogEntry.Direction.IN);
            log.setProtocol(LogEntry.Protocol.HTTP);
            log.setSourceTarget(socket.getInetAddress().getHostAddress() + ":" + socket.getPort());
            log.setSummary(method + " " + path);
            log.setDetail(request.substring(0, Math.min(request.length(), 2000)));
            log.setStatus(LogEntry.Status.SUCCESS);
            logService.addLog(log);
            
            // Build response
            StringBuilder response = new StringBuilder();
            response.append("HTTP/1.1 ").append(responseStatusCode).append(" OK\r\n");
            responseHeaders.forEach((k, v) -> response.append(k).append(": ").append(v).append("\r\n"));
            response.append("Content-Length: ").append(responseContent.getBytes(StandardCharsets.UTF_8).length).append("\r\n");
            response.append("Connection: close\r\n");
            response.append("\r\n");
            response.append(responseContent);
            
            // Send response
            try (OutputStream out = socket.getOutputStream()) {
                out.write(response.toString().getBytes(StandardCharsets.UTF_8));
                out.flush();
            }
            
        } catch (Exception e) {
            // Log error
            LogEntry errorLog = new LogEntry();
            errorLog.setDirection(LogEntry.Direction.IN);
            errorLog.setProtocol(LogEntry.Protocol.HTTP);
            errorLog.setSourceTarget(socket.getInetAddress().getHostAddress());
            errorLog.setSummary("Error: " + e.getMessage());
            errorLog.setDetail(e.getMessage());
            errorLog.setStatus(LogEntry.Status.FAILURE);
            logService.addLog(errorLog);
        } finally {
            try { socket.close(); } catch (IOException e) {}
        }
    }

    public List<Map<String, Object>> getReceivedRequests() {
        return List.copyOf(receivedRequests);
    }

    public void stop() {
        running = false;
        if (serverSocket != null && !serverSocket.isClosed()) {
            try { serverSocket.close(); } catch (IOException e) {}
        }
        if (acceptLoop != null) {
            acceptLoop.shutdownNow();
        }
        if (workerPool != null) {
            workerPool.shutdownNow();
        }
        
        // Log server stop
        LogEntry log = new LogEntry();
        log.setDirection(LogEntry.Direction.IN);
        log.setProtocol(LogEntry.Protocol.HTTP);
        log.setSourceTarget("localhost:" + port);
        log.setSummary("HTTP Server stopped");
        log.setStatus(LogEntry.Status.SUCCESS);
        logService.addLog(log);
    }

    public boolean isRunning() {
        return running;
    }

    public int getPort() {
        return port;
    }
}
