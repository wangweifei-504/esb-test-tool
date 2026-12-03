package com.esb.dto;

import lombok.Data;
import java.util.List;

@Data
public class DbRequestDTO {
    private String dbType; // mysql, postgresql, sqlserver, oracle
    private String host;
    private int port;
    private String database;
    private String username;
    private String password;
    private List<String> sqlStatements;
    private boolean isQuery;
}
