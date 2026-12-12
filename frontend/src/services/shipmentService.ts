import { OrderShipment } from '../types';
import { apiGet, IS_MOCK_MODE } from './apiClient';
import { BackendShipmentDto, mapShipmentDto } from './mappers';

export const shipmentService = {
  async getOrderShipment(orderId: string): Promise<OrderShipment | null> {
    if (IS_MOCK_MODE) return null;
    const dto = await apiGet<BackendShipmentDto | null>(
      `/orders/${encodeURIComponent(orderId)}/shipment`
    );
    return dto ? mapShipmentDto(dto) : null;
  },
};
