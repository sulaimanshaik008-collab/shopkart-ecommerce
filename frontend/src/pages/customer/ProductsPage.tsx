import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, SlidersHorizontal, X } from 'lucide-react';
import { PaginatedResult, Product, ProductFilterParams } from '../../types';
import { useStoreData } from '../../hooks/useStoreData';
import { useDebounce } from '../../hooks/useDebounce';
import { normalizeAxiosError } from '../../services/apiClient';
import { productService } from '../../services/productService';
import { ProductCard } from '../../components/customer/ProductCard';
import {
  Button,
  EmptyState,
  LoadingSpinner,
  Pagination,
  ProductCardSkeleton,
  SearchBar,
} from '../../components/common';

const PAGE_SIZE = 8;

const SUPPORTED_SORT_VALUES = new Set<NonNullable<ProductFilterParams['sortBy']>>([
  'featured',
  'price-asc',
  'price-desc',
  'newest',
]);

function normalizeSort(raw: string | null): NonNullable<ProductFilterParams['sortBy']> {
  if (raw && SUPPORTED_SORT_VALUES.has(raw as NonNullable<ProductFilterParams['sortBy']>)) {
    return raw as NonNullable<ProductFilterParams['sortBy']>;
  }
  return 'featured';
}

function normalizePage(raw: string | null): number {
  const parsed = raw ? Number(raw) : 1;
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export const ProductsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories, categoriesLoading, categoriesError, reloadCatalog } = useStoreData();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('category') || 'all');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [inStockOnly, setInStockOnly] = useState(
    searchParams.get('inStock') === 'true'
  );
  const [sortBy, setSortBy] = useState<NonNullable<ProductFilterParams['sortBy']>>(
    normalizeSort(searchParams.get('sort'))
  );
  const [page, setPage] = useState(() => normalizePage(searchParams.get('page')));
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [result, setResult] = useState<PaginatedResult<Product>>({
    items: [],
    totalItems: 0,
    currentPage: 1,
    totalPages: 1,
    pageSize: PAGE_SIZE,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const debouncedSearch = useDebounce(search, 250);
  const debouncedMinPrice = useDebounce(minPrice, 300);
  const debouncedMaxPrice = useDebounce(maxPrice, 300);
  const requestSeqRef = useRef(0);
  const lastWrittenQueryRef = useRef<string | null>(null);

  // Sync URL query updates from external Navbar/HeroBanner clicks or browser history
  useEffect(() => {
    const rawQuery = searchParams.toString();
    if (rawQuery === lastWrittenQueryRef.current) {
      lastWrittenQueryRef.current = null;
      return;
    }

    setSearch(searchParams.get('search') || '');
    setCategoryId(searchParams.get('category') || 'all');
    setMinPrice(searchParams.get('minPrice') || '');
    setMaxPrice(searchParams.get('maxPrice') || '');
    setInStockOnly(searchParams.get('inStock') === 'true');
    setSortBy(normalizeSort(searchParams.get('sort')));
    setPage(normalizePage(searchParams.get('page')));
  }, [searchParams]);

  // Persist active catalog filters and page number back into URL query params
  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedSearch.trim()) next.set('search', debouncedSearch.trim());
    if (categoryId && categoryId !== 'all') next.set('category', categoryId);
    if (debouncedMinPrice.trim()) next.set('minPrice', debouncedMinPrice.trim());
    if (debouncedMaxPrice.trim()) next.set('maxPrice', debouncedMaxPrice.trim());
    if (inStockOnly) next.set('inStock', 'true');
    if (sortBy !== 'featured') next.set('sort', sortBy);
    if (page > 1) next.set('page', String(page));

    const nextQuery = next.toString();
    if (nextQuery !== searchParams.toString()) {
      lastWrittenQueryRef.current = nextQuery;
      setSearchParams(next, { replace: true });
    }
  }, [
    debouncedSearch,
    categoryId,
    debouncedMinPrice,
    debouncedMaxPrice,
    inStockOnly,
    sortBy,
    page,
    searchParams,
    setSearchParams,
  ]);

  const isSlugCategory = Boolean(categoryId && categoryId !== 'all' && !/^\d+$/.test(categoryId));

  // Resolve slug-based category query values if any link passed a slug instead of numeric ID
  const resolvedCategoryId = React.useMemo(() => {
    if (!categoryId || categoryId === 'all') return 'all';
    if (/^\d+$/.test(categoryId)) return categoryId;
    const bySlug = categories.find((c) => c.slug === categoryId);
    return bySlug ? bySlug.id : 'all';
  }, [categoryId, categories]);

  const parsedMinImmediate = minPrice.trim() ? Number(minPrice) : undefined;
  const parsedMaxImmediate = maxPrice.trim() ? Number(maxPrice) : undefined;
  const priceRangeInvalid =
    parsedMinImmediate !== undefined &&
    parsedMaxImmediate !== undefined &&
    !Number.isNaN(parsedMinImmediate) &&
    !Number.isNaN(parsedMaxImmediate) &&
    parsedMinImmediate > parsedMaxImmediate;

  const fetchCatalogPage = useCallback(async () => {
    if (isSlugCategory && categoriesLoading) {
      return;
    }
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);

    const parsedMin = debouncedMinPrice.trim() ? Number(debouncedMinPrice) : undefined;
    const parsedMax = debouncedMaxPrice.trim() ? Number(debouncedMaxPrice) : undefined;

    try {
      const data = await productService.getProducts({
        search: debouncedSearch,
        categoryId: resolvedCategoryId,
        minPrice: parsedMin !== undefined && !Number.isNaN(parsedMin) ? parsedMin : undefined,
        maxPrice: parsedMax !== undefined && !Number.isNaN(parsedMax) ? parsedMax : undefined,
        inStockOnly,
        sortBy,
        page,
        pageSize: PAGE_SIZE,
      });
      if (seq === requestSeqRef.current) {
        setResult(data);
      }
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setError(normalizeAxiosError(err).message);
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [
    isSlugCategory,
    categoriesLoading,
    debouncedSearch,
    resolvedCategoryId,
    debouncedMinPrice,
    debouncedMaxPrice,
    inStockOnly,
    sortBy,
    page,
  ]);

  useEffect(() => {
    void fetchCatalogPage();
  }, [fetchCatalogPage]);

  const handleResetFilters = () => {
    setSearch('');
    setCategoryId('all');
    setMinPrice('');
    setMaxPrice('');
    setInStockOnly(false);
    setSortBy('featured');
    setPage(1);
    setSearchParams({});
  };

  const handleCategorySelect = (nextCat: string) => {
    setCategoryId(nextCat);
    setPage(1);
  };

  const activeCategories = categories.filter((c) => c.isActive);
  const selectedCategoryName =
    resolvedCategoryId !== 'all'
      ? activeCategories.find((c) => c.id === resolvedCategoryId)?.name
      : undefined;
  const activeFilterCount =
    (search.trim() ? 1 : 0) +
    (resolvedCategoryId !== 'all' ? 1 : 0) +
    (minPrice.trim() || maxPrice.trim() ? 1 : 0) +
    (inStockOnly ? 1 : 0);

  const FilterPanel = (
    <div className="space-y-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#111827]">Filters</h2>
        <button
          type="button"
          onClick={handleResetFilters}
          className="rounded-lg px-2 py-1 text-xs font-semibold text-[#4338CA] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
        >
          Reset all
        </button>
      </div>

      {/* Category Filter */}
      <div>
        <h3 className="text-xs font-semibold tracking-wider text-[#4B5563] uppercase">
          Category
        </h3>

        {categoriesLoading ? (
          <div className="py-3">
            <LoadingSpinner size="sm" label="Loading categories..." />
          </div>
        ) : categoriesError ? (
          <div className="mt-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs text-[#B91C1C]">
            <p>{categoriesError}</p>
            <button
              type="button"
              onClick={() => void reloadCatalog()}
              className="mt-1 font-semibold underline"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-1.5">
            <button
              type="button"
              onClick={() => handleCategorySelect('all')}
              className={`flex min-h-10 w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
                resolvedCategoryId === 'all'
                  ? 'bg-[#EEF2FF] font-semibold text-[#4338CA]'
                  : 'text-[#1F2937] hover:bg-gray-50'
              }`}
            >
              <span>All Categories</span>
            </button>

            {activeCategories.length === 0 ? (
              <p className="px-3 py-2 text-xs text-[#4B5563]">No categories available.</p>
            ) : (
              activeCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategorySelect(cat.id)}
                  className={`flex min-h-10 w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
                    resolvedCategoryId === cat.id
                      ? 'bg-[#EEF2FF] font-semibold text-[#4338CA]'
                      : 'text-[#1F2937] hover:bg-gray-50'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span className="text-xs text-[#4B5563]">{cat.productCount}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Price Range */}
      <div className="border-t border-gray-100 pt-5">
        <h3 className="text-xs font-semibold tracking-wider text-[#4B5563] uppercase">
          Price Range (₹)
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <input
            type="number"
            min="0"
            placeholder="Min"
            aria-label="Minimum price"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            className="min-h-11 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-[#1F2937] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20"
          />
          <input
            type="number"
            min="0"
            placeholder="Max"
            aria-label="Maximum price"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            className="min-h-11 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-[#1F2937] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20"
          />
        </div>
        {priceRangeInvalid && (
          <p className="mt-2 text-xs font-medium text-[#B91C1C]" role="alert">
            Minimum price cannot exceed maximum price.
          </p>
        )}
      </div>

      {/* Availability */}
      <div className="border-t border-gray-100 pt-5">
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
          <span className="text-sm font-medium text-[#1F2937]">In Stock Only</span>
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => {
              setInStockOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 rounded border-gray-300 text-[#4F46E5] focus:ring-[#4F46E5]"
          />
        </label>
      </div>
    </div>
  );

  return (
    <div className="sk-page-container py-10">
      {/* Page Header */}
      <div className="flex flex-col gap-4 border-b border-gray-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#111827] sm:text-[34px]">
            Shop Catalog
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Showing {result.items.length} of {result.totalItems} curated products
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-full sm:w-64">
            <SearchBar
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Filter by keyword..."
              compact
            />
          </div>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => {
              setSortBy(normalizeSort(e.target.value));
              setPage(1);
            }}
            className="sk-select"
          >
            <option value="featured">Sort: Featured</option>
            <option value="newest">Sort: Newest</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>

          <Button
            variant="outline"
            size="md"
            aria-expanded={mobileFiltersOpen}
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            leftIcon={<SlidersHorizontal className="h-4 w-4" />}
            className="lg:hidden"
          >
            {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filters'}
          </Button>
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeFilterCount > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#4B5563]">Active filters:</span>
          {selectedCategoryName && (
            <button
              type="button"
              onClick={() => handleCategorySelect('all')}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#4338CA] hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            >
              <span>Category: {selectedCategoryName}</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {search.trim() && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#4338CA] hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            >
              <span>Search: {search.trim()}</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {(minPrice.trim() || maxPrice.trim()) && (
            <button
              type="button"
              onClick={() => {
                setMinPrice('');
                setMaxPrice('');
                setPage(1);
              }}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#4338CA] hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            >
              <span>
                Price: {minPrice.trim() ? `₹${minPrice.trim()}` : 'Any'} –{' '}
                {maxPrice.trim() ? `₹${maxPrice.trim()}` : 'Any'}
              </span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {inStockOnly && (
            <button
              type="button"
              onClick={() => {
                setInStockOnly(false);
                setPage(1);
              }}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#4338CA] hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            >
              <span>In Stock Only</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-2 py-1 text-xs font-semibold text-[#4B5563] underline hover:text-[#111827]"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Mobile Collapsible Filters */}
      {mobileFiltersOpen && (
        <div className="mt-5 lg:hidden">
          <div className="mb-2 flex justify-end">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#4B5563] hover:text-[#111827]"
            >
              <X className="h-4 w-4" /> Close Filters
            </button>
          </div>
          {FilterPanel}
        </div>
      )}

      {/* Main Layout */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">{FilterPanel}</aside>

        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
              {Array.from({ length: PAGE_SIZE }, (_, idx) => (
                <ProductCardSkeleton key={idx} />
              ))}
            </div>
          ) : error ? (
            <EmptyState
              icon={<AlertCircle className="h-7 w-7 text-[#B91C1C]" />}
              title="Unable to load products"
              description={error}
              action={
                <Button onClick={() => void fetchCatalogPage()}>Try Again</Button>
              }
            />
          ) : result.items.length === 0 ? (
            <EmptyState
              title="No matching products found"
              description="Try adjusting your search query, category filter, or price range to discover more items."
              action={<Button onClick={handleResetFilters}>Clear All Filters</Button>}
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {result.items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              <Pagination
                currentPage={result.currentPage}
                totalPages={result.totalPages}
                onPageChange={(nextPage) => {
                  const prefersReduced =
                    typeof window !== 'undefined' &&
                    typeof window.matchMedia === 'function' &&
                    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                  setPage(nextPage);
                  window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
                }}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
