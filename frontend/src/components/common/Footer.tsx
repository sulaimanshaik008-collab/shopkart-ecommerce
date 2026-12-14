import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, ShoppingBag } from 'lucide-react';
import { IS_MOCK_MODE } from '../../services/apiClient';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-gray-200 bg-[#111827] text-gray-300">
      <div className="w-full px-4 py-10 sm:px-6 lg:px-10 lg:py-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          {/* Brand Column */}
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5] text-white">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <span className="text-xl font-bold tracking-tight text-white">
                ShopKart
              </span>
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-gray-400">
              Curated everyday electronics, modern apparel, home appliances, and design
              objects delivered with dependable service.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {['Instagram', 'Twitter', 'LinkedIn'].map((network) => (
                <a
                  key={network}
                  href={`#${network.toLowerCase()}`}
                  onClick={(e) => e.preventDefault()}
                  className="inline-flex min-h-10 items-center rounded-lg border border-gray-700 px-3.5 py-2 text-[13px] font-medium text-gray-300 transition-colors hover:border-gray-500 hover:text-white"
                >
                  {network}
                </a>
              ))}
            </div>
          </div>

          {/* Quick Navigation */}
          <div>
            <h3 className="text-sm font-semibold tracking-wider text-white uppercase">
              Shop
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/products" className="hover:text-white">
                  All Products
                </Link>
              </li>
              <li>
                <Link to="/products?category=electronics" className="hover:text-white">
                  Electronics
                </Link>
              </li>
              <li>
                <Link to="/products?category=fashion" className="hover:text-white">
                  Fashion
                </Link>
              </li>
              <li>
                <Link to="/products?category=home-appliances" className="hover:text-white">
                  Home Appliances
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="hover:text-white">
                  Saved Wishlist
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Support & Policies */}
          <div>
            <h3 className="text-sm font-semibold tracking-wider text-white uppercase">
              Customer Care & Policies
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/account" className="hover:text-white">
                  Order Tracking
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-white">
                  Shipping & Delivery
                </Link>
              </li>
              <li>
                <a
                  href="#returns-policy"
                  onClick={(e) => e.preventDefault()}
                  className="hover:text-white"
                >
                  30-Day Return Policy
                </a>
              </li>
              <li>
                <a
                  href="#privacy-policy"
                  onClick={(e) => e.preventDefault()}
                  className="hover:text-white"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="#terms"
                  onClick={(e) => e.preventDefault()}
                  className="hover:text-white"
                >
                  Terms of Service
                </a>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="text-sm font-semibold tracking-wider text-white uppercase">
              Contact Us (Demo)
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-gray-400">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#4F46E5]" />
                <span>540 Howard Street, Suite 400, San Francisco, CA 94105</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#4F46E5]" />
                <span>+1 (800) 555-0199 (Mon–Fri, 9am–6pm)</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#4F46E5]" />
                <span>support@shopkart-demo.example</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-gray-800 pt-8 text-[13px] text-gray-400 sm:flex-row">
          <p>© {new Date().getFullYear()} ShopKart Commerce.</p>
          <div className="flex flex-wrap items-center gap-4">
            <span>
              {IS_MOCK_MODE ? 'Demo Catalog & Local State' : 'Connected to Live API'}
            </span>
            <Link to="/admin" className="text-gray-300 hover:text-white">
              Admin Console
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
