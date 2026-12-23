import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Archive, CheckCircle2, Edit2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Category, Product } from '../../types';
import { useStoreData } from '../../hooks/useStoreData';
import { useDebounce } from '../../hooks/useDebounce';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { categoryService } from '../../services/categoryService';
import { productService, ProductUpsertPayload } from '../../services/productService';
import { formatCurrency, getStockStatus } from '../../utils/formatters';
import {
  Button,
  DataTable,
  DataTableColumn,
  LoadingSpinner,
  Modal,
  Pagination,
  SearchBar,
  StatusBadge,
  getStockStatusTone,
} from '../../components/common';
import { ProductFormModal } from '../../components/admin/ProductFormModal';

const FALLBACK_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=80';

export const AdminProductsPage: React.FC = () => {
  const {
    products: mockProducts,
    categories: mockCategories,
    addProduct,
    updateProduct,
    deleteProduct,
    reloadCatalog,
  } = useStoreData();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'inStock'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'price-asc' | 'price-desc'>('newest');
  const [page, setPage] = useState(1);

  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [liveCategories, setLiveCategories] = useState<Category[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState<boolean>(!IS_MOCK_MODE);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deactivatingProduct, setDeactivatingProduct] = useState<Product | null>(null);
  const [isDeactivating, setIsDeactivating] = useState(false);

  const loadLiveProducts = useCallback(async () => {
    if (IS_MOCK_MODE) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const [prodRes, catRes] = await Promise.all([
        productService.getProducts({
          search: debouncedSearch || undefined,
          categoryId: categoryFilter !== 'all' ? categoryFilter : undefined,
          inStockOnly: availabilityFilter === 'inStock',
          sortBy,
          page,
          pageSize: 10,
        }),
        categoryService.getCategories(true),
      ]);
      setLiveProducts(prodRes.items);
      setTotalItems(prodRes.totalItems);
      setTotalPages(prodRes.totalPages);
      setLiveCategories(catRes);
    } catch (err) {
      setError(normalizeAxiosError(err).message);
      setLiveProducts([]);
    } finally {
      setIsLoading(false);
    }
  }, [availabilityFilter, categoryFilter, debouncedSearch, page, sortBy]);

  useEffect(() => {
    void loadLiveProducts();
  }, [loadLiveProducts]);

  const categories = IS_MOCK_MODE ? mockCategories : liveCategories;

  const filteredMockProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = mockProducts.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (availabilityFilter === 'inStock' && p.stock <= 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'featured') return [...list].sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)));
    return list;
  }, [availabilityFilter, categoryFilter, mockProducts, search, sortBy]);

  const displayedProducts = IS_MOCK_MODE ? filteredMockProducts : liveProducts;

  const handleSaveProduct = async (input: ProductUpsertPayload) => {
    setFeedback(null);

    if (IS_MOCK_MODE) {
      const mappedInput = {
        name: input.name,
        sku: input.sku,
        brand: input.brand,
        categoryId: input.categoryId,
        shortDescription: input.shortDescription,
        description: input.description,
        price: input.price,
        originalPrice: input.originalPrice,
        stock: input.stock ?? 0,
        lowStockThreshold: input.lowStockThreshold ?? 10,
        imageUrl: input.images?.[0] || FALLBACK_PRODUCT_IMAGE,
        isFeatured: input.isFeatured,
        isTrending: input.isTrending,
      };
      if (editingProduct) {
        updateProduct(editingProduct.id, mappedInput);
        setFeedback(`Updated "${input.name}" in mock catalog.`);
      } else {
        addProduct(mappedInput);
        setFeedback(`Created "${input.name}" in mock catalog.`);
      }
      return;
    }

    if (editingProduct) {
      const updated = await productService.updateProduct(editingProduct.id, input);
      setFeedback(
        updated.isActive === false
          ? `Product "${updated.name}" updated and deactivated.`
          : `Product "${updated.name}" updated successfully.`
      );
    } else {
      const created = await productService.createProduct(input);
      setFeedback(`Product "${created.name}" created successfully.`);
      setPage(1);
    }
    await loadLiveProducts();
    void reloadCatalog();
  };

  const handleDeactivateConfirm = async () => {
    if (!deactivatingProduct || isDeactivating) return;

    if (IS_MOCK_MODE) {
      deleteProduct(deactivatingProduct.id);
      setFeedback(`Deleted "${deactivatingProduct.name}" from mock catalog.`);
      setDeactivatingProduct(null);
      return;
    }

    setIsDeactivating(true);
    setError(null);
    setFeedback(null);
    try {
      const deactivated = await productService.deactivateProduct(deactivatingProduct.id);
      setFeedback(
        `Product "${deactivated.name}" deactivated and removed from active storefront listings.`
      );
      setDeactivatingProduct(null);
      await loadLiveProducts();
      void reloadCatalog();
    } catch (err) {
      setError(normalizeAxiosError(err).message);
      setDeactivatingProduct(null);
    } finally {
      setIsDeactivating(false);
    }
  };

  const columns: DataTableColumn<Product>[] = [
    {
      key: 'product',
      header: 'Product',
      render: (product) => (
        <div className="flex items-center gap-3">
          <img
            src={product.images[0] || FALLBACK_PRODUCT_IMAGE}
            onError={(e) => {
              e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
            }}
            alt={product.name}
            className="h-11 w-11 shrink-0 rounded-lg border border-gray-200 object-cover"
          />
          <div className="min-w-0">
            <p className="max-w-xs truncate font-semibold text-[#111827]">
              {product.name}
            </p>
            <p className="text-xs text-[#6B7280]">
              {product.sku} • {product.brand}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (product) => (
        <span className="text-sm text-[#1F2937]">{product.categoryName}</span>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      align: 'right',
      render: (product) => (
        <div>
          <span className="font-semibold text-[#111827]">
            {formatCurrency(product.price)}
          </span>
          {product.originalPrice && (
            <span className="ml-1.5 text-xs text-[#6B7280] line-through">
              {formatCurrency(product.originalPrice)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Stock',
      align: 'center',
      render: (product) => {
        const status =
          product.stockStatus ?? getStockStatus(product.stock, product.lowStockThreshold);
        return (
          <div className="inline-flex items-center gap-2">
            <span className="text-xs font-semibold text-[#111827]">
              {product.stock}
            </span>
            <StatusBadge
              label={
                status === 'IN_STOCK'
                  ? 'In Stock'
                  : status === 'LOW_STOCK'
                  ? 'Low'
                  : 'Out'
              }
              tone={getStockStatusTone(status)}
            />
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (product) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setEditingProduct(product);
              setFormOpen(true);
            }}
            aria-label={`Edit ${product.name}`}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#4B5563] transition-colors hover:bg-gray-100 hover:text-[#4F46E5]"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeactivatingProduct(product)}
            aria-label={IS_MOCK_MODE ? `Delete ${product.name}` : `Deactivate ${product.name}`}
            title={IS_MOCK_MODE ? 'Delete product' : 'Deactivate product'}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#4B5563] transition-colors hover:bg-red-50 hover:text-[#B91C1C]"
          >
            {IS_MOCK_MODE ? (
              <Trash2 className="h-4 w-4" />
            ) : (
              <Archive className="h-4 w-4" />
            )}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] sm:text-[28px]">
            Product Management
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            {IS_MOCK_MODE
              ? 'Add, edit, or remove catalog products (Phase 1 local mock state)'
              : `Showing ${totalItems} active catalog products from the backend (deactivated items are hidden by GET /products)`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!IS_MOCK_MODE && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadLiveProducts()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </Button>
          )}
          <Button
            onClick={() => {
              setEditingProduct(null);
              setFormOpen(true);
            }}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add Product
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-[#15803D]"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </span>
          <Button variant="outline" size="sm" onClick={() => void loadLiveProducts()}>
            Retry
          </Button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
        <div className="min-w-60 flex-1">
          <SearchBar
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search by name, SKU, or brand..."
            compact
          />
        </div>
        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="sk-select"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by availability"
          value={availabilityFilter}
          onChange={(e) => {
            setAvailabilityFilter(e.target.value as 'all' | 'inStock');
            setPage(1);
          }}
          className="sk-select"
        >
          <option value="all">All Availability</option>
          <option value="inStock">In Stock Only</option>
        </select>
        <select
          aria-label="Sort products"
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value as 'featured' | 'newest' | 'price-asc' | 'price-desc');
            setPage(1);
          }}
          className="sk-select"
        >
          <option value="newest">Newest First</option>
          <option value="featured">Featured</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
        </select>
      </div>

      {isLoading ? (
        <div className="py-12">
          <LoadingSpinner label="Loading products..." />
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={displayedProducts}
            rowKey={(row) => row.id}
            emptyMessage="No products match your search criteria."
          />
          {!IS_MOCK_MODE && totalPages > 1 && (
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          )}
        </>
      )}

      <ProductFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        categories={categories}
        initialProduct={editingProduct}
        onSubmit={handleSaveProduct}
      />

      {/* Deactivate / Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deactivatingProduct)}
        onClose={() => {
          if (!isDeactivating) setDeactivatingProduct(null);
        }}
        preventClose={isDeactivating}
        title={IS_MOCK_MODE ? 'Delete Product' : 'Deactivate Product'}
        description={
          IS_MOCK_MODE
            ? 'This removes the item from your Phase 1 local mock catalog.'
            : 'Marks the product inactive (isActive = false). Existing order history is preserved.'
        }
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDeactivatingProduct(null)}
              disabled={isDeactivating}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={isDeactivating}
              disabled={isDeactivating}
              onClick={() => void handleDeactivateConfirm()}
            >
              {IS_MOCK_MODE ? 'Delete Product' : 'Deactivate Product'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#1F2937]">
          Are you sure you want to {IS_MOCK_MODE ? 'delete' : 'deactivate'}{' '}
          <strong className="text-[#111827]">{deactivatingProduct?.name}</strong>?
        </p>
      </Modal>
    </div>
  );
};
