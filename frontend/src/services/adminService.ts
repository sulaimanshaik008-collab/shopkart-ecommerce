import {
  CancellationRequest,
  CancellationStatus,
  Customer,
  Order,
  OrderRefund,
  OrderShipment,
  OrderStatus,
  PaginatedResult,
  ProductReview,
  ReviewStatus,
  ShipmentStatus,
} from '../types';
import { ApiError, apiDelete, apiGet, apiPatch, apiPost, apiPut } from './apiClient';
import {
  BackendCancellationRequestDto,
  BackendInventoryDto,
  BackendOrderDto,
  BackendPagedResponse,
  BackendRefundDto,
  BackendReviewDto,
  BackendShipmentDto,
  BackendStockMovementDto,
  BackendUserDto,
  mapCancellationRequestDto,
  mapInventoryDto,
  mapOrderDto,
  mapPagedCancellations,
  mapPagedOrders,
  mapPagedReviews,
  mapRefundDto,
  mapReviewDto,
  mapShipmentDto,
  mapStockMovementDto,
  mapUserDtoToCustomer,
  MappedInventory,
  MappedStockMovement,
} from './mappers';

export interface UpdateStockPayload {
  quantityOnHand: number;
  lowStockThreshold?: number;
  note?: string;
}

interface BackendUpdateStockRequest {
  quantityOnHand: number;
  lowStockThreshold?: number;
  note?: string;
}

interface BackendUpdateOrderStatusRequest {
  status: OrderStatus;
}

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
 * Administrator REST API service for inventory, orders, and users/customers.
 * All endpoints require `ROLE_ADMIN` enforced by Spring Security.
 */
export const adminService = {
  async getUsers(): Promise<Customer[]> {
    const dtos = await apiGet<BackendUserDto[]>('/users');
    return Array.isArray(dtos) ? dtos.map(mapUserDtoToCustomer) : [];
  },

  async getOrders(params: {
    status?: OrderStatus;
    page?: number;
    pageSize?: number;
  } = {}): Promise<PaginatedResult<Order>> {
    const queryParams: Record<string, string | number> = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
    };
    if (params.status) {
      queryParams.status = params.status;
    }
    const paged = await apiGet<BackendPagedResponse<BackendOrderDto>>('/orders', {
      params: queryParams,
    });
    return mapPagedOrders(paged);
  },

  async getAllOrdersUpToLimit(maxPages = 10): Promise<{
    orders: Order[];
    totalOrders: number;
    isComplete: boolean;
  }> {
    const firstPage = await this.getOrders({ page: 1, pageSize: 50 });
    const allOrders = [...firstPage.items];
    const pagesToFetch = Math.min(firstPage.totalPages, maxPages);

    for (let page = 2; page <= pagesToFetch; page += 1) {
      const nextPage = await this.getOrders({ page, pageSize: 50 });
      allOrders.push(...nextPage.items);
    }

    return {
      orders: allOrders,
      totalOrders: firstPage.totalItems,
      isComplete: firstPage.totalPages <= maxPages,
    };
  },

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order> {
    const numericId = parsePositiveId(orderId, 'order ID');
    const dto = await apiPatch<BackendOrderDto, BackendUpdateOrderStatusRequest>(
      `/orders/${numericId}/status`,
      { status }
    );
    return mapOrderDto(dto);
  },

  async getLowStockInventory(): Promise<MappedInventory[]> {
    const dtos = await apiGet<BackendInventoryDto[]>('/inventory/low-stock');
    return Array.isArray(dtos) ? dtos.map(mapInventoryDto) : [];
  },

  async getProductInventory(productId: string): Promise<MappedInventory> {
    const numericId = parsePositiveId(productId, 'product ID');
    const dto = await apiGet<BackendInventoryDto>(`/inventory/product/${numericId}`);
    return mapInventoryDto(dto);
  },

  async getStockMovements(productId: string): Promise<MappedStockMovement[]> {
    const numericId = parsePositiveId(productId, 'product ID');
    const dtos = await apiGet<BackendStockMovementDto[]>(
      `/inventory/product/${numericId}/movements`
    );
    return Array.isArray(dtos) ? dtos.map(mapStockMovementDto) : [];
  },

  async updateStock(
    productId: string,
    payload: UpdateStockPayload
  ): Promise<MappedInventory> {
    const numericId = parsePositiveId(productId, 'product ID');
    if (!Number.isInteger(payload.quantityOnHand) || payload.quantityOnHand < 0) {
      throw new ApiError({
        status: 400,
        message: 'Quantity on hand cannot be negative.',
      });
    }
    const body: BackendUpdateStockRequest = {
      quantityOnHand: payload.quantityOnHand,
      lowStockThreshold: payload.lowStockThreshold,
      note: payload.note?.trim() || undefined,
    };
    const dto = await apiPut<BackendInventoryDto, BackendUpdateStockRequest>(
      `/inventory/product/${numericId}`,
      body
    );
    return mapInventoryDto(dto);
  },

  // --- Module 7.2: Cancellations & Refunds ---
  async getCancellations(params: {
    status?: CancellationStatus;
    page?: number;
    pageSize?: number;
  } = {}): Promise<PaginatedResult<CancellationRequest>> {
    const queryParams: Record<string, string | number> = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
    };
    if (params.status) {
      queryParams.status = params.status;
    }
    const paged = await apiGet<BackendPagedResponse<BackendCancellationRequestDto>>(
      '/admin/cancellations',
      { params: queryParams }
    );
    return mapPagedCancellations(paged);
  },

  async approveCancellation(requestId: string, adminNote?: string): Promise<CancellationRequest> {
    const numericId = parsePositiveId(requestId, 'cancellation request ID');
    const dto = await apiPost<BackendCancellationRequestDto, { adminNote?: string }>(
      `/admin/cancellations/${numericId}/approve`,
      adminNote?.trim() ? { adminNote: adminNote.trim() } : {}
    );
    return mapCancellationRequestDto(dto);
  },

  async rejectCancellation(requestId: string, adminNote: string): Promise<CancellationRequest> {
    const numericId = parsePositiveId(requestId, 'cancellation request ID');
    const dto = await apiPost<BackendCancellationRequestDto, { adminNote: string }>(
      `/admin/cancellations/${numericId}/reject`,
      { adminNote: adminNote.trim() }
    );
    return mapCancellationRequestDto(dto);
  },

  async initiateRefund(
    orderId: string,
    payload: {
      paymentId?: string;
      cancellationRequestId?: string;
      amount?: number;
      reason?: string;
    } = {}
  ): Promise<OrderRefund> {
    const numericOrderId = parsePositiveId(orderId, 'order ID');
    const dto = await apiPost<
      BackendRefundDto,
      {
        paymentId?: number;
        cancellationRequestId?: number;
        amount?: number;
        reason?: string;
      }
    >(`/admin/orders/${numericOrderId}/refund`, {
      paymentId: payload.paymentId ? parsePositiveId(payload.paymentId, 'payment ID') : undefined,
      cancellationRequestId: payload.cancellationRequestId
        ? parsePositiveId(payload.cancellationRequestId, 'cancellation request ID')
        : undefined,
      amount: payload.amount,
      reason: payload.reason?.trim() || undefined,
    });
    return mapRefundDto(dto);
  },

  // --- Module 7.3: Shipments (Manual Admin Tracking) ---
  async getShipments(): Promise<OrderShipment[]> {
    const dtos = await apiGet<BackendShipmentDto[]>('/admin/shipments');
    return Array.isArray(dtos) ? dtos.map(mapShipmentDto) : [];
  },

  async createShipment(payload: {
    orderId: string;
    carrierName: string;
    trackingNumber: string;
    estimatedDeliveryDate?: string;
    location?: string;
    notes?: string;
  }): Promise<OrderShipment> {
    const dto = await apiPost<
      BackendShipmentDto,
      {
        orderId: number;
        carrierName: string;
        trackingNumber: string;
        estimatedDeliveryDate?: string;
        location?: string;
        notes?: string;
      }
    >('/admin/shipments', {
      orderId: parsePositiveId(payload.orderId, 'order ID'),
      carrierName: payload.carrierName.trim(),
      trackingNumber: payload.trackingNumber.trim(),
      estimatedDeliveryDate: payload.estimatedDeliveryDate || undefined,
      location: payload.location?.trim() || undefined,
      notes: payload.notes?.trim() || undefined,
    });
    return mapShipmentDto(dto);
  },

  async updateShipmentStatus(
    shipmentId: string,
    payload: {
      status: ShipmentStatus;
      carrierName?: string;
      trackingNumber?: string;
      estimatedDeliveryDate?: string;
      location?: string;
      note?: string;
    }
  ): Promise<OrderShipment> {
    const numericId = parsePositiveId(shipmentId, 'shipment ID');
    const dto = await apiPatch<
      BackendShipmentDto,
      {
        status: ShipmentStatus;
        carrierName?: string;
        trackingNumber?: string;
        estimatedDeliveryDate?: string;
        location?: string;
        note?: string;
      }
    >(`/admin/shipments/${numericId}/status`, {
      status: payload.status,
      carrierName: payload.carrierName?.trim() || undefined,
      trackingNumber: payload.trackingNumber?.trim() || undefined,
      estimatedDeliveryDate: payload.estimatedDeliveryDate || undefined,
      location: payload.location?.trim() || undefined,
      note: payload.note?.trim() || undefined,
    });
    return mapShipmentDto(dto);
  },

  // --- Module 7.6: Review Moderation ---
  async getAdminReviews(params: {
    status?: ReviewStatus;
    page?: number;
    pageSize?: number;
  } = {}): Promise<PaginatedResult<ProductReview>> {
    const queryParams: Record<string, string | number> = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
    };
    if (params.status) {
      queryParams.status = params.status;
    }
    const paged = await apiGet<BackendPagedResponse<BackendReviewDto>>('/admin/reviews', {
      params: queryParams,
    });
    return mapPagedReviews(paged);
  },

  async approveReview(reviewId: string): Promise<ProductReview> {
    const numericId = parsePositiveId(reviewId, 'review ID');
    const dto = await apiPatch<BackendReviewDto, undefined>(
      `/admin/reviews/${numericId}/approve`
    );
    return mapReviewDto(dto);
  },

  async rejectReview(reviewId: string, reason: string): Promise<ProductReview> {
    const numericId = parsePositiveId(reviewId, 'review ID');
    const dto = await apiPatch<BackendReviewDto, { reason: string }>(
      `/admin/reviews/${numericId}/reject`,
      { reason: reason.trim() }
    );
    return mapReviewDto(dto);
  },

  async deleteAdminReview(reviewId: string): Promise<void> {
    const numericId = parsePositiveId(reviewId, 'review ID');
    await apiDelete<void>(`/admin/reviews/${numericId}`);
  },
};
