package com.shopkart.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.shopkart.entity.Role;
import com.shopkart.entity.User;
import com.shopkart.entity.UserStatus;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

    private static final String TEST_SECRET = "shopkart-unit-test-hmac-sha256-secret-key-0123456789";

    private ShopKartUserDetails buildUser(Long id, String email, String roleName) {
        Role role = new Role();
        role.setId(roleName.equals("ROLE_ADMIN") ? 1L : 2L);
        role.setName(roleName);

        User user = new User();
        user.setId(id);
        user.setRole(role);
        user.setFullName("Test User");
        user.setEmail(email);
        user.setPasswordHash("hashed");
        user.setStatus(UserStatus.ACTIVE);
        return new ShopKartUserDetails(user);
    }

    @Test
    void generatesAndValidatesTokenWithExpectedUserClaims() {
        JwtProperties props = new JwtProperties();
        props.setSecret(TEST_SECRET);
        props.setExpirationMs(3_600_000L);

        JwtService jwtService = new JwtService(props);
        ShopKartUserDetails customer = buildUser(42L, "aarav@example.com", "ROLE_CUSTOMER");

        String token = jwtService.generateToken(customer);
        assertNotNull(token);

        Claims claims = jwtService.parseClaims(token);
        assertEquals("aarav@example.com", claims.getSubject());
        assertEquals(42, claims.get("userId", Integer.class));
        assertEquals("ROLE_CUSTOMER", claims.get("role", String.class));
        assertEquals("aarav@example.com", jwtService.extractEmail(token));
        assertTrue(jwtService.isTokenValid(token, customer));

        ShopKartUserDetails sameEmailDiffCase = buildUser(42L, "AARAV@example.com", "ROLE_CUSTOMER");
        assertTrue(jwtService.isTokenValid(token, sameEmailDiffCase));
    }

    @Test
    void rejectsTokensForDifferentUsersTamperedPayloadsOrExpiredTimestamps() {
        JwtProperties props = new JwtProperties();
        props.setSecret(TEST_SECRET);
        props.setExpirationMs(3_600_000L);

        JwtService jwtService = new JwtService(props);
        ShopKartUserDetails owner = buildUser(10L, "owner@example.com", "ROLE_CUSTOMER");
        ShopKartUserDetails other = buildUser(11L, "other@example.com", "ROLE_CUSTOMER");

        String token = jwtService.generateToken(owner);
        assertFalse(jwtService.isTokenValid(token, other));

        String[] parts = token.split("\\.");
        String tamperedSig = parts[2].substring(0, parts[2].length() - 2) + (parts[2].endsWith("aa") ? "bb" : "aa");
        String tamperedToken = parts[0] + "." + parts[1] + "." + tamperedSig;
        assertFalse(jwtService.isTokenValid(tamperedToken, owner));
        assertFalse(jwtService.isTokenValid("not.a.jwt", owner));

        JwtProperties expiredProps = new JwtProperties();
        expiredProps.setSecret(TEST_SECRET);
        expiredProps.setExpirationMs(-1_000L);
        JwtService expiredJwtService = new JwtService(expiredProps);
        String expiredToken = expiredJwtService.generateToken(owner);
        assertFalse(jwtService.isTokenValid(expiredToken, owner));
    }

    @Test
    void enforcesMinimumSecretLengthAndSupportsBlankDevFallback() {
        JwtProperties shortProps = new JwtProperties();
        shortProps.setSecret("too-short-secret");
        assertThrows(IllegalStateException.class, () -> new JwtService(shortProps));

        JwtProperties blankProps = new JwtProperties();
        blankProps.setSecret("   ");
        JwtService fallbackService = new JwtService(blankProps);
        ShopKartUserDetails admin = buildUser(1L, "admin@example.com", "ROLE_ADMIN");
        String token = fallbackService.generateToken(admin);
        assertTrue(fallbackService.isTokenValid(token, admin));
    }
}
