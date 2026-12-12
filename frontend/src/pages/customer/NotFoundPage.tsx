import React from 'react';
import { Link } from 'react-router-dom';
import { Home, ShoppingBag } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <section className="max-w-3xl mx-auto px-4 py-16 text-center">
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm px-6 py-12">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#4F46E5] mb-2">404 Error</p>
        <h1 className="text-3xl font-bold text-[#111827] mb-3">Page not found</h1>
        <p className="text-sm text-[#6B7280] max-w-md mx-auto mb-8">
          The page you are looking for does not exist or may have been moved. Continue shopping from our catalog.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#4F46E5] text-white text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            Back to Home
          </Link>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-gray-300 bg-white text-[#1F2937] text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            Browse Products
          </Link>
        </div>
      </div>
    </section>
  );
};
