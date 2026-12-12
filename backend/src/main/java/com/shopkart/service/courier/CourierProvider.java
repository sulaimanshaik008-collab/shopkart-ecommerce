package com.shopkart.service.courier;

import com.shopkart.entity.ShipmentStatus;
import com.shopkart.entity.TrackingMode;
import java.time.Instant;
import java.util.Optional;

/**
 * Extension point for courier tracking integrations (e.g., Shiprocket, Delhivery, BlueDart).
 * Implementations must never fabricate live courier tracking updates when unconfigured.
 */
public interface CourierProvider {

    String providerCode();

    TrackingMode trackingMode();

    boolean isLiveConfigured();

    Optional<CourierTrackingUpdate> fetchLiveTracking(String carrierName, String trackingNumber);

    record CourierTrackingUpdate(
            String providerCode,
            String trackingNumber,
            ShipmentStatus status,
            String location,
            String note,
            Instant recordedAt) {
    }
}
