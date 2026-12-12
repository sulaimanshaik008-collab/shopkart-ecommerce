import { Product } from '../types';
import { ApiError, apiDelete, apiGet, apiPost } from './apiClient';
import {
  BackendWishlistDto,
  mapWishlistItemToProduct,
  mapWishlistProductIds,
} from './mappers';

export interface MappedWishlist {
  wishlistId: string;
  userId: string;
  productIds: string[];
  items: Product[];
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

function mapWishlist(dto: BackendWishlistDto): MappedWishlist {
  return {
    wishlistId: String(dto.wishlistId),
    userId: String(dto.userId),
    productIds: mapWishlistProductIds(dto),
    items: Array.isArray(dto.items) ? dto.items.map(mapWishlistItemToProduct) : [],
  };
}

/**
 * Authenticated wishlist API service connected to `/api/v1/wishlist/**`.
 */
export const wishlistService = {
  async getWishlist(): Promise<MappedWishlist> {
    const dto = await apiGet<BackendWishlistDto>('/wishlist');
    return mapWishlist(dto);
  },

  async addProduct(productId: string): Promise<MappedWishlist> {
    const numericId = parsePositiveId(productId, 'product ID');
    const dto = await apiPost<BackendWishlistDto>(`/wishlist/items/${numericId}`);
    return mapWishlist(dto);
  },

  async removeProduct(productId: string): Promise<MappedWishlist> {
    const numericId = parsePositiveId(productId, 'product ID');
    const dto = await apiDelete<BackendWishlistDto>(`/wishlist/items/${numericId}`);
    return mapWishlist(dto);
  },
};
