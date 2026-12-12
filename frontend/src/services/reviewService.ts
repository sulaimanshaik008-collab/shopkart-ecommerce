import { ProductReview } from '../types';
import { apiDelete, apiGet, apiPost, apiPut, IS_MOCK_MODE } from './apiClient';
import { BackendReviewDto, mapReviewDto } from './mappers';

export interface SubmitReviewPayload {
  rating: number;
  title?: string;
  comment?: string;
}

export const reviewService = {
  async getProductReviews(productId: string): Promise<ProductReview[]> {
    if (IS_MOCK_MODE) {
      return [];
    }
    const reviews = await apiGet<BackendReviewDto[]>(
      `/products/${encodeURIComponent(productId)}/reviews`
    );
    return Array.isArray(reviews) ? reviews.map(mapReviewDto) : [];
  },

  async getMyReviews(): Promise<ProductReview[]> {
    if (IS_MOCK_MODE) {
      return [];
    }
    const reviews = await apiGet<BackendReviewDto[]>('/reviews/my');
    return Array.isArray(reviews) ? reviews.map(mapReviewDto) : [];
  },

  async createReview(
    productId: string,
    payload: SubmitReviewPayload
  ): Promise<ProductReview> {
    const dto = await apiPost<BackendReviewDto, SubmitReviewPayload>(
      `/products/${encodeURIComponent(productId)}/reviews`,
      {
        rating: payload.rating,
        title: payload.title?.trim() || undefined,
        comment: payload.comment?.trim() || undefined,
      }
    );
    return mapReviewDto(dto);
  },

  async updateReview(
    reviewId: string,
    payload: SubmitReviewPayload
  ): Promise<ProductReview> {
    const dto = await apiPut<BackendReviewDto, SubmitReviewPayload>(
      `/reviews/${encodeURIComponent(reviewId)}`,
      {
        rating: payload.rating,
        title: payload.title?.trim() || undefined,
        comment: payload.comment?.trim() || undefined,
      }
    );
    return mapReviewDto(dto);
  },

  async deleteReview(reviewId: string): Promise<void> {
    await apiDelete<void>(`/reviews/${encodeURIComponent(reviewId)}`);
  },
};
