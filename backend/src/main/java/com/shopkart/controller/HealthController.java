package com.shopkart.controller;

import com.shopkart.dto.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/health")
@Tag(name = "Health", description = "Application and database readiness endpoints")
public class HealthController {

    private final JdbcTemplate jdbcTemplate;

    public HealthController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    @Operation(summary = "Check application liveness")
    public ResponseEntity<ApiResponse<Map<String, Object>>> health() {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("status", "UP");
        payload.put("service", "shopkart-backend");
        return ResponseEntity.ok(ApiResponse.ok("Service is healthy", payload));
    }

    @GetMapping("/database")
    @Operation(summary = "Verify live database connectivity and table count")
    public ResponseEntity<ApiResponse<Map<String, Object>>> databaseHealth() {
        try {
            Map<String, Object> payload = jdbcTemplate.execute((ConnectionCallback<Map<String, Object>>) conn -> {
                try (Statement stmt = conn.createStatement();
                     ResultSet ping = stmt.executeQuery("SELECT 1")) {
                    ping.next();
                }

                DatabaseMetaData meta = conn.getMetaData();
                String catalog = conn.getCatalog();
                String schema = conn.getSchema();
                int tableCount = 0;
                try (ResultSet tables = meta.getTables(catalog, schema, "%", new String[]{"TABLE"})) {
                    while (tables.next()) {
                        tableCount++;
                    }
                }

                Map<String, Object> result = new LinkedHashMap<>();
                result.put("status", "UP");
                result.put("database", catalog != null ? catalog : schema);
                result.put("product", meta.getDatabaseProductName());
                result.put("version", meta.getDatabaseProductVersion());
                result.put("tableCount", tableCount);
                return result;
            });
            return ResponseEntity.ok(ApiResponse.ok("Database connection is healthy", payload));
        } catch (DataAccessException ex) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(ApiResponse.error("Database connectivity check failed"));
        }
    }
}
