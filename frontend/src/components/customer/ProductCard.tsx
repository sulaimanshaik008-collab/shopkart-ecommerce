import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Heart, ShoppingCart, Star } from 'lucide-react';
import { Product } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { useCart } from '../../hooks/useCart';
import { useWishlist } from '../../hooks/useWishlist';

export interface ProductCardProps {
  product: Product;
}

const FALLBACK_IMAGE =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><rect width="600" height="600" fill="%23F3F4F6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%236B7280" font-family="Inter,sans-serif" font-size="22">ShopKart Product</text></svg>';

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { addToCart, mutatingProductId: cartMutatingId } = useCart();
  const { isWishlisted, toggleWishlist, mutatingProductId: wishlistMutatingId } = useWishlist();
  const [justAdded, setJustAdded] = useState(false);

  const wishlisted = isWishlisted(product.id);
  const outOfStock = product.stock <= 0;
  const isAddingToCart = cartMutatingId === product.id;
  const isTogglingWishlist = wishlistMutatingId === product.id;

  const handleAddToCart = async (event: React.MouseEvent) => {
    event.preventDefault();
    if (outOfStock || isAddingToCart) return;
    const added = await addToCart(product, 1);
    if (added) {
      setJustAdded(true);
      window.setTimeout(() => setJustAdded(false), 1200);
    }
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] overflow-hidden bg-gray-100">
        <Link to={`/products/${product.id}`} className="block h-full w-full">
          <img
            src={product.images[0] || FALLBACK_IMAGE}
            alt={product.name}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.src = FALLBACK_IMAGE;
            }}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </Link>

        {/* Badges */}
        <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5">
          {product.discountPercent && product.discountPercent > 0 && (
            <span className="rounded-full bg-[#4F46E5] px-2.5 py-1 text-xs font-bold leading-none text-white shadow-xs">
              -{product.discountPercent}%
            </span>
          )}
          {outOfStock && (
            <span className="rounded-full bg-[#111827]/85 px-2.5 py-1 text-xs font-semibold leading-none text-white">
              Out of Stock
            </span>
          )}
        </div>

        {/* Wishlist Toggle */}
        <button
          type="button"
          disabled={isTogglingWishlist}
          onClick={() => void toggleWishlist(product.id)}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute top-2.5 right-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 shadow-xs transition-colors disabled:opacity-60 ${
            wishlisted
              ? 'text-[#DC2626]'
              : 'text-[#6B7280] hover:text-[#111827]'
          }`}
        >
          <Heart className={`h-5 w-5 ${wishlisted ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-[#4F46E5] uppercase">
            {product.categoryName}
          </span>
          <div className="flex items-center gap-1 text-xs font-medium text-[#1F2937]">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>{product.rating.toFixed(1)}</span>
            <span className="text-[#6B7280]">({product.reviewCount})</span>
          </div>
        </div>

        <Link
          to={`/products/${product.id}`}
          className="mt-2 line-clamp-2 min-h-[2.75rem] text-base font-semibold leading-snug text-[#111827] transition-colors hover:text-[#4F46E5]"
        >
          {product.name}
        </Link>

        <div className="mt-auto pt-4">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-[#111827]">
              {formatCurrency(product.price)}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-xs text-[#6B7280] line-through">
                {formatCurrency(product.originalPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock || isAddingToCart}
            onClick={(e) => void handleAddToCart(e)}
            className={`mt-3.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
              outOfStock
                ? 'cursor-not-allowed bg-gray-100 text-[#6B7280]'
                : isAddingToCart
                ? 'cursor-wait bg-[#4F46E5]/80 text-white'
                : justAdded
                ? 'bg-[#16A34A] text-white'
                : 'bg-[#111827] text-white hover:bg-[#4F46E5]'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="h-4 w-4" />
                <span>Added to Cart</span>
              </>
            ) : (
              <>
                <ShoppingCart className="h-4 w-4" />
                <span>
                  {outOfStock ? 'Unavailable' : isAddingToCart ? 'Adding...' : 'Add to Cart'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};
