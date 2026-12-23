import React, { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { useCart } from '../../hooks/useCart';
import {
  FREE_SHIPPING_THRESHOLD_INR,
  formatCurrency,
} from '../../utils/formatters';
import { Button, EmptyState, LoadingSpinner, Modal } from '../../components/common';

const FALLBACK_CART_IMAGE =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="%23F3F4F6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%234B5563" font-family="Inter,sans-serif" font-size="14">Product</text></svg>';

export const CartPage: React.FC = () => {
  const authContext = useContext(AuthContext);
  const isAuthenticated = authContext?.isAuthenticated ?? false;
  const {
    items,
    summary,
    isLoading,
    isMutating,
    isClearing = false,
    mutatingProductId,
    mutatingProductIds,
    error,
    syncError,
    updateQuantity,
    removeFromCart,
    clearCart,
    retrySync,
    clearError,
  } = useCart();

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const activeMutatingIds = mutatingProductIds ?? (mutatingProductId ? [mutatingProductId] : []);
  const hasStockConflict = items.some(
    (entry) => entry.quantity > entry.product.stock || entry.product.stock <= 0
  );
  const shippingProgress = Math.min(
    100,
    Math.round((summary.subtotal / FREE_SHIPPING_THRESHOLD_INR) * 100)
  );

  if (isLoading) {
    return (
      <div className="sk-page-container py-16">
        <LoadingSpinner size="lg" label="Loading your shopping cart..." />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="sk-page-container py-16">
        <div className="mx-auto max-w-3xl">
          {syncError && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs font-medium text-[#B45309]"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{syncError}</span>
              </div>
              <Button variant="outline" size="sm" onClick={() => void retrySync()}>
                Retry Sync
              </Button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs font-medium text-[#B91C1C]"
            >
              <span>{error}</span>
              <button type="button" onClick={clearError} className="font-semibold underline">
                Dismiss
              </button>
            </div>
          )}

          <EmptyState
            icon={<ShoppingBag className="h-7 w-7" />}
            title="Your shopping cart is empty"
            description="Looks like you have not added any items yet. Explore our latest collections to find something you love."
            headingLevel="h1"
            action={
              <Link to="/products">
                <Button size="lg">Continue Shopping</Button>
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="sk-page-container py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#111827] sm:text-[34px]">
            Shopping Cart
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            {summary.itemCount} {summary.itemCount === 1 ? 'item' : 'items'} in your bag
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          disabled={isMutating}
          onClick={() => setConfirmClearOpen(true)}
        >
          Clear Cart
        </Button>
      </div>

      {syncError && (
        <div
          role="alert"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs font-medium text-[#B45309]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{syncError}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void retrySync()}>
            Retry Sync
          </Button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs font-medium text-[#B91C1C]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={clearError} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {hasStockConflict && (
        <div
          role="alert"
          className="mt-5 flex items-center gap-2 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs font-medium text-[#B91C1C]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            One or more items exceed available stock. Adjust quantities or remove unavailable items before checking out.
          </span>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Cart Items */}
        <div className="space-y-4 lg:col-span-8">
          {items.map(({ product, quantity }) => {
            const itemBusy = isClearing || activeMutatingIds.includes(product.id);
            const atStockLimit = quantity >= product.stock;
            const exceedsStock = product.stock <= 0 || quantity > product.stock;
            return (
              <div
                key={product.id}
                className={`flex flex-col gap-4 rounded-2xl border bg-white p-4 shadow-xs sm:flex-row sm:items-center ${
                  exceedsStock ? 'border-[#FECACA]' : 'border-gray-200'
                }`}
              >
                <Link
                  to={`/products/${product.id}`}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-gray-100"
                >
                  <img
                    src={product.images[0] || FALLBACK_CART_IMAGE}
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_CART_IMAGE;
                    }}
                    className="h-full w-full object-cover"
                  />
                </Link>

                <div className="min-w-0 flex-1">
                  {product.categoryName && (
                    <span className="text-xs font-medium text-[#4338CA]">
                      {product.categoryName}
                    </span>
                  )}
                  <Link
                    to={`/products/${product.id}`}
                    className="mt-0.5 block truncate text-base font-semibold text-[#111827] hover:text-[#4F46E5]"
                  >
                    {product.name}
                  </Link>
                  <p className="mt-1 text-sm font-medium text-[#4B5563]">
                    Unit Price: {formatCurrency(product.price, summary.currency)}
                  </p>
                  <p
                    className={`mt-0.5 text-xs ${
                      exceedsStock ? 'font-semibold text-[#B91C1C]' : 'text-[#4B5563]'
                    }`}
                  >
                    {product.stock <= 0
                      ? 'Currently out of stock'
                      : atStockLimit
                      ? `Available stock: ${product.stock} (Max reached)`
                      : `Available stock: ${product.stock}`}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="inline-flex items-center rounded-xl border border-gray-300 bg-white">
                    <button
                      type="button"
                      disabled={itemBusy}
                      aria-label={
                        quantity <= 1
                          ? `Remove ${product.name}`
                          : `Decrease quantity of ${product.name}`
                      }
                      onClick={() => void updateQuantity(product.id, quantity - 1)}
                      className="flex h-11 w-11 items-center justify-center text-[#1F2937] hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] disabled:opacity-40"
                    >
                      {quantity <= 1 ? (
                        <Trash2 className="h-4 w-4 text-[#B91C1C]" />
                      ) : (
                        <Minus className="h-4 w-4" />
                      )}
                    </button>
                    <span className="min-w-8 text-center text-sm font-semibold text-[#111827]">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${product.name}`}
                      disabled={itemBusy || atStockLimit}
                      onClick={() => void updateQuantity(product.id, quantity + 1)}
                      className="flex h-11 w-11 items-center justify-center text-[#1F2937] hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="w-24 text-right">
                    <p className="text-base font-bold text-[#111827]">
                      {formatCurrency(product.price * quantity, summary.currency)}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={itemBusy}
                    onClick={() => void removeFromCart(product.id)}
                    aria-label={`Remove ${product.name} from bag`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-[#4B5563] transition-colors hover:bg-[#FEF2F2] hover:text-[#B91C1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] disabled:opacity-40"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary Card */}
        <aside className="lg:col-span-4">
          <div className="sticky top-24 rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-bold text-[#111827]">Order Summary</h2>

            <div className="mt-4 rounded-xl border border-gray-200 bg-[#F9FAFB] p-3.5">
              {summary.freeShippingRemaining > 0 ? (
                <p className="text-xs font-medium text-[#4338CA]">
                  Add {formatCurrency(summary.freeShippingRemaining, summary.currency)} more for{' '}
                  <strong>Free Express Shipping</strong>.
                </p>
              ) : (
                <p className="text-xs font-medium text-[#15803D]">
                  You unlocked <strong>Free Express Shipping</strong>!
                </p>
              )}
              <div
                role="progressbar"
                aria-label="Free shipping threshold progress"
                aria-valuemin={0}
                aria-valuemax={FREE_SHIPPING_THRESHOLD_INR}
                aria-valuenow={Math.min(FREE_SHIPPING_THRESHOLD_INR, Math.round(summary.subtotal))}
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 motion-reduce:transition-none ${
                    summary.freeShippingRemaining === 0 ? 'bg-[#15803D]' : 'bg-[#4F46E5]'
                  }`}
                  style={{ width: `${shippingProgress}%` }}
                />
              </div>
            </div>

            <dl className="mt-5 space-y-3 border-b border-gray-200 pb-5 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#4B5563]">Subtotal</dt>
                <dd className="font-semibold text-[#111827]">
                  {formatCurrency(summary.subtotal, summary.currency)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#4B5563]">Shipping</dt>
                <dd className="font-semibold text-[#111827]">
                  {summary.shippingFee === 0
                    ? 'Free'
                    : formatCurrency(summary.shippingFee, summary.currency)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#4B5563]">Estimated GST (18%)</dt>
                <dd className="font-semibold text-[#111827]">
                  {formatCurrency(summary.taxAmount, summary.currency)}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex items-baseline justify-between">
              <span className="text-base font-bold text-[#111827]">Total</span>
              <span className="text-2xl font-extrabold text-[#111827]">
                {formatCurrency(summary.total, summary.currency)}
              </span>
            </div>

            {!isAuthenticated && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-[#4B5563]">
                <Lock className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />
                <span>You will be asked to sign in before completing checkout.</span>
              </p>
            )}

            <div className="mt-6 space-y-3">
              {hasStockConflict ? (
                <Button
                  size="lg"
                  fullWidth
                  disabled
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Proceed to Checkout
                </Button>
              ) : (
                <Link to="/checkout" className="block">
                  <Button
                    size="lg"
                    fullWidth
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Proceed to Checkout
                  </Button>
                </Link>
              )}
              <Link to="/products" className="block">
                <Button variant="outline" fullWidth>
                  Continue Shopping
                </Button>
              </Link>
            </div>
          </div>
        </aside>
      </div>

      <Modal
        isOpen={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Clear Shopping Cart"
        description="Remove all items currently in your bag?"
        size="sm"
        preventClose={isClearing}
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={isClearing}
              onClick={() => setConfirmClearOpen(false)}
            >
              Keep Items
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isClearing}
              onClick={() => {
                void clearCart().then((ok) => {
                  if (ok) setConfirmClearOpen(false);
                });
              }}
            >
              Clear Cart
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#4B5563]">
          All {summary.itemCount} {summary.itemCount === 1 ? 'item' : 'items'} will be removed from your cart.
        </p>
      </Modal>
    </div>
  );
};
