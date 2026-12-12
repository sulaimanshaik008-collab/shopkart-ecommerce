package com.shopkart.service.courier;

import com.shopkart.config.CourierProperties;
import com.shopkart.entity.TrackingMode;
import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * Default courier provider for ShopKart manual admin shipment tracking.
 * When live courier integration is added later, an API-backed provider can implement CourierProvider.
 */
@Component
public class ManualAdminCourierProvider implements CourierProvider {

    private final CourierProperties courierProperties;

    public ManualAdminCourierProvider(CourierProperties courierProperties) {
        this.courierProperties = courierProperties;
    }

    @Override
    public String providerCode() {
        return "MANUAL_ADMIN";
    }

    @Override
    public TrackingMode trackingMode() {
        return TrackingMode.MANUAL_ADMIN;
    }

    @Override
    public boolean isLiveConfigured() {
        return courierProperties.isLiveConfigured();
    }

    @Override
    public Optional<CourierTrackingUpdate> fetchLiveTracking(String carrierName, String trackingNumber) {
        return Optional.empty();
    }
}
