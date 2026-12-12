import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { StoreDataContext, StoreDataContextValue } from '../contexts/StoreDataContext';
import { AdminProductsPage } from '../pages/admin/AdminProductsPage';
import { AdminCategoriesPage } from '../pages/admin/AdminCategoriesPage';
import { AdminInventoryPage } from '../pages/admin/AdminInventoryPage';
import { productService } from '../services/productService';
import { categoryService } from '../services/categoryService';
import { adminService } from '../services/adminService';
import { ApiError } from '../services/apiClient';
import { Category, Product } from '../types';

vi.mock('../services/productService', () => ({
  productService: {
    getProducts: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    deactivateProduct: vi.fn(),
  },
}));

vi.mock('../services/categoryService', () => ({
  categoryService: {
    getCategories: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    deactivateCategory: vi.fn(),
  },
}));

vi.mock('../services/adminService', () => ({
  adminService: {
    getLowStockInventory: vi.fn(),
    getProductInventory: vi.fn(),
    updateStock: vi.fn(),
    getStockMovements: vi.fn(),
  },
}));

const sampleCategory: Category = {
  id: '1',
  name: 'Electronics',
  slug: 'electronics',
  description: 'Audio & tech essentials',
  image: 'https://example.com/cat.jpg',
  isActive: true,
  productCount: 1,
};

const sampleProduct: Product = {
  id: '101',
  sku: 'SK-ADM-101',
  name: 'Noise Cancelling Earbuds',
  slug: 'noise-cancelling-earbuds',
  categoryId: '1',
  categoryName: 'Electronics',
  brand: 'SoundCore',
  shortDescription: 'Wireless earbuds',
  description: 'Studio ANC wireless earbuds',
  price: 2999,
  rating: 4.6,
  reviewCount: 12,
  stock: 4,
  lowStockThreshold: 10,
  stockStatus: 'LOW_STOCK',
  images: ['https://example.com/p1.jpg'],
  specifications: [],
  isActive: true,
  createdAt: '2026-12-12T00:00:00Z',
};

function createStoreValue(): StoreDataContextValue {
  return {
    products: [],
    categories: [],
    categoriesLoading: false,
    categoriesError: null,
    productsLoading: false,
    productsError: null,
    reloadCatalog: vi.fn().mockResolvedValue(undefined),
    customers: [],
    orders: [],
    addProduct: vi.fn(),
    updateProduct: vi.fn(),
    deleteProduct: vi.fn(),
    updateProductStock: vi.fn(),
    addCategory: vi.fn(),
    updateCategory: vi.fn(),
    deleteCategory: vi.fn(),
    updateOrderStatus: vi.fn(),
    placeDemoOrder: vi.fn(),
  };
}

describe('Admin Product, Category, and Inventory Management UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(categoryService.getCategories).mockResolvedValue([sampleCategory]);
    vi.mocked(productService.getProducts).mockResolvedValue({
      items: [sampleProduct],
      currentPage: 1,
      pageSize: 10,
      totalItems: 1,
      totalPages: 1,
    });
    vi.mocked(adminService.getLowStockInventory).mockResolvedValue([
      {
        id: '1',
        productId: '101',
        productName: 'Noise Cancelling Earbuds',
        sku: 'SK-ADM-101',
        quantityOnHand: 4,
        reservedQuantity: 0,
        lowStockThreshold: 10,
        stockStatus: 'LOW_STOCK',
        updatedAt: '2026-12-12T10:00:00Z',
      },
    ]);
  });

  it('handles duplicate SKU conflict and succeeds creating a product on AdminProductsPage', async () => {
    vi.mocked(productService.createProduct)
      .mockRejectedValueOnce(new ApiError({ status: 409, message: 'SKU already exists' }))
      .mockResolvedValueOnce({ ...sampleProduct, id: '102', sku: 'SK-ADM-102', name: 'Studio Mic' });

    render(
      <StoreDataContext.Provider value={createStoreValue()}>
        <MemoryRouter>
          <AdminProductsPage />
        </MemoryRouter>
      </StoreDataContext.Provider>
    );

    expect(await screen.findByText('Noise Cancelling Earbuds')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Add Product/i }));
    fireEvent.change(screen.getByLabelText(/Product Name/i), { target: { value: 'Studio Mic' } });
    fireEvent.change(screen.getByLabelText(/^SKU/i), { target: { value: 'SK-ADM-101' } });
    fireEvent.change(screen.getByLabelText(/^Brand/i), { target: { value: 'SoundCore' } });
    fireEvent.change(screen.getByLabelText(/^Current Price/i), { target: { value: '3499' } });
    fireEvent.change(screen.getByLabelText(/Short Description/i), { target: { value: 'Condenser studio mic' } });
    fireEvent.change(screen.getByLabelText(/Full Description/i), { target: { value: 'USB-C condenser studio mic with desk stand.' } });

    fireEvent.click(screen.getByRole('button', { name: 'Create Product' }));
    expect(await screen.findByText('SKU already exists')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^SKU/i), { target: { value: 'SK-ADM-102' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Product' }));

    await waitFor(() => expect(productService.createProduct).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Product "Studio Mic" created successfully.')).toBeInTheDocument();
  });

  it('creates a new category on AdminCategoriesPage', async () => {
    vi.mocked(categoryService.createCategory).mockResolvedValue({
      ...sampleCategory,
      id: '2',
      name: 'Home Decor',
      slug: 'home-decor',
    });

    render(
      <StoreDataContext.Provider value={createStoreValue()}>
        <MemoryRouter>
          <AdminCategoriesPage />
        </MemoryRouter>
      </StoreDataContext.Provider>
    );

    expect(await screen.findByText('Electronics')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Add Category/i }));
    fireEvent.change(screen.getByLabelText(/Category Name/i), { target: { value: 'Home Decor' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Category' }));

    await waitFor(() =>
      expect(categoryService.createCategory).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Home Decor', isActive: true })
      )
    );
    expect(await screen.findByText('Category "Home Decor" created successfully.')).toBeInTheDocument();
  });

  it('updates stock quantity and refreshes inventory on AdminInventoryPage', async () => {
    vi.mocked(adminService.getProductInventory).mockResolvedValue({
      id: '1',
      productId: '101',
      productName: 'Noise Cancelling Earbuds',
      sku: 'SK-ADM-101',
      quantityOnHand: 4,
      reservedQuantity: 1,
      lowStockThreshold: 10,
      stockStatus: 'LOW_STOCK',
      updatedAt: '2026-12-12T10:00:00Z',
    });
    vi.mocked(adminService.updateStock).mockResolvedValue({
      id: '1',
      productId: '101',
      productName: 'Noise Cancelling Earbuds',
      sku: 'SK-ADM-101',
      quantityOnHand: 25,
      reservedQuantity: 1,
      lowStockThreshold: 10,
      stockStatus: 'IN_STOCK',
      updatedAt: '2026-12-12T12:00:00Z',
    });

    render(
      <StoreDataContext.Provider value={createStoreValue()}>
        <MemoryRouter>
          <AdminInventoryPage />
        </MemoryRouter>
      </StoreDataContext.Provider>
    );

    expect(await screen.findByText('Noise Cancelling Earbuds')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Update Stock/i }));

    await waitFor(() => expect(adminService.getProductInventory).toHaveBeenCalledWith('101'));
    fireEvent.change(screen.getByLabelText(/Quantity On Hand/i), { target: { value: '25' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Stock Level' }));

    await waitFor(() =>
      expect(adminService.updateStock).toHaveBeenCalledWith(
        '101',
        expect.objectContaining({ quantityOnHand: 25, lowStockThreshold: 10 })
      )
    );
    expect(
      await screen.findByText('Inventory updated for "Noise Cancelling Earbuds": 25 units (IN_STOCK).')
    ).toBeInTheDocument();
  });
});
