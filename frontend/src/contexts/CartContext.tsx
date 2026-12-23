import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CartItem, CartSummary, Product } from '../types';
import { useAuth } from '../hooks/useAuth';
import { useToast } from './ToastContext';
import { IS_MOCK_MODE, normalizeAxiosError } from '../services/apiClient';
import { cartService } from '../services/cartService';
import {
  DEFAULT_CURRENCY,
  FREE_SHIPPING_THRESHOLD_INR,
  GST_RATE,
  STANDARD_SHIPPING_FEE_INR,
} from '../utils/formatters';

const CART_STORAGE_KEY = 'shopkart_cart_v1';

export interface CartContextValue {
  items: CartItem[];
  summary: CartSummary;
  isLoading: boolean;
  isMutating: boolean;
  isClearing?: boolean;
  mutatingProductId: string | null;
  mutatingProductIds?: string[];
  error: string | null;
  syncError: string | null;
  addToCart: (product: Product, quantity?: number) => Promise<boolean>;
  updateQuantity: (productId: string, quantity: number) => Promise<boolean>;
  removeFromCart: (productId: string) => Promise<boolean>;
  clearCart: () => Promise<boolean>;
  isInCart: (productId: string) => boolean;
  refreshCart: () => Promise<void>;
  retrySync: () => Promise<void>;
  clearError: () => void;
}

export const CartContext = createContext<CartContextValue | undefined>(undefined);

function loadGuestCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveGuestCart(items: CartItem[]): void {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues in restricted browser modes
  }
}

function calculateGuestSummary(items: CartItem[]): CartSummary {
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const shippingFee =
    subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD_INR ? 0 : STANDARD_SHIPPING_FEE_INR;
  const taxAmount = Number((subtotal * GST_RATE).toFixed(2));
  const total = Number((subtotal + shippingFee + taxAmount).toFixed(2));
  const freeShippingRemaining = Math.max(
    0,
    Number((FREE_SHIPPING_THRESHOLD_INR - subtotal).toFixed(2))
  );

  return {
    currency: DEFAULT_CURRENCY,
    itemCount,
    subtotal: Number(subtotal.toFixed(2)),
    shippingFee,
    taxAmount,
    total,
    freeShippingRemaining,
  };
}

const EMPTY_SERVER_SUMMARY: CartSummary = {
  currency: DEFAULT_CURRENCY,
  itemCount: 0,
  subtotal: 0,
  shippingFee: 0,
  taxAmount: 0,
  total: 0,
  freeShippingRemaining: FREE_SHIPPING_THRESHOLD_INR,
};

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const { showToast } = useToast();
  const useServerCart = !IS_MOCK_MODE && isAuthenticated && Boolean(user);

  const [guestItems, setGuestItems] = useState<CartItem[]>(loadGuestCart);
  const [serverItems, setServerItems] = useState<CartItem[]>([]);
  const [serverSummary, setServerSummary] = useState<CartSummary>(EMPTY_SERVER_SUMMARY);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [mutatingProductIds, setMutatingProductIds] = useState<string[]>([]);
  const [isClearing, setIsClearing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const syncInFlightRef = useRef<Promise<void> | null>(null);
  const syncedUserIdRef = useRef<string | null>(null);
  const mutatingIdsRef = useRef<Set<string>>(new Set());

  const beginProductMutation = useCallback((productId: string) => {
    mutatingIdsRef.current.add(productId);
    setMutatingProductIds((prev) => (prev.includes(productId) ? prev : [...prev, productId]));
  }, []);

  const endProductMutation = useCallback((productId: string) => {
    mutatingIdsRef.current.delete(productId);
    if (isMountedRef.current) {
      setMutatingProductIds((prev) => prev.filter((id) => id !== productId));
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Persist guest cart only when updating guest state
  const updateGuestCart = useCallback((updater: (prev: CartItem[]) => CartItem[]) => {
    setGuestItems((prev) => {
      const next = updater(prev);
      saveGuestCart(next);
      return next;
    });
  }, []);

  const loadAndSyncServerCart = useCallback(
    async (userId: string) => {
      if (syncInFlightRef.current) {
        return syncInFlightRef.current;
      }

      const task = (async () => {
        if (isMountedRef.current) {
          setIsLoading(true);
          setError(null);
          setSyncError(null);
        }

        try {
          let latestCart = await cartService.getCart();
          const currentGuest = loadGuestCart();

          if (currentGuest.length > 0) {
            const failedItems: CartItem[] = [];
            const failureReasons: string[] = [];

            let mergedCount = 0;
            for (const guestItem of currentGuest) {
              const isValidNumericId = /^\d+$/.test(guestItem.product.id);
              if (!isValidNumericId || guestItem.quantity < 1) {
                continue;
              }
              try {
                latestCart = await cartService.addItem(
                  guestItem.product.id,
                  guestItem.quantity
                );
                mergedCount += 1;
              } catch (err) {
                const apiErr = normalizeAxiosError(err);
                failedItems.push(guestItem);
                failureReasons.push(`${guestItem.product.name}: ${apiErr.message}`);
              }
            }

            if (isMountedRef.current) {
              saveGuestCart(failedItems);
              setGuestItems(failedItems);
              if (failureReasons.length > 0) {
                setSyncError(
                  `Some guest cart items could not be merged: ${failureReasons.join(' | ')}`
                );
              } else if (mergedCount > 0) {
                showToast({
                  tone: 'success',
                  message: `Synced ${mergedCount} saved ${mergedCount === 1 ? 'item' : 'items'} from your guest bag.`,
                });
              }
            }
          }

          if (isMountedRef.current) {
            setServerItems(latestCart.items);
            setServerSummary(latestCart.summary);
            syncedUserIdRef.current = userId;
          }
        } catch (err) {
          if (isMountedRef.current) {
            setError(normalizeAxiosError(err).message);
          }
        } finally {
          if (isMountedRef.current) {
            setIsLoading(false);
          }
          syncInFlightRef.current = null;
        }
      })();

      syncInFlightRef.current = task;
      return task;
    },
    [showToast]
  );

  useEffect(() => {
    if (IS_MOCK_MODE || authLoading) {
      return;
    }

    if (isAuthenticated && user) {
      if (syncedUserIdRef.current !== user.id) {
        void loadAndSyncServerCart(user.id);
      }
    } else {
      // Logout / unauthenticated: reset server state in memory without erasing guest localStorage
      syncedUserIdRef.current = null;
      setServerItems([]);
      setServerSummary(EMPTY_SERVER_SUMMARY);
      setError(null);
      setSyncError(null);
      setIsLoading(false);
      setGuestItems(loadGuestCart());
    }
  }, [authLoading, isAuthenticated, user, loadAndSyncServerCart]);

  const refreshCart = useCallback(async () => {
    if (!useServerCart) return;
    setIsLoading(true);
    setError(null);
    try {
      const latest = await cartService.getCart();
      if (isMountedRef.current) {
        setServerItems(latest.items);
        setServerSummary(latest.summary);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(normalizeAxiosError(err).message);
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [useServerCart]);

  const retrySync = useCallback(async () => {
    if (useServerCart && user) {
      await loadAndSyncServerCart(user.id);
    }
  }, [useServerCart, user, loadAndSyncServerCart]);

  const addToCart = useCallback(
    async (product: Product, quantity = 1): Promise<boolean> => {
      setError(null);
      if (product.stock <= 0) {
        setError(`${product.name} is currently out of stock.`);
        return false;
      }
      if (!Number.isInteger(quantity) || quantity < 1) {
        setError('Quantity must be at least 1.');
        return false;
      }

      if (!useServerCart) {
        const existing = guestItems.find((item) => item.product.id === product.id);
        const nextQty = (existing?.quantity ?? 0) + quantity;
        if (nextQty > product.stock) {
          setError(`Only ${product.stock} unit(s) available for ${product.name}.`);
          return false;
        }
        updateGuestCart((prev) => {
          const found = prev.find((item) => item.product.id === product.id);
          if (found) {
            return prev.map((item) =>
              item.product.id === product.id
                ? { ...item, product, quantity: Math.min(product.stock, item.quantity + quantity) }
                : item
            );
          }
          return [...prev, { product, quantity: Math.min(product.stock, quantity) }];
        });
        return true;
      }

      if (mutatingIdsRef.current.has(product.id)) {
        return false;
      }

      const existing = serverItems.find((item) => item.product.id === product.id);
      if ((existing?.quantity ?? 0) + quantity > product.stock) {
        setError(`Only ${product.stock} unit(s) available for ${product.name}.`);
        return false;
      }

      beginProductMutation(product.id);
      try {
        const updated = await cartService.addItem(product.id, quantity);
        if (isMountedRef.current) {
          setServerItems(updated.items);
          setServerSummary(updated.summary);
        }
        return true;
      } catch (err) {
        if (isMountedRef.current) {
          setError(normalizeAxiosError(err).message);
        }
        return false;
      } finally {
        endProductMutation(product.id);
      }
    },
    [useServerCart, guestItems, serverItems, updateGuestCart, beginProductMutation, endProductMutation]
  );

  const removeFromCart = useCallback(
    async (productId: string): Promise<boolean> => {
      setError(null);
      if (!useServerCart) {
        updateGuestCart((prev) => prev.filter((item) => item.product.id !== productId));
        return true;
      }

      if (mutatingIdsRef.current.has(productId)) {
        return false;
      }

      beginProductMutation(productId);
      try {
        const updated = await cartService.removeItem(productId);
        if (isMountedRef.current) {
          setServerItems(updated.items);
          setServerSummary(updated.summary);
        }
        return true;
      } catch (err) {
        if (isMountedRef.current) {
          setError(normalizeAxiosError(err).message);
        }
        return false;
      } finally {
        endProductMutation(productId);
      }
    },
    [useServerCart, updateGuestCart, beginProductMutation, endProductMutation]
  );

  const updateQuantity = useCallback(
    async (productId: string, quantity: number): Promise<boolean> => {
      setError(null);
      if (quantity <= 0) {
        return removeFromCart(productId);
      }

      if (!useServerCart) {
        const existing = guestItems.find((item) => item.product.id === productId);
        if (existing && quantity > existing.product.stock) {
          setError(
            `Only ${existing.product.stock} unit(s) available for ${existing.product.name}.`
          );
          return false;
        }
        updateGuestCart((prev) =>
          prev.map((item) => {
            if (item.product.id !== productId) return item;
            const clamped = Math.min(Math.max(1, quantity), Math.max(1, item.product.stock));
            return { ...item, quantity: clamped };
          })
        );
        return true;
      }

      const existing = serverItems.find((item) => item.product.id === productId);
      if (existing && quantity > existing.product.stock) {
        setError(
          `Only ${existing.product.stock} unit(s) available for ${existing.product.name}.`
        );
        return false;
      }

      if (mutatingIdsRef.current.has(productId)) {
        return false;
      }

      beginProductMutation(productId);
      try {
        const updated = await cartService.updateItemQuantity(productId, quantity);
        if (isMountedRef.current) {
          setServerItems(updated.items);
          setServerSummary(updated.summary);
        }
        return true;
      } catch (err) {
        if (isMountedRef.current) {
          setError(normalizeAxiosError(err).message);
        }
        return false;
      } finally {
        endProductMutation(productId);
      }
    },
    [useServerCart, guestItems, serverItems, removeFromCart, updateGuestCart, beginProductMutation, endProductMutation]
  );

  const clearCart = useCallback(async (): Promise<boolean> => {
    setError(null);
    if (!useServerCart) {
      updateGuestCart(() => []);
      return true;
    }

    if (isClearing || serverItems.length === 0) {
      return true;
    }

    setIsClearing(true);
    try {
      let latest = null;
      for (const item of serverItems) {
        latest = await cartService.removeItem(item.product.id);
      }
      if (isMountedRef.current) {
        setServerItems(latest ? latest.items : []);
        setServerSummary(latest ? latest.summary : EMPTY_SERVER_SUMMARY);
      }
      return true;
    } catch (err) {
      if (isMountedRef.current) {
        setError(normalizeAxiosError(err).message);
      }
      await refreshCart();
      return false;
    } finally {
      if (isMountedRef.current) {
        setIsClearing(false);
      }
    }
  }, [useServerCart, isClearing, serverItems, updateGuestCart, refreshCart]);

  const activeItems = useServerCart ? serverItems : guestItems;

  const isInCart = useCallback(
    (productId: string) => activeItems.some((item) => item.product.id === productId),
    [activeItems]
  );

  const guestSummary = useMemo<CartSummary>(
    () => calculateGuestSummary(guestItems),
    [guestItems]
  );

  const activeSummary = useServerCart ? serverSummary : guestSummary;

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const mutatingProductId = mutatingProductIds[0] ?? null;

  const value = useMemo<CartContextValue>(
    () => ({
      items: activeItems,
      summary: activeSummary,
      isLoading,
      isMutating: mutatingProductIds.length > 0 || isClearing,
      isClearing,
      mutatingProductId,
      mutatingProductIds,
      error,
      syncError,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      isInCart,
      refreshCart,
      retrySync,
      clearError,
    }),
    [
      activeItems,
      activeSummary,
      isLoading,
      mutatingProductIds,
      mutatingProductId,
      isClearing,
      error,
      syncError,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      isInCart,
      refreshCart,
      retrySync,
      clearError,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};
