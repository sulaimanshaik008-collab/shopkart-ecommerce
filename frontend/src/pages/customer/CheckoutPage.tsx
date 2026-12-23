import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  Smartphone,
  Truck,
} from 'lucide-react';
import { CustomerAddress, GatewayOrderSession, Order, PaymentMethod } from '../../types';
import { useCart } from '../../hooks/useCart';
import { useAuth } from '../../hooks/useAuth';
import { useStoreData } from '../../hooks/useStoreData';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { addressService } from '../../services/addressService';
import { checkoutService } from '../../services/checkoutService';
import { orderService } from '../../services/orderService';
import { paymentService } from '../../services/paymentService';
import { DEFAULT_CURRENCY, formatCurrency } from '../../utils/formatters';
import { isRequired, isValidEmail, isValidPhone } from '../../utils/validators';
import {
  Button,
  EmptyState,
  Input,
  LoadingSpinner,
  StatusBadge,
  getOrderStatusTone,
} from '../../components/common';

interface CheckoutFormErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  street?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

const FALLBACK_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=80';

function mapBackendFieldErrors(
  fieldErrors?: Record<string, string>
): CheckoutFormErrors {
  if (!fieldErrors) return {};
  const mapped: CheckoutFormErrors = {};

  const pick = (...keys: string[]): string | undefined => {
    for (const key of keys) {
      if (fieldErrors[key]) return fieldErrors[key];
    }
    return undefined;
  };

  mapped.fullName = pick('shippingAddress.recipientName', 'recipientName');
  mapped.phone = pick('shippingAddress.phone', 'phone');
  mapped.street = pick('shippingAddress.street', 'street');
  mapped.city = pick('shippingAddress.city', 'city');
  mapped.state = pick('shippingAddress.state', 'state');
  mapped.postalCode = pick('shippingAddress.postalCode', 'postalCode');
  mapped.country = pick('shippingAddress.country', 'country');

  return mapped;
}

export const CheckoutPage: React.FC = () => {
  const {
    items,
    summary,
    isLoading: cartLoading,
    syncError: cartSyncError,
    refreshCart,
    retrySync,
    clearCart,
  } = useCart();
  const { user } = useAuth();
  const { placeDemoOrder, reloadCatalog } = useStoreData();

  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [addressesLoading, setAddressesLoading] = useState<boolean>(!IS_MOCK_MODE);
  const [addressesError, setAddressesError] = useState<string | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [addressMode, setAddressMode] = useState<'saved' | 'custom'>('custom');

  const [fullName, setFullName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [street, setStreet] = useState(user?.defaultAddress?.street || '');
  const [addressLine2, setAddressLine2] = useState(user?.defaultAddress?.addressLine2 || '');
  const [city, setCity] = useState(user?.defaultAddress?.city || '');
  const [state, setState] = useState(user?.defaultAddress?.state || '');
  const [postalCode, setPostalCode] = useState(user?.defaultAddress?.postalCode || '');
  const [country, setCountry] = useState(user?.defaultAddress?.country || 'India');
  const [saveToAddressBook, setSaveToAddressBook] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CARD_DEMO');

  const scrollToTopSafe = useCallback(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  }, []);

  const [errors, setErrors] = useState<CheckoutFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [pendingGatewayOrder, setPendingGatewayOrder] = useState<Order | null>(null);
  const [gatewaySession, setGatewaySession] = useState<GatewayOrderSession | null>(null);
  const [gatewayBusy, setGatewayBusy] = useState<boolean>(false);
  const [gatewayError, setGatewayError] = useState<string | null>(null);
  const [gatewayFailed, setGatewayFailed] = useState<boolean>(false);
  const submittingRef = useRef(false);

  const applyAddressToForm = useCallback(
    (addr: CustomerAddress | undefined) => {
      if (!addr) return;
      setFullName(addr.recipientName || user?.name || '');
      setPhone(addr.phone || user?.phone || '');
      setStreet(addr.street || '');
      setAddressLine2(addr.addressLine2 || '');
      setCity(addr.city || '');
      setState(addr.state || '');
      setPostalCode(addr.postalCode || '');
      setCountry(addr.country || 'India');
      setErrors({});
    },
    [user?.name, user?.phone]
  );

  const loadAddresses = useCallback(async () => {
    if (IS_MOCK_MODE || !user?.id) {
      setAddressesLoading(false);
      return;
    }

    setAddressesLoading(true);
    setAddressesError(null);
    try {
      const list = await addressService.listMyAddresses();
      setSavedAddresses(list);
      if (list.length > 0) {
        const preferred = list.find((a) => a.isDefault) ?? list[0];
        setSelectedAddressId(preferred.id ?? null);
        setAddressMode(preferred.id ? 'saved' : 'custom');
        applyAddressToForm(preferred);
      } else {
        setSelectedAddressId(null);
        setAddressMode('custom');
        if (user.defaultAddress) {
          applyAddressToForm(user.defaultAddress);
        }
      }
    } catch (err) {
      const normalized = normalizeAxiosError(err);
      setAddressesError(normalized.message);
      setSavedAddresses([]);
      setSelectedAddressId(null);
      setAddressMode('custom');
      if (user.defaultAddress) {
        applyAddressToForm(user.defaultAddress);
      }
    } finally {
      setAddressesLoading(false);
    }
  }, [applyAddressToForm, user?.defaultAddress, user?.id]);

  useEffect(() => {
    if (user?.email) {
      setEmail(user.email);
    }
  }, [user?.email]);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  const handleSelectSavedAddress = (addr: CustomerAddress) => {
    setAddressMode('saved');
    setSelectedAddressId(addr.id ?? null);
    applyAddressToForm(addr);
  };

  const handleSelectCustomAddress = () => {
    setAddressMode('custom');
    setSelectedAddressId(null);
    setFullName(user?.name || '');
    setPhone(user?.phone || '');
    setStreet('');
    setAddressLine2('');
    setCity('');
    setState('');
    setPostalCode('');
    setCountry('India');
    setErrors({});
  };

  const handleAddressFieldChange = (
    setter: React.Dispatch<React.SetStateAction<string>>,
    fieldKey: keyof CheckoutFormErrors
  ) => {
    return (event: React.ChangeEvent<HTMLInputElement>) => {
      setter(event.target.value);
      if (addressMode === 'saved') {
        setAddressMode('custom');
        setSelectedAddressId(null);
      }
      if (errors[fieldKey]) {
        setErrors((prev) => ({ ...prev, [fieldKey]: undefined }));
      }
    };
  };

  if (confirmedOrder) {
    const primaryPayment = confirmedOrder.payments?.[0];
    const orderCurrency = primaryPayment?.currency || DEFAULT_CURRENCY;

    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-xs sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F0FDF4] text-[#15803D]">
            <CheckCircle2 className="h-9 w-9" />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-block rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#4338CA]">
              {IS_MOCK_MODE ? 'Demo Order Confirmation' : `Order #${confirmedOrder.id} Confirmed`}
            </span>
            <StatusBadge
              label={confirmedOrder.status}
              tone={getOrderStatusTone(confirmedOrder.status)}
            />
          </div>

          <h1 className="mt-3 text-2xl font-bold text-[#111827] sm:text-3xl">
            Thank you for your order!
          </h1>
          <p className="mt-2 text-sm text-[#6B7280]">
            Order{' '}
            <strong className="text-[#111827]">{confirmedOrder.orderNumber}</strong>{' '}
            {IS_MOCK_MODE
              ? 'has been recorded in your local demo session.'
              : 'has been placed with ShopKart and recorded in your account history.'}
          </p>

          <div className="mt-7 rounded-2xl border border-gray-200 bg-[#F9FAFB] p-5 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-3 text-sm">
              <span className="text-[#6B7280]">Estimated Delivery</span>
              <span className="font-semibold text-[#111827]">
                {confirmedOrder.estimatedDelivery || 'Estimated in 3-5 business days'}
              </span>
            </div>

            {primaryPayment && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 py-3 text-sm">
                <span className="text-[#6B7280]">Payment ({primaryPayment.paymentMethod})</span>
                <span className="font-semibold text-[#111827]">
                  {primaryPayment.status}
                  {primaryPayment.providerReference ? ` • ${primaryPayment.providerReference}` : ''}
                </span>
              </div>
            )}

            <div className="border-b border-gray-200 py-3 text-xs text-[#6B7280]">
              <span className="font-semibold text-[#111827]">Shipping to: </span>
              {confirmedOrder.shippingAddress.recipientName || confirmedOrder.customerName} —{' '}
              {confirmedOrder.shippingAddress.street}, {confirmedOrder.shippingAddress.city},{' '}
              {confirmedOrder.shippingAddress.state} {confirmedOrder.shippingAddress.postalCode},{' '}
              {confirmedOrder.shippingAddress.country}
            </div>

            <ul className="divide-y divide-gray-200 py-2 text-sm">
              {confirmedOrder.items.map((item) => (
                <li key={item.productId} className="flex justify-between py-2.5">
                  <span className="text-[#1F2937]">
                    {item.productName} × {item.quantity}
                  </span>
                  <span className="font-semibold text-[#111827]">
                    {formatCurrency(item.lineTotal, orderCurrency)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="space-y-1.5 border-t border-gray-200 pt-3 text-sm">
              <div className="flex justify-between text-[#6B7280]">
                <dt>Subtotal</dt>
                <dd>{formatCurrency(confirmedOrder.subtotal, orderCurrency)}</dd>
              </div>
              <div className="flex justify-between text-[#6B7280]">
                <dt>Shipping</dt>
                <dd>
                  {confirmedOrder.shippingFee === 0
                    ? 'Free'
                    : formatCurrency(confirmedOrder.shippingFee, orderCurrency)}
                </dd>
              </div>
              <div className="flex justify-between text-[#6B7280]">
                <dt>GST (18%)</dt>
                <dd>{formatCurrency(confirmedOrder.taxAmount, orderCurrency)}</dd>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold text-[#111827]">
                <dt>Order Total</dt>
                <dd>{formatCurrency(confirmedOrder.totalAmount, orderCurrency)}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/account">
              <Button size="lg">Track Order in My Account</Button>
            </Link>
            <Link to="/products">
              <Button variant="outline" size="lg">
                Continue Shopping
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleCompleteSandboxPayment = async () => {
    if (!pendingGatewayOrder || !gatewaySession || gatewayBusy) return;
    setGatewayBusy(true);
    setGatewayError(null);
    try {
      await paymentService.completeSandboxPayment(
        pendingGatewayOrder.id,
        gatewaySession.paymentId,
        gatewaySession.gatewayOrderId
      );
      const updated = await orderService.getOrderById(pendingGatewayOrder.id);
      setPendingGatewayOrder(null);
      setGatewaySession(null);
      setConfirmedOrder(updated);
      scrollToTopSafe();
    } catch (err) {
      setGatewayError(normalizeAxiosError(err).message);
      setGatewayFailed(true);
    } finally {
      setGatewayBusy(false);
    }
  };

  const handleSimulateGatewayFailure = async () => {
    if (!pendingGatewayOrder || !gatewaySession || gatewayBusy) return;
    setGatewayBusy(true);
    setGatewayError(null);
    try {
      await paymentService.recordPaymentFailure(
        pendingGatewayOrder.id,
        'Customer cancelled or simulated gateway failure',
        gatewaySession.paymentId,
        gatewaySession.gatewayOrderId
      );
      setGatewayFailed(true);
      setGatewayError('Payment failed or was cancelled. You can retry payment now or from My Account.');
    } catch (err) {
      setGatewayError(normalizeAxiosError(err).message);
    } finally {
      setGatewayBusy(false);
    }
  };

  const handleRetryGatewaySession = async () => {
    if (!pendingGatewayOrder || gatewayBusy) return;
    setGatewayBusy(true);
    setGatewayError(null);
    try {
      const nextSession = await paymentService.retryGatewayPayment(
        pendingGatewayOrder.id,
        paymentMethod
      );
      setGatewaySession(nextSession);
      setGatewayFailed(false);
    } catch (err) {
      setGatewayError(normalizeAxiosError(err).message);
    } finally {
      setGatewayBusy(false);
    }
  };

  if (pendingGatewayOrder && !gatewaySession) {
    return (
      <div className="sk-page-container py-14">
        <div className="mx-auto max-w-2xl rounded-3xl border border-gray-200 bg-white p-8 shadow-xs">
          <h1 className="text-xl font-bold text-[#111827] sm:text-2xl">
            Order {pendingGatewayOrder.orderNumber} Created — Payment Initialization Needed
          </h1>
          <p className="mt-2 text-sm text-[#4B5563]">
            Your order was saved and your cart was cleared, but the payment gateway session could not start yet. Retry payment below or manage this order later from My Account.
          </p>
          {gatewayError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
            >
              {gatewayError}
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/account"
              onClick={(e) => {
                if (gatewayBusy) e.preventDefault();
              }}
            >
              <Button variant="outline" disabled={gatewayBusy}>
                Pay Later in My Account
              </Button>
            </Link>
            <Button onClick={() => void handleRetryGatewaySession()} isLoading={gatewayBusy}>
              Retry Gateway Session
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (pendingGatewayOrder && gatewaySession) {
    return (
      <div className="sk-page-container py-14">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="rounded-3xl border border-gray-200 bg-white p-8 shadow-xs sm:p-10 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-4">
              <div>
                <h1 className="text-xl font-bold text-[#111827] sm:text-2xl">
                  {gatewaySession.sandboxMode
                    ? 'Payment Gateway (Sandbox Test Mode)'
                    : 'Complete Razorpay Payment'}
                </h1>
                <p className="mt-1 break-all text-xs text-[#4B5563]">
                  Order {pendingGatewayOrder.orderNumber} • Gateway Order{' '}
                  {gatewaySession.gatewayOrderId}
                </p>
              </div>
              <StatusBadge
                label={gatewayFailed ? 'FAILED' : 'PENDING PAYMENT'}
                tone={gatewayFailed ? 'error' : 'warning'}
              />
            </div>

            <div className="mt-5 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-xs text-indigo-900">
              <p className="font-semibold">
                {gatewaySession.sandboxMode
                  ? 'Sandbox Mode Active (RAZORPAY_KEY_ID not configured)'
                  : `Live Provider: ${gatewaySession.provider}`}
              </p>
              <p className="mt-1">
                Completion calls the backend HMAC-SHA256 verification endpoint against the
                authoritative INR total before capturing payment.
              </p>
            </div>

            {gatewayError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
              >
                {gatewayError}
              </div>
            )}

            <dl className="mt-5 space-y-2 rounded-xl border border-gray-200 p-4 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-[#4B5563]">Order Number</dt>
                <dd className="font-semibold text-[#111827]">{pendingGatewayOrder.orderNumber}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-[#4B5563]">Gateway Order ID</dt>
                <dd className="break-all text-right font-mono text-[#111827]">
                  {gatewaySession.gatewayOrderId}
                </dd>
              </div>
              <div className="flex justify-between border-t border-gray-100 pt-2 text-sm font-bold text-[#111827]">
                <dt>Payable Amount</dt>
                <dd>{formatCurrency(gatewaySession.amount, gatewaySession.currency)}</dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {gatewaySession.sandboxMode && !gatewayFailed && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleSimulateGatewayFailure()}
                    disabled={gatewayBusy}
                  >
                    Simulate Failed Payment
                  </Button>
                )}
                <Link
                  to="/account"
                  onClick={(e) => {
                    if (gatewayBusy) e.preventDefault();
                  }}
                >
                  <Button variant="outline" disabled={gatewayBusy}>
                    Pay Later in My Account
                  </Button>
                </Link>
              </div>

              <div>
                {gatewayFailed ? (
                  <Button onClick={() => void handleRetryGatewaySession()} isLoading={gatewayBusy}>
                    Retry Gateway Session
                  </Button>
                ) : gatewaySession.sandboxMode ? (
                  <Button onClick={() => void handleCompleteSandboxPayment()} isLoading={gatewayBusy}>
                    Complete Verified Test Payment
                  </Button>
                ) : (
                  <p className="text-xs font-medium text-[#4B5563]">
                    Complete verification in your gateway window or review status in My Account.
                  </p>
                )}
              </div>
            </div>
          </div>

          <aside className="rounded-3xl border border-gray-200 bg-white p-6 shadow-xs lg:col-span-5">
            <h2 className="text-lg font-bold text-[#111827]">Order Summary</h2>
            <ul className="mt-4 divide-y divide-gray-100 text-sm">
              {pendingGatewayOrder.items.map((item) => (
                <li key={item.productId} className="flex justify-between gap-3 py-2.5">
                  <span className="text-[#1F2937]">
                    {item.productName} × {item.quantity}
                  </span>
                  <span className="font-semibold text-[#111827]">
                    {formatCurrency(item.lineTotal, gatewaySession.currency)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-gray-200 pt-4 text-sm">
              <div className="flex justify-between text-[#4B5563]">
                <dt>Subtotal</dt>
                <dd>{formatCurrency(pendingGatewayOrder.subtotal, gatewaySession.currency)}</dd>
              </div>
              <div className="flex justify-between text-[#4B5563]">
                <dt>Shipping</dt>
                <dd>
                  {pendingGatewayOrder.shippingFee === 0
                    ? 'Free'
                    : formatCurrency(pendingGatewayOrder.shippingFee, gatewaySession.currency)}
                </dd>
              </div>
              <div className="flex justify-between text-[#4B5563]">
                <dt>GST (18%)</dt>
                <dd>{formatCurrency(pendingGatewayOrder.taxAmount, gatewaySession.currency)}</dd>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-3 text-base font-bold text-[#111827]">
                <dt>Order Total</dt>
                <dd>{formatCurrency(pendingGatewayOrder.totalAmount, gatewaySession.currency)}</dd>
              </div>
            </dl>
          </aside>
        </div>
      </div>
    );
  }

  if (cartLoading) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-3xl items-center justify-center px-4 py-16">
        <LoadingSpinner size="lg" label="Loading checkout summary..." />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          title="Your cart is empty"
          description="Add products to your cart before proceeding to checkout."
          action={
            <Link to="/products">
              <Button>Browse Catalog</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const hasStockConflict = items.some((item) => item.quantity > item.product.stock || item.product.stock <= 0);

  const validate = (): boolean => {
    const nextErrors: CheckoutFormErrors = {};
    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();
    const trimmedStreet = street.trim();
    const trimmedCity = city.trim();
    const trimmedState = state.trim();
    const trimmedPostal = postalCode.trim();
    const trimmedCountry = country.trim();

    if (!isRequired(trimmedName)) nextErrors.fullName = 'Recipient full name is required.';
    else if (trimmedName.length > 120) nextErrors.fullName = 'Recipient name must not exceed 120 characters.';

    if (IS_MOCK_MODE) {
      if (!isRequired(email)) nextErrors.email = 'Email address is required.';
      else if (!isValidEmail(email)) nextErrors.email = 'Enter a valid email address.';
    }

    if (!isRequired(trimmedPhone)) nextErrors.phone = 'Phone number is required.';
    else if (!isValidPhone(trimmedPhone)) nextErrors.phone = 'Enter a valid phone number.';
    else if (trimmedPhone.length > 30) nextErrors.phone = 'Phone number must not exceed 30 characters.';

    if (!isRequired(trimmedStreet)) nextErrors.street = 'Street address is required.';
    else if (trimmedStreet.length > 255) nextErrors.street = 'Street address must not exceed 255 characters.';

    if (!isRequired(trimmedCity)) nextErrors.city = 'City is required.';
    else if (trimmedCity.length > 100) nextErrors.city = 'City must not exceed 100 characters.';

    if (!isRequired(trimmedState)) nextErrors.state = 'State / Region is required.';
    else if (trimmedState.length > 100) nextErrors.state = 'State must not exceed 100 characters.';

    if (!isRequired(trimmedPostal)) nextErrors.postalCode = 'Postal code is required.';
    else if (trimmedPostal.length > 20) nextErrors.postalCode = 'Postal code must not exceed 20 characters.';

    if (!isRequired(trimmedCountry)) nextErrors.country = 'Country is required.';
    else if (trimmedCountry.length > 100) nextErrors.country = 'Country must not exceed 100 characters.';

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handlePlaceOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current || isSubmitting) {
      return;
    }

    setSubmitError(null);

    if (!IS_MOCK_MODE && cartSyncError) {
      setSubmitError('Please resolve your cart synchronization error before placing the order.');
      return;
    }

    if (!validate()) return;

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      if (IS_MOCK_MODE) {
        const order = placeDemoOrder({
          customerId: user?.id || 'cust-001',
          customerName: fullName.trim(),
          customerEmail: email.trim(),
          items,
          subtotal: summary.subtotal,
          shippingFee: summary.shippingFee,
          taxAmount: summary.taxAmount,
          totalAmount: summary.total,
          paymentMethod,
          shippingAddress: {
            street: street.trim(),
            city: city.trim(),
            state: state.trim(),
            postalCode: postalCode.trim(),
            country: country.trim(),
          },
        });

        await clearCart();
        setConfirmedOrder(order);
        scrollToTopSafe();
        return;
      }

      const useGatewayCheckout = paymentMethod !== 'COD_DEMO';
      const shippingAddressPayload = {
        recipientName: fullName.trim(),
        phone: phone.trim(),
        street: street.trim(),
        addressLine2: addressLine2.trim() || undefined,
        city: city.trim(),
        state: state.trim(),
        postalCode: postalCode.trim(),
        country: country.trim(),
      };
      const createdOrder = await checkoutService.placeOrder({
        shippingAddressId: addressMode === 'saved' ? selectedAddressId : null,
        shippingAddress: shippingAddressPayload,
        paymentMethod,
        useCartItems: true,
        gatewayCheckout: useGatewayCheckout,
      });

      if (addressMode === 'custom' && saveToAddressBook) {
        try {
          await addressService.createAddress({
            ...shippingAddressPayload,
            addressType: 'HOME',
          });
        } catch {
          // Order already succeeded; address save failure should not fail checkout
        }
      }

      if (useGatewayCheckout) {
        try {
          const session = await paymentService.createGatewayOrder(createdOrder.id, paymentMethod);
          setPendingGatewayOrder(createdOrder);
          setGatewaySession(session);
          setGatewayError(null);
          setGatewayFailed(false);
        } catch (gatewayErr) {
          setPendingGatewayOrder(createdOrder);
          setGatewaySession(null);
          setGatewayFailed(true);
          setGatewayError(normalizeAxiosError(gatewayErr).message);
        }
        await refreshCart();
        void reloadCatalog();
        return;
      }

      await refreshCart();
      void reloadCatalog();
      setConfirmedOrder(createdOrder);
      scrollToTopSafe();
    } catch (err) {
      const normalized = normalizeAxiosError(err);
      const mappedFields = mapBackendFieldErrors(normalized.fieldErrors);
      if (Object.values(mappedFields).some(Boolean)) {
        setErrors((prev) => ({ ...prev, ...mappedFields }));
      }
      setSubmitError(normalized.message);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="sk-page-container py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#111827] sm:text-[34px]">
            Checkout
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Complete your delivery details and select a payment method.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] px-3 py-1 text-xs font-semibold text-[#B45309] ring-1 ring-[#B45309]/20">
          <Lock className="h-3.5 w-3.5" />
          Demo Payment Flow (No Real Charge)
        </span>
      </div>

      {/* Step Indicator */}
      <ol aria-label="Checkout steps" className="mt-6 grid grid-cols-3 gap-2 text-xs font-semibold">
        <li className="flex items-center gap-2 rounded-xl border border-[#4F46E5] bg-[#EEF2FF] px-3 py-2 text-[#4338CA]">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-white">
            1
          </span>
          <span className="truncate">Address &amp; Payment</span>
        </li>
        <li className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-[#4B5563]">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-200 text-[#1F2937]">
            2
          </span>
          <span className="truncate">Verification</span>
        </li>
        <li className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-[#4B5563]">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-200 text-[#1F2937]">
            3
          </span>
          <span className="truncate">Confirmation</span>
        </li>
      </ol>

      {cartSyncError && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          <span>{cartSyncError}</span>
          <Button variant="outline" size="sm" onClick={() => void retrySync()}>
            Retry Cart Sync
          </Button>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </span>
          <div className="flex items-center gap-2">
            <Link to="/cart">
              <Button variant="outline" size="sm">
                Review Cart
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={() => setSubmitError(null)}>
              Dismiss
            </Button>
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => void handlePlaceOrder(e)}
        noValidate
        className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12"
      >
        <div className="space-y-6 lg:col-span-7">
          {/* Delivery Address */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-[#111827]">
                1. Delivery Address
              </h2>
              {addressesLoading && (
                <span className="text-xs text-[#6B7280]">Loading saved addresses...</span>
              )}
            </div>

            {addressesError && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                <span>Could not load saved addresses ({addressesError}). Enter an address below.</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void loadAddresses()}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                >
                  Retry
                </Button>
              </div>
            )}

            {!IS_MOCK_MODE && savedAddresses.length > 0 && (
              <div className="mt-4 space-y-2.5">
                <p className="text-xs font-semibold tracking-wider text-[#6B7280] uppercase">
                  Saved Addresses
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {savedAddresses.map((addr) => {
                    const isSelected =
                      addressMode === 'saved' && selectedAddressId === addr.id;
                    return (
                      <label
                        key={addr.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-left transition-colors ${
                          isSelected
                            ? 'border-[#4F46E5] bg-[#EEF2FF]/60'
                            : 'border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="savedAddressOption"
                          checked={isSelected}
                          onChange={() => handleSelectSavedAddress(addr)}
                          className="mt-1 h-4 w-4 border-gray-300 text-[#4F46E5] focus:ring-[#4F46E5]"
                        />
                        <div className="min-w-0 flex-1 text-[13px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#111827]">
                              {addr.recipientName || user?.name}
                            </span>
                            {addr.isDefault && (
                              <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-xs font-semibold text-[#4F46E5]">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[#4B5563]">
                            {addr.street}, {addr.city}, {addr.state} {addr.postalCode}
                          </p>
                          <p className="mt-0.5 text-[#6B7280]">
                            {addr.country}
                            {addr.phone ? ` • ${addr.phone}` : ''}
                          </p>
                        </div>
                      </label>
                    );
                  })}

                  <button
                    type="button"
                    onClick={handleSelectCustomAddress}
                    className={`flex items-center gap-2.5 rounded-xl border border-dashed p-3.5 text-left text-xs font-semibold transition-colors ${
                      addressMode === 'custom'
                        ? 'border-[#4F46E5] bg-[#EEF2FF]/60 text-[#4F46E5]'
                        : 'border-gray-300 text-[#4B5563] hover:bg-gray-50'
                    }`}
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    <span>Deliver to a different address</span>
                  </button>
                </div>
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input
                  label="Recipient Full Name"
                  required
                  disabled={isSubmitting}
                  autoComplete="name"
                  value={fullName}
                  onChange={handleAddressFieldChange(setFullName, 'fullName')}
                  error={errors.fullName}
                  placeholder="Aarav Mehta"
                />
              </div>
              <Input
                label="Email Address"
                type="email"
                required
                disabled={isSubmitting}
                autoComplete="email"
                value={email}
                readOnly={!IS_MOCK_MODE}
                onChange={(e) => setEmail(e.target.value)}
                error={errors.email}
                helperText={
                  !IS_MOCK_MODE
                    ? 'Order receipts and history belong to your signed-in account.'
                    : undefined
                }
                placeholder="you@example.com"
                className={!IS_MOCK_MODE ? 'bg-gray-50 text-[#4B5563]' : ''}
              />
              <Input
                label="Phone Number"
                type="tel"
                required
                disabled={isSubmitting}
                autoComplete="tel"
                value={phone}
                onChange={handleAddressFieldChange(setPhone, 'phone')}
                error={errors.phone}
                placeholder="+91 98765 43210"
              />
              <div className="sm:col-span-2">
                <Input
                  label="Street Address"
                  required
                  disabled={isSubmitting}
                  autoComplete="address-line1"
                  value={street}
                  onChange={handleAddressFieldChange(setStreet, 'street')}
                  error={errors.street}
                  placeholder="742 Market Street, Apt 5B"
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  label="Apartment / Suite / Landmark (Optional)"
                  disabled={isSubmitting}
                  autoComplete="address-line2"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  placeholder="Floor, building, or nearby landmark"
                />
              </div>
              <Input
                label="City"
                required
                disabled={isSubmitting}
                autoComplete="address-level2"
                value={city}
                onChange={handleAddressFieldChange(setCity, 'city')}
                error={errors.city}
                placeholder="Bengaluru"
              />
              <Input
                label="State / Province"
                required
                disabled={isSubmitting}
                autoComplete="address-level1"
                value={state}
                onChange={handleAddressFieldChange(setState, 'state')}
                error={errors.state}
                placeholder="Karnataka"
              />
              <Input
                label="Postal Code"
                required
                disabled={isSubmitting}
                autoComplete="postal-code"
                value={postalCode}
                onChange={handleAddressFieldChange(setPostalCode, 'postalCode')}
                error={errors.postalCode}
                placeholder="560001"
              />
              <Input
                label="Country"
                required
                disabled={isSubmitting}
                autoComplete="country-name"
                value={country}
                onChange={handleAddressFieldChange(setCountry, 'country')}
                error={errors.country}
                placeholder="India"
              />
            </div>

            {!IS_MOCK_MODE && addressMode === 'custom' && (
              <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs font-medium text-[#1F2937]">
                <input
                  type="checkbox"
                  disabled={isSubmitting}
                  checked={saveToAddressBook}
                  onChange={(e) => setSaveToAddressBook(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-[#4F46E5] focus:ring-[#4F46E5]"
                />
                <span>Save this delivery address to my address book</span>
              </label>
            )}

            {!IS_MOCK_MODE && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-[#4B5563]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />
                <span>
                  {addressMode === 'saved' && selectedAddressId
                    ? 'Delivering to your selected saved address. Editing fields above submits a custom address for this order.'
                    : saveToAddressBook
                    ? 'This delivery address will also be saved to your address book.'
                    : 'Custom delivery addresses entered here are stored on this order only.'}
                </span>
              </p>
            )}
          </section>

          {/* Payment Method Selection */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-semibold text-[#111827]">
              2. Payment Method
            </h2>
            <p className="mt-1 text-xs text-[#6B7280]">
              Online payments initialize a server-verified Razorpay-compatible gateway session; raw card data is never stored.
            </p>

            <div className="mt-4 space-y-3">
              {[
                {
                  id: 'CARD_DEMO' as PaymentMethod,
                  title: 'Credit / Debit Card (Payment Gateway)',
                  subtitle: 'Opens Razorpay-compatible checkout session with HMAC server verification.',
                  icon: CreditCard,
                },
                {
                  id: 'UPI_DEMO' as PaymentMethod,
                  title: 'UPI / NetBanking Wallet (Payment Gateway)',
                  subtitle: 'Server-verified online gateway authorization and instant confirmation.',
                  icon: Smartphone,
                },
                {
                  id: 'COD_DEMO' as PaymentMethod,
                  title: 'Cash on Delivery (COD)',
                  subtitle: 'Pay upon physical parcel arrival.',
                  icon: Truck,
                },
              ].map(({ id, title, subtitle, icon: Icon }) => (
                <label
                  key={id}
                  className={`flex cursor-pointer items-start gap-3.5 rounded-xl border p-4 transition-colors ${
                    paymentMethod === id
                      ? 'border-[#4F46E5] bg-[#EEF2FF]/60'
                      : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === id}
                    onChange={() => setPaymentMethod(id)}
                    className="mt-1 h-4 w-4 border-gray-300 text-[#4F46E5] focus:ring-[#4F46E5]"
                  />
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#4F46E5]" />
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">{title}</p>
                    <p className="mt-0.5 text-xs text-[#6B7280]">{subtitle}</p>
                  </div>
                </label>
              ))}
            </div>
          </section>
        </div>

        {/* Order Summary Sidebar */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-bold text-[#111827]">Order Summary</h2>

            <ul className="mt-4 max-h-72 divide-y divide-gray-100 overflow-y-auto pr-1">
              {items.map(({ product, quantity }) => (
                <li key={product.id} className="flex items-center gap-3 py-3">
                  <img
                    src={product.images[0] || FALLBACK_PRODUCT_IMAGE}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                    }}
                    alt={product.name}
                    className="h-14 w-14 rounded-lg border border-gray-200 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#111827]">
                      {product.name}
                    </p>
                    <p className="text-xs text-[#6B7280]">Qty: {quantity}</p>
                    {quantity > product.stock && (
                      <p className="text-xs font-medium text-[#DC2626]">
                        Only {product.stock} available in stock
                      </p>
                    )}
                  </div>
                  <span className="text-sm font-semibold text-[#111827]">
                    {formatCurrency(product.price * quantity, summary.currency)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2.5 border-t border-b border-gray-200 py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#6B7280]">Subtotal</dt>
                <dd className="font-semibold text-[#111827]">
                  {formatCurrency(summary.subtotal, summary.currency)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6B7280]">Shipping</dt>
                <dd className="font-semibold text-[#111827]">
                  {summary.shippingFee === 0
                    ? 'Free'
                    : formatCurrency(summary.shippingFee, summary.currency)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6B7280]">Estimated GST (18%)</dt>
                <dd className="font-semibold text-[#111827]">
                  {formatCurrency(summary.taxAmount, summary.currency)}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-base font-bold text-[#111827]">Total</span>
              <span className="text-2xl font-extrabold text-[#111827]">
                {formatCurrency(summary.total, summary.currency)}
              </span>
            </div>

            {hasStockConflict && (
              <p className="mt-3 text-xs font-medium text-[#DC2626]">
                One or more items exceed available stock. Adjust quantities in your cart or submit to verify server stock.
              </p>
            )}

            <Button
              type="submit"
              size="lg"
              fullWidth
              isLoading={isSubmitting}
              disabled={isSubmitting || Boolean(cartSyncError)}
              className="mt-6"
            >
              {isSubmitting
                ? 'Initializing Order...'
                : paymentMethod === 'COD_DEMO'
                ? 'Place COD Order'
                : 'Proceed to Payment Gateway'}
            </Button>
          </div>
        </aside>
      </form>
    </div>
  );
};
