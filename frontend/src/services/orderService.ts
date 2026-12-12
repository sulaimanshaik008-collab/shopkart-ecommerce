import { Order } from '../types';
import { ApiError, apiGet, IS_MOCK_MODE } from './apiClient';
import { BackendOrderDto, mapOrderDto } from './mappers';

function parsePositiveId(rawId: string, label: string): number {
  const numeric = Number(rawId);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    throw new ApiError({
      status: 400,
      message: `Invalid ${label}.`,
    });
  }
  return numeric;
}

/**
 * Customer order history and detail API service connected to `/api/v1/orders/**`.
 */
export const orderService = {
  async fetchMyOrders(): Promise<Order[]> {
    if (IS_MOCK_MODE) {
      throw new Error('Mock mode active: use local StoreDataContext state.');
    }
    const dtos = await apiGet<BackendOrderDto[]>('/orders/my');
    return Array.isArray(dtos) ? dtos.map(mapOrderDto) : [];
  },

  async getOrderById(orderId: string): Promise<Order> {
    if (IS_MOCK_MODE) {
      throw new Error('Mock mode active: use local StoreDataContext state.');
    }
    const numericId = parsePositiveId(orderId, 'order ID');
    const dto = await apiGet<BackendOrderDto>(`/orders/${numericId}`);
    return mapOrderDto(dto);
  },

  /**
   * Preserved alias for customer order retrieval.
   */
  async fetchRemoteOrders(): Promise<Order[]> {
    return this.fetchMyOrders();
  },
};
