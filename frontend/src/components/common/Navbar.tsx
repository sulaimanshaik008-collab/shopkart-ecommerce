import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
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
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { summary } = useCart();
  const { wishlistIds } = useWishlist();
  const { isAuthenticated, isAdmin, user } = useAuth();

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
    `text-sm font-medium transition-colors ${
      isActive ? 'text-[#4F46E5]' : 'text-[#1F2937] hover:text-[#4F46E5]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/95 backdrop-blur-md">
      {/* Top Announcement Bar */}
      <div className="bg-[#111827] px-4 py-1.5 text-center text-xs font-medium text-gray-200">
        <span>Free express shipping on orders over ₹999 • </span>
        <Link to="/products?sort=featured" className="underline hover:text-white">
          Explore Seasonal Offers
        </Link>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Mobile Menu Toggle + Brand */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#1F2937] hover:bg-gray-100 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5] text-white shadow-xs">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <span className="text-xl font-bold tracking-tight text-[#111827]">
                Shop<span className="text-[#4F46E5]">Kart</span>
              </span>
            </Link>
          </div>

          {/* Primary Desktop Links */}
          <nav aria-label="Main navigation" className="hidden items-center gap-7 lg:flex">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/products" className={navLinkClass}>
              Products
            </NavLink>
            <Link
              to="/#categories"
              className="text-sm font-medium text-[#1F2937] transition-colors hover:text-[#4F46E5]"
            >
              Categories
            </Link>
            <Link
              to="/#offers"
              className="text-sm font-medium text-[#1F2937] transition-colors hover:text-[#4F46E5]"
            >
              Offers
            </Link>
          </nav>

          {/* Desktop Large Search Bar */}
          <div className="hidden max-w-md flex-1 md:block">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              onSubmit={handleSearchSubmit}
              placeholder="Search headphones, coats, espresso, books..."
            />
          </div>

          {/* Right Action Icons */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {isAdmin && (
              <Link
                to="/admin"
                className="hidden items-center gap-1.5 rounded-lg border border-gray-200 bg-[#F9FAFB] px-2.5 py-1.5 text-xs font-semibold text-[#111827] transition-colors hover:border-[#4F46E5] hover:text-[#4F46E5] sm:inline-flex"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#4F46E5]" />
                <span>Admin</span>
              </Link>
            )}

            <Link
              to={isAuthenticated ? '/account' : '/login'}
              aria-label={isAuthenticated ? 'My account' : 'Sign in'}
              className="inline-flex items-center gap-1.5 rounded-lg p-2 text-[#1F2937] transition-colors hover:bg-gray-100 hover:text-[#4F46E5]"
            >
              <User className="h-5 w-5" />
              <span className="hidden text-xs font-medium xl:inline">
                {isAuthenticated && user ? user.name.split(' ')[0] : 'Sign In'}
              </span>
            </Link>

            <Link
              to="/wishlist"
              aria-label={`Wishlist (${wishlistIds.length} items)`}
              className="relative inline-flex items-center justify-center rounded-lg p-2 text-[#1F2937] transition-colors hover:bg-gray-100 hover:text-[#4F46E5]"
            >
              <Heart className="h-5 w-5" />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#111827] px-1 text-[10px] font-bold text-white">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link
              to="/cart"
              aria-label={`Shopping cart (${summary.itemCount} items)`}
              className="relative inline-flex items-center gap-1.5 rounded-lg bg-[#EEF2FF] px-3 py-2 text-sm font-semibold text-[#4F46E5] transition-colors hover:bg-indigo-100"
            >
              <ShoppingCart className="h-5 w-5" />
              <span className="hidden sm:inline">Cart</span>
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#4F46E5] px-1.5 text-[11px] font-bold text-white">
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
        <div className="border-t border-gray-200 bg-white px-4 py-4 lg:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
            <NavLink
              to="/"
              end
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#1F2937] hover:bg-gray-100"
            >
              Home
            </NavLink>
            <NavLink
              to="/products"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#1F2937] hover:bg-gray-100"
            >
              All Products
            </NavLink>
            <Link
              to="/#categories"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#1F2937] hover:bg-gray-100"
            >
              Categories
            </Link>
            <Link
              to="/#offers"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#1F2937] hover:bg-gray-100"
            >
              Special Offers
            </Link>
            <Link
              to="/wishlist"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#1F2937] hover:bg-gray-100"
            >
              Wishlist ({wishlistIds.length})
            </Link>
            <Link
              to={isAuthenticated ? '/account' : '/login'}
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#1F2937] hover:bg-gray-100"
            >
              {isAuthenticated ? 'My Account & Orders' : 'Login / Register'}
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-1 inline-flex items-center gap-2 rounded-lg bg-[#EEF2FF] px-3 py-2 text-sm font-semibold text-[#4F46E5]"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Admin Dashboard</span>
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
};
