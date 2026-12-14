import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useCart } from '../../hooks/useCart';
import { formatCurrency } from '../../utils/formatters';
import { Button, EmptyState, LoadingSpinner } from '../../components/common';

const FALLBACK_CART_IMAGE =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="%23F3F4F6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%236B7280" font-family="Inter,sans-serif" font-size="14">Product</text></svg>';

export const CartPage: React.FC = () => {
  const {
    items,
    summary,
    isLoading,
    isMutating,
    mutatingProductId,
    error,
    syncError,
    updateQuantity,
    removeFromCart,
    clearCart,
    retrySync,
    clearError,
  } = useCart();

  if (isLoading) {
    return (
      <div className="w-full px-4 py-16 sm:px-6 lg:px-10">
        <LoadingSpinner size="lg" label="Loading your shopping cart..." />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        {syncError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-medium text-amber-800"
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
            className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-[#DC2626]"
          >
            <span>{error}</span>
            <button type="button" onClick={clearError} className="underline">
              Dismiss
            </button>
          </div>
        )}

        <EmptyState
          icon={<ShoppingBag className="h-7 w-7" />}
          title="Your shopping cart is empty"
          description="Looks like you have not added any items yet. Explore our latest collections to find something you love."
          action={
            <Link to="/products">
              <Button size="lg">Continue Shopping</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="w-full px-4 py-10 sm:px-6 lg:px-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#111827] sm:text-[34px]">
            Shopping Cart
          </h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            {summary.itemCount} {summary.itemCount === 1 ? 'item' : 'items'} in your bag
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          disabled={isMutating}
          onClick={() => void clearCart()}
        >
          Clear Cart
        </Button>
      </div>

      {syncError && (
        <div
          role="alert"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-medium text-amber-800"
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
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-[#DC2626]"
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

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Cart Items */}
        <div className="space-y-4 lg:col-span-8">
          {items.map(({ product, quantity }) => {
            const itemBusy = isMutating || mutatingProductId === product.id;
            return (
              <div
                key={product.id}
                className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
              >
                <Link
                  to={`/products/${product.id}`}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-gray-100"
                >
                  <img
                    src={product.images[0] || FALLBACK_CART_IMAGE}
                    alt={product.name}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_CART_IMAGE;
                    }}
                    className="h-full w-full object-cover"
                  />
                </Link>

                <div className="min-w-0 flex-1">
                  {product.categoryName && (
                    <span className="text-xs font-medium text-[#4F46E5]">
                      {product.categoryName}
                    </span>
                  )}
                  <Link
                    to={`/products/${product.id}`}
                    className="mt-0.5 block truncate text-base font-semibold text-[#111827] hover:text-[#4F46E5]"
                  >
                    {product.name}
                  </Link>
                  <p className="mt-1 text-sm font-medium text-[#6B7280]">
                    Unit Price: {formatCurrency(product.price, summary.currency)}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B7280]">
                    Available stock: {product.stock}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="inline-flex items-center rounded-xl border border-gray-300 bg-white">
                    <button
                      type="button"
                      disabled={itemBusy}
                      aria-label={`Decrease quantity of ${product.name}`}
                      onClick={() => void updateQuantity(product.id, quantity - 1)}
                      className="flex h-11 w-11 items-center justify-center text-[#1F2937] hover:bg-gray-50 disabled:opacity-40 sm:h-10 sm:w-10"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-8 text-center text-sm font-semibold">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${product.name}`}
                      disabled={itemBusy || quantity >= product.stock}
                      onClick={() => void updateQuantity(product.id, quantity + 1)}
                      className="flex h-11 w-11 items-center justify-center text-[#1F2937] hover:bg-gray-50 disabled:opacity-40 sm:h-10 sm:w-10"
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
                    aria-label={`Remove ${product.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-[#6B7280] transition-colors hover:bg-red-50 hover:text-[#DC2626] disabled:opacity-40 sm:h-10 sm:w-10"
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

            {summary.freeShippingRemaining > 0 ? (
              <div className="mt-4 rounded-xl bg-[#EEF2FF] p-3 text-xs font-medium text-[#4F46E5]">
                Add {formatCurrency(summary.freeShippingRemaining, summary.currency)} more for{' '}
                <strong>Free Express Shipping</strong>.
              </div>
            ) : (
              <div className="mt-4 rounded-xl bg-green-50 p-3 text-xs font-medium text-[#16A34A]">
                You unlocked <strong>Free Express Shipping</strong>!
              </div>
            )}

            <dl className="mt-5 space-y-3 border-b border-gray-200 pb-5 text-sm">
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

            <div className="mt-5 flex items-baseline justify-between">
              <span className="text-base font-bold text-[#111827]">Total</span>
              <span className="text-2xl font-extrabold text-[#111827]">
                {formatCurrency(summary.total, summary.currency)}
              </span>
            </div>

            <div className="mt-6 space-y-3">
              <Link to="/checkout" className="block">
                <Button
                  size="lg"
                  fullWidth
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Proceed to Checkout
                </Button>
              </Link>
              <Link to="/products" className="block">
                <Button variant="outline" fullWidth>
                  Continue Shopping
                </Button>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
