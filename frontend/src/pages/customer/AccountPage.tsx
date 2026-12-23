import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Edit3,
  LogOut,
  Package,
  RefreshCw,
  Shield,
  Truck,
  User as UserIcon,
} from 'lucide-react';
import {
  CancellationRequest,
  CustomerAddress,
  Order,
  OrderRefund,
  OrderShipment,
  OrderStatus,
  PaymentTransaction,
} from '../../types';
import { useAuth } from '../../hooks/useAuth';
import { useStoreData } from '../../hooks/useStoreData';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { addressService } from '../../services/addressService';
import { cancellationService } from '../../services/cancellationService';
import { orderService } from '../../services/orderService';
import { paymentService } from '../../services/paymentService';
import { shipmentService } from '../../services/shipmentService';
import { DEFAULT_CURRENCY, formatCurrency, formatDate } from '../../utils/formatters';
import { isRequired, isValidPhone } from '../../utils/validators';
import {
  BadgeTone,
  Button,
  EmptyState,
  Input,
  LoadingSpinner,
  Modal,
  StatusBadge,
  getOrderStatusTone,
  getWorkflowStatusTone,
} from '../../components/common';
import { AddressBookSection } from '../../components/customer/AddressBookSection';
import { NotificationsAndReviewsSection } from '../../components/customer/NotificationsAndReviewsSection';

const ORDER_STAGES: OrderStatus[] = [
  'PENDING',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
];

const FALLBACK_ORDER_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=80';

interface ProfileFormErrors {
  fullName?: string;
  phone?: string;
  avatarUrl?: string;
}

function getAccountStatusTone(status?: string): BadgeTone {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'SUSPENDED':
      return 'error';
    case 'INACTIVE':
    default:
      return 'neutral';
  }
}

export const AccountPage: React.FC = () => {
  const { user, isAuthenticated, logout, updateProfile } = useAuth();
  const { orders: demoOrders } = useStoreData();

  // Profile editor state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAvatarUrl, setProfileAvatarUrl] = useState('');
  const [profileErrors, setProfileErrors] = useState<ProfileFormErrors>({});
  const [profileSubmitError, setProfileSubmitError] = useState<string | null>(null);
  const [profileSuccessMessage, setProfileSuccessMessage] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const savingProfileRef = useRef(false);

  // Saved addresses state
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [addressesLoading, setAddressesLoading] = useState<boolean>(!IS_MOCK_MODE);
  const [addressesError, setAddressesError] = useState<string | null>(null);

  // Order history & modal detail state
  const [remoteOrders, setRemoteOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState<boolean>(!IS_MOCK_MODE);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderDetailLoading, setOrderDetailLoading] = useState(false);
  const [orderDetailError, setOrderDetailError] = useState<string | null>(null);
  const [orderShipment, setOrderShipment] = useState<OrderShipment | null>(null);
  const [orderCancellations, setOrderCancellations] = useState<CancellationRequest[]>([]);
  const [orderRefunds, setOrderRefunds] = useState<OrderRefund[]>([]);
  const [orderTransactions, setOrderTransactions] = useState<PaymentTransaction[]>([]);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);
  const cancelBusyRef = useRef(false);
  const [cancelFeedback, setCancelFeedback] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [retryPayBusy, setRetryPayBusy] = useState(false);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('ALL');

  const userId = user?.id;

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [user?.avatarUrl]);

  const loadAccountAddresses = useCallback(async () => {
    if (IS_MOCK_MODE || !isAuthenticated || !userId) {
      setAddressesLoading(false);
      setAddressesError(null);
      return;
    }

    setAddressesLoading(true);
    setAddressesError(null);
    try {
      const list = await addressService.listMyAddresses();
      setSavedAddresses(list);
    } catch (err) {
      setAddressesError(normalizeAxiosError(err).message);
      setSavedAddresses([]);
    } finally {
      setAddressesLoading(false);
    }
  }, [isAuthenticated, userId]);

  const loadOrders = useCallback(async () => {
    if (IS_MOCK_MODE || !isAuthenticated || !userId) {
      setOrdersLoading(false);
      setOrdersError(null);
      return;
    }

    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const list = await orderService.fetchMyOrders();
      setRemoteOrders(list);
    } catch (err) {
      setOrdersError(normalizeAxiosError(err).message);
      setRemoteOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, [isAuthenticated, userId]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    void loadAccountAddresses();
  }, [loadAccountAddresses]);

  const startEditProfile = () => {
    if (!user) return;
    setProfileName(user.name);
    setProfilePhone(user.phone || '');
    setProfileAvatarUrl(user.avatarUrl || '');
    setProfileErrors({});
    setProfileSubmitError(null);
    setProfileSuccessMessage(null);
    setIsEditingProfile(true);
  };

  const cancelEditProfile = () => {
    setIsEditingProfile(false);
    setProfileErrors({});
    setProfileSubmitError(null);
  };

  const validateProfile = (): boolean => {
    const nextErrors: ProfileFormErrors = {};
    const trimmedName = profileName.trim();
    const trimmedPhone = profilePhone.trim();
    const trimmedAvatar = profileAvatarUrl.trim();

    if (!isRequired(trimmedName)) {
      nextErrors.fullName = 'Full name is required.';
    } else if (trimmedName.length > 120) {
      nextErrors.fullName = 'Full name must not exceed 120 characters.';
    }

    if (trimmedPhone) {
      if (trimmedPhone.length > 30) {
        nextErrors.phone = 'Phone must not exceed 30 characters.';
      } else if (!isValidPhone(trimmedPhone)) {
        nextErrors.phone = 'Enter a valid phone number.';
      }
    }

    if (trimmedAvatar && trimmedAvatar.length > 500) {
      nextErrors.avatarUrl = 'Avatar URL must not exceed 500 characters.';
    }

    setProfileErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingProfileRef.current || isSavingProfile) return;

    setProfileSubmitError(null);
    setProfileSuccessMessage(null);
    if (!validateProfile()) return;

    savingProfileRef.current = true;
    setIsSavingProfile(true);
    try {
      await updateProfile({
        fullName: profileName.trim(),
        phone: profilePhone.trim() || null,
        avatarUrl: profileAvatarUrl.trim() || null,
      });
      setIsEditingProfile(false);
      setProfileSuccessMessage('Profile updated successfully.');
    } catch (err) {
      const normalized = normalizeAxiosError(err);
      if (normalized.fieldErrors) {
        setProfileErrors((prev) => ({
          ...prev,
          fullName: normalized.fieldErrors?.fullName,
          phone: normalized.fieldErrors?.phone,
          avatarUrl: normalized.fieldErrors?.avatarUrl,
        }));
      }
      setProfileSubmitError(normalized.message);
    } finally {
      savingProfileRef.current = false;
      setIsSavingProfile(false);
    }
  };

  const openOrderDetails = async (order: Order) => {
    setSelectedOrder(order);
    setOrderDetailError(null);
    setCancelReason('');
    setCancelFeedback(null);
    setCancelError(null);

    if (IS_MOCK_MODE) {
      setOrderDetailLoading(false);
      setOrderShipment(null);
      setOrderCancellations([]);
      setOrderRefunds([]);
      setOrderTransactions([]);
      return;
    }

    setOrderDetailLoading(true);
    try {
      const [freshOrder, shipmentRes, cancelRes, refundRes, txRes] = await Promise.allSettled([
        orderService.getOrderById(order.id),
        shipmentService.getOrderShipment(order.id),
        cancellationService.getOrderCancellations(order.id),
        cancellationService.getOrderRefunds(order.id),
        paymentService.getOrderTransactions(order.id),
      ]);

      if (freshOrder.status === 'fulfilled') {
        setSelectedOrder(freshOrder.value);
      } else {
        setOrderDetailError(normalizeAxiosError(freshOrder.reason).message);
      }
      setOrderShipment(shipmentRes.status === 'fulfilled' ? shipmentRes.value : null);
      setOrderCancellations(cancelRes.status === 'fulfilled' ? cancelRes.value : []);
      setOrderRefunds(refundRes.status === 'fulfilled' ? refundRes.value : []);
      setOrderTransactions(txRes.status === 'fulfilled' ? txRes.value : []);
    } catch (err) {
      setOrderDetailError(normalizeAxiosError(err).message);
    } finally {
      setOrderDetailLoading(false);
    }
  };

  const handleRequestCancellation = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedOrder || cancelBusyRef.current || cancelBusy || IS_MOCK_MODE) return;
    if (cancelReason.trim().length < 5) {
      setCancelError('Please provide a cancellation reason of at least 5 characters.');
      return;
    }
    cancelBusyRef.current = true;
    setCancelBusy(true);
    setCancelError(null);
    setCancelFeedback(null);
    try {
      const created = await cancellationService.requestCancellation(selectedOrder.id, cancelReason);
      setCancelReason('');
      setOrderCancellations((prev) => [created, ...prev]);
      setCancelFeedback('Cancellation request submitted for admin review.');
    } catch (err) {
      setCancelError(normalizeAxiosError(err).message);
    } finally {
      cancelBusyRef.current = false;
      setCancelBusy(false);
    }
  };

  const handleRetryAndCompleteSandboxPayment = async () => {
    if (!selectedOrder || retryPayBusy || IS_MOCK_MODE) return;
    setRetryPayBusy(true);
    setOrderDetailError(null);
    try {
      const session = await paymentService.retryGatewayPayment(
        selectedOrder.id,
        selectedOrder.paymentMethod
      );
      if (session.sandboxMode) {
        await paymentService.completeSandboxPayment(
          selectedOrder.id,
          session.paymentId,
          session.gatewayOrderId
        );
      }
      await openOrderDetails(selectedOrder);
      await loadOrders();
    } catch (err) {
      setOrderDetailError(normalizeAxiosError(err).message);
    } finally {
      setRetryPayBusy(false);
    }
  };

  const retryOrderDetail = () => {
    if (selectedOrder) {
      void openOrderDetails(selectedOrder);
    }
  };

  if (!isAuthenticated || !user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={<UserIcon className="h-7 w-7" />}
          title="Sign in to view your account"
          description="Access your profile details, saved addresses, and order history."
          action={
            <Link to="/login">
              <Button size="lg">Go to Sign In</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const displayAddresses =
    !IS_MOCK_MODE && savedAddresses.length > 0
      ? savedAddresses
      : user.addresses && user.addresses.length > 0
      ? user.addresses
      : user.defaultAddress
      ? [user.defaultAddress]
      : [];

  const myOrders = IS_MOCK_MODE
    ? demoOrders.filter(
        (o) =>
          o.customerId === user.id ||
          o.customerEmail.toLowerCase() === user.email.toLowerCase()
      )
    : remoteOrders;

  const filteredOrders =
    orderStatusFilter === 'ALL'
      ? myOrders
      : myOrders.filter((o) => o.status === orderStatusFilter);

  const currentStageIndex = selectedOrder
    ? ORDER_STAGES.indexOf(selectedOrder.status)
    : -1;

  return (
    <div className="sk-page-container py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#111827] sm:text-[34px]">
            My Account
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Manage your profile, saved addresses, and ShopKart orders
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={logout}
          leftIcon={<LogOut className="h-4 w-4" />}
        >
          Sign Out
        </Button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Customer Profile & Saved Addresses */}
        <div className="space-y-6 lg:col-span-4">
          {/* Customer Profile Card */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                {user.avatarUrl && !avatarLoadFailed ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    decoding="async"
                    onError={() => setAvatarLoadFailed(true)}
                    className="h-14 w-14 shrink-0 rounded-full border border-gray-200 object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-lg font-bold text-white">
                    {user.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-lg font-bold text-[#111827]">
                    {user.name}
                  </h2>
                  <p className="truncate text-sm text-[#4B5563]">{user.email}</p>
                </div>
              </div>
              {!isEditingProfile && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={startEditProfile}
                  leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                  className="shrink-0"
                >
                  Edit
                </Button>
              )}
            </div>

            {profileSuccessMessage && (
              <div
                role="status"
                className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-green-200 bg-green-50 px-3.5 py-2.5 text-xs font-medium text-[#16A34A]"
              >
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{profileSuccessMessage}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setProfileSuccessMessage(null)}
                  className="text-xs font-semibold underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {isEditingProfile ? (
              <form
                onSubmit={(e) => void handleSaveProfile(e)}
                noValidate
                className="mt-5 space-y-4 border-t border-gray-100 pt-5"
              >
                {profileSubmitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-[#DC2626]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{profileSubmitError}</span>
                  </div>
                )}

                <Input
                  label="Full Name"
                  required
                  value={profileName}
                  onChange={(e) => {
                    setProfileName(e.target.value);
                    if (profileErrors.fullName) {
                      setProfileErrors((prev) => ({ ...prev, fullName: undefined }));
                    }
                  }}
                  error={profileErrors.fullName}
                  placeholder="Aarav Mehta"
                />

                <Input
                  label="Phone Number"
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => {
                    setProfilePhone(e.target.value);
                    if (profileErrors.phone) {
                      setProfileErrors((prev) => ({ ...prev, phone: undefined }));
                    }
                  }}
                  error={profileErrors.phone}
                  placeholder="+91 98765 43210"
                />

                <Input
                  label="Avatar URL (Optional)"
                  type="url"
                  value={profileAvatarUrl}
                  onChange={(e) => {
                    setProfileAvatarUrl(e.target.value);
                    if (profileErrors.avatarUrl) {
                      setProfileErrors((prev) => ({ ...prev, avatarUrl: undefined }));
                    }
                  }}
                  error={profileErrors.avatarUrl}
                  placeholder="https://example.com/avatar.jpg"
                />

                <Input
                  label="Email Address"
                  value={user.email}
                  readOnly
                  helperText="Email, role, and account status are managed by the system."
                  className="bg-gray-50 text-[#6B7280]"
                />

                <div className="flex items-center gap-2.5 pt-1">
                  <Button
                    type="submit"
                    size="sm"
                    isLoading={isSavingProfile}
                    disabled={isSavingProfile}
                  >
                    {isSavingProfile ? 'Saving...' : 'Save Changes'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={cancelEditProfile}
                    disabled={isSavingProfile}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <div className="mt-6 space-y-3.5 border-t border-gray-100 pt-5 text-sm">
                <div>
                  <p className="text-xs font-semibold text-[#6B7280] uppercase">Phone</p>
                  <p className="mt-0.5 font-medium text-[#111827]">
                    {user.phone || 'Not provided'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#6B7280] uppercase">Role</p>
                    <p className="mt-0.5 flex items-center gap-1 font-medium text-[#111827]">
                      <Shield className="h-3.5 w-3.5 text-[#4F46E5]" />
                      <span>{user.role}</span>
                    </p>
                  </div>
                  {user.status && (
                    <div>
                      <p className="text-xs font-semibold text-[#6B7280] uppercase">
                        Status
                      </p>
                      <div className="mt-0.5">
                        <StatusBadge
                          label={user.status}
                          tone={getAccountStatusTone(user.status)}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {user.createdAt && (
                  <div>
                    <p className="text-xs font-semibold text-[#6B7280] uppercase">
                      Member Since
                    </p>
                    <p className="mt-0.5 font-medium text-[#111827]">
                      {formatDate(user.createdAt)}
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>

          <AddressBookSection
            addresses={displayAddresses}
            defaultRecipientName={user.name}
            isLoading={addressesLoading}
            error={addressesError}
            onRefresh={loadAccountAddresses}
          />
        </div>

        {/* Right Column: My Orders */}
        <section className="lg:col-span-8">
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#111827]">My Orders</h2>
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-[#4B5563]">
                  {ordersLoading
                    ? 'Loading...'
                    : `${filteredOrders.length} ${filteredOrders.length === 1 ? 'order' : 'orders'}`}
                </span>
                {!IS_MOCK_MODE && !ordersLoading && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void loadOrders()}
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  >
                    Refresh
                  </Button>
                )}
              </div>
            </div>

            {myOrders.length > 0 && !ordersLoading && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {['ALL', 'PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    aria-pressed={orderStatusFilter === st}
                    onClick={() => setOrderStatusFilter(st)}
                    className={`min-h-9 rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
                      orderStatusFilter === st
                        ? 'bg-[#4F46E5] text-white'
                        : 'border border-gray-200 bg-[#F9FAFB] text-[#4B5563] hover:bg-gray-100 hover:text-[#111827]'
                    }`}
                  >
                    {st === 'ALL' ? 'All Orders' : st}
                  </button>
                ))}
              </div>
            )}

            {ordersLoading ? (
              <div className="py-10">
                <LoadingSpinner label="Loading your order history..." />
              </div>
            ) : ordersError ? (
              <div
                role="alert"
                className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
              >
                <span>{ordersError}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void loadOrders()}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                >
                  Retry
                </Button>
              </div>
            ) : myOrders.length === 0 ? (
              <div className="mt-6">
                <EmptyState
                  icon={<Package className="h-6 w-6" />}
                  title="No orders yet"
                  description="When you place an order at checkout, it will appear here with order details."
                  action={
                    <Link to="/products">
                      <Button>Start Shopping</Button>
                    </Link>
                  }
                />
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="mt-6">
                <EmptyState
                  title="No orders match this status"
                  description="Switch back to All Orders to see your complete purchase history."
                  action={
                    <Button variant="outline" size="sm" onClick={() => setOrderStatusFilter('ALL')}>
                      Show All Orders
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {filteredOrders.map((order) => {
                  const primaryPayment = order.payments?.[0];
                  const itemPreview = order.items
                    .map((item) => `${item.productName} × ${item.quantity}`)
                    .join(', ');

                  return (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-gray-200 p-4 transition-colors hover:border-gray-300"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-[#111827]">
                              {order.orderNumber}
                            </p>
                            <span className="text-xs text-[#4B5563]">#{order.id}</span>
                          </div>
                          <p className="text-xs text-[#4B5563]">
                            Placed {formatDate(order.createdAt)} • {order.items.length}{' '}
                            {order.items.length === 1 ? 'item' : 'items'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          {primaryPayment?.status === 'FAILED' && (
                            <StatusBadge label="PAYMENT FAILED" tone="error" />
                          )}
                          <StatusBadge
                            label={order.status}
                            tone={getOrderStatusTone(order.status)}
                          />
                          <span className="text-base font-bold text-[#111827]">
                            {formatCurrency(order.totalAmount, DEFAULT_CURRENCY)}
                          </span>
                        </div>
                      </div>

                      {itemPreview && (
                        <p className="mt-2.5 truncate text-xs text-[#4B5563]">
                          {itemPreview}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-4 text-xs text-[#4B5563]">
                          <span className="flex items-center gap-1.5">
                            <Truck className="h-4 w-4 text-[#4F46E5]" />
                            <span>
                              {order.estimatedDelivery || `Status: ${order.status}`}
                            </span>
                          </span>
                          {primaryPayment && (
                            <span className="flex items-center gap-1.5">
                              <CreditCard className="h-3.5 w-3.5 text-[#4F46E5]" />
                              <span>
                                {primaryPayment.paymentMethod} • {primaryPayment.status}
                              </span>
                            </span>
                          )}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void openOrderDetails(order)}
                        >
                          View Details & Track
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      <NotificationsAndReviewsSection />

      {/* Order Details Modal */}
      <Modal
        isOpen={Boolean(selectedOrder)}
        onClose={() => {
          setSelectedOrder(null);
          setOrderDetailError(null);
        }}
        title={
          selectedOrder
            ? `Order ${selectedOrder.orderNumber} (#${selectedOrder.id})`
            : 'Order Details'
        }
        description={
          selectedOrder
            ? `Placed on ${formatDate(selectedOrder.createdAt)} • Updated ${formatDate(
                selectedOrder.updatedAt
              )}`
            : undefined
        }
        size="lg"
        footer={
          <Button
            variant="outline"
            onClick={() => {
              setSelectedOrder(null);
              setOrderDetailError(null);
            }}
          >
            Close
          </Button>
        }
      >
        {selectedOrder && (
          <div className="space-y-6">
            {orderDetailLoading && (
              <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-[#F9FAFB] px-3.5 py-2.5 text-xs text-[#6B7280]">
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#4F46E5]" />
                <span>Refreshing latest order details...</span>
              </div>
            )}

            {orderDetailError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#DC2626]"
              >
                <span>{orderDetailError}</span>
                <Button variant="outline" size="sm" onClick={retryOrderDetail}>
                  Retry
                </Button>
              </div>
            )}

            {/* Current Order Status */}
            <div className="rounded-2xl border border-gray-200 bg-[#F9FAFB] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold tracking-wider text-[#6B7280] uppercase">
                  Current Order Status
                </p>
                <StatusBadge
                  label={selectedOrder.status}
                  tone={getOrderStatusTone(selectedOrder.status)}
                />
              </div>

              {selectedOrder.status === 'CANCELLED' ? (
                <div className="mt-3 flex items-center gap-2 text-sm font-semibold text-[#DC2626]">
                  <span>This order was cancelled.</span>
                </div>
              ) : selectedOrder.status === 'REFUNDED' ? (
                <div className="mt-3 flex items-center gap-2 text-sm font-semibold text-amber-700">
                  <span>This order has been refunded.</span>
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-2">
                  {ORDER_STAGES.map((step, index) => {
                    const completed = index <= currentStageIndex;
                    return (
                      <div key={step} className="flex flex-col items-center text-center">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                            completed
                              ? 'bg-[#4F46E5] text-white'
                              : 'border border-gray-300 bg-white text-[#4B5563]'
                          }`}
                        >
                          {completed ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            index + 1
                          )}
                        </div>
                        <span
                          className={`mt-2 text-xs font-semibold ${
                            completed ? 'text-[#111827]' : 'text-[#4B5563]'
                          }`}
                        >
                          {step}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {selectedOrder.estimatedDelivery && (
                <p className="mt-3 text-xs text-[#6B7280]">
                  Delivery note: {selectedOrder.estimatedDelivery}
                </p>
              )}
            </div>

            {/* Items */}
            <div>
              <h3 className="text-sm font-semibold text-[#111827]">Items Ordered</h3>
              <ul className="mt-2.5 divide-y divide-gray-200 rounded-xl border border-gray-200">
                {selectedOrder.items.map((item) => (
                  <li
                    key={item.productId}
                    className="flex items-center gap-3 px-4 py-3 text-sm"
                  >
                    <img
                      src={item.productImage || FALLBACK_ORDER_IMAGE}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_ORDER_IMAGE;
                      }}
                      alt={item.productName}
                      className="h-12 w-12 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-[#111827]">
                        {item.productName}
                      </p>
                      <p className="text-xs text-[#6B7280]">
                        Qty: {item.quantity} × {formatCurrency(item.unitPrice, DEFAULT_CURRENCY)}
                      </p>
                    </div>
                    <span className="font-semibold text-[#111827]">
                      {formatCurrency(item.lineTotal, DEFAULT_CURRENCY)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Totals & Address */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-gray-200 p-4 text-xs">
                <p className="font-semibold text-[#111827]">Shipping Destination</p>
                <p className="mt-1.5 text-[#6B7280]">
                  {selectedOrder.shippingAddress.recipientName && (
                    <>
                      {selectedOrder.shippingAddress.recipientName}
                      <br />
                    </>
                  )}
                  {selectedOrder.shippingAddress.phone && (
                    <>
                      {selectedOrder.shippingAddress.phone}
                      <br />
                    </>
                  )}
                  {selectedOrder.shippingAddress.street}
                  <br />
                  {selectedOrder.shippingAddress.city},{' '}
                  {selectedOrder.shippingAddress.state}{' '}
                  {selectedOrder.shippingAddress.postalCode}
                  <br />
                  {selectedOrder.shippingAddress.country}
                </p>
              </div>
              <div className="rounded-xl border border-gray-200 p-4 text-xs">
                <p className="font-semibold text-[#111827]">Payment Summary</p>
                <div className="mt-2 space-y-1 text-[#6B7280]">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatCurrency(selectedOrder.subtotal, DEFAULT_CURRENCY)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Shipping</span>
                    <span>
                      {selectedOrder.shippingFee === 0
                        ? 'Free'
                        : formatCurrency(selectedOrder.shippingFee, DEFAULT_CURRENCY)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tax (GST)</span>
                    <span>{formatCurrency(selectedOrder.taxAmount, DEFAULT_CURRENCY)}</span>
                  </div>
                  {selectedOrder.payments?.[0] && (
                    <div className="flex justify-between">
                      <span>Payment</span>
                      <span>
                        {selectedOrder.payments[0].paymentMethod} •{' '}
                        {selectedOrder.payments[0].status}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-gray-200 pt-1.5 text-sm font-bold text-[#111827]">
                    <span>Total</span>
                    <span>{formatCurrency(selectedOrder.totalAmount, DEFAULT_CURRENCY)}</span>
                  </div>
                </div>
                {!IS_MOCK_MODE &&
                  selectedOrder.payments?.[0] &&
                  selectedOrder.payments[0].paymentMethod !== 'COD' &&
                  (selectedOrder.payments[0].status === 'FAILED' ||
                    selectedOrder.payments[0].status === 'PENDING') &&
                  selectedOrder.status !== 'CANCELLED' &&
                  selectedOrder.status !== 'REFUNDED' && (
                    <div className="mt-3">
                      <Button
                        size="sm"
                        fullWidth
                        isLoading={retryPayBusy}
                        onClick={() => void handleRetryAndCompleteSandboxPayment()}
                      >
                        Retry / Complete Gateway Payment
                      </Button>
                    </div>
                  )}
              </div>
            </div>

            {/* Manual Shipment Tracking Timeline */}
            {!IS_MOCK_MODE && (
              <div className="rounded-2xl border border-gray-200 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 text-[#4F46E5]" />
                    <span className="font-semibold text-[#111827]">Shipment Tracking</span>
                    <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-semibold text-[#6B7280]">
                      Manual Admin Tracking
                    </span>
                  </div>
                  {orderShipment && (
                    <StatusBadge
                      label={orderShipment.status}
                      tone={getWorkflowStatusTone(orderShipment.status)}
                    />
                  )}
                </div>

                {!orderShipment ? (
                  <p className="mt-2 text-[#6B7280]">
                    Shipment has not been dispatched or assigned a tracking number yet.
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    <div className="grid grid-cols-1 gap-2 rounded-xl bg-[#F9FAFB] p-3 sm:grid-cols-3">
                      <div>
                        <span className="text-[#4B5563]">Carrier: </span>
                        <strong className="text-[#111827]">{orderShipment.carrierName}</strong>
                      </div>
                      <div>
                        <span className="text-[#4B5563]">Tracking #: </span>
                        <strong className="break-all font-mono text-[#111827]">
                          {orderShipment.trackingNumber}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#4B5563]">Est. Delivery: </span>
                        <strong className="text-[#111827]">
                          {orderShipment.estimatedDeliveryDate || 'Pending update'}
                        </strong>
                      </div>
                    </div>

                    {orderShipment.history.length > 0 && (
                      <ol className="space-y-2 border-l-2 border-indigo-200 pl-3">
                        {orderShipment.history.map((entry) => (
                          <li key={entry.id}>
                            <p className="font-semibold text-[#111827]">
                              {entry.status}
                              {entry.location ? ` • ${entry.location}` : ''}
                            </p>
                            {entry.note && <p className="text-[#4B5563]">{entry.note}</p>}
                            <p className="text-xs text-[#6B7280]">
                              {formatDate(entry.createdAt)}
                            </p>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Cancellation Requests & Refunds */}
            {!IS_MOCK_MODE && (
              <div className="rounded-2xl border border-gray-200 p-4 text-xs">
                <p className="font-semibold text-[#111827]">Cancellation & Refunds</p>

                {cancelFeedback && (
                  <div
                    role="status"
                    className="mt-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-[#16A34A]"
                  >
                    {cancelFeedback}
                  </div>
                )}

                {cancelError && (
                  <div
                    role="alert"
                    className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[#DC2626]"
                  >
                    {cancelError}
                  </div>
                )}

                {orderRefunds.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {orderRefunds.map((refund) => (
                      <div
                        key={refund.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3"
                      >
                        <div>
                          <p className="font-semibold text-[#111827]">
                            Refund {refund.refundReference}
                            {refund.simulated ? ' (Sandbox/Simulated)' : ''}
                          </p>
                          <p className="text-[#4B5563]">
                            {formatCurrency(refund.amount, refund.currency)} via {refund.provider}
                            {refund.gatewayRefundId ? ` • ${refund.gatewayRefundId}` : ''}
                          </p>
                        </div>
                        <StatusBadge
                          label={refund.status}
                          tone={getWorkflowStatusTone(refund.status)}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {orderCancellations.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {orderCancellations.map((c) => (
                      <li key={c.id} className="rounded-xl bg-[#F9FAFB] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#111827]">
                            Cancellation Request #{c.id}
                          </span>
                          <StatusBadge
                            label={c.status}
                            tone={getWorkflowStatusTone(c.status)}
                          />
                        </div>
                        <p className="mt-1 text-[#4B5563]">Reason: {c.reason}</p>
                        {c.adminNote && (
                          <p className="mt-0.5 text-[#6B7280]">Admin Note: {c.adminNote}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {(selectedOrder.status === 'PENDING' || selectedOrder.status === 'PROCESSING') &&
                  !orderCancellations.some((c) => c.status === 'PENDING') && (
                    <form
                      onSubmit={(e) => void handleRequestCancellation(e)}
                      className="mt-3 space-y-2 border-t border-gray-100 pt-3"
                    >
                      <label
                        htmlFor="cancel-order-reason"
                        className="block font-medium text-[#1F2937]"
                      >
                        Need to cancel this order?
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {['Ordered by mistake', 'Need to change address', 'Delivery too slow'].map(
                          (preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setCancelReason(preset)}
                              className="rounded-full border border-gray-200 bg-[#F9FAFB] px-2.5 py-1 text-[11px] font-medium text-[#4B5563] hover:bg-gray-100 hover:text-[#111827]"
                            >
                              {preset}
                            </button>
                          )
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          id="cancel-order-reason"
                          type="text"
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          placeholder="Reason for cancellation (min 5 chars)..."
                          className="min-h-10 min-w-48 flex-1 rounded-xl border border-gray-300 px-3 py-1.5 text-xs focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20"
                        />
                        <Button
                          type="submit"
                          variant="danger"
                          size="sm"
                          isLoading={cancelBusy}
                        >
                          Request Cancellation
                        </Button>
                      </div>
                    </form>
                  )}

                {orderTransactions.length > 0 && (
                  <div className="mt-3 border-t border-gray-100 pt-3">
                    <p className="font-semibold text-[#111827]">Payment Transactions</p>
                    <ul className="mt-1.5 space-y-1 text-xs text-[#6B7280]">
                      {orderTransactions.map((tx) => (
                        <li key={tx.id} className="flex flex-wrap justify-between gap-2">
                          <span>
                            {tx.transactionType} • {tx.gatewayProvider}
                            {tx.simulated ? ' (Simulated)' : ''}
                          </span>
                          <span>
                            {tx.status} • {formatDate(tx.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
