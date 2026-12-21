import React, { useEffect, createContext, useCallback, useMemo, useRef, useState } from 'react';
import {
  CartItem,
  Category,
  Customer,
  CustomerAddress,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
} from '../types';
import { IS_MOCK_MODE, normalizeAxiosError } from '../services/apiClient';
import { categoryService } from '../services/categoryService';
import { productService } from '../services/productService';
import { getDiscountPercent, slugify } from '../utils/formatters';

export interface ProductInput {
  name: string;
  sku: string;
  brand: string;
  categoryId: string;
  shortDescription: string;
  description: string;
  price: number;
  originalPrice?: number;
  stock: number;
  lowStockThreshold: number;
  imageUrl: string;
  isFeatured?: boolean;
  isTrending?: boolean;
}

export interface CategoryInput {
  name: string;
  description: string;
  image: string;
  isActive: boolean;
}

export interface PlaceOrderInput {
  customerId: string;
  customerName: string;
  customerEmail: string;
  items: CartItem[];
  subtotal: number;
  shippingFee: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  shippingAddress: CustomerAddress;
}

export interface StoreDataContextValue {
  products: Product[];
  categories: Category[];
  categoriesLoading: boolean;
  categoriesError: string | null;
  productsLoading: boolean;
  productsError: string | null;
  reloadCatalog: () => Promise<void>;
  customers: Customer[];
  orders: Order[];
  addProduct: (input: ProductInput) => Product;
  updateProduct: (id: string, input: ProductInput) => void;
  deleteProduct: (id: string) => void;
  updateProductStock: (id: string, stock: number) => void;
  addCategory: (input: CategoryInput) => Category;
  updateCategory: (id: string, input: CategoryInput) => void;
  deleteCategory: (id: string) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  placeDemoOrder: (input: PlaceOrderInput) => Order;
}

export const StoreDataContext = createContext<StoreDataContextValue | undefined>(undefined);

let inFlightCategoriesLoad: Promise<Category[]> | null = null;
let inFlightProductsLoad: Promise<Product[]> | null = null;

function fetchCategoriesDeduplicated(): Promise<Category[]> {
  if (!inFlightCategoriesLoad) {
    inFlightCategoriesLoad = categoryService.getCategories(false).finally(() => {
      inFlightCategoriesLoad = null;
    });
  }
  return inFlightCategoriesLoad;
}

function fetchProductsDeduplicated(): Promise<Product[]> {
  if (!inFlightProductsLoad) {
    inFlightProductsLoad = productService
      .getProducts({ page: 1, pageSize: 50 })
      .then((res) => res.items)
      .finally(() => {
        inFlightProductsLoad = null;
      });
  }
  return inFlightProductsLoad;
}

export const StoreDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [productsLoading, setProductsLoading] = useState<boolean>(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const isMountedRef = useRef(true);

  const reloadCatalog = useCallback(async () => {
    if (IS_MOCK_MODE) {
      const [{ INITIAL_CATEGORIES }, { INITIAL_PRODUCTS }, { INITIAL_CUSTOMERS }, { INITIAL_ORDERS }] =
        await Promise.all([
          import('../data/categories'),
          import('../data/products'),
          import('../data/customers'),
          import('../data/orders'),
        ]);
      if (!isMountedRef.current) return;
      setCategories(INITIAL_CATEGORIES);
      setProducts(INITIAL_PRODUCTS);
      setCustomers(INITIAL_CUSTOMERS);
      setOrders(INITIAL_ORDERS);
      setCategoriesLoading(false);
      setProductsLoading(false);
      setCategoriesError(null);
      setProductsError(null);
      return;
    }

    setCategoriesLoading(true);
    setProductsLoading(true);
    setCategoriesError(null);
    setProductsError(null);

    const [catResult, prodResult] = await Promise.allSettled([
      fetchCategoriesDeduplicated(),
      fetchProductsDeduplicated(),
    ]);

    if (!isMountedRef.current) return;

    if (catResult.status === 'fulfilled') {
      setCategories(catResult.value);
    } else {
      setCategories([]);
      setCategoriesError(normalizeAxiosError(catResult.reason).message);
    }
    setCategoriesLoading(false);

    if (prodResult.status === 'fulfilled') {
      setProducts(prodResult.value);
    } else {
      setProducts([]);
      setProductsError(normalizeAxiosError(prodResult.reason).message);
    }
    setProductsLoading(false);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    void reloadCatalog();
    return () => {
      isMountedRef.current = false;
    };
  }, [reloadCatalog]);

  const addProduct = useCallback(
    (input: ProductInput): Product => {
      const category = categories.find((c) => c.id === input.categoryId);
      const newProduct: Product = {
        id: `prod-${Date.now()}`,
        sku: input.sku.trim(),
        name: input.name.trim(),
        slug: slugify(input.name),
        categoryId: input.categoryId,
        categoryName: category?.name ?? 'General',
        brand: input.brand.trim() || 'ShopKart Select',
        shortDescription: input.shortDescription.trim(),
        description: input.description.trim(),
        price: input.price,
        originalPrice: input.originalPrice,
        discountPercent: getDiscountPercent(input.price, input.originalPrice),
        rating: 4.7,
        reviewCount: 1,
        stock: input.stock,
        lowStockThreshold: input.lowStockThreshold,
        images: [input.imageUrl.trim()],
        specifications: [
          { label: 'SKU', value: input.sku.trim() },
          { label: 'Brand', value: input.brand.trim() || 'ShopKart Select' },
        ],
        isFeatured: Boolean(input.isFeatured),
        isTrending: Boolean(input.isTrending),
        createdAt: new Date().toISOString(),
      };
      setProducts((prev) => [newProduct, ...prev]);
      setCategories((prev) =>
        prev.map((c) =>
          c.id === input.categoryId ? { ...c, productCount: c.productCount + 1 } : c
        )
      );
      return newProduct;
    },
    [categories]
  );

  const updateProduct = useCallback(
    (id: string, input: ProductInput) => {
      const category = categories.find((c) => c.id === input.categoryId);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                name: input.name.trim(),
                slug: slugify(input.name),
                sku: input.sku.trim(),
                brand: input.brand.trim(),
                categoryId: input.categoryId,
                categoryName: category?.name ?? p.categoryName,
                shortDescription: input.shortDescription.trim(),
                description: input.description.trim(),
                price: input.price,
                originalPrice: input.originalPrice,
                discountPercent: getDiscountPercent(input.price, input.originalPrice),
                stock: input.stock,
                lowStockThreshold: input.lowStockThreshold,
                images: [input.imageUrl.trim(), ...p.images.slice(1)],
                isFeatured: Boolean(input.isFeatured),
                isTrending: Boolean(input.isTrending),
              }
            : p
        )
      );
    },
    [categories]
  );

  const deleteProduct = useCallback((id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const updateProductStock = useCallback((id: string, stock: number) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, stock: Math.max(0, stock) } : p))
    );
  }, []);

  const addCategory = useCallback((input: CategoryInput): Category => {
    const newCategory: Category = {
      id: `cat-${Date.now()}`,
      name: input.name.trim(),
      slug: slugify(input.name),
      description: input.description.trim(),
      image: input.image.trim(),
      productCount: 0,
      isActive: input.isActive,
    };
    setCategories((prev) => [...prev, newCategory]);
    return newCategory;
  }, []);

  const updateCategory = useCallback((id: string, input: CategoryInput) => {
    setCategories((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              name: input.name.trim(),
              slug: slugify(input.name),
              description: input.description.trim(),
              image: input.image.trim(),
              isActive: input.isActive,
            }
          : c
      )
    );
    setProducts((prev) =>
      prev.map((p) => (p.categoryId === id ? { ...p, categoryName: input.name.trim() } : p))
    );
  }, []);

  const deleteCategory = useCallback((id: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const updateOrderStatus = useCallback((orderId: string, status: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, status, updatedAt: new Date().toISOString() } : o
      )
    );
  }, []);

  const placeDemoOrder = useCallback((input: PlaceOrderInput): Order => {
    const now = new Date().toISOString();
    const orderNumber = `SK-2026-${Math.floor(8500 + Math.random() * 1400)}`;
    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber,
      customerId: input.customerId,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      items: input.items.map((item) => ({
        productId: item.product.id,
        productName: item.product.name,
        productImage: item.product.images[0] ?? '',
        sku: item.product.sku,
        unitPrice: item.product.price,
        quantity: item.quantity,
        lineTotal: Number((item.product.price * item.quantity).toFixed(2)),
      })),
      subtotal: input.subtotal,
      shippingFee: input.shippingFee,
      taxAmount: input.taxAmount,
      totalAmount: input.totalAmount,
      status: 'PENDING',
      paymentMethod: input.paymentMethod,
      shippingAddress: input.shippingAddress,
      createdAt: now,
      updatedAt: now,
      estimatedDelivery: 'Estimated in 3–5 business days',
    };

    setOrders((prev) => [newOrder, ...prev]);
    setProducts((prev) =>
      prev.map((product) => {
        const orderedItem = input.items.find((i) => i.product.id === product.id);
        if (!orderedItem) return product;
        return {
          ...product,
          stock: Math.max(0, product.stock - orderedItem.quantity),
        };
      })
    );

    return newOrder;
  }, []);

  const value = useMemo<StoreDataContextValue>(
    () => ({
      products,
      categories,
      categoriesLoading,
      categoriesError,
      productsLoading,
      productsError,
      reloadCatalog,
      customers,
      orders,
      addProduct,
      updateProduct,
      deleteProduct,
      updateProductStock,
      addCategory,
      updateCategory,
      deleteCategory,
      updateOrderStatus,
      placeDemoOrder,
    }),
    [
      products,
      categories,
      categoriesLoading,
      categoriesError,
      productsLoading,
      productsError,
      reloadCatalog,
      customers,
      orders,
      addProduct,
      updateProduct,
      deleteProduct,
      updateProductStock,
      addCategory,
      updateCategory,
      deleteCategory,
      updateOrderStatus,
      placeDemoOrder,
    ]
  );

  return <StoreDataContext.Provider value={value}>{children}</StoreDataContext.Provider>;
};
