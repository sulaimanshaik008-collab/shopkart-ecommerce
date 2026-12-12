import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext, AuthContextValue } from '../contexts/AuthContext';
import { CartContext, CartContextValue } from '../contexts/CartContext';
import { WishlistContext, WishlistContextValue } from '../contexts/WishlistContext';
import { StoreDataContext, StoreDataContextValue } from '../contexts/StoreDataContext';
import { ProductDetailsPage } from '../pages/customer/ProductDetailsPage';
import { AdminReviewsPage } from '../pages/admin/AdminReviewsPage';
import { AdminOrdersPage } from '../pages/admin/AdminOrdersPage';
import { productService } from '../services/productService';
import { reviewService } from '../services/reviewService';
import { adminService } from '../services/adminService';
import { Product, ProductReview } from '../types';

vi.mock('../services/productService', () => ({
  productService: {
    getProductById: vi.fn(),
    getProducts: vi.fn(),
  },
}));

vi.mock('../services/reviewService', () => ({
  reviewService: {
    getProductReviews: vi.fn(),
    getMyReviews: vi.fn(),
    createReview: vi.fn(),
    updateReview: vi.fn(),
    deleteReview: vi.fn(),
  },
}));

vi.mock('../services/adminService', () => ({
  adminService: {
    getAdminReviews: vi.fn(),
    approveReview: vi.fn(),
    rejectReview: vi.fn(),
    deleteAdminReview: vi.fn(),
    getOrders: vi.fn(),
    getCancellations: vi.fn(),
    getShipments: vi.fn(),
    approveCancellation: vi.fn(),
    rejectCancellation: vi.fn(),
    updateOrderStatus: vi.fn(),
  },
}));

const sampleProduct: Product = {
  id: '10',
  sku: 'SK-MOD-10',
  name: 'Ceramic Pour Over Set',
  slug: 'ceramic-pour-over',
  categoryId: '1',
  categoryName: 'Kitchen',
  brand: 'ArtisanBrew',
  shortDescription: 'Minimalist ceramic dripper',
  description: 'Handcrafted pour over coffee kit.',
  price: 1299,
  rating: 5,
  reviewCount: 1,
  stock: 14,
  lowStockThreshold: 2,
  images: [],
  specifications: [],
  createdAt: '2026-12-01T00:00:00Z',
};

const approvedReview: ProductReview = {
  id: '101',
  productId: '10',
  productName: 'Ceramic Pour Over Set',
  userId: '5',
  userName: 'Maya',
  rating: 5,
  title: 'Crisp brewing',
  comment: 'Retains temperature very well.',
  isVerifiedPurchase: true,
  status: 'APPROVED',
  createdAt: '2026-12-05T10:00:00Z',
};

const customerAuth: AuthContextValue = {
  user: {
    id: '2',
    name: 'Aarav Mehta',
    email: 'aarav@example.com',
    role: 'CUSTOMER',
    status: 'ACTIVE',
  },
  isAuthenticated: true,
  isAdmin: false,
  isLoading: false,
  authError: null,
  sessionRestoreFailed: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  refreshUser: vi.fn(),
  updateProfile: vi.fn(),
  retrySessionRestore: vi.fn(),
  clearAuthError: vi.fn(),
};

const cartStub: CartContextValue = {
  items: [],
  summary: {
    currency: 'INR',
    itemCount: 0,
    subtotal: 0,
    shippingFee: 0,
    taxAmount: 0,
    total: 0,
    freeShippingRemaining: 999,
  },
  isLoading: false,
  isMutating: false,
  mutatingProductId: null,
  error: null,
  syncError: null,
  addToCart: vi.fn(),
  updateQuantity: vi.fn(),
  removeFromCart: vi.fn(),
  clearCart: vi.fn(),
  isInCart: vi.fn().mockReturnValue(false),
  refreshCart: vi.fn(),
  retrySync: vi.fn(),
  clearError: vi.fn(),
};

const wishlistStub: WishlistContextValue = {
  wishlistIds: [],
  wishlistProducts: [],
  isLoading: false,
  mutatingProductId: null,
  error: null,
  syncError: null,
  isWishlisted: vi.fn().mockReturnValue(false),
  toggleWishlist: vi.fn(),
  removeFromWishlist: vi.fn(),
  retrySync: vi.fn(),
  clearError: vi.fn(),
};

const storeStub: StoreDataContextValue = {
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

describe('Phase 7 Review Moderation and Admin Cancellation Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('submits customer review into PENDING moderation on ProductDetailsPage while showing approved reviews', async () => {
    vi.mocked(productService.getProductById).mockResolvedValue(sampleProduct);
    vi.mocked(productService.getProducts).mockResolvedValue({
      items: [sampleProduct],
      totalItems: 1,
      currentPage: 1,
      totalPages: 1,
      pageSize: 5,
    });
    vi.mocked(reviewService.getProductReviews).mockResolvedValue([approvedReview]);
    vi.mocked(reviewService.getMyReviews).mockResolvedValue([]);
    vi.mocked(reviewService.createReview).mockResolvedValue({
      ...approvedReview,
      id: '202',
      userId: '2',
      userName: 'Aarav Mehta',
      title: 'Great pour rate',
      comment: 'Works smoothly',
      status: 'PENDING',
    });

    render(
      <MemoryRouter initialEntries={['/products/10']}>
        <AuthContext.Provider value={customerAuth}>
          <WishlistContext.Provider value={wishlistStub}>
            <CartContext.Provider value={cartStub}>
              <Routes>
                <Route path="/products/:id" element={<ProductDetailsPage />} />
              </Routes>
            </CartContext.Provider>
          </WishlistContext.Provider>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Crisp brewing')).toBeInTheDocument();
      expect(screen.getByText('Write a Customer Review')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('Summarize your experience'), {
      target: { value: 'Great pour rate' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Share quality, fit/i), {
      target: { value: 'Works smoothly' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Review' }));

    await waitFor(() => {
      expect(reviewService.createReview).toHaveBeenCalledWith('10', {
        rating: 5,
        title: 'Great pour rate',
        comment: 'Works smoothly',
      });
      expect(screen.getByText('Your Submitted Review')).toBeInTheDocument();
      expect(screen.getByText('PENDING')).toBeInTheDocument();
    });
  });

  it('allows AdminReviewsPage to approve or reject pending reviews with reason', async () => {
    const pendingReview: ProductReview = {
      ...approvedReview,
      id: '305',
      title: 'Suspicious link',
      status: 'PENDING',
    };

    vi.mocked(adminService.getAdminReviews).mockResolvedValue({
      items: [pendingReview],
      totalItems: 1,
      currentPage: 1,
      totalPages: 1,
      pageSize: 15,
    });
    vi.mocked(adminService.approveReview).mockResolvedValue({
      ...pendingReview,
      status: 'APPROVED',
    });

    render(<AdminReviewsPage />);

    await waitFor(() => {
      expect(screen.getByText('Suspicious link')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(adminService.approveReview).toHaveBeenCalledWith('305');
      expect(screen.getByText(/Review #305 approved/i)).toBeInTheDocument();
    });
  });

  it('allows AdminOrdersPage to review and approve pending cancellation requests', async () => {
    vi.mocked(adminService.getOrders).mockResolvedValue({
      items: [],
      totalItems: 0,
      currentPage: 1,
      totalPages: 1,
      pageSize: 10,
    });
    vi.mocked(adminService.getShipments).mockResolvedValue([]);
    vi.mocked(adminService.getCancellations).mockResolvedValue({
      items: [
        {
          id: '88',
          orderId: '7',
          orderNumber: 'SK-2026-CANCEL1',
          userId: '2',
          customerName: 'Aarav Mehta',
          customerEmail: 'aarav@example.com',
          reason: 'Bought wrong color',
          status: 'PENDING',
          adminNote: null,
          reviewedBy: null,
          reviewedByName: null,
          reviewedAt: null,
          createdAt: '2026-12-10T09:00:00Z',
          updatedAt: '2026-12-10T09:00:00Z',
        },
      ],
      totalItems: 1,
      currentPage: 1,
      totalPages: 1,
      pageSize: 30,
    });
    vi.mocked(adminService.approveCancellation).mockResolvedValue({
      id: '88',
      orderId: '7',
      orderNumber: 'SK-2026-CANCEL1',
      userId: '2',
      customerName: 'Aarav Mehta',
      customerEmail: 'aarav@example.com',
      reason: 'Bought wrong color',
      status: 'APPROVED',
      adminNote: 'Approved by administrator',
      reviewedBy: '1',
      reviewedByName: 'Admin',
      reviewedAt: '2026-12-10T09:10:00Z',
      createdAt: '2026-12-10T09:00:00Z',
      updatedAt: '2026-12-10T09:10:00Z',
    });

    render(
      <StoreDataContext.Provider value={storeStub}>
        <AdminOrdersPage />
      </StoreDataContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Cancellation Requests \(1 pending\)/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Cancellation Requests/i }));
    await waitFor(() => {
      expect(screen.getByText('SK-2026-CANCEL1')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(adminService.approveCancellation).toHaveBeenCalledWith(
        '88',
        'Approved by administrator'
      );
      expect(screen.getByText(/approved and inventory restored/i)).toBeInTheDocument();
    });
  });
});
