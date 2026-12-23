import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  History,
  Minus,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { Product, StockStatus } from '../../types';
import { useStoreData } from '../../hooks/useStoreData';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { adminService } from '../../services/adminService';
import { MappedInventory, MappedStockMovement } from '../../services/mappers';
import { productService } from '../../services/productService';
import { formatDate, getStockStatus } from '../../utils/formatters';
import {
  Button,
  DataTable,
  DataTableColumn,
  Input,
  LoadingSpinner,
  Modal,
  Pagination,
  SearchBar,
  StatusBadge,
  getStockStatusTone,
} from '../../components/common';

const FALLBACK_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=80';

export const AdminInventoryPage: React.FC = () => {
  const { products: mockProducts, updateProductStock, reloadCatalog } = useStoreData();
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'ALL' | StockStatus>('ALL');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;

  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [lowStockAlerts, setLowStockAlerts] = useState<MappedInventory[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(!IS_MOCK_MODE);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Stock adjustment modal state
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [liveInventoryDetail, setLiveInventoryDetail] = useState<MappedInventory | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [draftQty, setDraftQty] = useState('0');
  const [draftThreshold, setDraftThreshold] = useState('10');
  const [draftNote, setDraftNote] = useState('');
  const [adjustError, setAdjustError] = useState<string | null>(null);
  const [isSavingStock, setIsSavingStock] = useState(false);
  const savingRef = useRef(false);

  // Stock movements modal state
  const [movementsProduct, setMovementsProduct] = useState<Product | null>(null);
  const [movements, setMovements] = useState<MappedStockMovement[]>([]);
  const [movementsLoading, setMovementsLoading] = useState(false);
  const [movementsError, setMovementsError] = useState<string | null>(null);

  const loadInventoryData = useCallback(async () => {
    if (IS_MOCK_MODE) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const [firstPage, lowStock] = await Promise.all([
        productService.getProducts({ page: 1, pageSize: 50, sortBy: 'featured' }),
        adminService.getLowStockInventory(),
      ]);

      const allItems = [...firstPage.items];
      const maxPages = Math.min(firstPage.totalPages, 10);
      for (let p = 2; p <= maxPages; p += 1) {
        const nextPage = await productService.getProducts({
          page: p,
          pageSize: 50,
          sortBy: 'featured',
        });
        allItems.push(...nextPage.items);
      }

      setLiveProducts(allItems);
      setLowStockAlerts(lowStock);
    } catch (err) {
      setError(normalizeAxiosError(err).message);
      setLiveProducts([]);
      setLowStockAlerts([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInventoryData();
  }, [loadInventoryData]);

  const products = IS_MOCK_MODE ? mockProducts : liveProducts;

  const counts = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    products.forEach((p) => {
      const status = p.stockStatus ?? getStockStatus(p.stock, p.lowStockThreshold);
      if (status === 'IN_STOCK') inStock += 1;
      else if (status === 'LOW_STOCK') lowStock += 1;
      else outOfStock += 1;
    });
    return { inStock, lowStock, outOfStock };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const status = p.stockStatus ?? getStockStatus(p.stock, p.lowStockThreshold);
      if (stockFilter !== 'ALL' && status !== stockFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [products, search, stockFilter]);

  const inventoryTotalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, inventoryTotalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, safePage]);

  const openAdjustModal = async (product: Product) => {
    setAdjustingProduct(product);
    setLiveInventoryDetail(null);
    setDraftQty(String(product.stock));
    setDraftThreshold(String(product.lowStockThreshold));
    setDraftNote('');
    setAdjustError(null);

    if (IS_MOCK_MODE) return;

    setDetailLoading(true);
    try {
      const inv = await adminService.getProductInventory(product.id);
      setLiveInventoryDetail(inv);
      setDraftQty(String(inv.quantityOnHand));
      setDraftThreshold(String(inv.lowStockThreshold));
    } catch (err) {
      setAdjustError(normalizeAxiosError(err).message);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSaveStock = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!adjustingProduct || savingRef.current || isSavingStock) return;

    const qty = Number(draftQty);
    const threshold = Number(draftThreshold);
    if (!Number.isInteger(qty) || qty < 0) {
      setAdjustError('Quantity on hand must be a non-negative integer.');
      return;
    }
    if (!Number.isInteger(threshold) || threshold < 0) {
      setAdjustError('Low stock threshold must be a non-negative integer.');
      return;
    }
    if (draftNote.trim().length > 255) {
      setAdjustError('Audit note must not exceed 255 characters.');
      return;
    }

    setAdjustError(null);
    setFeedback(null);
    savingRef.current = true;
    setIsSavingStock(true);

    try {
      if (IS_MOCK_MODE) {
        updateProductStock(adjustingProduct.id, qty);
        setFeedback(`Updated stock for "${adjustingProduct.name}" to ${qty} units.`);
        setAdjustingProduct(null);
        return;
      }

      const updated = await adminService.updateStock(adjustingProduct.id, {
        quantityOnHand: qty,
        lowStockThreshold: threshold,
        note: draftNote.trim() || undefined,
      });
      setFeedback(
        `Inventory updated for "${updated.productName}": ${updated.quantityOnHand} units (${updated.stockStatus}).`
      );
      setAdjustingProduct(null);
      await loadInventoryData();
      void reloadCatalog();
    } catch (err) {
      setAdjustError(normalizeAxiosError(err).message);
    } finally {
      savingRef.current = false;
      setIsSavingStock(false);
    }
  };

  const openMovementsModal = async (product: Product) => {
    setMovementsProduct(product);
    setMovements([]);
    setMovementsError(null);
    setMovementsLoading(true);
    try {
      const list = await adminService.getStockMovements(product.id);
      setMovements(list);
    } catch (err) {
      setMovementsError(normalizeAxiosError(err).message);
    } finally {
      setMovementsLoading(false);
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
            className="h-10 w-10 shrink-0 rounded-lg border border-gray-200 object-cover"
          />
          <div>
            <p className="max-w-xs truncate font-semibold text-[#111827]">
              {product.name}
            </p>
            <p className="text-xs text-[#4B5563]">{product.sku}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (product) => (
        <span className="text-sm text-[#4B5563]">{product.categoryName}</span>
      ),
    },
    {
      key: 'threshold',
      header: 'Alert Threshold',
      align: 'center',
      render: (product) => (
        <span className="text-sm text-[#6B7280]">{product.lowStockThreshold} units</span>
      ),
    },
    {
      key: 'status',
      header: 'Availability',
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
                  ? 'Low Stock'
                  : 'Out of Stock'
              }
              tone={getStockStatusTone(status)}
            />
          </div>
        );
      },
    },
    {
      key: 'adjust',
      header: IS_MOCK_MODE ? 'Stock Quantity (Mock)' : 'Actions',
      align: 'right',
      render: (product) =>
        IS_MOCK_MODE ? (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              aria-label={`Decrease stock for ${product.name}`}
              disabled={product.stock <= 0}
              onClick={() => updateProductStock(product.id, product.stock - 1)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 text-[#1F2937] hover:bg-gray-100 disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              type="number"
              min="0"
              aria-label={`Stock quantity for ${product.name}`}
              value={product.stock}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (!Number.isNaN(val)) {
                  updateProductStock(product.id, Math.max(0, Math.floor(val)));
                }
              }}
              className="h-10 w-16 rounded-xl border border-gray-300 text-center text-sm font-semibold text-[#111827] focus:border-[#4F46E5] focus:outline-none"
            />
            <button
              type="button"
              aria-label={`Increase stock for ${product.name}`}
              onClick={() => updateProductStock(product.id, product.stock + 1)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 text-[#1F2937] hover:bg-gray-100"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void openMovementsModal(product)}
              leftIcon={<History className="h-3.5 w-3.5" />}
            >
              Movements
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void openAdjustModal(product)}
              leftIcon={<Edit3 className="h-3.5 w-3.5" />}
            >
              Update Stock
            </Button>
          </div>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] sm:text-[28px]">
            Inventory Management
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            {IS_MOCK_MODE
              ? 'Monitor stock thresholds and adjust demo inventory levels'
              : `Monitor live inventory thresholds and audit stock movements (${lowStockAlerts.length} active low/out alerts)`}
          </p>
        </div>
        {!IS_MOCK_MODE && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadInventoryData()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        )}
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
          <Button variant="outline" size="sm" onClick={() => void loadInventoryData()}>
            Retry
          </Button>
        </div>
      )}

      {/* Summary Pills */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          aria-pressed={stockFilter === 'IN_STOCK'}
          onClick={() => {
            setStockFilter((prev) => (prev === 'IN_STOCK' ? 'ALL' : 'IN_STOCK'));
            setPage(1);
          }}
          className={`rounded-2xl border bg-white p-4 text-left shadow-xs transition-colors ${
            stockFilter === 'IN_STOCK' ? 'border-[#15803D] ring-2 ring-green-100' : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <p className="text-xs font-semibold uppercase text-[#4B5563]">In Stock</p>
          <p className="mt-1 text-2xl font-bold text-[#15803D]">{counts.inStock}</p>
        </button>

        <button
          type="button"
          aria-pressed={stockFilter === 'LOW_STOCK'}
          onClick={() => {
            setStockFilter((prev) => (prev === 'LOW_STOCK' ? 'ALL' : 'LOW_STOCK'));
            setPage(1);
          }}
          className={`rounded-2xl border bg-white p-4 text-left shadow-xs transition-colors ${
            stockFilter === 'LOW_STOCK' ? 'border-[#B45309] ring-2 ring-amber-100' : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <p className="text-xs font-semibold uppercase text-[#4B5563]">Low Stock</p>
          <p className="mt-1 text-2xl font-bold text-[#B45309]">{counts.lowStock}</p>
        </button>

        <button
          type="button"
          aria-pressed={stockFilter === 'OUT_OF_STOCK'}
          onClick={() => {
            setStockFilter((prev) => (prev === 'OUT_OF_STOCK' ? 'ALL' : 'OUT_OF_STOCK'));
            setPage(1);
          }}
          className={`rounded-2xl border bg-white p-4 text-left shadow-xs transition-colors ${
            stockFilter === 'OUT_OF_STOCK' ? 'border-[#B91C1C] ring-2 ring-red-100' : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <p className="text-xs font-semibold uppercase text-[#4B5563]">Out of Stock</p>
          <p className="mt-1 text-2xl font-bold text-[#B91C1C]">{counts.outOfStock}</p>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
        <div className="min-w-60 flex-1">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search SKU or product..."
            compact
          />
        </div>
        <select
          aria-label="Filter by stock status"
          value={stockFilter}
          onChange={(e) => {
            setStockFilter(e.target.value as 'ALL' | StockStatus);
            setPage(1);
          }}
          className="sk-select"
        >
          <option value="ALL">All Stock Levels</option>
          <option value="IN_STOCK">In Stock</option>
          <option value="LOW_STOCK">Low Stock</option>
          <option value="OUT_OF_STOCK">Out of Stock</option>
        </select>
      </div>

      {isLoading ? (
        <div className="py-12">
          <LoadingSpinner label="Loading inventory..." />
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={paginatedProducts}
            rowKey={(row) => row.id}
            emptyMessage="No inventory items match your filter."
          />
          {inventoryTotalPages > 1 && (
            <Pagination
              currentPage={safePage}
              totalPages={inventoryTotalPages}
              onPageChange={setPage}
            />
          )}
        </>
      )}

      {/* Stock Adjustment Modal */}
      <Modal
        isOpen={Boolean(adjustingProduct)}
        onClose={() => {
          if (!isSavingStock) setAdjustingProduct(null);
        }}
        preventClose={isSavingStock}
        title={adjustingProduct ? `Update Stock: ${adjustingProduct.name}` : 'Update Stock'}
        description={
          adjustingProduct
            ? `SKU: ${adjustingProduct.sku} — Changes record an inventory audit movement.`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setAdjustingProduct(null)}
              disabled={isSavingStock}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="adjust-stock-form"
              isLoading={isSavingStock}
              disabled={isSavingStock || detailLoading}
            >
              Save Stock Level
            </Button>
          </>
        }
      >
        <form
          id="adjust-stock-form"
          onSubmit={(e) => void handleSaveStock(e)}
          noValidate
          className="space-y-4"
        >
          {detailLoading && (
            <p className="text-xs text-[#4B5563]">Loading current inventory record...</p>
          )}

          {liveInventoryDetail && (
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F9FAFB] p-3 text-xs">
              <div>
                <span className="text-[#4B5563]">Reserved Quantity</span>
                <p className="font-semibold text-[#111827]">
                  {liveInventoryDetail.reservedQuantity} units
                </p>
              </div>
              <div>
                <span className="text-[#4B5563]">Last Updated</span>
                <p className="font-semibold text-[#111827]">
                  {formatDate(liveInventoryDetail.updatedAt)}
                </p>
              </div>
            </div>
          )}

          {adjustError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]"
            >
              <span>{adjustError}</span>
              {!IS_MOCK_MODE && !liveInventoryDetail && adjustingProduct && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void openAdjustModal(adjustingProduct)}
                >
                  Retry Loading Stock
                </Button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Quantity On Hand"
              type="number"
              min="0"
              required
              value={draftQty}
              onChange={(e) => setDraftQty(e.target.value)}
            />
            <Input
              label="Low Stock Threshold"
              type="number"
              min="0"
              required
              value={draftThreshold}
              onChange={(e) => setDraftThreshold(e.target.value)}
            />
          </div>

          <Input
            label="Adjustment Note (Optional)"
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value)}
            placeholder="e.g. Monthly supplier restock"
          />
        </form>
      </Modal>

      {/* Stock Movements Modal */}
      <Modal
        isOpen={Boolean(movementsProduct)}
        onClose={() => setMovementsProduct(null)}
        title={
          movementsProduct
            ? `Stock Movements: ${movementsProduct.name}`
            : 'Stock Movements'
        }
        description={movementsProduct ? `SKU: ${movementsProduct.sku}` : undefined}
        size="lg"
        footer={
          <Button variant="outline" onClick={() => setMovementsProduct(null)}>
            Close
          </Button>
        }
      >
        {movementsLoading ? (
          <div className="py-8">
            <LoadingSpinner label="Loading stock movements..." />
          </div>
        ) : movementsError ? (
          <div
            role="alert"
            className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#DC2626]"
          >
            <span>{movementsError}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (movementsProduct) void openMovementsModal(movementsProduct);
              }}
            >
              Retry
            </Button>
          </div>
        ) : movements.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#6B7280]">
            No stock movement history recorded for this product.
          </p>
        ) : (
          <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 text-xs">
            {movements.map((mv) => (
              <li key={mv.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div>
                  <p className="font-semibold text-[#111827]">{mv.movementType}</p>
                  <p className="text-[#6B7280]">
                    {mv.note || mv.referenceType || 'Inventory update'} •{' '}
                    {formatDate(mv.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <span
                    className={`font-bold ${
                      mv.quantityDelta >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {mv.quantityDelta >= 0 ? `+${mv.quantityDelta}` : mv.quantityDelta}
                  </span>
                  <p className="text-[#6B7280]">Balance: {mv.balanceAfter}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
};
