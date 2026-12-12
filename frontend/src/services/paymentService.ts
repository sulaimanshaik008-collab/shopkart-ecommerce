import {
  GatewayOrderSession,
  OrderPayment,
  PaymentMethod,
  PaymentTransaction,
} from '../types';
import { apiGet, apiPost } from './apiClient';
import {
  BackendGatewayOrderResponse,
  BackendPaymentDto,
  BackendPaymentTransactionDto,
  mapGatewayOrderResponse,
  mapPaymentDto,
  mapPaymentTransactionDto,
} from './mappers';

export interface VerifyGatewayPaymentPayload {
  orderId: string;
  paymentId?: string;
  gatewayOrderId: string;
  gatewayPaymentId: string;
  gatewaySignature: string;
}

export const paymentService = {
  async createGatewayOrder(
    orderId: string,
    paymentMethod: PaymentMethod
  ): Promise<GatewayOrderSession> {
    const dto = await apiPost<
      BackendGatewayOrderResponse,
      { orderId: number; paymentMethod: string }
    >('/payments/gateway/order', {
      orderId: Number(orderId),
      paymentMethod,
    });
    return mapGatewayOrderResponse(dto);
  },

  async retryGatewayPayment(
    orderId: string,
    paymentMethod?: PaymentMethod
  ): Promise<GatewayOrderSession> {
    const dto = await apiPost<
      BackendGatewayOrderResponse,
      { orderId: number; paymentMethod?: string }
    >('/payments/gateway/retry', {
      orderId: Number(orderId),
      paymentMethod,
    });
    return mapGatewayOrderResponse(dto);
  },

  async verifyGatewayPayment(payload: VerifyGatewayPaymentPayload): Promise<OrderPayment> {
    const dto = await apiPost<
      BackendPaymentDto,
      {
        orderId: number;
        paymentId?: number;
        gatewayOrderId: string;
        gatewayPaymentId: string;
        gatewaySignature: string;
      }
    >('/payments/gateway/verify', {
      orderId: Number(payload.orderId),
      paymentId: payload.paymentId ? Number(payload.paymentId) : undefined,
      gatewayOrderId: payload.gatewayOrderId,
      gatewayPaymentId: payload.gatewayPaymentId,
      gatewaySignature: payload.gatewaySignature,
    });
    return mapPaymentDto(dto);
  },

  async completeSandboxPayment(
    orderId: string,
    paymentId?: string,
    gatewayOrderId?: string
  ): Promise<OrderPayment> {
    const dto = await apiPost<
      BackendPaymentDto,
      { orderId: number; paymentId?: number; gatewayOrderId?: string }
    >('/payments/gateway/sandbox-complete', {
      orderId: Number(orderId),
      paymentId: paymentId ? Number(paymentId) : undefined,
      gatewayOrderId,
    });
    return mapPaymentDto(dto);
  },

  async recordPaymentFailure(
    orderId: string,
    reason: string,
    paymentId?: string,
    gatewayOrderId?: string
  ): Promise<OrderPayment> {
    const dto = await apiPost<
      BackendPaymentDto,
      { orderId: number; paymentId?: number; gatewayOrderId?: string; reason: string }
    >('/payments/gateway/fail', {
      orderId: Number(orderId),
      paymentId: paymentId ? Number(paymentId) : undefined,
      gatewayOrderId,
      reason,
    });
    return mapPaymentDto(dto);
  },

  async getOrderTransactions(orderId: string): Promise<PaymentTransaction[]> {
    const dtos = await apiGet<BackendPaymentTransactionDto[]>(
      `/payments/order/${encodeURIComponent(orderId)}/transactions`
    );
    return Array.isArray(dtos) ? dtos.map(mapPaymentTransactionDto) : [];
  },
};
