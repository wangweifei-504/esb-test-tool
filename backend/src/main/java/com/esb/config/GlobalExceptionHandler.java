package com.esb.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.io.File;
import java.io.FileWriter;
import java.io.PrintWriter;
import java.time.LocalDateTime;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final File CRASH_LOG = new File(
            System.getProperty("user.home") + File.separator + ".esb-tool" + File.separator + "crash.log");

    @PostConstruct
    public void init() {
        // Print key memory info at startup
        Runtime rt = Runtime.getRuntime();
        log.info("=== JVM Memory: Max={}MB, Total={}MB, Free={}MB ===",
                rt.maxMemory() / 1024 / 1024,
                rt.totalMemory() / 1024 / 1024,
                rt.freeMemory() / 1024 / 1024);

        // Catch any unhandled exception that would crash the JVM
        Thread.setDefaultUncaughtExceptionHandler((thread, throwable) -> {
            String msg = "[FATAL] Uncaught exception in thread [" + thread.getName() + "]: "
                    + throwable.getMessage();
            log.error(msg, throwable);
            writeCrashLog(msg, throwable);
        });
    }

    @ExceptionHandler(Throwable.class)
    public Map<String, Object> handleAll(Throwable e) {
        log.error("Unhandled controller exception", e);
        writeCrashLog("[API ERROR] " + e.getMessage(), e);
        return Map.of("success", false, "error", e.getMessage());
    }

    private synchronized void writeCrashLog(String message, Throwable e) {
        try {
            File dir = CRASH_LOG.getParentFile();
            if (!dir.exists()) dir.mkdirs();
            try (PrintWriter pw = new PrintWriter(new FileWriter(CRASH_LOG, true))) {
                pw.println("=== " + LocalDateTime.now() + " ===");
                pw.println(message);
                if (e != null) {
                    e.printStackTrace(pw);
                    // Also log root cause
                    Throwable cause = e.getCause();
                    while (cause != null) {
                        pw.println("Caused by: " + cause.getMessage());
                        cause.printStackTrace(pw);
                        cause = cause.getCause();
                    }
                }
                pw.println("Memory: Max=" + Runtime.getRuntime().maxMemory() / 1024 / 1024 + "MB"
                        + " Used=" + (Runtime.getRuntime().totalMemory() - Runtime.getRuntime().freeMemory()) / 1024 / 1024 + "MB");
                pw.println("========================================");
                pw.flush();
            }
        } catch (Exception ignored) {
            // Can't log if the logger itself fails
        }
    }
}
