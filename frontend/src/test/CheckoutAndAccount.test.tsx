import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext, AuthContextValue } from '../contexts/AuthContext';
import { CartContext, CartContextValue } from '../contexts/CartContext';
import { StoreDataContext, StoreDataContextValue } from '../contexts/StoreDataContext';
import { CheckoutPage } from '../pages/customer/CheckoutPage';
import { AccountPage } from '../pages/customer/AccountPage';
import { addressService } from '../services/addressService';
import { cancellationService } from '../services/cancellationService';
import { checkoutService } from '../services/checkoutService';
import { notificationService } from '../services/notificationService';
import { orderService } from '../services/orderService';
import { paymentService } from '../services/paymentService';
import { reviewService } from '../services/reviewService';
import { shipmentService } from '../services/shipmentService';
import { GatewayOrderSession, Order } from '../types';

vi.mock('../services/addressService', () => ({
  addressService: {
    listMyAddresses: vi.fn(),
    createAddress: vi.fn(),
    updateAddress: vi.fn(),
    setDefaultAddress: vi.fn(),
    deleteAddress: vi.fn(),
  },
}));

vi.mock('../services/checkoutService', () => ({
  checkoutService: {
    getSavedAddresses: vi.fn(),
    placeOrder: vi.fn(),
  },
}));

vi.mock('../services/paymentService', () => ({
  paymentService: {
    createGatewayOrder: vi.fn(),
    retryGatewayPayment: vi.fn(),
    verifyGatewayPayment: vi.fn(),
    completeSandboxPayment: vi.fn(),
    recordPaymentFailure: vi.fn(),
    getOrderTransactions: vi.fn(),
  },
}));

vi.mock('../services/orderService', () => ({
  orderService: {
    fetchMyOrders: vi.fn(),
    getOrderById: vi.fn(),
    fetchRemoteOrders: vi.fn(),
  },
}));

vi.mock('../services/shipmentService', () => ({
  shipmentService: {
    getOrderShipment: vi.fn(),
  },
}));

vi.mock('../services/cancellationService', () => ({
  cancellationService: {
    requestCancellation: vi.fn(),
    getOrderCancellations: vi.fn(),
    getOrderRefunds: vi.fn(),
    getMyCancellations: vi.fn(),
  },
}));

vi.mock('../services/notificationService', () => ({
  notificationService: {
    getMyNotifications: vi.fn(),
    getOrderNotifications: vi.fn(),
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

const sampleOrder: Order = {
  id: '7',
  orderNumber: 'SK-2026-3E3AC3',
  customerId: '2',
  customerName: 'Aarav Mehta',
  customerEmail: 'aarav.mehta@example.com',
  items: [
    {
      productId: '2',
      productName: 'ChronoFit Pro AMOLED Smartwatch',
      productImage: '',
      sku: 'SK-EL-1002',
      unitPrice: 1200,
      quantity: 1,
      lineTotal: 1200,
    },
  ],
  subtotal: 1200,
  shippingFee: 0,
  taxAmount: 216,
  totalAmount: 1416,
  status: 'PENDING',
  paymentMethod: 'CARD_DEMO',
  payments: [
    {
      id: '9',
      orderId: '7',
      paymentMethod: 'CARD',
      provider: 'SANDBOX_RAZORPAY',
      providerReference: 'pay_sbx_1234',
      gatewayOrderId: 'order_sbx_1234',
      gatewayPaymentId: 'pay_sbx_1234',
      amount: 1416,
      currency: 'INR',
      status: 'CAPTURED',
      simulated: true,
      paidAt: '2026-12-09T11:00:00Z',
      createdAt: '2026-12-09T11:00:00Z',
    },
  ],
  shippingAddress: {
    id: '1',
    recipientName: 'Aarav Mehta',
    phone: '+91 9876543210',
    street: '742 Market Street, Apt 5B',
    city: 'Bengaluru',
    state: 'KA',
    postalCode: '560001',
    country: 'India',
    addressType: 'HOME',
    isDefault: true,
  },
  createdAt: '2026-12-09T11:00:00Z',
  updatedAt: '2026-12-09T11:00:00Z',
  estimatedDelivery: 'Estimated in 3-5 business days',
};

const sampleGatewaySession: GatewayOrderSession = {
  paymentId: '9',
  orderId: '7',
  orderNumber: 'SK-2026-3E3AC3',
  provider: 'SANDBOX_RAZORPAY',
  keyId: 'rzp_test_sandbox',
  gatewayOrderId: 'order_sbx_1234',
  paymentSessionId: 'sess_sbx_1234',
  amountInPaise: 141600,
  amount: 1416,
  currency: 'INR',
  sandboxMode: true,
  status: 'PENDING',
};

const authValue: AuthContextValue = {
  user: {
    id: '2',
    name: 'Aarav Mehta',
    email: 'aarav.mehta@example.com',
    role: 'CUSTOMER',
    phone: '+91 9876543210',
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

const storeValue: StoreDataContextValue = {
  products: [],
  categories: [],
  categoriesLoading: false,
  categoriesError: null,
  productsLoading: false,
  productsError: null,
  reloadCatalog: vi.fn().mockResolvedValue(undefined),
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

function createCartValue(refreshCart = vi.fn().mockResolvedValue(undefined)): CartContextValue {
  return {
    items: [
      {
        product: {
          id: '2',
          sku: 'SK-EL-1002',
          name: 'ChronoFit Pro AMOLED Smartwatch',
          slug: 'chronofit-pro',
          categoryId: '1',
          categoryName: 'Electronics',
          brand: 'ChronoFit',
          shortDescription: 'Smartwatch',
          description: 'AMOLED watch',
          price: 1200,
          rating: 4.5,
          reviewCount: 1,
          stock: 10,
          lowStockThreshold: 2,
          images: [],
          specifications: [],
          createdAt: '2026-12-01T00:00:00Z',
        },
        quantity: 1,
      },
    ],
    summary: {
      currency: 'INR',
      itemCount: 1,
      subtotal: 1200,
      shippingFee: 0,
      taxAmount: 216,
      total: 1416,
      freeShippingRemaining: 0,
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
    isInCart: vi.fn(),
    refreshCart,
    retrySync: vi.fn(),
    clearError: vi.fn(),
  };
}

describe('Checkout Gateway, Address CRUD, Tracking & Cancellation UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
  });

  it('validates checkout address, handles gateway failure + retry, and completes sandbox verification', async () => {
    vi.mocked(addressService.listMyAddresses).mockResolvedValue([sampleOrder.shippingAddress]);
    vi.mocked(checkoutService.placeOrder).mockResolvedValue({
      ...sampleOrder,
      payments: [{ ...sampleOrder.payments![0], status: 'PENDING' }],
    });
    vi.mocked(paymentService.createGatewayOrder).mockResolvedValue(sampleGatewaySession);
    vi.mocked(paymentService.recordPaymentFailure).mockResolvedValue({
      ...sampleOrder.payments![0],
      status: 'FAILED',
    });
    vi.mocked(paymentService.retryGatewayPayment).mockResolvedValue({
      ...sampleGatewaySession,
      paymentId: '10',
      gatewayOrderId: 'order_sbx_retry_1',
    });
    vi.mocked(paymentService.completeSandboxPayment).mockResolvedValue(sampleOrder.payments![0]);
    vi.mocked(orderService.getOrderById).mockResolvedValue({
      ...sampleOrder,
      status: 'PROCESSING',
    });

    const refreshCart = vi.fn().mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <StoreDataContext.Provider value={storeValue}>
          <AuthContext.Provider value={authValue}>
            <CartContext.Provider value={createCartValue(refreshCart)}>
              <CheckoutPage />
            </CartContext.Provider>
          </AuthContext.Provider>
        </StoreDataContext.Provider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/742 Market Street, Apt 5B/)).toBeInTheDocument();
    });

    // Switch to custom empty address -> client validation blocks submit
    fireEvent.click(screen.getByRole('button', { name: /Deliver to a different address/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Proceed to Payment Gateway' }));
    expect(screen.getByText('Street address is required.')).toBeInTheDocument();
    expect(checkoutService.placeOrder).not.toHaveBeenCalled();

    // Reselect saved address and open Gateway Checkout Modal
    fireEvent.click(screen.getByText(/742 Market Street, Apt 5B/));
    fireEvent.click(screen.getByRole('button', { name: 'Proceed to Payment Gateway' }));

    await waitFor(() => {
      expect(checkoutService.placeOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          shippingAddressId: '1',
          useCartItems: true,
          gatewayCheckout: true,
        })
      );
      expect(screen.getByText(/Payment Gateway \(Sandbox Test Mode\)/i)).toBeInTheDocument();
    });

    // Simulate failed payment -> Retry -> Complete Verified Test Payment
    fireEvent.click(screen.getByRole('button', { name: 'Simulate Failed Payment' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Retry Gateway Session' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry Gateway Session' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Complete Verified Test Payment' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Complete Verified Test Payment' }));
    await waitFor(() => {
      expect(paymentService.completeSandboxPayment).toHaveBeenCalledWith(
        '7',
        '10',
        'order_sbx_retry_1'
      );
      expect(screen.getByText('SK-2026-3E3AC3')).toBeInTheDocument();
      expect(refreshCart).toHaveBeenCalled();
    });
  });

  it('supports AccountPage address CRUD, manual shipment tracking, cancellation, and notification log', async () => {
    vi.mocked(addressService.listMyAddresses).mockResolvedValue([sampleOrder.shippingAddress]);
    vi.mocked(addressService.createAddress).mockResolvedValue({
      ...sampleOrder.shippingAddress,
      id: '2',
      recipientName: 'Office Desk',
      street: '99 Residency Road',
      isDefault: false,
      addressType: 'WORK',
    });
    vi.mocked(orderService.fetchMyOrders).mockResolvedValue([sampleOrder]);
    vi.mocked(orderService.getOrderById).mockResolvedValue(sampleOrder);
    vi.mocked(shipmentService.getOrderShipment).mockResolvedValue({
      id: '15',
      orderId: '7',
      orderNumber: 'SK-2026-3E3AC3',
      carrierName: 'BlueDart',
      trackingNumber: 'BD-554433',
      trackingMode: 'MANUAL_ADMIN',
      status: 'OUT_FOR_DELIVERY',
      shippedAt: '2026-12-09T12:00:00Z',
      estimatedDeliveryDate: '2026-12-12',
      deliveredAt: null,
      notes: null,
      createdAt: '2026-12-09T12:00:00Z',
      updatedAt: '2026-12-09T14:00:00Z',
      history: [
        {
          id: '1',
          status: 'OUT_FOR_DELIVERY',
          location: 'Bengaluru Central',
          note: 'Out with courier',
          updatedByName: 'Admin',
          createdAt: '2026-12-09T14:00:00Z',
        },
      ],
    });
    vi.mocked(cancellationService.getOrderCancellations).mockResolvedValue([]);
    vi.mocked(cancellationService.getOrderRefunds).mockResolvedValue([]);
    vi.mocked(cancellationService.requestCancellation).mockResolvedValue({
      id: '55',
      orderId: '7',
      orderNumber: 'SK-2026-3E3AC3',
      userId: '2',
      customerName: 'Aarav Mehta',
      customerEmail: 'aarav.mehta@example.com',
      reason: 'Need a different size',
      status: 'PENDING',
      adminNote: null,
      reviewedBy: null,
      reviewedByName: null,
      reviewedAt: null,
      createdAt: '2026-12-10T09:00:00Z',
      updatedAt: '2026-12-10T09:00:00Z',
    });
    vi.mocked(paymentService.getOrderTransactions).mockResolvedValue([]);
    vi.mocked(notificationService.getMyNotifications).mockResolvedValue([
      {
        id: '1',
        eventType: 'ORDER_CONFIRMATION',
        recipientEmail: 'aarav.mehta@example.com',
        subject: 'Order Confirmed: SK-2026-3E3AC3',
        deliveryStatus: 'SKIPPED_UNCONFIGURED',
        provider: 'SMTP_UNCONFIGURED',
        referenceType: 'ORDER',
        referenceId: '7',
        errorMessage: null,
        sentAt: null,
        createdAt: '2026-12-09T11:00:00Z',
      },
    ]);
    vi.mocked(reviewService.getMyReviews).mockResolvedValue([]);

    render(
      <MemoryRouter>
        <StoreDataContext.Provider value={storeValue}>
          <AuthContext.Provider value={authValue}>
            <AccountPage />
          </AuthContext.Provider>
        </StoreDataContext.Provider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('SK-2026-3E3AC3')).toBeInTheDocument();
      expect(screen.getByText('Order Confirmed: SK-2026-3E3AC3')).toBeInTheDocument();
    });

    // Open Order Detail & Track modal -> verify manual tracking + submit cancellation
    fireEvent.click(screen.getByRole('button', { name: /View Details & Track/i }));

    await waitFor(() => {
      expect(screen.getByText('BD-554433')).toBeInTheDocument();
      expect(screen.getByText('Manual Admin Tracking')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/Reason for cancellation/i), {
      target: { value: 'Need a different size' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Request Cancellation' }));

    await waitFor(() => {
      expect(cancellationService.requestCancellation).toHaveBeenCalledWith(
        '7',
        'Need a different size'
      );
      expect(screen.getByText(/Cancellation request submitted for admin review/i)).toBeInTheDocument();
    });
  });
});
