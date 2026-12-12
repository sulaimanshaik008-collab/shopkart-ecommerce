package com.shopkart.repository;

import com.shopkart.entity.ShipmentStatusHistory;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ShipmentStatusHistoryRepository extends JpaRepository<ShipmentStatusHistory, Long> {

    List<ShipmentStatusHistory> findByShipmentIdOrderByCreatedAtAscIdAsc(Long shipmentId);
}
