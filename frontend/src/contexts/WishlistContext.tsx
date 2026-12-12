import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Product } from '../types';
import { useAuth } from '../hooks/useAuth';
import { useStoreData } from '../hooks/useStoreData';
import { IS_MOCK_MODE, normalizeAxiosError } from '../services/apiClient';
import { wishlistService } from '../services/wishlistService';

const WISHLIST_STORAGE_KEY = 'shopkart_wishlist_v1';

export interface WishlistContextValue {
  wishlistIds: string[];
  wishlistProducts: Product[];
  isLoading: boolean;
  mutatingProductId: string | null;
  error: string | null;
  syncError: string | null;
  toggleWishlist: (productId: string) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;
  isWishlisted: (productId: string) => boolean;
  retrySync: () => Promise<void>;
  clearError: () => void;
}

export const WishlistContext = createContext<WishlistContextValue | undefined>(undefined);

function loadGuestWishlist(): string[] {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) {
      return IS_MOCK_MODE ? ['prod-001', 'prod-015'] : [];
    }
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? Array.from(new Set(parsed)) : [];
  } catch {
    return IS_MOCK_MODE ? ['prod-001', 'prod-015'] : [];
  }
}

function saveGuestWishlist(ids: string[]): void {
  try {
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
}

export const WishlistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const { products } = useStoreData();
  const useServerWishlist = !IS_MOCK_MODE && isAuthenticated && Boolean(user);

  const [guestIds, setGuestIds] = useState<string[]>(loadGuestWishlist);
  const [serverIds, setServerIds] = useState<string[]>([]);
  const [serverProducts, setServerProducts] = useState<Product[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [mutatingProductId, setMutatingProductId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const syncInFlightRef = useRef<Promise<void> | null>(null);
  const syncedUserIdRef = useRef<string | null>(null);
  const mutatingIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const updateGuestIds = useCallback((updater: (prev: string[]) => string[]) => {
    setGuestIds((prev) => {
      const next = Array.from(new Set(updater(prev)));
      saveGuestWishlist(next);
      return next;
    });
  }, []);

  const loadAndSyncWishlist = useCallback(async (userId: string) => {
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
        let latest = await wishlistService.getWishlist();
        const currentGuestIds = loadGuestWishlist();

        if (currentGuestIds.length > 0) {
          const failedIds: string[] = [];
          const failureReasons: string[] = [];

          for (const id of currentGuestIds) {
            if (!/^\d+$/.test(id)) {
              continue;
            }
            if (latest.productIds.includes(id)) {
              continue;
            }
            try {
              latest = await wishlistService.addProduct(id);
            } catch (err) {
              const apiErr = normalizeAxiosError(err);
              if (apiErr.status === 409) {
                continue;
              }
              failedIds.push(id);
              failureReasons.push(apiErr.message);
            }
          }

          if (isMountedRef.current) {
            saveGuestWishlist(failedIds);
            setGuestIds(failedIds);
            if (failureReasons.length > 0) {
              setSyncError(
                `Some guest wishlist items could not be synced: ${failureReasons[0]}`
              );
            }
          }
        }

        if (isMountedRef.current) {
          setServerIds(latest.productIds);
          setServerProducts(latest.items);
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
  }, []);

  useEffect(() => {
    if (IS_MOCK_MODE || authLoading) {
      return;
    }

    if (isAuthenticated && user) {
      if (syncedUserIdRef.current !== user.id) {
        void loadAndSyncWishlist(user.id);
      }
    } else {
      // Logout / unauthenticated: reset in-memory server state without erasing guest localStorage
      syncedUserIdRef.current = null;
      setServerIds([]);
      setServerProducts([]);
      setError(null);
      setSyncError(null);
      setIsLoading(false);
      setGuestIds(loadGuestWishlist());
    }
  }, [authLoading, isAuthenticated, user, loadAndSyncWishlist]);

  const retrySync = useCallback(async () => {
    if (useServerWishlist && user) {
      await loadAndSyncWishlist(user.id);
    }
  }, [useServerWishlist, user, loadAndSyncWishlist]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      setError(null);
      if (!useServerWishlist) {
        updateGuestIds((prev) =>
          prev.includes(productId)
            ? prev.filter((id) => id !== productId)
            : [...prev, productId]
        );
        return;
      }

      if (mutatingIdsRef.current.has(productId)) {
        return;
      }

      mutatingIdsRef.current.add(productId);
      setMutatingProductId(productId);
      try {
        const currentlyWishlisted = serverIds.includes(productId);
        const updated = currentlyWishlisted
          ? await wishlistService.removeProduct(productId)
          : await wishlistService.addProduct(productId);

        if (isMountedRef.current) {
          setServerIds(updated.productIds);
          setServerProducts(updated.items);
        }
      } catch (err) {
        const apiErr = normalizeAxiosError(err);
        if (apiErr.status === 409) {
          const latest = await wishlistService.getWishlist();
          if (isMountedRef.current) {
            setServerIds(latest.productIds);
            setServerProducts(latest.items);
          }
        } else if (isMountedRef.current) {
          setError(apiErr.message);
        }
      } finally {
        mutatingIdsRef.current.delete(productId);
        if (isMountedRef.current) {
          setMutatingProductId((prev) => (prev === productId ? null : prev));
        }
      }
    },
    [useServerWishlist, serverIds, updateGuestIds]
  );

  const removeFromWishlist = useCallback(
    async (productId: string) => {
      setError(null);
      if (!useServerWishlist) {
        updateGuestIds((prev) => prev.filter((id) => id !== productId));
        return;
      }

      if (mutatingIdsRef.current.has(productId)) {
        return;
      }

      mutatingIdsRef.current.add(productId);
      setMutatingProductId(productId);
      try {
        const updated = await wishlistService.removeProduct(productId);
        if (isMountedRef.current) {
          setServerIds(updated.productIds);
          setServerProducts(updated.items);
        }
      } catch (err) {
        if (isMountedRef.current) {
          setError(normalizeAxiosError(err).message);
        }
      } finally {
        mutatingIdsRef.current.delete(productId);
        if (isMountedRef.current) {
          setMutatingProductId((prev) => (prev === productId ? null : prev));
        }
      }
    },
    [useServerWishlist, updateGuestIds]
  );

  const activeIds = useServerWishlist ? serverIds : guestIds;

  const isWishlisted = useCallback(
    (productId: string) => activeIds.includes(productId),
    [activeIds]
  );

  const wishlistProducts = useMemo<Product[]>(() => {
    if (!useServerWishlist) {
      return products.filter((p) => guestIds.includes(p.id));
    }
    return serverProducts.map((item) => {
      const enriched = products.find((p) => p.id === item.id);
      return enriched ?? item;
    });
  }, [useServerWishlist, products, guestIds, serverProducts]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const value = useMemo<WishlistContextValue>(
    () => ({
      wishlistIds: activeIds,
      wishlistProducts,
      isLoading,
      mutatingProductId,
      error,
      syncError,
      toggleWishlist,
      removeFromWishlist,
      isWishlisted,
      retrySync,
      clearError,
    }),
    [
      activeIds,
      wishlistProducts,
      isLoading,
      mutatingProductId,
      error,
      syncError,
      toggleWishlist,
      removeFromWishlist,
      isWishlisted,
      retrySync,
      clearError,
    ]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};
