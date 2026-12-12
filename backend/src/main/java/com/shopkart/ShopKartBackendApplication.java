package com.shopkart;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@ConfigurationPropertiesScan
@EnableAsync
public class ShopKartBackendApplication {

    private static final Logger log = LoggerFactory.getLogger(ShopKartBackendApplication.class);

    public static void main(String[] args) {
        SpringApplication.run(ShopKartBackendApplication.class, args);
        log.info("ShopKart Phase 3 Backend started with JWT authentication and role-based access control.");
    }
}
