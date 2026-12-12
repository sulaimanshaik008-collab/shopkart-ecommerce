import { CustomerAddress, Order, PaymentMethod } from '../types';
import { ApiError, apiGet, apiPost } from './apiClient';
import {
  BackendAddressDto,
  BackendOrderDto,
  mapAddressDto,
  mapOrderDto,
} from './mappers';

export interface ShippingAddressPayload {
  recipientName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface CreateOrderPayload {
  shippingAddressId?: string | null;
  shippingAddress: ShippingAddressPayload;
  paymentMethod: PaymentMethod;
  useCartItems?: boolean;
  gatewayCheckout?: boolean;
}

interface BackendCreateOrderRequest {
  shippingAddressId?: number | null;
  shippingAddress: ShippingAddressPayload;
  paymentMethod: string;
  useCartItems: boolean;
  gatewayCheckout: boolean;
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

let inFlightCheckoutPromise: Promise<Order> | null = null;

/**
 * Authenticated checkout and address lookup service connected to:
 * - `GET /api/v1/users/{id}/addresses`
 * - `POST /api/v1/orders`
 */
export const checkoutService = {
  async getSavedAddresses(userId: string): Promise<CustomerAddress[]> {
    const numericUserId = parsePositiveId(userId, 'user ID');
    const dtos = await apiGet<BackendAddressDto[]>(`/users/${numericUserId}/addresses`);
    return Array.isArray(dtos) ? dtos.map(mapAddressDto) : [];
  },

  async placeOrder(payload: CreateOrderPayload): Promise<Order> {
    if (inFlightCheckoutPromise) {
      throw new ApiError({
        status: 409,
        message: 'Your order is already being submitted. Please wait.',
      });
    }

    const requestBody: BackendCreateOrderRequest = {
      shippingAddressId: payload.shippingAddressId
        ? parsePositiveId(payload.shippingAddressId, 'shipping address ID')
        : null,
      shippingAddress: {
        recipientName: payload.shippingAddress.recipientName.trim(),
        phone: payload.shippingAddress.phone.trim(),
        street: payload.shippingAddress.street.trim(),
        city: payload.shippingAddress.city.trim(),
        state: payload.shippingAddress.state.trim(),
        postalCode: payload.shippingAddress.postalCode.trim(),
        country: payload.shippingAddress.country.trim(),
      },
      paymentMethod: payload.paymentMethod,
      useCartItems: payload.useCartItems ?? true,
      gatewayCheckout: payload.gatewayCheckout ?? false,
    };

    const request = apiPost<BackendOrderDto, BackendCreateOrderRequest>(
      '/orders',
      requestBody
    )
      .then(mapOrderDto)
      .finally(() => {
        inFlightCheckoutPromise = null;
      });

    inFlightCheckoutPromise = request;
    return request;
  },
};
