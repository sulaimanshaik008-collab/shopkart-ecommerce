import React, { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Heart, ShoppingCart } from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { useCart } from '../../hooks/useCart';
import { useWishlist } from '../../hooks/useWishlist';
import { useToast } from '../../contexts/ToastContext';
import { ProductCard } from '../../components/customer/ProductCard';
import { Button, EmptyState, ProductCardSkeleton } from '../../components/common';

export const WishlistPage: React.FC = () => {
  const authContext = useContext(AuthContext);
  const isAuthenticated = authContext?.isAuthenticated ?? false;
  const {
    wishlistProducts,
    isLoading,
    error,
    syncError,
    retrySync,
    clearError,
  } = useWishlist();
  const { addToCart, error: cartError, clearError: clearCartError } = useCart();
  const { showToast } = useToast();
  const [movingAll, setMovingAll] = useState(false);

  const inStockSaved = wishlistProducts.filter((product) => product.stock > 0);

  const handleMoveAllToCart = async () => {
    if (movingAll || inStockSaved.length === 0) return;
    setMovingAll(true);
    let addedCount = 0;
    for (const item of inStockSaved) {
      const ok = await addToCart(item, 1);
      if (ok) addedCount += 1;
    }
    setMovingAll(false);
    if (addedCount > 0) {
      showToast({
        tone: 'success',
        message: `Added ${addedCount} saved ${addedCount === 1 ? 'item' : 'items'} to your cart.`,
      });
    } else {
      showToast({
        tone: 'warning',
        message: 'Saved items are already at maximum available stock in your cart.',
      });
    }
  };

  if (isLoading) {
    return (
      <div className="sk-page-container py-10" aria-busy="true">
        <div className="border-b border-gray-200 pb-5">
          <h1 className="text-3xl font-bold tracking-tight text-[#111827] sm:text-[34px]">
            My Wishlist
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">Loading your saved items...</p>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, idx) => (
            <ProductCardSkeleton key={idx} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="sk-page-container py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#111827] sm:text-[34px]">
            My Wishlist
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            {wishlistProducts.length} saved {wishlistProducts.length === 1 ? 'item' : 'items'}
          </p>
        </div>

        {inStockSaved.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            isLoading={movingAll}
            leftIcon={<ShoppingCart className="h-4 w-4" />}
            onClick={() => void handleMoveAllToCart()}
          >
            Add All In-Stock to Cart ({inStockSaved.length})
          </Button>
        )}
      </div>

      {!isAuthenticated && wishlistProducts.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs font-medium text-[#1D4ED8]">
          <span>
            Saved items are stored in this browser.{' '}
            <Link to="/login" className="font-semibold underline hover:text-[#1E40AF]">
              Sign in
            </Link>{' '}
            to sync your wishlist across sessions.
          </span>
        </div>
      )}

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

      {(error || cartError) && (
        <div
          role="alert"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs font-medium text-[#B91C1C]"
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
            className="font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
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
