package com.shopkart;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.shopkart.dto.LoginRequest;
import com.shopkart.dto.RegisterRequest;
import com.shopkart.entity.User;
import com.shopkart.entity.UserStatus;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class AuthControllerIntegrationTest extends BaseIntegrationTest {

    @Test
    void registersCustomerHashesPasswordAndReturnsJwt() throws Exception {
        RegisterRequest request = new RegisterRequest(
                "Aarav Mehta",
                "aarav.test@example.com",
                "StrongPass#2026",
                "+91-9988776655");

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.token").isNotEmpty())
                .andExpect(jsonPath("$.data.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.data.user.email").value("aarav.test@example.com"))
                .andExpect(jsonPath("$.data.user.role").value("ROLE_CUSTOMER"));

        User stored = userRepository.findByEmailIgnoreCase("aarav.test@example.com").orElseThrow();
        assertThat(stored.getPasswordHash()).isNotEqualTo("StrongPass#2026");
        assertThat(passwordEncoder.matches("StrongPass#2026", stored.getPasswordHash())).isTrue();
    }

    @Test
    void rejectsDuplicateRegistrationAndInvalidPayload() throws Exception {
        createUser("Existing", "existing@example.com", "Password#123", customerRole, UserStatus.ACTIVE);

        RegisterRequest duplicate = new RegisterRequest(
                "Another",
                "EXISTING@example.com",
                "Password#123",
                null);

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(duplicate)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.success").value(false));

        RegisterRequest invalid = new RegisterRequest("", "not-an-email", "123", null);
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalid)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.data.email").exists())
                .andExpect(jsonPath("$.data.password").exists());
    }

    @Test
    void logsInActiveUserAndProtectsMeEndpoint() throws Exception {
        User customer = createUser("Elena", "elena@example.com", "SecretPass#2026", customerRole, UserStatus.ACTIVE);
        createUser("Inactive", "inactive@example.com", "SecretPass#2026", customerRole, UserStatus.INACTIVE);

        LoginRequest login = new LoginRequest("elena@example.com", "SecretPass#2026");
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(login)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.token").isNotEmpty())
                .andExpect(jsonPath("$.data.user.id").value(customer.getId()));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new LoginRequest("elena@example.com", "WrongPassword"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new LoginRequest("inactive@example.com", "SecretPass#2026"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));

        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", bearerTokenFor(customer)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("elena@example.com"));
    }

    @Test
    void exposesOpenApiDocsWithoutAuthentication() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.openapi").exists())
                .andExpect(jsonPath("$.paths['/api/v1/orders']").exists())
                .andExpect(jsonPath("$.paths['/api/v1/auth/login']").exists());
    }
}
