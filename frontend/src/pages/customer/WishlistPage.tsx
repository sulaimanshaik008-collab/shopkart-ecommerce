import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Heart } from 'lucide-react';
import { useCart } from '../../hooks/useCart';
import { useWishlist } from '../../hooks/useWishlist';
import { ProductCard } from '../../components/customer/ProductCard';
import { Button, EmptyState, LoadingSpinner } from '../../components/common';

export const WishlistPage: React.FC = () => {
  const {
    wishlistProducts,
    isLoading,
    error,
    syncError,
    retrySync,
    clearError,
  } = useWishlist();
  const { error: cartError, clearError: clearCartError } = useCart();

  if (isLoading) {
    return (
      <div className="w-full px-4 py-16 sm:px-6 lg:px-10">
        <LoadingSpinner size="lg" label="Loading your wishlist..." />
      </div>
    );
  }

  return (
    <div className="w-full px-4 py-10 sm:px-6 lg:px-10">
      <div className="border-b border-gray-200 pb-5">
        <h1 className="text-3xl font-bold tracking-tight text-[#111827] sm:text-[34px]">
          My Wishlist
        </h1>
        <p className="mt-1 text-sm text-[#6B7280]">
          {wishlistProducts.length} saved {wishlistProducts.length === 1 ? 'item' : 'items'}
        </p>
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

      {(error || cartError) && (
        <div
          role="alert"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-[#DC2626]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error || cartError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              clearError();
              clearCartError();
            }}
            className="font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="mt-8">
        {wishlistProducts.length === 0 ? (
          <EmptyState
            icon={<Heart className="h-7 w-7" />}
            title="Your wishlist is empty"
            description="Tap the heart icon on any product to save it for later."
            action={
              <Link to="/products">
                <Button>Explore Products</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {wishlistProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
