import { INITIAL_CATEGORIES } from '../data/categories';
import { Category } from '../types';
import { ApiError, apiGet, apiPatch, apiPost, apiPut, IS_MOCK_MODE } from './apiClient';
import { BackendCategoryDto, mapCategoryDto } from './mappers';

export interface CategoryUpsertPayload {
  name: string;
  slug?: string;
  description?: string;
  imageUrl?: string;
  isActive?: boolean;
}

interface BackendCategoryRequestBody {
  name: string;
  slug?: string;
  description?: string;
  imageUrl?: string;
  isActive?: boolean;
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

function toBackendCategoryBody(payload: CategoryUpsertPayload): BackendCategoryRequestBody {
  return {
    name: payload.name.trim(),
    slug: payload.slug?.trim() || undefined,
    description: payload.description?.trim() || undefined,
    imageUrl: payload.imageUrl?.trim() || undefined,
    isActive: payload.isActive,
  };
}

/**
 * Storefront and admin category API service connected to `/api/v1/categories/**`.
 */
export const categoryService = {
  async getCategories(includeInactive = false): Promise<Category[]> {
    if (IS_MOCK_MODE) {
      return includeInactive
        ? INITIAL_CATEGORIES
        : INITIAL_CATEGORIES.filter((c) => c.isActive);
    }

    const categories = await apiGet<BackendCategoryDto[]>('/categories', {
      params: { includeInactive },
    });
    return Array.isArray(categories) ? categories.map(mapCategoryDto) : [];
  },

  async getCategoryById(id: string): Promise<Category> {
    if (IS_MOCK_MODE) {
      const match = INITIAL_CATEGORIES.find((c) => c.id === id);
      if (!match) {
        throw new Error(`Category not found: ${id}`);
      }
      return match;
    }

    const category = await apiGet<BackendCategoryDto>(
      `/categories/${encodeURIComponent(id)}`
    );
    return mapCategoryDto(category);
  },

  async fetchRemoteCategories(): Promise<Category[]> {
    return this.getCategories(false);
  },

  async createCategory(payload: CategoryUpsertPayload): Promise<Category> {
    const body = toBackendCategoryBody(payload);
    const dto = await apiPost<BackendCategoryDto, BackendCategoryRequestBody>(
      '/categories',
      body
    );
    return mapCategoryDto(dto);
  },

  async updateCategory(categoryId: string, payload: CategoryUpsertPayload): Promise<Category> {
    const numericId = parsePositiveId(categoryId, 'category ID');
    const body = toBackendCategoryBody(payload);
    const dto = await apiPut<BackendCategoryDto, BackendCategoryRequestBody>(
      `/categories/${numericId}`,
      body
    );
    return mapCategoryDto(dto);
  },

  async deactivateCategory(categoryId: string): Promise<Category> {
    const numericId = parsePositiveId(categoryId, 'category ID');
    const dto = await apiPatch<BackendCategoryDto>(`/categories/${numericId}/deactivate`);
    return mapCategoryDto(dto);
  },
};
