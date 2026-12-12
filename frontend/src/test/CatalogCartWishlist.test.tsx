import '@testing-library/jest-dom/vitest';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext, AuthContextValue } from '../contexts/AuthContext';
import { CartProvider } from '../contexts/CartContext';
import { WishlistProvider } from '../contexts/WishlistContext';
import { StoreDataContext, StoreDataContextValue } from '../contexts/StoreDataContext';
import { useCart } from '../hooks/useCart';
import { useWishlist } from '../hooks/useWishlist';
import { ProductsPage } from '../pages/customer/ProductsPage';
import { productService } from '../services/productService';
import { INITIAL_PRODUCTS } from '../data/products';
import { INITIAL_CATEGORIES } from '../data/categories';
import { Product } from '../types';

const TEST_PRODUCTS: Product[] = [
  {
    id: '101',
    sku: 'SK-T-101',
    name: 'Keyboard Pro',
    slug: 'keyboard-pro',
    categoryId: '1',
    categoryName: 'Electronics',
    brand: 'KeyCraft',
    shortDescription: 'Tactile keyboard',
    description: 'Mechanical keyboard',
    price: 500,
    rating: 4.8,
    reviewCount: 5,
    stock: 3,
    lowStockThreshold: 2,
    images: [],
    specifications: [],
    createdAt: '2026-12-01T00:00:00Z',
  },
  {
    id: '102',
    sku: 'SK-T-102',
    name: 'Leather Duffel',
    slug: 'leather-duffel',
    categoryId: '2',
    categoryName: 'Accessories',
    brand: 'Nomad',
    shortDescription: 'Travel duffel',
    description: 'Duffel bag',
    price: 600,
    rating: 4.9,
    reviewCount: 8,
    stock: 5,
    lowStockThreshold: 2,
    images: [],
    specifications: [],
    createdAt: '2026-12-02T00:00:00Z',
  },
];

const guestAuthValue: AuthContextValue = {
  user: null,
  isAuthenticated: false,
  isAdmin: false,
  isLoading: false,
  authError: null,
  sessionRestoreFailed: false,
  login: async () => ({ id: '1', name: 'A', email: 'a@b.com', role: 'CUSTOMER' }),
  register: async () => ({
    token: '',
    tokenType: 'Bearer',
    expiresInMs: 0,
    user: { id: '1', name: 'A', email: 'a@b.com', role: 'CUSTOMER' },
  }),
  logout: () => {},
  refreshUser: async () => null,
  updateProfile: async () => ({ id: '1', name: 'A', email: 'a@b.com', role: 'CUSTOMER' }),
  retrySessionRestore: async () => {},
  clearAuthError: () => {},
};

const mockStoreValue: StoreDataContextValue = {
  products: TEST_PRODUCTS,
  categories: INITIAL_CATEGORIES,
  categoriesLoading: false,
  categoriesError: null,
  productsLoading: false,
  productsError: null,
  reloadCatalog: async () => {},
  customers: [],
  orders: [],
  addProduct: () => TEST_PRODUCTS[0],
  updateProduct: () => {},
  deleteProduct: () => {},
  updateProductStock: () => {},
  addCategory: () => INITIAL_CATEGORIES[0],
  updateCategory: () => {},
  deleteCategory: () => {},
  updateOrderStatus: () => {},
  placeDemoOrder: () => {
    throw new Error('unused');
  },
};

const CartWishlistHarness: React.FC = () => {
  const { items, summary, error, addToCart, removeFromCart } = useCart();
  const { wishlistIds, toggleWishlist } = useWishlist();

  return (
    <div>
      <div data-testid="subtotal">{summary.subtotal}</div>
      <div data-testid="shipping">{summary.shippingFee}</div>
      <div data-testid="tax">{summary.taxAmount}</div>
      <div data-testid="total">{summary.total}</div>
      <div data-testid="count">{summary.itemCount}</div>
      <div data-testid="wishlist">{wishlistIds.join(',')}</div>
      <div data-testid="error">{error || ''}</div>
      <button type="button" onClick={() => void addToCart(TEST_PRODUCTS[0], 1)}>
        Add 500
      </button>
      <button type="button" onClick={() => void addToCart(TEST_PRODUCTS[1], 1)}>
        Add 600
      </button>
      <button type="button" onClick={() => void addToCart(TEST_PRODUCTS[0], 5)}>
        Add Exceeding Stock
      </button>
      <button type="button" onClick={() => void removeFromCart('101')}>
        Remove 500
      </button>
      <button type="button" onClick={() => void toggleWishlist('101')}>
        Toggle Wishlist 101
      </button>
      <span>{items.length}</span>
    </div>
  );
};

describe('Product filtering, Guest Cart calculations, and Wishlist', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('filters, sorts, and paginates catalog products cleanly', () => {
    const filtered = productService.filterProducts(INITIAL_PRODUCTS, {
      search: 'Headphones',
      categoryId: 'cat-electronics',
      inStockOnly: true,
      sortBy: 'price-asc',
      page: 1,
      pageSize: 8,
    });
    expect(filtered.totalItems).toBe(1);
    expect(filtered.items[0].sku).toBe('SK-EL-1001');

    const paginated = productService.filterProducts(INITIAL_PRODUCTS, {
      sortBy: 'price-asc',
      page: 2,
      pageSize: 5,
    });
    expect(paginated.currentPage).toBe(2);
    expect(paginated.items).toHaveLength(5);
    expect(paginated.items[0].price).toBeLessThanOrEqual(paginated.items[1].price);
  });

  it('calculates INR shipping threshold (₹999), 18% GST, stock ceiling, and wishlist persistence', async () => {
    render(
      <MemoryRouter>
        <StoreDataContext.Provider value={mockStoreValue}>
          <AuthContext.Provider value={guestAuthValue}>
            <WishlistProvider>
              <CartProvider>
                <CartWishlistHarness />
              </CartProvider>
            </WishlistProvider>
          </AuthContext.Provider>
        </StoreDataContext.Provider>
      </MemoryRouter>
    );

    // Subtotal ₹500 -> shipping ₹99 -> GST ₹90 -> total ₹689
    fireEvent.click(screen.getByText('Add 500'));
    await waitFor(() => {
      expect(screen.getByTestId('subtotal')).toHaveTextContent('500');
      expect(screen.getByTestId('shipping')).toHaveTextContent('99');
      expect(screen.getByTestId('tax')).toHaveTextContent('90');
      expect(screen.getByTestId('total')).toHaveTextContent('689');
    });

    // Adding ₹600 -> Subtotal ₹1100 (>= ₹999) -> Free shipping (₹0), GST ₹198, total ₹1298
    fireEvent.click(screen.getByText('Add 600'));
    await waitFor(() => {
      expect(screen.getByTestId('subtotal')).toHaveTextContent('1100');
      expect(screen.getByTestId('shipping')).toHaveTextContent('0');
      expect(screen.getByTestId('tax')).toHaveTextContent('198');
      expect(screen.getByTestId('total')).toHaveTextContent('1298');
    });

    // Stock guard: product 101 has stock 3, adding 5 triggers error
    fireEvent.click(screen.getByText('Add Exceeding Stock'));
    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent(
        'Only 3 unit(s) available for Keyboard Pro.'
      );
    });

    // Wishlist toggle & persistence in localStorage
    fireEvent.click(screen.getByText('Toggle Wishlist 101'));
    await waitFor(() => {
      expect(screen.getByTestId('wishlist')).toHaveTextContent('101');
    });
    expect(localStorage.getItem('shopkart_wishlist_v1')).toContain('101');

    fireEvent.click(screen.getByText('Toggle Wishlist 101'));
    await waitFor(() => {
      expect(screen.getByTestId('wishlist')).toHaveTextContent('');
    });
  });

  it('restores price filters and page number from catalog URL query parameters', async () => {
    const getProductsSpy = vi.spyOn(productService, 'getProducts').mockResolvedValue({
      items: [TEST_PRODUCTS[0]],
      totalItems: 1,
      currentPage: 2,
      totalPages: 2,
      pageSize: 8,
    });

    render(
      <MemoryRouter initialEntries={['/products?minPrice=500&maxPrice=2500&page=2']}>
        <StoreDataContext.Provider value={mockStoreValue}>
          <AuthContext.Provider value={guestAuthValue}>
            <WishlistProvider>
              <CartProvider>
                <Routes>
                  <Route path="/products" element={<ProductsPage />} />
                </Routes>
              </CartProvider>
            </WishlistProvider>
          </AuthContext.Provider>
        </StoreDataContext.Provider>
      </MemoryRouter>
    );

    await waitFor(() =>
      expect(getProductsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          minPrice: 500,
          maxPrice: 2500,
          page: 2,
        })
      )
    );

    expect(screen.getAllByLabelText('Minimum price')[0]).toHaveValue(500);
    expect(screen.getAllByLabelText('Maximum price')[0]).toHaveValue(2500);
    getProductsSpy.mockRestore();
  });
});
