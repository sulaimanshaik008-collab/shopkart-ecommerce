import {
  CancellationRequest,
  OrderRefund,
} from '../types';
import { apiGet, apiPost, IS_MOCK_MODE } from './apiClient';
import {
  BackendCancellationRequestDto,
  BackendRefundDto,
  mapCancellationRequestDto,
  mapRefundDto,
} from './mappers';

export const cancellationService = {
  async requestCancellation(
    orderId: string,
    reason: string
  ): Promise<CancellationRequest> {
    const dto = await apiPost<BackendCancellationRequestDto, { reason: string }>(
      `/orders/${encodeURIComponent(orderId)}/cancellations`,
      { reason: reason.trim() }
    );
    return mapCancellationRequestDto(dto);
  },

  async getOrderCancellations(orderId: string): Promise<CancellationRequest[]> {
    if (IS_MOCK_MODE) return [];
    const dtos = await apiGet<BackendCancellationRequestDto[]>(
      `/orders/${encodeURIComponent(orderId)}/cancellations`
    );
    return Array.isArray(dtos) ? dtos.map(mapCancellationRequestDto) : [];
  },

  async getOrderRefunds(orderId: string): Promise<OrderRefund[]> {
    if (IS_MOCK_MODE) return [];
    const dtos = await apiGet<BackendRefundDto[]>(
      `/orders/${encodeURIComponent(orderId)}/refunds`
    );
    return Array.isArray(dtos) ? dtos.map(mapRefundDto) : [];
  },

  async getMyCancellations(): Promise<CancellationRequest[]> {
    if (IS_MOCK_MODE) return [];
    const dtos = await apiGet<BackendCancellationRequestDto[]>('/cancellations/my');
    return Array.isArray(dtos) ? dtos.map(mapCancellationRequestDto) : [];
  },
};
