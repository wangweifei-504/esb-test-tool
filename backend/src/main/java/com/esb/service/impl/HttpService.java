package com.esb.service.impl;

import com.esb.dto.HttpRequestDTO;
import com.esb.dto.HttpResponseDTO;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class HttpService {

    // HttpClient is thread-safe, reuse one instance across all requests
    private static final HttpClient SHARED_CLIENT = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    public HttpResponseDTO sendRequest(HttpRequestDTO requestDTO) throws Exception {
        long startTime = System.currentTimeMillis();

        // Build URL with query params
        String url = requestDTO.getUrl();
        if (requestDTO.getQueryParams() != null && !requestDTO.getQueryParams().isEmpty()) {
            String queryString = requestDTO.getQueryParams().entrySet().stream()
                    .map(e -> encode(e.getKey()) + "=" + encode(e.getValue()))
                    .collect(Collectors.joining("&"));
            url += (url.contains("?") ? "&" : "?") + queryString;
        }

        // Use shared client instead of creating new one each time
        HttpRequest.Builder requestBuilder = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofMillis(requestDTO.getTimeout() > 0 ? requestDTO.getTimeout() : 30000));

        // Add headers
        if (requestDTO.getHeaders() != null) {
            requestDTO.getHeaders().forEach(requestBuilder::header);
        }

        // Set method and body
        String method = requestDTO.getMethod().toUpperCase();
        HttpRequest request = buildRequest(requestBuilder, method, requestDTO);

        HttpResponse<String> response = SHARED_CLIENT.send(request, HttpResponse.BodyHandlers.ofString());

        long duration = System.currentTimeMillis() - startTime;

        HttpResponseDTO responseDTO = new HttpResponseDTO();
        responseDTO.setStatusCode(response.statusCode());
        responseDTO.setStatusMessage(response.statusCode() + " " + getStatusMessage(response.statusCode()));
        responseDTO.setHeaders(response.headers().map().entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, e -> String.join(", ", e.getValue()))));
        responseDTO.setBody(response.body());
        responseDTO.setResponseSize(response.body() != null ? response.body().length() : 0);
        responseDTO.setDuration(duration);

        return responseDTO;
    }

    private HttpRequest buildRequest(HttpRequest.Builder builder, String method, HttpRequestDTO dto) {
        String body = buildBody(dto);
        return switch (method) {
            case "GET" -> builder.GET().build();
            case "POST" -> builder.POST(HttpRequest.BodyPublishers.ofString(body != null ? body : "")).build();
            case "PUT" -> builder.PUT(HttpRequest.BodyPublishers.ofString(body != null ? body : "")).build();
            case "DELETE" -> builder.method("DELETE", HttpRequest.BodyPublishers.ofString(body != null ? body : "")).build();
            case "PATCH" -> builder.method("PATCH", HttpRequest.BodyPublishers.ofString(body != null ? body : "")).build();
            case "HEAD" -> builder.method("HEAD", HttpRequest.BodyPublishers.noBody()).build();
            case "OPTIONS" -> builder.method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build();
            default -> builder.GET().build();
        };
    }

    private String buildBody(HttpRequestDTO dto) {
        if (dto.getBody() != null) return dto.getBody();
        if (dto.getFormData() != null && !dto.getFormData().isEmpty()) {
            return dto.getFormData().entrySet().stream()
                    .map(e -> encode(e.getKey()) + "=" + encode(e.getValue().toString()))
                    .collect(Collectors.joining("&"));
        }
        return null;
    }

    private String encode(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }

    private String getStatusMessage(int code) {
        return switch (code) {
            case 200 -> "OK";
            case 201 -> "Created";
            case 204 -> "No Content";
            case 400 -> "Bad Request";
            case 401 -> "Unauthorized";
            case 403 -> "Forbidden";
            case 404 -> "Not Found";
            case 500 -> "Internal Server Error";
            default -> "Unknown";
        };
    }
}
