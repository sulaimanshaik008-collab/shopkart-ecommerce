import React, { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Heart,
  Menu,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import { SearchBar } from './SearchBar';
import { useCart } from '../../hooks/useCart';
import { useWishlist } from '../../hooks/useWishlist';
import { useAuth } from '../../hooks/useAuth';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const urlSearch =
    location.pathname === '/products'
      ? new URLSearchParams(location.search).get('search') ?? ''
      : '';
  const [searchQuery, setSearchQuery] = useState(urlSearch);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileDrawerId = useId();
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasMobileMenuOpenRef = useRef(false);
  const navigate = useNavigate();
  const { summary } = useCart();
  const { wishlistIds } = useWishlist();
  const { isAuthenticated, isAdmin, user } = useAuth();

  useEffect(() => {
    setSearchQuery(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (mobileMenuOpen) {
      wasMobileMenuOpenRef.current = true;
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          setMobileMenuOpen(false);
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    } else if (wasMobileMenuOpenRef.current) {
      wasMobileMenuOpenRef.current = false;
      menuButtonRef.current?.focus();
    }
  }, [mobileMenuOpen]);

  const handleSearchSubmit = () => {
    const trimmed = searchQuery.trim();
    setMobileMenuOpen(false);
    if (trimmed) {
      navigate(`/products?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/products');
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:rounded-lg px-1 py-0.5 ${
      isActive ? 'text-[#4F46E5]' : 'text-[#1F2937] hover:text-[#4F46E5]'
    }`;

  const firstName = isAuthenticated && user ? user.name.split(' ')[0] : '';
  const accountAriaLabel = firstName ? `${firstName} account` : 'Sign In';

  return (
    <>
      {/* Top Announcement Bar (scrolls away cleanly to maximize mobile viewport) */}
      <div className="bg-[#111827] px-4 py-2 text-center text-xs font-medium text-gray-200">
        <span>Free express shipping on orders over ₹999 • </span>
        <Link
          to="/products?sort=featured"
          className="underline transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:rounded"
        >
          Explore Seasonal Offers
        </Link>
      </div>

      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/95 backdrop-blur-md">
        <div className="sk-page-container">
          <div className="flex h-16 items-center justify-between gap-2 sm:gap-3 md:h-[72px] lg:gap-5">
            {/* Mobile Menu Toggle + Brand */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                aria-controls={mobileDrawerId}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#1F2937] transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] lg:hidden"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>

              <Link
                to="/"
                className="flex items-center gap-2 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] sm:gap-2.5"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-xs sm:h-9 sm:w-9">
                  <ShoppingBag className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
                </div>
                <span className="text-lg font-bold tracking-tight text-[#111827] sm:text-xl">
                  Shop<span className="text-[#4F46E5]">Kart</span>
                </span>
              </Link>
            </div>

            {/* Primary Desktop Links */}
            <nav aria-label="Main navigation" className="hidden shrink-0 items-center gap-4 lg:flex xl:gap-6">
              <NavLink to="/" end className={navLinkClass}>
                Home
              </NavLink>
              <NavLink to="/products" className={navLinkClass}>
                Products
              </NavLink>
              <Link
                to="/#categories"
                className="rounded-lg px-1 py-0.5 text-sm font-medium whitespace-nowrap text-[#1F2937] transition-colors hover:text-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                Categories
              </Link>
              <Link
                to="/#offers"
                className="rounded-lg px-1 py-0.5 text-sm font-medium whitespace-nowrap text-[#1F2937] transition-colors hover:text-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                Offers
              </Link>
            </nav>

            {/* Desktop Large Search Bar */}
            <div className="hidden min-w-[200px] max-w-md flex-1 md:block lg:max-w-sm xl:max-w-md">
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                onSubmit={handleSearchSubmit}
                placeholder="Search headphones, coats, espresso, books..."
              />
            </div>

            {/* Right Action Icons */}
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              {isAdmin && (
                <Link
                  to="/admin"
                  className="hidden min-h-11 items-center gap-1.5 rounded-xl border border-gray-200 bg-[#F9FAFB] px-3 py-2 text-sm font-semibold text-[#111827] transition-colors hover:border-[#4F46E5] hover:text-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] sm:inline-flex"
                >
                  <ShieldCheck className="h-[18px] w-[18px] text-[#4F46E5]" />
                  <span>Admin</span>
                </Link>
              )}

              <Link
                to={isAuthenticated ? '/account' : '/login'}
                aria-label={accountAriaLabel}
                className="inline-flex h-11 w-11 items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-[#1F2937] transition-colors hover:bg-gray-100 hover:text-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] xl:w-auto xl:px-3"
              >
                <User className="h-5 w-5 shrink-0" />
                <span className="hidden text-sm font-medium xl:inline">
                  {firstName || 'Sign In'}
                </span>
              </Link>

              <Link
                to="/wishlist"
                aria-label={`Wishlist (${wishlistIds.length} items)`}
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#1F2937] transition-colors hover:bg-gray-100 hover:text-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                <Heart className="h-5 w-5" />
                {wishlistIds.length > 0 && (
                  <span className="absolute top-0.5 right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#111827] px-1 text-xs font-bold leading-none text-white">
                    {wishlistIds.length}
                  </span>
                )}
              </Link>

              <Link
                to="/cart"
                aria-label={`Shopping cart (${summary.itemCount} items)`}
                className="relative inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#EEF2FF] px-2.5 py-2 text-sm font-semibold text-[#4338CA] transition-colors hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] sm:gap-2 sm:px-3.5"
              >
                <ShoppingCart className="h-5 w-5 shrink-0" />
                <span className="hidden sm:inline">Cart</span>
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#4F46E5] px-1.5 text-xs font-bold leading-none text-white">
                  {summary.itemCount}
                </span>
              </Link>
            </div>
          </div>

          {/* Mobile Search Bar */}
          <div className="pb-3 md:hidden">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              onSubmit={handleSearchSubmit}
              placeholder="Search products..."
              compact
            />
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            id={mobileDrawerId}
            className="border-t border-gray-200 bg-white px-4 py-4 shadow-lg lg:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
              <NavLink
                to="/"
                end
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#1F2937] hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                Home
              </NavLink>
              <NavLink
                to="/products"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#1F2937] hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                All Products
              </NavLink>
              <Link
                to="/#categories"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#1F2937] hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                Categories
              </Link>
              <Link
                to="/#offers"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#1F2937] hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                Special Offers
              </Link>
              <Link
                to="/wishlist"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#1F2937] hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                Wishlist ({wishlistIds.length})
              </Link>
              <Link
                to={isAuthenticated ? '/account' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#1F2937] hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                {isAuthenticated ? 'My Account & Orders' : 'Login / Register'}
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#EEF2FF] px-3.5 py-2.5 text-sm font-semibold text-[#4338CA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Admin Dashboard</span>
                </Link>
              )}
            </nav>
          </div>
        )}
      </header>
    </>
  );
};
