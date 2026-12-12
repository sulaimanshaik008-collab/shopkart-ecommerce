package com.shopkart.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.shopkart.config.CourierProperties;
import com.shopkart.entity.TrackingMode;
import com.shopkart.service.courier.ManualAdminCourierProvider;
import org.junit.jupiter.api.Test;

class CourierProviderTest {

    @Test
    void manualAdminProviderDoesNotFabricateLiveTrackingWhenUnconfigured() {
        CourierProperties props = new CourierProperties();
        ManualAdminCourierProvider provider = new ManualAdminCourierProvider(props);

        assertEquals("MANUAL_ADMIN", provider.providerCode());
        assertEquals(TrackingMode.MANUAL_ADMIN, provider.trackingMode());
        assertFalse(provider.isLiveConfigured());
        assertTrue(provider.fetchLiveTracking("Delhivery", "AWB123").isEmpty());
    }

    @Test
    void liveConfiguredFlagRequiresExternalProviderAndApiKey() {
        CourierProperties props = new CourierProperties();
        props.setProvider("DELHIVERY");
        assertFalse(props.isLiveConfigured());

        props.setApiKey("test-courier-api-key");
        assertTrue(props.isLiveConfigured());
    }
}
