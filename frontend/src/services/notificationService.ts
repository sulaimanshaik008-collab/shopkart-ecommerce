import { EmailNotification } from '../types';
import { apiGet, IS_MOCK_MODE } from './apiClient';
import { BackendEmailNotificationDto, mapEmailNotificationDto } from './mappers';

export const notificationService = {
  async getMyNotifications(): Promise<EmailNotification[]> {
    if (IS_MOCK_MODE) return [];
    const dtos = await apiGet<BackendEmailNotificationDto[]>('/notifications/my');
    return Array.isArray(dtos) ? dtos.map(mapEmailNotificationDto) : [];
  },

  async getOrderNotifications(orderId: string): Promise<EmailNotification[]> {
    if (IS_MOCK_MODE) return [];
    const dtos = await apiGet<BackendEmailNotificationDto[]>(
      `/notifications/order/${encodeURIComponent(orderId)}`
    );
    return Array.isArray(dtos) ? dtos.map(mapEmailNotificationDto) : [];
  },
};
