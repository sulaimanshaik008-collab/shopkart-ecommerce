package com.shopkart.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    private static final String BEARER_SCHEME = "bearerAuth";

    @Bean
    public OpenAPI shopKartOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("ShopKart E-Commerce REST API")
                        .version("v1")
                        .description(
                                "Phase 3 Java 21 + Spring Boot REST API backed by MySQL 8 (shopkart_db), "
                                        + "secured with stateless JWT authentication and role-based access control.")
                        .contact(new Contact()
                                .name("ShopKart Engineering")
                                .email("support@shopkart-demo.example")))
                .addSecurityItem(new SecurityRequirement().addList(BEARER_SCHEME))
                .components(new Components()
                        .addSecuritySchemes(BEARER_SCHEME, new SecurityScheme()
                                .name(BEARER_SCHEME)
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")));
    }
}
