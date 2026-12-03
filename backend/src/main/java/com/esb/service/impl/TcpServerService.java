package com.esb.service.impl;

import com.esb.model.LogEntry;
import com.esb.service.LogService;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketAddress;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentLinkedDeque;

@Service
public class TcpServerService {

    private ServerSocket serverSocket;
    private ExecutorService acceptLoop;
    private ExecutorService workerPool;
    private volatile boolean running = false;
    private int port;
    private String autoReplyMessage = "";
    private boolean replyIsHex = false;
    private String encoding = "UTF-8";
    private final LogService logService;
    private final ConcurrentLinkedDeque<Map<String, Object>> receivedRequests = new ConcurrentLinkedDeque<>();
    private static final int MAX_REQUESTS = 50;

    public TcpServerService(LogService logService) {
        this.logService = logService;
    }

    public void start(int port, String autoReply, boolean replyIsHex, String encoding) throws IOException {
        if (running) stop();
        
        this.port = port;
        this.autoReplyMessage = autoReply != null ? autoReply : "";
        this.replyIsHex = replyIsHex;
        this.encoding = encoding != null ? encoding : "UTF-8";
        
        serverSocket = new ServerSocket(port);
        // Dedicated accept thread + bounded worker pool
        acceptLoop = Executors.newSingleThreadExecutor(r -> new Thread(r, "tcp-server-accept"));
        workerPool = new ThreadPoolExecutor(
                0, 50, 60L, TimeUnit.SECONDS,
                new SynchronousQueue<>(),
                r -> new Thread(r, "tcp-server-worker"),
                new ThreadPoolExecutor.CallerRunsPolicy()
        );
        running = true;
        
        // Log server start
        LogEntry log = new LogEntry();
        log.setDirection(LogEntry.Direction.IN);
        log.setProtocol(LogEntry.Protocol.TCP);
        log.setSourceTarget("0.0.0.0:" + port);
        log.setSummary("TCP Server started on port " + port);
        log.setDetail("Auto-reply: " + autoReplyMessage);
        log.setStatus(LogEntry.Status.SUCCESS);
        logService.addLog(log);
        
        acceptLoop.submit(() -> {
            while (running && !Thread.currentThread().isInterrupted()) {
                try {
                    Socket clientSocket = serverSocket.accept();
                    logClientConnect(clientSocket);
                    workerPool.submit(() -> handleClient(clientSocket));
                } catch (IOException e) {
                    if (running) {
                        // Log error
                    }
                }
            }
        });
    }

    private void logClientConnect(Socket socket) {
        LogEntry log = new LogEntry();
        log.setDirection(LogEntry.Direction.IN);
        log.setProtocol(LogEntry.Protocol.TCP);
        log.setSourceTarget(socket.getInetAddress().getHostAddress() + ":" + socket.getPort());
        log.setSummary("Client connected");
        log.setDetail("Connection from " + socket.getInetAddress().getHostAddress());
        log.setStatus(LogEntry.Status.SUCCESS);
        logService.addLog(log);
    }

    private void handleClient(Socket socket) {
        try {
            InputStream in = socket.getInputStream();
            OutputStream out = socket.getOutputStream();
            Charset charset = Charset.forName(encoding);
            
            byte[] buffer = new byte[4096];
            int bytesRead;
            
            while (running && (bytesRead = in.read(buffer)) != -1) {
                byte[] data = new byte[bytesRead];
                System.arraycopy(buffer, 0, data, 0, bytesRead);
                
                // Log received data
                String textData = new String(data, charset);
                String hexData = bytesToHex(data);
                
                // Store received request
                Map<String, Object> reqData = new java.util.HashMap<>();
                reqData.put("timestamp", LocalDateTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss.SSS")));
                reqData.put("source", socket.getInetAddress().getHostAddress() + ":" + socket.getPort());
                reqData.put("size", data.length);
                reqData.put("text", textData.length() > 2000 ? textData.substring(0, 2000) : textData);
                reqData.put("hex", hexData.length() > 2000 ? hexData.substring(0, 2000) : hexData);
                receivedRequests.addFirst(reqData);
                if (receivedRequests.size() > MAX_REQUESTS) receivedRequests.removeLast();
                
                LogEntry log = new LogEntry();
                log.setDirection(LogEntry.Direction.IN);
                log.setProtocol(LogEntry.Protocol.TCP);
                log.setSourceTarget(socket.getInetAddress().getHostAddress() + ":" + socket.getPort());
                log.setSummary("Received " + data.length + " bytes");
                log.setDetail("Text: " + textData + "\nHex: " + hexData);
                log.setStatus(LogEntry.Status.SUCCESS);
                logService.addLog(log);
                
                // Auto-reply if configured
                if (autoReplyMessage != null && !autoReplyMessage.isEmpty()) {
                    byte[] replyData;
                    if (replyIsHex) {
                        replyData = hexStringToBytes(autoReplyMessage);
                    } else {
                        replyData = autoReplyMessage.getBytes(charset);
                    }
                    out.write(replyData);
                    out.flush();
                    
                    // Log reply
                    LogEntry replyLog = new LogEntry();
                    replyLog.setDirection(LogEntry.Direction.OUT);
                    replyLog.setProtocol(LogEntry.Protocol.TCP);
                    replyLog.setSourceTarget(socket.getInetAddress().getHostAddress() + ":" + socket.getPort());
                    replyLog.setSummary("Auto-reply sent " + replyData.length + " bytes");
                    replyLog.setDetail(autoReplyMessage);
                    replyLog.setStatus(LogEntry.Status.SUCCESS);
                    logService.addLog(replyLog);
                }
            }
            
        } catch (Exception e) {
            // Log error
            if (running) {
                LogEntry errorLog = new LogEntry();
                errorLog.setDirection(LogEntry.Direction.IN);
                errorLog.setProtocol(LogEntry.Protocol.TCP);
                errorLog.setSourceTarget(socket.getInetAddress().getHostAddress());
                errorLog.setSummary("Error: " + e.getMessage());
                errorLog.setDetail(e.getMessage());
                errorLog.setStatus(LogEntry.Status.FAILURE);
                logService.addLog(errorLog);
            }
        } finally {
            logClientDisconnect(socket);
            try { socket.close(); } catch (IOException e) {}
        }
    }

    private void logClientDisconnect(Socket socket) {
        LogEntry log = new LogEntry();
        log.setDirection(LogEntry.Direction.IN);
        log.setProtocol(LogEntry.Protocol.TCP);
        log.setSourceTarget(socket.getInetAddress().getHostAddress() + ":" + socket.getPort());
        log.setSummary("Client disconnected");
        log.setStatus(LogEntry.Status.SUCCESS);
        logService.addLog(log);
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
        log.setProtocol(LogEntry.Protocol.TCP);
        log.setSourceTarget("0.0.0.0:" + port);
        log.setSummary("TCP Server stopped");
        log.setStatus(LogEntry.Status.SUCCESS);
        logService.addLog(log);
    }

    public boolean isRunning() {
        return running;
    }

    public int getPort() {
        return port;
    }

    private String bytesToHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) {
            sb.append(String.format("0x%02X ", b));
        }
        return sb.toString().trim();
    }

    private byte[] hexStringToBytes(String hex) {
        hex = hex.replaceAll("0x", "").replaceAll(" ", "");
        if (hex.length() % 2 != 0) throw new IllegalArgumentException("Invalid hex string");
        byte[] bytes = new byte[hex.length() / 2];
        for (int i = 0; i < hex.length(); i += 2) {
            bytes[i / 2] = (byte) Integer.parseInt(hex.substring(i, i + 2), 16);
        }
        return bytes;
    }
}
