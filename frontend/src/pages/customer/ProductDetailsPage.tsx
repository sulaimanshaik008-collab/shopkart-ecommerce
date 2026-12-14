import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
} from 'lucide-react';
import { Product, ProductReview } from '../../types';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../hooks/useCart';
import { useWishlist } from '../../hooks/useWishlist';
import { ApiError, IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { productService } from '../../services/productService';
import { reviewService } from '../../services/reviewService';
import { formatCurrency, formatDate, getStockStatus } from '../../utils/formatters';
import {
  Button,
  EmptyState,
  Input,
  LoadingSpinner,
  StatusBadge,
  getStockStatusTone,
  getWorkflowStatusTone,
} from '../../components/common';
import { ProductCard } from '../../components/customer/ProductCard';

const FALLBACK_PRODUCT_IMAGE =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><rect width="600" height="600" fill="%23F3F4F6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%236B7280" font-family="Inter,sans-serif" font-size="22">ShopKart Product</text></svg>';

export const ProductDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated, user } = useAuth();
  const {
    addToCart,
    mutatingProductId: cartMutatingId,
    error: cartError,
    clearError: clearCartError,
  } = useCart();
  const {
    isWishlisted,
    toggleWishlist,
    mutatingProductId: wishlistMutatingId,
    error: wishlistError,
    clearError: clearWishlistError,
  } = useWishlist();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState<string | null>(null);

  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);

  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const [myExistingReview, setMyExistingReview] = useState<ProductReview | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitBusy, setReviewSubmitBusy] = useState(false);
  const [reviewSubmitError, setReviewSubmitError] = useState<string | null>(null);
  const [reviewSubmitSuccess, setReviewSubmitSuccess] = useState<string | null>(null);
  const [isEditingMyReview, setIsEditingMyReview] = useState(false);

  const loadProductData = useCallback(async () => {
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setNotFound(false);
    setError(null);
    setReviews([]);
    setReviewsError(null);
    setRelatedProducts([]);
    setSelectedImageIndex(0);
    setQuantity(1);
    setAddedFeedback(false);

    try {
      const loadedProduct = await productService.getProductById(id);
      setProduct(loadedProduct);

      setReviewsLoading(true);
      const [revRes, relRes] = await Promise.allSettled([
        reviewService.getProductReviews(id),
        productService.getProducts({
          categoryId: loadedProduct.categoryId,
          page: 1,
          pageSize: 5,
        }),
      ]);

      if (revRes.status === 'fulfilled') {
        setReviews(revRes.value);
      } else {
        setReviewsError(normalizeAxiosError(revRes.reason).message);
      }
      setReviewsLoading(false);

      if (relRes.status === 'fulfilled') {
        setRelatedProducts(
          relRes.value.items.filter((item) => item.id !== loadedProduct.id).slice(0, 4)
        );
      }

      if (!IS_MOCK_MODE && isAuthenticated) {
        try {
          const mine = await reviewService.getMyReviews();
          const match = mine.find((r) => r.productId === id) ?? null;
          setMyExistingReview(match);
          if (match) {
            setReviewRating(match.rating);
            setReviewTitle(match.title || '');
            setReviewComment(match.comment || '');
          }
        } catch {
          setMyExistingReview(null);
        }
      } else {
        setMyExistingReview(null);
      }
    } catch (err) {
      const apiErr = normalizeAxiosError(err);
      if (
        (err instanceof ApiError && err.status === 404) ||
        apiErr.message.toLowerCase().includes('not found')
      ) {
        setNotFound(true);
      } else {
        setError(apiErr.message);
      }
      setProduct(null);
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated]);

  const handleReviewSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!id || reviewSubmitBusy || IS_MOCK_MODE) return;
    setReviewSubmitBusy(true);
    setReviewSubmitError(null);
    setReviewSubmitSuccess(null);
    try {
      const saved = isEditingMyReview && myExistingReview
        ? await reviewService.updateReview(myExistingReview.id, {
            rating: reviewRating,
            title: reviewTitle,
            comment: reviewComment,
          })
        : await reviewService.createReview(id, {
            rating: reviewRating,
            title: reviewTitle,
            comment: reviewComment,
          });
      setMyExistingReview(saved);
      setIsEditingMyReview(false);
      setReviewSubmitSuccess(
        'Your review was submitted for admin moderation. Public reviews show approved entries only.'
      );
      const refreshedApproved = await reviewService.getProductReviews(id);
      setReviews(refreshedApproved);
    } catch (err) {
      setReviewSubmitError(normalizeAxiosError(err).message);
    } finally {
      setReviewSubmitBusy(false);
    }
  };

  const handleDeleteMyReview = async () => {
    if (!myExistingReview || !id || reviewSubmitBusy) return;
    setReviewSubmitBusy(true);
    setReviewSubmitError(null);
    try {
      await reviewService.deleteReview(myExistingReview.id);
      setMyExistingReview(null);
      setReviewRating(5);
      setReviewTitle('');
      setReviewComment('');
      setIsEditingMyReview(false);
      setReviewSubmitSuccess('Your review has been deleted.');
      const refreshedApproved = await reviewService.getProductReviews(id);
      setReviews(refreshedApproved);
    } catch (err) {
      setReviewSubmitError(normalizeAxiosError(err).message);
    } finally {
      setReviewSubmitBusy(false);
    }
  };

  useEffect(() => {
    void loadProductData();
  }, [loadProductData]);

  if (loading) {
    return (
      <div className="w-full px-4 py-16 sm:px-6 lg:px-10">
        <LoadingSpinner size="lg" label="Loading product details..." />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          title="Product not found"
          description="The item you are looking for may have been removed or moved."
          action={
            <Link to="/products">
              <Button>Browse All Products</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={<AlertCircle className="h-7 w-7 text-[#DC2626]" />}
          title="Unable to load product"
          description={error || 'Could not retrieve product details.'}
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button onClick={() => void loadProductData()}>Retry</Button>
              <Link to="/products">
                <Button variant="outline">Browse All Products</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const stockStatus = product.stockStatus ?? getStockStatus(product.stock, product.lowStockThreshold);
  const outOfStock = product.stock <= 0;
  const wishlisted = isWishlisted(product.id);
  const isAddingToCart = cartMutatingId === product.id;
  const isTogglingWishlist = wishlistMutatingId === product.id;
  const galleryImages = product.images.length > 0 ? product.images : [FALLBACK_PRODUCT_IMAGE];
  const activeImage = galleryImages[selectedImageIndex] || galleryImages[0] || FALLBACK_PRODUCT_IMAGE;

  const handleAdd = async () => {
    if (outOfStock || isAddingToCart) return;
    clearCartError();
    const ok = await addToCart(product, quantity);
    if (ok) {
      setAddedFeedback(true);
      window.setTimeout(() => setAddedFeedback(false), 1500);
    }
  };

  return (
    <div className="w-full px-4 py-8 sm:px-6 lg:px-10">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#6B7280]">
        <Link to="/" className="hover:text-[#4F46E5]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link to="/products" className="hover:text-[#4F46E5]">
          Products
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link
          to={`/products?category=${encodeURIComponent(product.categoryId)}`}
          className="hover:text-[#4F46E5]"
        >
          {product.categoryName}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="truncate font-medium text-[#111827]">{product.name}</span>
      </nav>

      {/* Main Product Section */}
      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-xs">
            <img
              src={activeImage}
              alt={product.name}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
              }}
              className="aspect-square w-full object-cover"
            />
          </div>

          {galleryImages.length > 1 && (
            <div className="mt-4 flex gap-3">
              {galleryImages.map((img, idx) => (
                <button
                  key={`${product.id}-img-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIndex(idx)}
                  className={`h-20 w-20 overflow-hidden rounded-xl border-2 transition-all ${
                    selectedImageIndex === idx
                      ? 'border-[#4F46E5] ring-2 ring-indigo-100'
                      : 'border-gray-200 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img}
                    alt={`${product.name} view ${idx + 1}`}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                    }}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#4F46E5]">
              {product.categoryName}
            </span>
            <span className="text-xs font-medium text-[#6B7280]">
              Brand: <strong className="text-[#111827]">{product.brand}</strong>
            </span>
            <span className="text-xs text-[#6B7280]">• SKU: {product.sku}</span>
          </div>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
            {product.name}
          </h1>

          {/* Rating & Stock */}
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5 text-sm font-medium">
              <div className="flex items-center text-amber-400">
                <Star className="h-4 w-4 fill-current" />
              </div>
              <span className="font-semibold text-[#111827]">
                {product.rating.toFixed(1)}
              </span>
              <span className="text-[#6B7280]">({product.reviewCount} reviews)</span>
            </div>

            <StatusBadge
              label={
                stockStatus === 'IN_STOCK'
                  ? `In Stock (${product.stock} available)`
                  : stockStatus === 'LOW_STOCK'
                  ? `Low Stock (Only ${product.stock} left)`
                  : 'Out of Stock'
              }
              tone={getStockStatusTone(stockStatus)}
            />
          </div>

          {/* Pricing */}
          <div className="mt-6 flex items-baseline gap-3 rounded-2xl border border-gray-200 bg-white p-5">
            <span className="text-3xl font-extrabold text-[#111827]">
              {formatCurrency(product.price)}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <>
                <span className="text-lg text-[#6B7280] line-through">
                  {formatCurrency(product.originalPrice)}
                </span>
                {product.discountPercent && (
                  <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-bold text-[#16A34A]">
                    Save {product.discountPercent}%
                  </span>
                )}
              </>
            )}
          </div>

          <p className="mt-5 text-sm leading-relaxed text-[#1F2937] sm:text-base">
            {product.description}
          </p>

          {/* Quantity & Actions */}
          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <div className="inline-flex items-center rounded-xl border border-gray-300 bg-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={outOfStock || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="flex h-11 w-11 items-center justify-center text-[#1F2937] hover:bg-gray-50 disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-10 text-center text-sm font-semibold text-[#111827]">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={outOfStock || quantity >= product.stock}
                onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                className="flex h-11 w-11 items-center justify-center text-[#1F2937] hover:bg-gray-50 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <Button
              size="lg"
              disabled={outOfStock}
              isLoading={isAddingToCart}
              onClick={() => void handleAdd()}
              leftIcon={
                addedFeedback ? (
                  <Check className="h-5 w-5" />
                ) : (
                  <ShoppingCart className="h-5 w-5" />
                )
              }
              className="flex-1 sm:min-w-52"
            >
              {outOfStock
                ? 'Currently Out of Stock'
                : addedFeedback
                ? 'Added to Cart'
                : 'Add to Cart'}
            </Button>

            <Button
              variant="outline"
              size="lg"
              isLoading={isTogglingWishlist}
              onClick={() => {
                clearWishlistError();
                void toggleWishlist(product.id);
              }}
              aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              leftIcon={
                <Heart
                  className={`h-5 w-5 ${wishlisted ? 'fill-[#DC2626] text-[#DC2626]' : ''}`}
                />
              }
            >
              {wishlisted ? 'Saved' : 'Wishlist'}
            </Button>
          </div>

          {(cartError || wishlistError) && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{cartError || wishlistError}</span>
            </div>
          )}

          {/* Delivery Notes */}
          <div className="mt-6 grid grid-cols-1 gap-3 rounded-2xl bg-[#F9FAFB] p-4 ring-1 ring-gray-200 sm:grid-cols-2">
            <div className="flex items-center gap-3 text-xs text-[#1F2937]">
              <Truck className="h-4.5 w-4.5 text-[#4F46E5]" />
              <span>Free express shipping over ₹999</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#1F2937]">
              <ShieldCheck className="h-4.5 w-4.5 text-[#4F46E5]" />
              <span>30-day return & warranty protection</span>
            </div>
          </div>

          {/* Specifications */}
          {product.specifications.length > 0 && (
            <div className="mt-8">
              <h2 className="text-base font-semibold text-[#111827]">
                Product Specifications
              </h2>
              <dl className="mt-3 divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                {product.specifications.map((spec) => (
                  <div
                    key={spec.label}
                    className="grid grid-cols-3 gap-4 px-4 py-3 text-sm"
                  >
                    <dt className="font-medium text-[#6B7280]">{spec.label}</dt>
                    <dd className="col-span-2 font-medium text-[#111827]">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Customer Reviews */}
      <section className="mt-14 border-t border-gray-200 pt-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-[#111827] sm:text-2xl">
            Customer Reviews
          </h2>
          <span className="text-sm text-[#6B7280]">
            {reviews.length} approved {reviews.length === 1 ? 'review' : 'reviews'}
          </span>
        </div>

        {/* Customer Review Submission & Moderation Status */}
        {!IS_MOCK_MODE && (
          <div className="mt-5 rounded-2xl border border-gray-200 bg-[#F9FAFB] p-5">
            {!isAuthenticated || !user ? (
              <p className="text-sm text-[#6B7280]">
                <Link to="/login" className="font-semibold text-[#4F46E5] hover:underline">
                  Sign in
                </Link>{' '}
                to submit a product review. New reviews enter moderation before appearing publicly.
              </p>
            ) : myExistingReview && !isEditingMyReview ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#111827]">
                      Your Submitted Review
                    </span>
                    <StatusBadge
                      label={myExistingReview.status || 'PENDING'}
                      tone={getWorkflowStatusTone(myExistingReview.status || 'PENDING')}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setIsEditingMyReview(true);
                        setReviewSubmitSuccess(null);
                      }}
                    >
                      Edit Review
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => void handleDeleteMyReview()}
                      disabled={reviewSubmitBusy}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
                {myExistingReview.title && (
                  <p className="mt-2 text-sm font-semibold text-[#111827]">
                    {myExistingReview.title}
                  </p>
                )}
                {myExistingReview.comment && (
                  <p className="mt-1 text-sm text-[#4B5563]">{myExistingReview.comment}</p>
                )}
                {myExistingReview.moderationReason && (
                  <p className="mt-2 text-xs text-[#DC2626]">
                    Moderation reason: {myExistingReview.moderationReason}
                  </p>
                )}
              </div>
            ) : (
              <form onSubmit={(e) => void handleReviewSubmit(e)} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#111827]">
                    {isEditingMyReview ? 'Edit Your Review' : 'Write a Customer Review'}
                  </h3>
                  {isEditingMyReview && (
                    <Button
                      size="sm"
                      variant="ghost"
                      type="button"
                      onClick={() => setIsEditingMyReview(false)}
                    >
                      Cancel Edit
                    </Button>
                  )}
                </div>

                {reviewSubmitError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]"
                  >
                    {reviewSubmitError}
                  </div>
                )}

                {reviewSubmitSuccess && (
                  <div
                    role="status"
                    className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-[#16A34A]"
                  >
                    {reviewSubmitSuccess}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-[#374151]">Rating:</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className={`rounded-md p-1 transition-colors ${
                        star <= reviewRating ? 'text-amber-400' : 'text-gray-300'
                      }`}
                    >
                      <Star className="h-5 w-5 fill-current" />
                    </button>
                  ))}
                </div>

                <Input
                  label="Review Headline (Optional)"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Summarize your experience"
                />

                <div>
                  <label
                    htmlFor="product-review-comment"
                    className="mb-1.5 block text-sm font-medium text-[#1F2937]"
                  >
                    Review Details
                  </label>
                  <textarea
                    id="product-review-comment"
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share quality, fit, or performance details..."
                    className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-[#1F2937] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <Button type="submit" size="sm" isLoading={reviewSubmitBusy}>
                  {isEditingMyReview ? 'Update Review' : 'Submit Review'}
                </Button>
              </form>
            )}
          </div>
        )}

        {reviewsLoading ? (
          <LoadingSpinner label="Loading reviews..." />
        ) : reviewsError ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-[#DC2626]">
            <span>{reviewsError}</span>
            <Button variant="outline" size="sm" onClick={() => void loadProductData()}>
              Retry
            </Button>
          </div>
        ) : reviews.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-[#6B7280]">
            No customer reviews yet for this product.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">
                      {review.userName}
                    </p>
                    <p className="text-xs text-[#6B7280]">{formatDate(review.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {review.isVerifiedPurchase && (
                      <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-[#16A34A]">
                        Verified Purchase
                      </span>
                    )}
                    <div
                      className="flex items-center gap-0.5 text-amber-400"
                      aria-label={`Rated ${review.rating} out of 5`}
                    >
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`h-3.5 w-3.5 ${
                            idx < review.rating ? 'fill-current' : 'text-gray-200'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {review.title && (
                  <h3 className="mt-3 text-sm font-semibold text-[#111827]">
                    {review.title}
                  </h3>
                )}
                {review.comment && (
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563]">
                    {review.comment}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-14 border-t border-gray-200 pt-12">
          <h2 className="text-xl font-bold text-[#111827] sm:text-2xl">
            Related Products
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
