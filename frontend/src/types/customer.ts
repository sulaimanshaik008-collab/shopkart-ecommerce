export type CustomerStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export type AddressType = 'HOME' | 'WORK' | 'OTHER';

export interface CustomerAddress {
  id?: string;
  recipientName?: string;
  phone?: string;
  street: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  addressType?: AddressType;
  isDefault?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  role?: 'CUSTOMER' | 'ADMIN';
  avatarUrl?: string;
  status: CustomerStatus;
  totalOrders: number;
  totalSpent: number;
  joinedAt: string;
  lastOrderAt?: string;
  address: CustomerAddress;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'CUSTOMER' | 'ADMIN';
  phone?: string;
  avatarUrl?: string;
  status?: CustomerStatus;
  totalOrders?: number;
  totalSpent?: number;
  createdAt?: string;
  defaultAddress?: CustomerAddress;
  addresses?: CustomerAddress[];
}
