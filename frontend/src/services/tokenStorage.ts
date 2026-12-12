/**
 * Consistent JWT token storage key matching ShopKart's existing
 * `shopkart_*_v1` localStorage namespace (`shopkart_cart_v1`, `shopkart_wishlist_v1`).
 *
 * Security trade-off:
 * Persisting the Bearer JWT in `localStorage` enables session survival across browser
 * reloads in a pure SPA without backend cookies, but exposes the token to same-origin
 * scripts if an XSS vulnerability existed. Always escape rendered data, never log the
 * token, and clear storage immediately on logout or 401 responses.
 */
export const AUTH_TOKEN_STORAGE_KEY = 'shopkart_auth_token_v1';

export function getAuthToken(): string | null {
  try {
    const raw = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'undefined' || trimmed === 'null') {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  const trimmed = token.trim();
  if (!trimmed) return;
  try {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, trimmed);
  } catch {
    // Ignore storage quota errors in restricted browser environments
  }
}

export function clearAuthToken(): void {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function hasAuthToken(): boolean {
  return getAuthToken() !== null;
}
