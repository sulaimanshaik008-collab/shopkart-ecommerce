import '@testing-library/jest-dom/vitest';
import React, { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Modal } from '../components/common/Modal';
import { ToastProvider, useToast } from '../contexts/ToastContext';
import { AuthContext, AuthContextValue } from '../contexts/AuthContext';
import { CartContext, CartContextValue } from '../contexts/CartContext';
import { WishlistContext, WishlistContextValue } from '../contexts/WishlistContext';
import { ProductCard } from '../components/customer/ProductCard';
import { CartPage } from '../pages/customer/CartPage';
import { Navbar } from '../components/common/Navbar';
import { AdminReviewsPage } from '../pages/admin/AdminReviewsPage';
import { adminService } from '../services/adminService';
import { Product } from '../types';

function createAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    isAuthenticated: false,
    isAdmin: false,
    isLoading: false,
    authError: null,
    sessionRestoreFailed: false,
    login: async () => ({ id: '1', name: 'Customer', email: 'c@example.com', role: 'CUSTOMER' }),
    register: async () => ({
      token: '',
      tokenType: 'Bearer',
      expiresInMs: 0,
      user: { id: '1', name: 'Customer', email: 'c@example.com', role: 'CUSTOMER' },
    }),
    logout: () => {},
    refreshUser: async () => null,
    updateProfile: async () => ({ id: '1', name: 'Customer', email: 'c@example.com', role: 'CUSTOMER' }),
    retrySessionRestore: async () => {},
    clearAuthError: () => {},
    ...overrides,
  };
}

function createCartValue(overrides: Partial<CartContextValue> = {}): CartContextValue {
  return {
    items: [],
    summary: {
      subtotal: 0,
      shippingFee: 0,
      freeShippingRemaining: 999,
      taxAmount: 0,
      total: 0,
      itemCount: 0,
      currency: 'INR',
    },
    isLoading: false,
    isMutating: false,
    isClearing: false,
    mutatingProductId: null,
    mutatingProductIds: [],
    error: null,
    syncError: null,
    addToCart: async () => true,
    updateQuantity: async () => true,
    removeFromCart: async () => true,
    clearCart: async () => true,
    isInCart: () => false,
    refreshCart: async () => {},
    retrySync: async () => {},
    clearError: () => {},
    ...overrides,
  };
}

function createWishlistValue(overrides: Partial<WishlistContextValue> = {}): WishlistContextValue {
  return {
    wishlistIds: [],
    wishlistProducts: [],
    isLoading: false,
    mutatingProductId: null,
    error: null,
    syncError: null,
    toggleWishlist: async () => {},
    removeFromWishlist: async () => {},
    isWishlisted: () => false,
    retrySync: async () => {},
    clearError: () => {},
    ...overrides,
  };
}

const SAMPLE_PRODUCT: Product = {
  id: '42',
  sku: 'SK-HEAD-42',
  name: 'Studio Monitor Headphones',
  slug: 'studio-monitor-headphones',
  categoryId: '1',
  categoryName: 'Audio',
  brand: 'SoundLab',
  shortDescription: 'Balanced studio headphones',
  description: 'Studio headphones with acoustic isolation',
  price: 600,
  originalPrice: 600,
  discountPercent: 0,
  rating: 4.5,
  reviewCount: 0,
  stock: 2,
  lowStockThreshold: 3,
  images: [],
  specifications: [],
  createdAt: '2026-12-01T00:00:00Z',
};

describe('UI/UX Primitives, Accessibility, Cart Guards, and Admin Safeguards', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('manages Modal focus placement, preventClose protection, and trigger focus restoration', () => {
    const ModalHarness: React.FC<{ preventClose?: boolean }> = ({ preventClose = false }) => {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Dialog
          </button>
          <Modal
            isOpen={open}
            onClose={() => setOpen(false)}
            title="Manage Account"
            preventClose={preventClose}
            footer={
              <button type="button" onClick={() => setOpen(false)}>
                Confirm Action
              </button>
            }
          >
            <input aria-label="Dialog input" />
          </Modal>
        </div>
      );
    };

    const { rerender } = render(<ModalHarness preventClose />);
    const trigger = screen.getByRole('button', { name: 'Open Dialog' });
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);

    // preventClose blocks Escape and backdrop clicks
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(dialog);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // Allow closing and confirm focus returns to trigger button
    rerender(<ModalHarness preventClose={false} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it('renders status and alert notifications via ToastProvider and dismisses them', () => {
    const ToastTrigger: React.FC = () => {
      const { showToast } = useToast();
      return (
        <div>
          <button
            type="button"
            onClick={() => showToast({ message: 'Saved preferences.', tone: 'success', durationMs: 0 })}
          >
            Trigger Info
          </button>
          <button
            type="button"
            onClick={() => showToast({ message: 'Network timed out.', tone: 'error', durationMs: 0 })}
          >
            Trigger Error
          </button>
        </div>
      );
    };

    render(
      <ToastProvider>
        <ToastTrigger />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Info' }));
    expect(screen.getByRole('status')).toHaveTextContent('Saved preferences.');

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Error' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Network timed out.');

    const dismissButtons = screen.getAllByRole('button', { name: 'Dismiss notification' });
    fireEvent.click(dismissButtons[0]);
    expect(screen.queryByText('Saved preferences.')).not.toBeInTheDocument();
  });

  it('displays ProductCard low-stock pill, avoids 0 falsy rendering, shows cart quantity, and warns on stock cap', async () => {
    const addToCart = vi.fn().mockResolvedValue(false);

    render(
      <MemoryRouter>
        <ToastProvider>
          <WishlistContext.Provider value={createWishlistValue()}>
            <CartContext.Provider
              value={createCartValue({
                items: [{ product: SAMPLE_PRODUCT, quantity: 2 }],
                addToCart,
              })}
            >
              <ProductCard product={SAMPLE_PRODUCT} />
            </CartContext.Provider>
          </WishlistContext.Provider>
        </ToastProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Only 2 left')).toBeInTheDocument();
    expect(screen.getByText('2 in cart')).toBeInTheDocument();
    expect(screen.queryByText('-0%')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /add to cart/i }));

    await waitFor(() => {
      expect(addToCart).toHaveBeenCalledWith(SAMPLE_PRODUCT, 1);
      expect(screen.getByText('Max available stock in cart')).toBeInTheDocument();
      expect(
        screen.getByText('Maximum available stock (2) reached for Studio Monitor Headphones.')
      ).toBeInTheDocument();
    });
  });

  it('renders CartPage shipping progress, Trash cue at qty 1, stock-conflict checkout lock, and Clear Cart confirmation', async () => {
    const clearCart = vi.fn().mockResolvedValue(true);

    const { rerender } = render(
      <MemoryRouter>
        <AuthContext.Provider value={createAuthValue({ isAuthenticated: true })}>
          <CartContext.Provider
            value={createCartValue({
              items: [{ product: SAMPLE_PRODUCT, quantity: 1 }],
              summary: {
                subtotal: 600,
                shippingFee: 99,
                freeShippingRemaining: 399,
                taxAmount: 108,
                total: 807,
                itemCount: 1,
                currency: 'INR',
              },
              clearCart,
            })}
          >
            <CartPage />
          </CartContext.Provider>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    const progress = screen.getByRole('progressbar', { name: 'Free shipping threshold progress' });
    expect(progress).toHaveAttribute('aria-valuenow', '600');
    expect(screen.getByRole('button', { name: 'Remove Studio Monitor Headphones' })).toBeInTheDocument();

    // Open Clear Cart modal and confirm
    fireEvent.click(screen.getByRole('button', { name: 'Clear Cart' }));
    const modal = screen.getByRole('dialog');
    expect(modal).toHaveTextContent('Clear Shopping Cart');
    const confirmButtons = screen.getAllByRole('button', { name: 'Clear Cart' });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() => {
      expect(clearCart).toHaveBeenCalledTimes(1);
    });

    // Re-render with quantity exceeding stock to verify Checkout button is disabled
    rerender(
      <MemoryRouter>
        <AuthContext.Provider value={createAuthValue({ isAuthenticated: true })}>
          <CartContext.Provider
            value={createCartValue({
              items: [{ product: SAMPLE_PRODUCT, quantity: 5 }],
              summary: {
                subtotal: 3000,
                shippingFee: 0,
                freeShippingRemaining: 0,
                taxAmount: 540,
                total: 3540,
                itemCount: 5,
                currency: 'INR',
              },
              clearCart,
            })}
          >
            <CartPage />
          </CartContext.Provider>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(
      screen.getByText(/One or more items exceed available stock/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Proceed to Checkout' })).toBeDisabled();
  });

  it('syncs Navbar URL search param and handles mobile drawer aria-expanded and Escape focus restoration', () => {
    render(
      <MemoryRouter initialEntries={['/products?search=keyboard']}>
        <AuthContext.Provider value={createAuthValue()}>
          <CartContext.Provider value={createCartValue()}>
            <WishlistContext.Provider value={createWishlistValue()}>
              <Routes>
                <Route path="*" element={<Navbar />} />
              </Routes>
            </WishlistContext.Provider>
          </CartContext.Provider>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    const searchInputs = screen.getAllByPlaceholderText(
      'Search headphones, coats, espresso, books...'
    ) as HTMLInputElement[];
    expect(searchInputs[0].value).toBe('keyboard');

    const menuButton = screen.getByRole('button', { name: 'Open navigation menu' });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    const drawerId = menuButton.getAttribute('aria-controls');
    expect(drawerId).toBeTruthy();

    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(drawerId!)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(menuButton);
  });

  it('gates AdminReviewsPage deletion behind a confirmation modal before calling delete API', async () => {
    const getReviewsSpy = vi.spyOn(adminService, 'getAdminReviews').mockResolvedValue({
      items: [
        {
          id: '91',
          productId: '42',
          productName: 'Studio Monitor Headphones',
          userId: '7',
          userName: 'Meera Nair',
          rating: 5,
          title: 'Crystal clear sound',
          comment: 'Great passive isolation for mixing.',
          isVerifiedPurchase: true,
          status: 'PENDING',
          createdAt: '2026-12-12T10:00:00Z',
        },
      ],
      currentPage: 1,
      pageSize: 15,
      totalItems: 1,
      totalPages: 1,
    });
    const deleteSpy = vi.spyOn(adminService, 'deleteAdminReview').mockResolvedValue();

    render(
      <MemoryRouter>
        <AdminReviewsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(getReviewsSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Studio Monitor Headphones')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(deleteSpy).not.toHaveBeenCalled();

    const confirmModal = screen.getByRole('dialog');
    expect(confirmModal).toHaveTextContent('Delete Customer Review');
    expect(confirmModal).toHaveTextContent('Meera Nair');

    fireEvent.click(screen.getByRole('button', { name: 'Delete Review' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('91');
      expect(screen.getByText('Review #91 deleted.')).toBeInTheDocument();
    });
  });
});
