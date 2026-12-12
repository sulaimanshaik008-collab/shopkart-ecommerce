package com.shopkart.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopkart.config.RateLimitProperties;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class AuthRateLimitFilterTest {

    @Test
    void blocksBurstLoginRequestsPerIpWith429WhileAllowingOtherIpsAndCatalogReads() throws Exception {
        RateLimitProperties props = new RateLimitProperties();
        props.setEnabled(true);
        props.setMaxRequests(3);
        props.setWindowSeconds(60);

        AuthRateLimitFilter filter = new AuthRateLimitFilter(props, new ObjectMapper());
        FilterChain chain = mock(FilterChain.class);

        for (int i = 0; i < 3; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/v1/auth/login");
            req.setRemoteAddr("198.51.100.10");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(req, res, chain);
            assertEquals(HttpStatus.OK.value(), res.getStatus());
        }

        MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        blockedReq.setRemoteAddr("198.51.100.10");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        filter.doFilter(blockedReq, blockedRes, chain);

        assertEquals(HttpStatus.TOO_MANY_REQUESTS.value(), blockedRes.getStatus());
        assertNotNull(blockedRes.getHeader("Retry-After"));
        assertTrue(blockedRes.getContentAsString().contains("Too many authentication attempts"));

        MockHttpServletRequest otherIpReq = new MockHttpServletRequest("POST", "/api/v1/auth/register");
        otherIpReq.setRemoteAddr("198.51.100.11");
        MockHttpServletResponse otherIpRes = new MockHttpServletResponse();
        filter.doFilter(otherIpReq, otherIpRes, chain);
        assertEquals(HttpStatus.OK.value(), otherIpRes.getStatus());

        MockHttpServletRequest catalogReq = new MockHttpServletRequest("GET", "/api/v1/products");
        catalogReq.setRemoteAddr("198.51.100.10");
        MockHttpServletResponse catalogRes = new MockHttpServletResponse();
        filter.doFilter(catalogReq, catalogRes, chain);
        assertEquals(HttpStatus.OK.value(), catalogRes.getStatus());

        verify(chain, times(5)).doFilter(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any());
    }
}
