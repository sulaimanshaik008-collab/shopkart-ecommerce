import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { StoreDataContext, StoreDataContextValue } from '../contexts/StoreDataContext';
import { CartContext, CartContextValue } from '../contexts/CartContext';
import { WishlistContext, WishlistContextValue } from '../contexts/WishlistContext';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { WishlistPage } from '../pages/customer/WishlistPage';
import { adminService } from '../services/adminService';
import { categoryService } from '../services/categoryService';
import { productService } from '../services/productService';
import { Category, Customer, Order, Product } from '../types';

vi.mock('../services/adminService', () => ({
  adminService: {
    getUsers: vi.fn(),
    getAllOrdersUpToLimit: vi.fn(),
    getLowStockInventory: vi.fn(),
  },
}));

vi.mock('../services/categoryService', () => ({
  categoryService: {
    getCategories: vi.fn(),
  },
}));

vi.mock('../services/productService', () => ({
  productService: {
    getProducts: vi.fn(),
  },
}));

const baseStoreValue: StoreDataContextValue = {
  products: [],
  categories: [],
  categoriesLoading: false,
  categoriesError: null,
  productsLoading: false,
  productsError: null,
  reloadCatalog: vi.fn(),
  customers: [],
  orders: [],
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

const baseCartValue: CartContextValue = {
  items: [],
  summary: {
    subtotal: 0,
    shippingFee: 0,
    taxAmount: 0,
    total: 0,
    itemCount: 0,
    freeShippingRemaining: 999,
    currency: 'INR',
  },
  isLoading: false,
  isMutating: false,
  mutatingProductId: null,
  error: null,
  syncError: null,
  addToCart: vi.fn().mockResolvedValue(true),
  updateQuantity: vi.fn().mockResolvedValue(true),
  removeFromCart: vi.fn().mockResolvedValue(true),
  clearCart: vi.fn().mockResolvedValue(true),
  isInCart: () => false,
  refreshCart: vi.fn(),
  retrySync: vi.fn(),
  clearError: vi.fn(),
};

const sampleCategories: Category[] = [
  { id: '1', name: 'Electronics', slug: 'electronics', description: '', image: '', productCount: 5, isActive: true },
  { id: '2', name: 'Home', slug: 'home', description: '', image: '', productCount: 3, isActive: false },
];

const sampleUsers: Customer[] = [
  {
    id: '1',
    name: 'Admin',
    email: 'admin@shopkart.example',
    phone: '',
    role: 'ADMIN',
    status: 'ACTIVE',
    totalOrders: 0,
    totalSpent: 0,
    joinedAt: '2026-12-01T00:00:00Z',
    address: { street: '', city: '', state: '', postalCode: '', country: '' },
  },
  {
    id: '2',
    name: 'Aarav Mehta',
    email: 'aarav@example.com',
    phone: '',
    role: 'CUSTOMER',
    status: 'ACTIVE',
    totalOrders: 2,
    totalSpent: 4999,
    joinedAt: '2026-12-02T00:00:00Z',
    address: { street: '', city: '', state: '', postalCode: '', country: '' },
  },
];

const sampleOrders: Order[] = [
  {
    id: '101',
    orderNumber: 'ORD-2026-101',
    customerId: '2',
    customerName: 'Aarav Mehta',
    customerEmail: 'aarav@example.com',
    items: [],
    subtotal: 2000,
    shippingFee: 0,
    taxAmount: 360,
    totalAmount: 2360,
    status: 'DELIVERED',
    paymentMethod: 'CARD_DEMO',
    shippingAddress: { street: '', city: '', state: '', postalCode: '', country: '' },
    createdAt: '2026-12-10T10:00:00Z',
    updatedAt: '2026-12-12T10:00:00Z',
  },
  {
    id: '102',
    orderNumber: 'ORD-2026-102',
    customerId: '2',
    customerName: 'Aarav Mehta',
    customerEmail: 'aarav@example.com',
    items: [],
    subtotal: 1000,
    shippingFee: 0,
    taxAmount: 180,
    totalAmount: 1180,
    status: 'CANCELLED',
    paymentMethod: 'CARD_DEMO',
    shippingAddress: { street: '', city: '', state: '', postalCode: '', country: '' },
    createdAt: '2026-12-11T10:00:00Z',
    updatedAt: '2026-12-11T12:00:00Z',
  },
];

describe('AdminDashboardPage metrics and partial resilience', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('aggregates live KPIs excluding admins and cancelled orders, and retries failed widgets', async () => {
    vi.mocked(productService.getProducts).mockResolvedValue({
      items: [],
      totalItems: 18,
      currentPage: 1,
      totalPages: 1,
      pageSize: 1,
    });
    vi.mocked(categoryService.getCategories).mockResolvedValue(sampleCategories);
    vi.mocked(adminService.getUsers).mockResolvedValue(sampleUsers);
    vi.mocked(adminService.getAllOrdersUpToLimit).mockResolvedValue({
      orders: sampleOrders,
      totalOrders: 2,
      isComplete: true,
    });
    vi.mocked(adminService.getLowStockInventory)
      .mockRejectedValueOnce(new Error('Inventory service timeout'))
      .mockResolvedValueOnce([
        {
          id: '1',
          productId: '5',
          sku: 'SK-LOW-5',
          productName: 'USB-C Hub',
          quantityOnHand: 0,
          reservedQuantity: 0,
          lowStockThreshold: 5,
          stockStatus: 'OUT_OF_STOCK',
          updatedAt: '2026-12-20T00:00:00Z',
        },
      ]);

    render(
      <MemoryRouter>
        <StoreDataContext.Provider value={baseStoreValue}>
          <AdminDashboardPage />
        </StoreDataContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Some dashboard metrics could not be loaded:')).toBeInTheDocument();
    expect(screen.getByText('Inventory alerts: Inventory service timeout')).toBeInTheDocument();
    expect(screen.getByText('18')).toBeInTheDocument();
    expect(screen.getByText('ORD-2026-101')).toBeInTheDocument();
    expect(screen.getAllByText('₹2,360.00')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByText('USB-C Hub')).toBeInTheDocument();
    });
    expect(screen.queryByText('Some dashboard metrics could not be loaded:')).not.toBeInTheDocument();
  });
});

describe('WishlistPage states and sync recovery', () => {
  it('renders empty state, saved items, and triggers retrySync from the warning banner', () => {
    const retrySync = vi.fn().mockResolvedValue(undefined);
    const savedProduct: Product = {
      id: '7',
      sku: 'SK-WL-7',
      name: 'Studio Lamp',
      slug: 'studio-lamp',
      categoryId: '1',
      categoryName: 'Home',
      brand: 'Luma',
      shortDescription: 'Warm LED desk lamp',
      description: 'Dimmable aluminum lamp',
      price: 2499,
      rating: 4.8,
      reviewCount: 12,
      stock: 9,
      lowStockThreshold: 3,
      images: [],
      specifications: [],
      createdAt: '2026-12-01T00:00:00Z',
    };

    const populatedWishlist: WishlistContextValue = {
      wishlistIds: ['7'],
      wishlistProducts: [savedProduct],
      isLoading: false,
      mutatingProductId: null,
      error: null,
      syncError: 'Could not sync 1 wishlist item',
      toggleWishlist: vi.fn(),
      removeFromWishlist: vi.fn(),
      isWishlisted: (id) => id === '7',
      retrySync,
      clearError: vi.fn(),
    };

    const { rerender } = render(
      <MemoryRouter>
        <CartContext.Provider value={baseCartValue}>
          <WishlistContext.Provider value={populatedWishlist}>
            <WishlistPage />
          </WishlistContext.Provider>
        </CartContext.Provider>
      </MemoryRouter>
    );

    expect(screen.getByText('Studio Lamp')).toBeInTheDocument();
    expect(screen.getByText('1 saved item')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry Sync' }));
    expect(retrySync).toHaveBeenCalledTimes(1);

    rerender(
      <MemoryRouter>
        <CartContext.Provider value={baseCartValue}>
          <WishlistContext.Provider
            value={{ ...populatedWishlist, wishlistIds: [], wishlistProducts: [], syncError: null }}
          >
            <WishlistPage />
          </WishlistContext.Provider>
        </CartContext.Provider>
      </MemoryRouter>
    );
    expect(screen.getByText('Your wishlist is empty')).toBeInTheDocument();
  });
});
