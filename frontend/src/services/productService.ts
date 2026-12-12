import { INITIAL_PRODUCTS } from '../data/products';
import { PaginatedResult, Product, ProductFilterParams, ProductSpecification } from '../types';
import { ApiError, apiGet, apiPatch, apiPost, apiPut, IS_MOCK_MODE } from './apiClient';
import {
  BackendPagedResponse,
  BackendProductDto,
  mapPagedProducts,
  mapProductDto,
} from './mappers';

export interface ProductUpsertPayload {
  categoryId: string;
  sku: string;
  name: string;
  slug?: string;
  brand: string;
  shortDescription: string;
  description: string;
  price: number;
  originalPrice?: number;
  stock?: number;
  lowStockThreshold?: number;
  images?: string[];
  specifications?: ProductSpecification[];
  isFeatured?: boolean;
  isTrending?: boolean;
  isActive?: boolean;
}

interface BackendProductRequestBody {
  categoryId: number;
  sku: string;
  name: string;
  slug?: string;
  brand: string;
  shortDescription: string;
  description: string;
  price: number;
  originalPrice?: number | null;
  stock?: number;
  lowStockThreshold?: number;
  images?: string[];
  specifications?: ProductSpecification[];
  isFeatured?: boolean;
  isTrending?: boolean;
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

function toBackendProductBody(payload: ProductUpsertPayload): BackendProductRequestBody {
  return {
    categoryId: parsePositiveId(payload.categoryId, 'category ID'),
    sku: payload.sku.trim(),
    name: payload.name.trim(),
    slug: payload.slug?.trim() || undefined,
    brand: payload.brand.trim(),
    shortDescription: payload.shortDescription.trim(),
    description: payload.description.trim(),
    price: payload.price,
    originalPrice:
      typeof payload.originalPrice === 'number' && payload.originalPrice > 0
        ? payload.originalPrice
        : null,
    stock: payload.stock,
    lowStockThreshold: payload.lowStockThreshold,
    images: payload.images,
    specifications: payload.specifications,
    isFeatured: payload.isFeatured,
    isTrending: payload.isTrending,
    isActive: payload.isActive,
  };
}

/**
 * Public product catalog service connected to `/api/v1/products/**`.
 * Falls back to local mock filtering only when `VITE_USE_MOCK_DATA` is not `'false'`.
 */
export const productService = {
  filterProducts(
    products: Product[],
    params: ProductFilterParams
  ): PaginatedResult<Product> {
    const {
      search = '',
      categoryId = 'all',
      minPrice,
      maxPrice,
      inStockOnly = false,
      sortBy = 'featured',
      page = 1,
      pageSize = 8,
    } = params;

    const normalizedSearch = search.trim().toLowerCase();

    const filtered = products.filter((product) => {
      if (categoryId && categoryId !== 'all' && product.categoryId !== categoryId) {
        return false;
      }
      if (inStockOnly && product.stock <= 0) {
        return false;
      }
      if (typeof minPrice === 'number' && !Number.isNaN(minPrice) && product.price < minPrice) {
        return false;
      }
      if (typeof maxPrice === 'number' && !Number.isNaN(maxPrice) && product.price > maxPrice) {
        return false;
      }
      if (normalizedSearch) {
        const matches =
          product.name.toLowerCase().includes(normalizedSearch) ||
          product.brand.toLowerCase().includes(normalizedSearch) ||
          product.categoryName.toLowerCase().includes(normalizedSearch) ||
          product.shortDescription.toLowerCase().includes(normalizedSearch) ||
          product.sku.toLowerCase().includes(normalizedSearch);
        if (!matches) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'price-asc':
          return a.price - b.price;
        case 'price-desc':
          return b.price - a.price;
        case 'newest':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'featured':
        default:
          return Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
      }
    });

    const totalItems = sorted.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const startIndex = (safePage - 1) * pageSize;

    return {
      items: sorted.slice(startIndex, startIndex + pageSize),
      totalItems,
      currentPage: safePage,
      totalPages,
      pageSize,
    };
  },

  async getProducts(params: ProductFilterParams = {}): Promise<PaginatedResult<Product>> {
    if (IS_MOCK_MODE) {
      return this.filterProducts(INITIAL_PRODUCTS, params);
    }

    const queryParams: Record<string, string | number | boolean> = {
      sortBy: params.sortBy || 'featured',
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 8,
      inStockOnly: Boolean(params.inStockOnly),
    };

    if (params.search && params.search.trim()) {
      queryParams.search = params.search.trim();
    }
    if (params.categoryId && params.categoryId !== 'all') {
      const numericCat = Number(params.categoryId);
      if (Number.isInteger(numericCat) && numericCat > 0) {
        queryParams.categoryId = numericCat;
      }
    }
    if (typeof params.minPrice === 'number' && !Number.isNaN(params.minPrice)) {
      queryParams.minPrice = params.minPrice;
    }
    if (typeof params.maxPrice === 'number' && !Number.isNaN(params.maxPrice)) {
      queryParams.maxPrice = params.maxPrice;
    }

    const paged = await apiGet<BackendPagedResponse<BackendProductDto>>('/products', {
      params: queryParams,
    });
    return mapPagedProducts(paged);
  },

  async getFeaturedProducts(): Promise<Product[]> {
    if (IS_MOCK_MODE) {
      return INITIAL_PRODUCTS.filter((p) => p.isFeatured);
    }
    const items = await apiGet<BackendProductDto[]>('/products/featured');
    return Array.isArray(items) ? items.map(mapProductDto) : [];
  },

  async getTrendingProducts(): Promise<Product[]> {
    if (IS_MOCK_MODE) {
      return INITIAL_PRODUCTS.filter((p) => p.isTrending);
    }
    const items = await apiGet<BackendProductDto[]>('/products/trending');
    return Array.isArray(items) ? items.map(mapProductDto) : [];
  },

  async getProductById(id: string): Promise<Product> {
    if (IS_MOCK_MODE) {
      const found = INITIAL_PRODUCTS.find((p) => p.id === id);
      if (!found) {
        throw new Error(`Product not found: ${id}`);
      }
      return found;
    }
    const dto = await apiGet<BackendProductDto>(`/products/${encodeURIComponent(id)}`);
    return mapProductDto(dto);
  },

  async fetchRemoteProducts(): Promise<Product[]> {
    const paged = await this.getProducts({ page: 1, pageSize: 50 });
    return paged.items;
  },

  async createProduct(payload: ProductUpsertPayload): Promise<Product> {
    const body = toBackendProductBody(payload);
    const dto = await apiPost<BackendProductDto, BackendProductRequestBody>('/products', body);
    return mapProductDto(dto);
  },

  async updateProduct(productId: string, payload: ProductUpsertPayload): Promise<Product> {
    const numericId = parsePositiveId(productId, 'product ID');
    const body = toBackendProductBody(payload);
    const dto = await apiPut<BackendProductDto, BackendProductRequestBody>(
      `/products/${numericId}`,
      body
    );
    return mapProductDto(dto);
  },

  async deactivateProduct(productId: string): Promise<Product> {
    const numericId = parsePositiveId(productId, 'product ID');
    const dto = await apiPatch<BackendProductDto>(`/products/${numericId}/deactivate`);
    return mapProductDto(dto);
  },
};
