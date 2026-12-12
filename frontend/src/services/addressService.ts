import { AddressType, CustomerAddress } from '../types';
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from './apiClient';
import { BackendAddressDto, mapAddressDto } from './mappers';

export interface SaveAddressPayload {
  recipientName: string;
  phone: string;
  street: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  addressType?: AddressType;
  isDefault?: boolean;
}

export const addressService = {
  async listMyAddresses(): Promise<CustomerAddress[]> {
    const dtos = await apiGet<BackendAddressDto[]>('/addresses');
    return Array.isArray(dtos) ? dtos.map(mapAddressDto) : [];
  },

  async createAddress(payload: SaveAddressPayload): Promise<CustomerAddress> {
    const dto = await apiPost<BackendAddressDto, SaveAddressPayload>('/addresses', {
      ...payload,
      recipientName: payload.recipientName.trim(),
      phone: payload.phone.trim(),
      street: payload.street.trim(),
      addressLine2: payload.addressLine2?.trim() || undefined,
      city: payload.city.trim(),
      state: payload.state.trim(),
      postalCode: payload.postalCode.trim(),
      country: payload.country.trim(),
    });
    return mapAddressDto(dto);
  },

  async updateAddress(addressId: string, payload: SaveAddressPayload): Promise<CustomerAddress> {
    const dto = await apiPut<BackendAddressDto, SaveAddressPayload>(
      `/addresses/${encodeURIComponent(addressId)}`,
      {
        ...payload,
        recipientName: payload.recipientName.trim(),
        phone: payload.phone.trim(),
        street: payload.street.trim(),
        addressLine2: payload.addressLine2?.trim() || undefined,
        city: payload.city.trim(),
        state: payload.state.trim(),
        postalCode: payload.postalCode.trim(),
        country: payload.country.trim(),
      }
    );
    return mapAddressDto(dto);
  },

  async setDefaultAddress(addressId: string): Promise<CustomerAddress> {
    const dto = await apiPatch<BackendAddressDto, undefined>(
      `/addresses/${encodeURIComponent(addressId)}/default`
    );
    return mapAddressDto(dto);
  },

  async deleteAddress(addressId: string): Promise<void> {
    await apiDelete<void>(`/addresses/${encodeURIComponent(addressId)}`);
  },
};
