package com.esb.service.impl;

import com.esb.dto.TcpRequestDTO;
import com.esb.dto.TcpResponseDTO;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.Socket;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.List;

@Service
public class TcpService {

    public TcpResponseDTO sendRequest(TcpRequestDTO requestDTO) throws Exception {
        long startTime = System.currentTimeMillis();
        TcpResponseDTO responseDTO = new TcpResponseDTO();
        responseDTO.setEncoding(requestDTO.getEncoding());

        Charset charset = Charset.forName(requestDTO.getEncoding());
        byte[] sendData;

        if (requestDTO.isHex()) {
            sendData = hexStringToBytes(requestDTO.getMessage());
        } else {
            sendData = requestDTO.getMessage().getBytes(charset);
        }

        try (Socket socket = new Socket()) {
            socket.setSoTimeout(requestDTO.getReadTimeout() > 0 ? requestDTO.getReadTimeout() : 30000);
            socket.connect(
                    new java.net.InetSocketAddress(requestDTO.getHost(), requestDTO.getPort()),
                    requestDTO.getConnectTimeout() > 0 ? requestDTO.getConnectTimeout() : 30000
            );

            OutputStream out = socket.getOutputStream();
            out.write(sendData);
            out.flush();

            // Read response
            InputStream in = socket.getInputStream();
            byte[] buffer = new byte[4096];
            List<Byte> responseData = new ArrayList<>();
            int bytesRead;

            if (requestDTO.getDelimiter() != null && !requestDTO.getDelimiter().isEmpty()) {
                // Read until delimiter
                byte[] delimiterBytes = hexStringToBytes(requestDTO.getDelimiter());
                List<Byte> tempBuffer = new ArrayList<>();
                while ((bytesRead = in.read()) != -1) {
                    tempBuffer.add((byte) bytesRead);
                    if (endsWith(tempBuffer, delimiterBytes)) {
                        break;
                    }
                }
                responseData = tempBuffer;
            } else if (requestDTO.getFixedLength() > 0) {
                // Read fixed length
                int totalRead = 0;
                while (totalRead < requestDTO.getFixedLength()) {
                    bytesRead = in.read(buffer, 0, Math.min(buffer.length, requestDTO.getFixedLength() - totalRead));
                    if (bytesRead == -1) break;
                    for (int i = 0; i < bytesRead; i++) {
                        responseData.add(buffer[i]);
                    }
                    totalRead += bytesRead;
                }
            } else {
                // Read all available data with timeout
                socket.setSoTimeout(requestDTO.getReadTimeout() > 0 ? requestDTO.getReadTimeout() : 5000);
                try {
                    while ((bytesRead = in.read(buffer)) != -1) {
                        for (int i = 0; i < bytesRead; i++) {
                            responseData.add(buffer[i]);
                        }
                    }
                } catch (java.net.SocketTimeoutException e) {
                    // Timeout, we have what we got
                }
            }

            // Convert to byte array
            byte[] responseBytes = new byte[responseData.size()];
            for (int i = 0; i < responseData.size(); i++) {
                responseBytes[i] = responseData.get(i);
            }

            responseDTO.setMessage(new String(responseBytes, charset));
            responseDTO.setHexDump(bytesToHex(responseBytes));
            responseDTO.setDuration(System.currentTimeMillis() - startTime);

            if (!requestDTO.isKeepAlive()) {
                socket.close();
            }
        }

        return responseDTO;
    }

    private String bytesToHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < bytes.length; i++) {
            sb.append(String.format("0x%02X ", bytes[i]));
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

    private boolean endsWith(List<Byte> list, byte[] suffix) {
        if (list.size() < suffix.length) return false;
        for (int i = 0; i < suffix.length; i++) {
            if (list.get(list.size() - suffix.length + i) != suffix[i]) return false;
        }
        return true;
    }
}
