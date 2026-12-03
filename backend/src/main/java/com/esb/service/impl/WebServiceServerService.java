package com.esb.service.impl;

import com.esb.model.LogEntry;
import com.esb.service.LogService;
import org.springframework.stereotype.Service;

import java.io.*;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;

@Service
public class WebServiceServerService {

    private ServerSocket serverSocket;
    private ExecutorService acceptLoop;
    private ExecutorService workerPool;
    private volatile boolean running = false;
    private int port;
    private String soapResponse = "<soap:Envelope xmlns:soap=\"http://schemas.xmlsoap.org/soap/envelope/\"><soap:Body><Response>OK</Response></soap:Body></soap:Envelope>";
    private final LogService logService;
    private final ConcurrentLinkedDeque<Map<String, Object>> receivedRequests = new ConcurrentLinkedDeque<>();
    private static final int MAX_REQUESTS = 50;

    public WebServiceServerService(LogService logService) {
        this.logService = logService;
    }

    public void start(int port, String soapResponse) throws IOException {
        if (running) stop();
        
        this.port = port;
        this.soapResponse = soapResponse != null ? soapResponse : this.soapResponse;
        
        serverSocket = new ServerSocket(port);
        // Dedicated accept thread + bounded worker pool
        acceptLoop = Executors.newSingleThreadExecutor(r -> new Thread(r, "ws-server-accept"));
        workerPool = new ThreadPoolExecutor(
                0, 50, 60L, TimeUnit.SECONDS,
                new SynchronousQueue<>(),
                r -> new Thread(r, "ws-server-worker"),
                new ThreadPoolExecutor.CallerRunsPolicy()
        );
        running = true;
        
        // Log server start
        LogEntry log = new LogEntry();
        log.setDirection(LogEntry.Direction.IN);
        log.setProtocol(LogEntry.Protocol.WEBSERVICE);
        log.setSourceTarget("0.0.0.0:" + port);
        log.setSummary("WebService Server started on port " + port);
        log.setDetail("SOAP Response: " + soapResponse);
        log.setStatus(LogEntry.Status.SUCCESS);
        logService.addLog(log);
        
        acceptLoop.submit(() -> {
            while (running && !Thread.currentThread().isInterrupted()) {
                try {
                    Socket clientSocket = serverSocket.accept();
                    workerPool.submit(() -> handleClient(clientSocket));
                } catch (IOException e) {
                    if (running) {
                        // Continue
                    }
                }
            }
        });
    }

    private void handleClient(Socket socket) {
        try {
            // Read SOAP request
            InputStream in = socket.getInputStream();
            byte[] buffer = new byte[8192];
            int bytesRead = in.read(buffer);
            
            if (bytesRead > 0) {
                String request = new String(buffer, 0, bytesRead, StandardCharsets.UTF_8);
                
                // Store received request
                Map<String, Object> reqData = new java.util.HashMap<>();
                reqData.put("timestamp", LocalDateTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss.SSS")));
                reqData.put("source", socket.getInetAddress().getHostAddress() + ":" + socket.getPort());
                reqData.put("soapEnvelope", request.length() > 5000 ? request.substring(0, 5000) : request);
                receivedRequests.addFirst(reqData);
                if (receivedRequests.size() > MAX_REQUESTS) receivedRequests.removeLast();
                
                // Log request
                LogEntry log = new LogEntry();
                log.setDirection(LogEntry.Direction.IN);
                log.setProtocol(LogEntry.Protocol.WEBSERVICE);
                log.setSourceTarget(socket.getInetAddress().getHostAddress() + ":" + socket.getPort());
                log.setSummary("SOAP Request received");
                log.setDetail(request.substring(0, Math.min(request.length(), 2000)));
                log.setStatus(LogEntry.Status.SUCCESS);
                logService.addLog(log);
                
                // Send SOAP response
                String httpResponse = "HTTP/1.1 200 OK\r\n" +
                        "Content-Type: text/xml; charset=utf-8\r\n" +
                        "Content-Length: " + soapResponse.getBytes(StandardCharsets.UTF_8).length + "\r\n" +
                        "Connection: close\r\n" +
                        "\r\n" +
                        soapResponse;
                
                try (OutputStream out = socket.getOutputStream()) {
                    out.write(httpResponse.getBytes(StandardCharsets.UTF_8));
                    out.flush();
                }
                
                // Log response
                LogEntry respLog = new LogEntry();
                respLog.setDirection(LogEntry.Direction.OUT);
                respLog.setProtocol(LogEntry.Protocol.WEBSERVICE);
                respLog.setSourceTarget(socket.getInetAddress().getHostAddress() + ":" + socket.getPort());
                respLog.setSummary("SOAP Response sent");
                respLog.setDetail(soapResponse);
                respLog.setStatus(LogEntry.Status.SUCCESS);
                logService.addLog(respLog);
            }
            
        } catch (Exception e) {
            if (running) {
                LogEntry errorLog = new LogEntry();
                errorLog.setDirection(LogEntry.Direction.IN);
                errorLog.setProtocol(LogEntry.Protocol.WEBSERVICE);
                errorLog.setSourceTarget(socket.getInetAddress().getHostAddress());
                errorLog.setSummary("Error: " + e.getMessage());
                errorLog.setDetail(e.getMessage());
                errorLog.setStatus(LogEntry.Status.FAILURE);
                logService.addLog(errorLog);
            }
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
        log.setProtocol(LogEntry.Protocol.WEBSERVICE);
        log.setSourceTarget("0.0.0.0:" + port);
        log.setSummary("WebService Server stopped");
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
