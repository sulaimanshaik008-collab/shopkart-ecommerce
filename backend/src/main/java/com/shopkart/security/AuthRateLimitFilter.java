package com.shopkart.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopkart.config.RateLimitProperties;
import com.shopkart.dto.ApiResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Lightweight per-IP sliding-window rate limiter protecting login and registration endpoints.
 */
@Component
public class AuthRateLimitFilter extends OncePerRequestFilter {

    private static final Set<String> PROTECTED_PATHS = Set.of(
            "/api/v1/auth/login",
            "/api/v1/auth/register");
    private static final int MAX_TRACKED_KEYS = 10_000;

    private final RateLimitProperties properties;
    private final ObjectMapper objectMapper;
    private final Map<String, WindowState> buckets = new ConcurrentHashMap<>();

    public AuthRateLimitFilter(RateLimitProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (!properties.isEnabled()) {
            return true;
        }
        if (!HttpMethod.POST.matches(request.getMethod())) {
            return true;
        }
        String path = request.getRequestURI();
        return path == null || !PROTECTED_PATHS.contains(path);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        int maxRequests = Math.max(1, properties.getMaxRequests());
        long windowMillis = Math.max(1L, properties.getWindowSeconds()) * 1000L;
        long now = Instant.now().toEpochMilli();

        if (buckets.size() > MAX_TRACKED_KEYS) {
            buckets.entrySet().removeIf(entry -> (now - entry.getValue().windowStartMillis) >= windowMillis);
        }

        String clientKey = resolveClientKey(request);
        WindowState state = buckets.compute(clientKey, (key, existing) -> {
            if (existing == null || (now - existing.windowStartMillis) >= windowMillis) {
                return new WindowState(now, new AtomicInteger(1));
            }
            existing.count.incrementAndGet();
            return existing;
        });

        if (state.count.get() > maxRequests) {
            long retryAfterSeconds = Math.max(1L, (windowMillis - (now - state.windowStartMillis) + 999L) / 1000L);
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            objectMapper.writeValue(
                    response.getOutputStream(),
                    ApiResponse.error("Too many authentication attempts. Please wait and try again."));
            return;
        }

        filterChain.doFilter(request, response);
    }

    public void resetBuckets() {
        buckets.clear();
    }

    private String resolveClientKey(HttpServletRequest request) {
        String addr = request.getRemoteAddr();
        return (addr != null && !addr.isBlank()) ? addr.trim() : "unknown";
    }

    private record WindowState(long windowStartMillis, AtomicInteger count) {
    }
}
