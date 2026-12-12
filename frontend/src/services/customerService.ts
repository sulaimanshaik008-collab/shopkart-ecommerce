import { AuthUser, Customer } from '../types';
import { ApiError, apiClient, apiGet, apiPut, IS_MOCK_MODE } from './apiClient';
import { BackendUserDto, mapUserDtoToAuthUser } from './mappers';

export interface UpdateProfilePayload {
  fullName: string;
  phone?: string | null;
  avatarUrl?: string | null;
}

interface BackendUpdateProfileRequest {
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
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
 * Customer profile and directory service connected to `/api/v1/users/**`.
 */
export const customerService = {
  async getMyProfile(userId: string): Promise<AuthUser> {
    const numericId = parsePositiveId(userId, 'user ID');
    const dto = await apiGet<BackendUserDto>(`/users/${numericId}`);
    return mapUserDtoToAuthUser(dto);
  },

  async updateMyProfile(
    userId: string,
    payload: UpdateProfilePayload
  ): Promise<AuthUser> {
    const numericId = parsePositiveId(userId, 'user ID');
    const requestBody: BackendUpdateProfileRequest = {
      fullName: payload.fullName.trim(),
      phone: payload.phone && payload.phone.trim() ? payload.phone.trim() : null,
      avatarUrl:
        payload.avatarUrl && payload.avatarUrl.trim() ? payload.avatarUrl.trim() : null,
    };
    const dto = await apiPut<BackendUserDto, BackendUpdateProfileRequest>(
      `/users/${numericId}/profile`,
      requestBody
    );
    return mapUserDtoToAuthUser(dto);
  },

  async fetchRemoteCustomers(): Promise<Customer[]> {
    if (IS_MOCK_MODE) {
      throw new Error('Mock mode active: use local StoreDataContext state.');
    }
    const response = await apiClient.get<Customer[]>('/customers');
    return response.data;
  },
};
