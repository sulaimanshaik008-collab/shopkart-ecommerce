import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StoreDataContext, StoreDataContextValue } from '../contexts/StoreDataContext';
import { AdminCustomersPage } from '../pages/admin/AdminCustomersPage';
import { adminService } from '../services/adminService';
import { Customer } from '../types';

vi.mock('../services/adminService', () => ({
  adminService: {
    getUsers: vi.fn(),
  },
}));

const sampleCustomers: Customer[] = [
  {
    id: '1',
    name: 'Admin Root',
    email: 'admin@shopkart.example',
    phone: '+91 90000 00001',
    role: 'ADMIN',
    status: 'ACTIVE',
    totalOrders: 0,
    totalSpent: 0,
    joinedAt: '2026-12-01T00:00:00Z',
    address: {
      street: 'MG Road',
      city: 'Bengaluru',
      state: 'KA',
      postalCode: '560001',
      country: 'India',
    },
  },
  {
    id: '2',
    name: 'Aarav Mehta',
    email: 'aarav.mehta@example.com',
    phone: '+91 98765 43210',
    role: 'CUSTOMER',
    status: 'ACTIVE',
    totalOrders: 4,
    totalSpent: 12499,
    joinedAt: '2026-12-02T00:00:00Z',
    address: {
      street: 'Indiranagar 100ft Rd',
      city: 'Bengaluru',
      state: 'KA',
      postalCode: '560038',
      country: 'India',
    },
  },
  {
    id: '3',
    name: 'Neha Sharma',
    email: 'neha.sharma@example.com',
    phone: '+91 98111 22233',
    role: 'CUSTOMER',
    status: 'SUSPENDED',
    totalOrders: 1,
    totalSpent: 1499,
    joinedAt: '2026-12-04T00:00:00Z',
    address: {
      street: 'Bandra West',
      city: 'Mumbai',
      state: 'MH',
      postalCode: '400050',
      country: 'India',
    },
  },
];

const mockStoreContext: StoreDataContextValue = {
  products: [],
  categories: [],
  categoriesLoading: false,
  categoriesError: null,
  productsLoading: false,
  productsError: null,
  reloadCatalog: vi.fn(),
  orders: [],
  customers: [],
  addProduct: vi.fn(),
  updateProduct: vi.fn(),
  deleteProduct: vi.fn(),
  updateProductStock: vi.fn(),
  addCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  updateOrderStatus: vi.fn(),
  placeDemoOrder: vi.fn(),
};

describe('AdminCustomersPage directory filtering and detail modal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('excludes admin users, filters by search and status, and opens customer details', async () => {
    vi.mocked(adminService.getUsers).mockResolvedValue(sampleCustomers);

    render(
      <StoreDataContext.Provider value={mockStoreContext}>
        <AdminCustomersPage />
      </StoreDataContext.Provider>
    );

    expect(await screen.findByText('Aarav Mehta')).toBeInTheDocument();
    expect(screen.getByText('Neha Sharma')).toBeInTheDocument();
    expect(screen.queryByText('Admin Root')).not.toBeInTheDocument();
    expect(screen.getByText('2 registered customer accounts')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter by customer status'), {
      target: { value: 'SUSPENDED' },
    });
    expect(screen.queryByText('Aarav Mehta')).not.toBeInTheDocument();
    expect(screen.getByText('Neha Sharma')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter by customer status'), {
      target: { value: 'ALL' },
    });
    fireEvent.change(screen.getByPlaceholderText('Search by name, email, or city...'), {
      target: { value: 'Bengaluru' },
    });
    expect(screen.getByText('Aarav Mehta')).toBeInTheDocument();
    expect(screen.queryByText('Neha Sharma')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /view/i }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('Customer ID: #2')).toBeInTheDocument();
    expect(screen.getByText('Indiranagar 100ft Rd, Bengaluru, KA 560038, India')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('displays error banner and reloads customers when Retry is clicked', async () => {
    vi.mocked(adminService.getUsers)
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce(sampleCustomers);

    render(
      <StoreDataContext.Provider value={mockStoreContext}>
        <AdminCustomersPage />
      </StoreDataContext.Provider>
    );

    expect(await screen.findByText('Network unavailable')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Aarav Mehta')).toBeInTheDocument();
  });
});
