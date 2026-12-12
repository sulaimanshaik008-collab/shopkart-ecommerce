package com.shopkart.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Phase 3 safeguard: restricts admin write endpoints to local development (loopback)
 * until Phase 4 Spring Security + JWT + ROLE_ADMIN authorization is enabled.
 */
@Component
public class LocalDevAdminInterceptor implements HandlerInterceptor {

    private static final Set<String> LOOPBACK_ADDRESSES = Set.of("127.0.0.1", "::1", "0:0:0:0:0:0:0:1");

    @Value("${shopkart.security.phase3-local-dev-only:true}")
    private boolean localDevEnabled;

    @Override
    public boolean preHandle(
            HttpServletRequest request,
            HttpServletResponse response,
            Object handler) throws IOException {
        if ("GET".equalsIgnoreCase(request.getMethod()) || "OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        String remoteAddr = request.getRemoteAddr();
        if (!localDevEnabled || !LOOPBACK_ADDRESSES.contains(remoteAddr)) {
            response.setStatus(HttpStatus.FORBIDDEN.value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write(
                    "{\"success\":false,\"message\":\"Admin write endpoints are restricted to local development until Phase 4 authentication is implemented.\",\"data\":null}");
            return false;
        }
        return true;
    }
}
