package com.esb.service.impl;

import com.esb.dto.DbRequestDTO;
import org.springframework.stereotype.Service;

import java.sql.*;
import java.util.*;

@Service
public class DatabaseService {

    public Map<String, Object> executeSql(DbRequestDTO requestDTO) throws Exception {
        Map<String, Object> result = new HashMap<>();
        String url = buildConnectionUrl(requestDTO);
        String driver = getDriverClass(requestDTO.getDbType());

        Class.forName(driver);
        long startTime = System.currentTimeMillis();

        try (Connection conn = DriverManager.getConnection(url, requestDTO.getUsername(), requestDTO.getPassword())) {
            List<Map<String, Object>> allResults = new ArrayList<>();
            int totalAffectedRows = 0;

            for (String sql : requestDTO.getSqlStatements()) {
                try (Statement stmt = conn.createStatement()) {
                    // Use execute() which handles both queries and updates
                    boolean isResultSet = stmt.execute(sql);

                    if (isResultSet) {
                        try (ResultSet rs = stmt.getResultSet()) {
                            List<Map<String, Object>> rows = new ArrayList<>();
                            ResultSetMetaData metaData = rs.getMetaData();
                            int columnCount = metaData.getColumnCount();

                            while (rs.next()) {
                                Map<String, Object> row = new LinkedHashMap<>();
                                for (int i = 1; i <= columnCount; i++) {
                                    row.put(metaData.getColumnLabel(i), rs.getObject(i));
                                }
                                rows.add(row);
                            }

                            Map<String, Object> queryResult = new HashMap<>();
                            queryResult.put("sql", sql);
                            queryResult.put("rows", rows);
                            queryResult.put("rowCount", rows.size());
                            allResults.add(queryResult);
                        }
                    } else {
                        int affectedRows = stmt.getUpdateCount();
                        totalAffectedRows += affectedRows;
                        Map<String, Object> updateResult = new HashMap<>();
                        updateResult.put("sql", sql);
                        updateResult.put("affectedRows", affectedRows);
                        allResults.add(updateResult);
                    }
                }
            }

            result.put("results", allResults);
            result.put("totalAffectedRows", totalAffectedRows);
            result.put("duration", System.currentTimeMillis() - startTime);
            result.put("success", true);
        }

        return result;
    }

    private String buildConnectionUrl(DbRequestDTO requestDTO) {
        return switch (requestDTO.getDbType().toLowerCase()) {
            case "mysql" -> String.format("jdbc:mysql://%s:%d/%s?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC",
                    requestDTO.getHost(), requestDTO.getPort(), requestDTO.getDatabase());
            case "postgresql" -> String.format("jdbc:postgresql://%s:%d/%s",
                    requestDTO.getHost(), requestDTO.getPort(), requestDTO.getDatabase());
            case "sqlserver" -> String.format("jdbc:sqlserver://%s:%d;databaseName=%s;encrypt=false",
                    requestDTO.getHost(), requestDTO.getPort(), requestDTO.getDatabase());
            case "oracle" -> String.format("jdbc:oracle:thin:@%s:%d:%s",
                    requestDTO.getHost(), requestDTO.getPort(), requestDTO.getDatabase());
            default -> throw new IllegalArgumentException("Unsupported database type: " + requestDTO.getDbType());
        };
    }

    private String getDriverClass(String dbType) {
        return switch (dbType.toLowerCase()) {
            case "mysql" -> "com.mysql.cj.jdbc.Driver";
            case "postgresql" -> "org.postgresql.Driver";
            case "sqlserver" -> "com.microsoft.sqlserver.jdbc.SQLServerDriver";
            case "oracle" -> "oracle.jdbc.OracleDriver";
            default -> throw new IllegalArgumentException("Unsupported database type: " + dbType);
        };
    }
}
