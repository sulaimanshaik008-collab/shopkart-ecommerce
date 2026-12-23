import React, { useEffect, useRef, useState } from 'react';
import { Category, Product } from '../../types';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { ProductUpsertPayload } from '../../services/productService';
import { Button, Input, Modal } from '../common';

export interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ProductUpsertPayload) => Promise<void> | void;
  categories: Category[];
  initialProduct?: Product | null;
}

const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80';

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  categories,
  initialProduct,
}) => {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [brand, setBrand] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [price, setPrice] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [stock, setStock] = useState('15');
  const [lowStockThreshold, setLowStockThreshold] = useState('10');
  const [imageUrl, setImageUrl] = useState(DEFAULT_IMAGE);
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isTrending, setIsTrending] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const isLiveEdit = !IS_MOCK_MODE && Boolean(initialProduct);

  const firstCategoryId = categories[0]?.id ?? '';
  const initialProductId = initialProduct?.id ?? null;

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setIsSubmitting(false);
    submittingRef.current = false;

    if (initialProduct) {
      setName(initialProduct.name);
      setSku(initialProduct.sku);
      setBrand(initialProduct.brand);
      setCategoryId(initialProduct.categoryId);
      setPrice(String(initialProduct.price));
      setOriginalPrice(
        initialProduct.originalPrice ? String(initialProduct.originalPrice) : ''
      );
      setStock(String(initialProduct.stock));
      setLowStockThreshold(String(initialProduct.lowStockThreshold));
      setImageUrl(initialProduct.images[0] || DEFAULT_IMAGE);
      setShortDescription(initialProduct.shortDescription);
      setDescription(initialProduct.description);
      setIsFeatured(Boolean(initialProduct.isFeatured));
      setIsTrending(Boolean(initialProduct.isTrending));
      setIsActive(initialProduct.isActive ?? true);
    } else {
      setName('');
      setSku('');
      setBrand('');
      setCategoryId(firstCategoryId);
      setPrice('');
      setOriginalPrice('');
      setStock('20');
      setLowStockThreshold('10');
      setImageUrl(DEFAULT_IMAGE);
      setShortDescription('');
      setDescription('');
      setIsFeatured(false);
      setIsTrending(false);
      setIsActive(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialProductId, firstCategoryId]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current || isSubmitting) return;

    const trimmedName = name.trim();
    const trimmedSku = sku.trim();
    const trimmedBrand = brand.trim();
    const trimmedShort = shortDescription.trim();
    const trimmedDesc = description.trim();
    const numericPrice = Number(price);
    const numericOriginal = originalPrice.trim() ? Number(originalPrice) : undefined;
    const numericStock = Number(stock);
    const numericThreshold = Number(lowStockThreshold);

    if (!trimmedName || !trimmedSku || !trimmedBrand || !categoryId) {
      setError('Product name, SKU, brand, and category are required.');
      return;
    }
    if (!trimmedShort || !trimmedDesc) {
      setError('Short description and full description are required.');
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      setError('Price must be greater than zero.');
      return;
    }
    if (
      numericOriginal !== undefined &&
      (Number.isNaN(numericOriginal) || numericOriginal <= numericPrice)
    ) {
      setError('Original price must be greater than current price.');
      return;
    }
    if (!isLiveEdit && (Number.isNaN(numericStock) || !Number.isInteger(numericStock) || numericStock < 0)) {
      setError('Initial stock must be a non-negative integer.');
      return;
    }
    if (
      Number.isNaN(numericThreshold) ||
      !Number.isInteger(numericThreshold) ||
      numericThreshold < 0
    ) {
      setError('Low stock threshold must be a non-negative integer.');
      return;
    }

    setError('');
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const trimmedPrimaryImg = imageUrl.trim();
      const extraImages = initialProduct ? initialProduct.images.slice(1) : [];
      const nextImages = trimmedPrimaryImg ? [trimmedPrimaryImg, ...extraImages] : extraImages;

      await onSubmit({
        categoryId,
        sku: trimmedSku,
        name: trimmedName,
        brand: trimmedBrand,
        shortDescription: trimmedShort,
        description: trimmedDesc,
        price: numericPrice,
        originalPrice: numericOriginal,
        stock: isLiveEdit ? undefined : numericStock,
        lowStockThreshold: isLiveEdit ? undefined : numericThreshold,
        images: nextImages,
        isFeatured,
        isTrending,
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
      title={initialProduct ? 'Edit Product' : 'Add New Product'}
      description={
        IS_MOCK_MODE
          ? 'Mock frontend operation — updates local Phase 1 catalog state.'
          : 'Submits validated product details to the ShopKart backend API.'
      }
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="product-form"
            isLoading={isSubmitting}
            disabled={isSubmitting}
          >
            {initialProduct ? 'Save Changes' : 'Create Product'}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Product Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Studio Wireless Headphones"
          />
          <Input
            label="SKU"
            required
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="SK-EL-1009"
          />
          <Input
            label="Brand"
            required
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Aura Audio"
          />
          <div>
            <label
              htmlFor="product-category"
              className="mb-1.5 block text-sm font-medium text-[#1F2937]"
            >
              Category <span className="text-[#DC2626]">*</span>
            </label>
            <select
              id="product-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="sk-select w-full"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Current Price (₹)"
            type="number"
            step="0.01"
            min="0.01"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="149.00"
          />
          <Input
            label="Original Price (₹ optional)"
            type="number"
            step="0.01"
            min="0"
            value={originalPrice}
            onChange={(e) => setOriginalPrice(e.target.value)}
            placeholder="199.00"
          />
          <Input
            label={isLiveEdit ? 'Stock Quantity (Managed in Inventory)' : 'Initial Stock Quantity'}
            type="number"
            min="0"
            required={!isLiveEdit}
            readOnly={isLiveEdit}
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            helperText={
              isLiveEdit ? 'Use Inventory Management to adjust stock levels.' : undefined
            }
            className={isLiveEdit ? 'bg-gray-50 text-[#6B7280]' : ''}
          />
          <Input
            label="Low Stock Alert Threshold"
            type="number"
            min="0"
            readOnly={isLiveEdit}
            value={lowStockThreshold}
            onChange={(e) => setLowStockThreshold(e.target.value)}
            className={isLiveEdit ? 'bg-gray-50 text-[#6B7280]' : ''}
          />
        </div>

        {/* Image URL + Preview */}
        <div className="grid grid-cols-1 items-center gap-4 rounded-xl border border-gray-200 bg-[#F9FAFB] p-3.5 sm:grid-cols-4">
          <div className="sm:col-span-3">
            <Input
              label="Product Image URL"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="flex flex-col items-center">
            <span className="mb-1 text-xs font-medium text-[#6B7280]">Preview</span>
            <img
              src={imageUrl || DEFAULT_IMAGE}
              alt="Product preview"
              onError={(e) => {
                e.currentTarget.src = DEFAULT_IMAGE;
              }}
              className="h-16 w-20 rounded-lg border border-gray-200 object-cover"
            />
          </div>
        </div>

        <Input
          label="Short Description"
          required
          value={shortDescription}
          onChange={(e) => setShortDescription(e.target.value)}
          placeholder="Concise one-line summary for product cards"
        />

        <div>
          <label
            htmlFor="product-description"
            className="mb-1.5 block text-sm font-medium text-[#1F2937]"
          >
            Full Description <span className="text-[#DC2626]">*</span>
          </label>
          <textarea
            id="product-description"
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detailed features, materials, and highlights..."
            className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-[#1F2937] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div className="flex flex-wrap gap-6 pt-1">
          <label className="inline-flex items-center gap-2 text-sm text-[#1F2937]">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-[#4F46E5] focus:ring-[#4F46E5]"
            />
            <span>Feature on Homepage</span>
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-[#1F2937]">
            <input
              type="checkbox"
              checked={isTrending}
              onChange={(e) => setIsTrending(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-[#4F46E5] focus:ring-[#4F46E5]"
            />
            <span>Mark as Trending</span>
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-[#1F2937]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-[#4F46E5] focus:ring-[#4F46E5]"
            />
            <span>Active on storefront</span>
          </label>
        </div>
      </form>
    </Modal>
  );
};
