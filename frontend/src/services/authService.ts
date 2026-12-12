import { AuthUser } from '../types';
import { apiGet, apiPost, IS_MOCK_MODE } from './apiClient';
import {
  BackendAuthResponse,
  BackendUserDto,
  mapAuthResponse,
  mapUserDtoToAuthUser,
  MappedAuthSession,
} from './mappers';
import { clearAuthToken, setAuthToken } from './tokenStorage';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

/**
 * Authentication service wired to Spring Boot `/api/v1/auth/**` endpoints.
 * Falls back to local demo responses only when `VITE_USE_MOCK_DATA` is not `'false'`.
 */
export const authService = {
  async login(email: string, password: string): Promise<MappedAuthSession> {
    if (IS_MOCK_MODE) {
      const displayName = email
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());

      return {
        token: '',
        tokenType: 'Bearer',
        expiresInMs: 0,
        user: {
          id: 'cust-001',
          name: displayName || 'Aarav Mehta',
          email: email.trim(),
          role: 'CUSTOMER',
          phone: '+1 (415) 555-0142',
        },
      };
    }

    const payload: LoginPayload = {
      email: email.trim(),
      password,
    };
    const response = await apiPost<BackendAuthResponse, LoginPayload>('/auth/login', payload);
    const session = mapAuthResponse(response);
    if (session.token) {
      setAuthToken(session.token);
    }
    return session;
  },

  async register(registrationData: RegisterPayload): Promise<MappedAuthSession> {
    if (IS_MOCK_MODE) {
      return {
        token: '',
        tokenType: 'Bearer',
        expiresInMs: 0,
        user: {
          id: `cust-${Date.now()}`,
          name: registrationData.fullName.trim(),
          email: registrationData.email.trim(),
          role: 'CUSTOMER',
          phone: registrationData.phone?.trim() || undefined,
        },
      };
    }

    const payload: RegisterPayload = {
      fullName: registrationData.fullName.trim(),
      email: registrationData.email.trim(),
      password: registrationData.password,
      phone: registrationData.phone?.trim() ? registrationData.phone.trim() : undefined,
    };
    const response = await apiPost<BackendAuthResponse, RegisterPayload>('/auth/register', payload);
    const session = mapAuthResponse(response);
    if (session.token) {
      setAuthToken(session.token);
    }
    return session;
  },

  async getCurrentUser(): Promise<AuthUser> {
    const userDto = await apiGet<BackendUserDto>('/auth/me');
    return mapUserDtoToAuthUser(userDto);
  },

  logout(): void {
    clearAuthToken();
  },
};
