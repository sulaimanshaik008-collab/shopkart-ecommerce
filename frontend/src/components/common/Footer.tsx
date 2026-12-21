import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, ShoppingBag } from 'lucide-react';
import { IS_MOCK_MODE } from '../../services/apiClient';
import { Modal } from './Modal';
import { Button } from './Button';

type PolicyKey = 'returns' | 'privacy' | 'terms';

const POLICY_CONTENT: Record<PolicyKey, { title: string; body: string }> = {
  returns: {
    title: '30-Day Return & Refund Policy',
    body: 'Eligible unopened or unused items may be cancelled before dispatch or returned within 30 days of delivery. Orders above ₹999 qualify for complimentary express shipping; refunds are returned to the original payment method upon review.',
  },
  privacy: {
    title: 'Privacy Policy',
    body: 'ShopKart collects only the profile, shipping address, and order details required to fulfill your purchases. Payment verification runs through a tokenized gateway abstraction and raw card numbers or CVVs are never stored.',
  },
  terms: {
    title: 'Terms of Service',
    body: 'All listed prices are denominated in INR (₹) with 18% GST and ₹99 shipping below ₹999 computed authoritatively on order creation. Demo and sandbox flows use simulated payments unless live credentials are explicitly enabled.',
  },
};

export const Footer: React.FC = () => {
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);

  return (
    <footer className="border-t border-gray-200 bg-[#111827] text-gray-300">
      <div className="sk-page-container py-10 lg:py-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          {/* Brand Column */}
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5] text-white">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <span className="text-xl font-bold tracking-tight text-white">
                ShopKart
              </span>
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-gray-300">
              Curated everyday electronics, modern apparel, home appliances, and design
              objects delivered across India with dependable service.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {['Verified Checkout', '18% GST Included', 'Free Ship ₹999+'].map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center rounded-lg border border-gray-700 bg-gray-800/60 px-2.5 py-1 text-xs font-medium text-gray-200"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Quick Navigation */}
          <div>
            <h2 className="text-sm font-semibold tracking-wider text-white uppercase">
              Shop
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/products" className="hover:text-white focus-visible:underline">
                  All Products
                </Link>
              </li>
              <li>
                <Link
                  to="/products?category=electronics"
                  className="hover:text-white focus-visible:underline"
                >
                  Electronics
                </Link>
              </li>
              <li>
                <Link
                  to="/products?category=fashion"
                  className="hover:text-white focus-visible:underline"
                >
                  Fashion
                </Link>
              </li>
              <li>
                <Link
                  to="/products?category=home-appliances"
                  className="hover:text-white focus-visible:underline"
                >
                  Home Appliances
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="hover:text-white focus-visible:underline">
                  Saved Wishlist
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Support & Policies */}
          <div>
            <h2 className="text-sm font-semibold tracking-wider text-white uppercase">
              Customer Care & Policies
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/account" className="hover:text-white focus-visible:underline">
                  Order Tracking
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-white focus-visible:underline">
                  Shipping & Delivery
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('returns')}
                  className="text-left hover:text-white focus-visible:underline"
                >
                  30-Day Return Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('privacy')}
                  className="text-left hover:text-white focus-visible:underline"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('terms')}
                  className="text-left hover:text-white focus-visible:underline"
                >
                  Terms of Service
                </button>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h2 className="text-sm font-semibold tracking-wider text-white uppercase">
              Contact Us
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-gray-300">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#818CF8]" />
                <span>Indiranagar 100ft Road, Bengaluru, KA 560038</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#818CF8]" />
                <span>+91 80 4123 0199 (Mon–Sat, 9am–6pm IST)</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#818CF8]" />
                <span>support@shopkart-demo.example</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-gray-800 pt-8 text-[13px] text-gray-300 sm:flex-row">
          <p>© {new Date().getFullYear()} ShopKart Commerce.</p>
          <div className="flex flex-wrap items-center gap-4">
            <span>
              {IS_MOCK_MODE ? 'Demo Catalog & Local State' : 'Connected to Live API'}
            </span>
            <Link to="/admin" className="text-gray-200 hover:text-white">
              Admin Console
            </Link>
          </div>
        </div>
      </div>

      <Modal
        isOpen={Boolean(activePolicy)}
        onClose={() => setActivePolicy(null)}
        title={activePolicy ? POLICY_CONTENT[activePolicy].title : ''}
        size="sm"
        footer={
          <Button variant="primary" size="sm" onClick={() => setActivePolicy(null)}>
            Close
          </Button>
        }
      >
        <p className="text-sm leading-relaxed text-[#4B5563]">
          {activePolicy ? POLICY_CONTENT[activePolicy].body : ''}
        </p>
      </Modal>
    </footer>
  );
};
