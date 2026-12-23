import React, { useEffect, useRef, useState } from 'react';
import { Category } from '../../types';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { CategoryUpsertPayload } from '../../services/categoryService';
import { Button, Input, Modal } from '../common';

export interface CategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CategoryUpsertPayload) => Promise<void> | void;
  initialCategory?: Category | null;
}

const DEFAULT_CAT_IMAGE =
  'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=800&q=80';

export const CategoryFormModal: React.FC<CategoryFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialCategory,
}) => {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState(DEFAULT_CAT_IMAGE);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setIsSubmitting(false);
    submittingRef.current = false;

    if (initialCategory) {
      setName(initialCategory.name);
      setSlug(initialCategory.slug);
      setDescription(initialCategory.description);
      setImage(initialCategory.image || DEFAULT_CAT_IMAGE);
      setIsActive(initialCategory.isActive);
    } else {
      setName('');
      setSlug('');
      setDescription('');
      setImage(DEFAULT_CAT_IMAGE);
      setIsActive(true);
    }
  }, [isOpen, initialCategory]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current || isSubmitting) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Category name is required.');
      return;
    }
    if (trimmedName.length > 100) {
      setError('Category name must not exceed 100 characters.');
      return;
    }
    if (slug.trim().length > 120) {
      setError('Slug must not exceed 120 characters.');
      return;
    }
    if (image.trim().length > 500) {
      setError('Image URL must not exceed 500 characters.');
      return;
    }

    setError('');
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      await onSubmit({
        name: trimmedName,
        slug: slug.trim() || undefined,
        description: description.trim() || `Curated ${trimmedName} collection.`,
        imageUrl: image.trim() || DEFAULT_CAT_IMAGE,
        isActive,
      });
      onClose();
    } catch (err) {
      setError(normalizeAxiosError(err).message);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
      preventClose={isSubmitting}
      title={initialCategory ? 'Edit Category' : 'Add New Category'}
      description={
        IS_MOCK_MODE
          ? 'Mock frontend operation — updates local Phase 1 category state.'
          : 'Submits validated category details to the ShopKart backend API.'
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="category-form"
            isLoading={isSubmitting}
            disabled={isSubmitting}
          >
            {initialCategory ? 'Save Category' : 'Create Category'}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
          >
            {error}
          </div>
        )}

        <Input
          label="Category Name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Workspace"
        />

        <Input
          label="Slug (Optional)"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          helperText="Auto-generated from name if left blank."
          placeholder="e.g. workspace"
        />

        <div>
          <label
            htmlFor="category-description"
            className="mb-1.5 block text-sm font-medium text-[#1F2937]"
          >
            Description
          </label>
          <textarea
            id="category-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief description of products in this category..."
            className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#1F2937] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div className="grid grid-cols-1 items-center gap-4 rounded-xl border border-gray-200 bg-[#F9FAFB] p-3.5 sm:grid-cols-4">
          <div className="sm:col-span-3">
            <Input
              label="Cover Image URL"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="flex flex-col items-center">
            <span className="mb-1 text-xs font-medium text-[#4B5563]">Preview</span>
            <img
              src={image || DEFAULT_CAT_IMAGE}
              alt="Category preview"
              onError={(e) => {
                e.currentTarget.src = DEFAULT_CAT_IMAGE;
              }}
              className="h-14 w-16 rounded-lg border border-gray-200 object-cover"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-sm text-[#1F2937]">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-[#4F46E5] focus:ring-[#4F46E5]"
          />
          <span>Active on storefront</span>
        </label>
      </form>
    </Modal>
  );
};
