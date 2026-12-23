import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Archive, CheckCircle2, Edit2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Category } from '../../types';
import { useStoreData } from '../../hooks/useStoreData';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { categoryService, CategoryUpsertPayload } from '../../services/categoryService';
import {
  Button,
  DataTable,
  DataTableColumn,
  LoadingSpinner,
  Modal,
  Pagination,
  StatusBadge,
} from '../../components/common';
import { CategoryFormModal } from '../../components/admin/CategoryFormModal';

const FALLBACK_CAT_IMAGE =
  'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=400&q=80';

export const AdminCategoriesPage: React.FC = () => {
  const {
    categories: mockCategories,
    products: mockProducts,
    addCategory,
    updateCategory,
    deleteCategory,
    reloadCatalog,
  } = useStoreData();

  const [liveCategories, setLiveCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(!IS_MOCK_MODE);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deactivatingCategory, setDeactivatingCategory] = useState<Category | null>(null);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const loadCategories = useCallback(async () => {
    if (IS_MOCK_MODE) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const list = await categoryService.getCategories(true);
      setLiveCategories(list);
    } catch (err) {
      setError(normalizeAxiosError(err).message);
      setLiveCategories([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const categories = IS_MOCK_MODE ? mockCategories : liveCategories;
  const totalPages = Math.max(1, Math.ceil(categories.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedCategories = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return categories.slice(start, start + PAGE_SIZE);
  }, [categories, safePage]);

  const handleSaveCategory = async (input: CategoryUpsertPayload) => {
    setFeedback(null);

    if (IS_MOCK_MODE) {
      const mapped = {
        name: input.name,
        description: input.description || '',
        image: input.imageUrl || FALLBACK_CAT_IMAGE,
        isActive: input.isActive ?? true,
      };
      if (editingCategory) {
        updateCategory(editingCategory.id, mapped);
        setFeedback(`Updated category "${input.name}" in mock data.`);
      } else {
        addCategory(mapped);
        setFeedback(`Created category "${input.name}" in mock data.`);
      }
      return;
    }

    if (editingCategory) {
      const updated = await categoryService.updateCategory(editingCategory.id, input);
      setFeedback(`Category "${updated.name}" updated successfully.`);
    } else {
      const created = await categoryService.createCategory(input);
      setFeedback(`Category "${created.name}" created successfully.`);
    }
    await loadCategories();
    void reloadCatalog();
  };

  const handleDeactivateConfirm = async () => {
    if (!deactivatingCategory || isDeactivating) return;

    if (IS_MOCK_MODE) {
      deleteCategory(deactivatingCategory.id);
      setFeedback(`Deleted category "${deactivatingCategory.name}" from mock data.`);
      setDeactivatingCategory(null);
      return;
    }

    setIsDeactivating(true);
    setError(null);
    setFeedback(null);
    try {
      const deactivated = await categoryService.deactivateCategory(deactivatingCategory.id);
      setFeedback(`Category "${deactivated.name}" deactivated.`);
      setDeactivatingCategory(null);
      await loadCategories();
      void reloadCatalog();
    } catch (err) {
      setError(normalizeAxiosError(err).message);
      setDeactivatingCategory(null);
    } finally {
      setIsDeactivating(false);
    }
  };

  const columns: DataTableColumn<Category>[] = [
    {
      key: 'category',
      header: 'Category',
      render: (cat) => (
        <div className="flex items-center gap-3">
          <img
            src={cat.image || FALLBACK_CAT_IMAGE}
            onError={(e) => {
              e.currentTarget.src = FALLBACK_CAT_IMAGE;
            }}
            alt={cat.name}
            className="h-10 w-10 shrink-0 rounded-lg border border-gray-200 object-cover"
          />
          <div>
            <p className="font-semibold text-[#111827]">{cat.name}</p>
            <p className="text-xs text-[#6B7280]">/{cat.slug}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      render: (cat) => (
        <p className="max-w-md truncate text-sm text-[#6B7280]">
          {cat.description || '—'}
        </p>
      ),
    },
    {
      key: 'count',
      header: 'Active Products',
      align: 'center',
      render: (cat) => (
        <span className="font-semibold text-[#111827]">
          {IS_MOCK_MODE
            ? mockProducts.filter((p) => p.categoryId === cat.id).length
            : cat.productCount}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (cat) => (
        <StatusBadge
          label={cat.isActive ? 'Active' : 'Inactive'}
          tone={cat.isActive ? 'success' : 'neutral'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (cat) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setEditingCategory(cat);
              setFormOpen(true);
            }}
            aria-label={`Edit ${cat.name}`}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#4B5563] transition-colors hover:bg-gray-100 hover:text-[#4F46E5]"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!IS_MOCK_MODE && !cat.isActive}
            onClick={() => setDeactivatingCategory(cat)}
            aria-label={IS_MOCK_MODE ? `Delete ${cat.name}` : `Deactivate ${cat.name}`}
            title={
              IS_MOCK_MODE
                ? 'Delete category'
                : cat.isActive
                ? 'Deactivate category'
                : 'Already inactive'
            }
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#4B5563] transition-colors hover:bg-red-50 hover:text-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40"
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
            Category Management
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            {IS_MOCK_MODE
              ? 'Organize storefront departments (mock frontend CRUD)'
              : 'Manage active and inactive storefront categories'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!IS_MOCK_MODE && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadCategories()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh
            </Button>
          )}
          <Button
            onClick={() => {
              setEditingCategory(null);
              setFormOpen(true);
            }}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add Category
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
          <Button variant="outline" size="sm" onClick={() => void loadCategories()}>
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="py-12">
          <LoadingSpinner label="Loading categories..." />
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={paginatedCategories}
            rowKey={(row) => row.id}
            emptyMessage="No categories defined."
          />
          {totalPages > 1 && (
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          )}
        </>
      )}

      <CategoryFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        initialCategory={editingCategory}
        onSubmit={handleSaveCategory}
      />

      <Modal
        isOpen={Boolean(deactivatingCategory)}
        onClose={() => {
          if (!isDeactivating) setDeactivatingCategory(null);
        }}
        preventClose={isDeactivating}
        title={IS_MOCK_MODE ? 'Delete Category' : 'Deactivate Category'}
        description={
          IS_MOCK_MODE
            ? 'Confirm removal from mock category list.'
            : 'Sets category isActive = false. You can re-activate it anytime via Edit.'
        }
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDeactivatingCategory(null)}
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
              {IS_MOCK_MODE ? 'Delete Category' : 'Deactivate Category'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#1F2937]">
          Are you sure you want to {IS_MOCK_MODE ? 'delete' : 'deactivate'}{' '}
          <strong className="text-[#111827]">{deactivatingCategory?.name}</strong>?
        </p>
      </Modal>
    </div>
  );
};
