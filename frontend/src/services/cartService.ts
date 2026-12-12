import { ApiError, apiDelete, apiGet, apiPost, apiPut } from './apiClient';
import { BackendCartDto, mapCartDto, MappedCart } from './mappers';

export interface AddToCartRequest {
  productId: number;
  quantity: number;
}

export interface UpdateCartQuantityRequest {
  quantity: number;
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

function validateQuantity(quantity: number): number {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new ApiError({
      status: 400,
      message: 'Quantity must be at least 1.',
    });
  }
  return quantity;
}

/**
 * Authenticated shopping cart API service connected to `/api/v1/cart/**`.
 * Uses backend-authoritative PricingCalculator totals returned in CartDto.
 */
export const cartService = {
  async getCart(): Promise<MappedCart> {
    const dto = await apiGet<BackendCartDto>('/cart');
    return mapCartDto(dto);
  },

  async addItem(productId: string, quantity = 1): Promise<MappedCart> {
    const payload: AddToCartRequest = {
      productId: parsePositiveId(productId, 'product ID'),
      quantity: validateQuantity(quantity),
    };
    const dto = await apiPost<BackendCartDto, AddToCartRequest>('/cart/items', payload);
    return mapCartDto(dto);
  },

  async updateItemQuantity(productId: string, quantity: number): Promise<MappedCart> {
    const numericId = parsePositiveId(productId, 'product ID');
    const payload: UpdateCartQuantityRequest = {
      quantity: validateQuantity(quantity),
    };
    const dto = await apiPut<BackendCartDto, UpdateCartQuantityRequest>(
      `/cart/items/${numericId}`,
      payload
    );
    return mapCartDto(dto);
  },

  async removeItem(productId: string): Promise<MappedCart> {
    const numericId = parsePositiveId(productId, 'product ID');
    const dto = await apiDelete<BackendCartDto>(`/cart/items/${numericId}`);
    return mapCartDto(dto);
  },
};
