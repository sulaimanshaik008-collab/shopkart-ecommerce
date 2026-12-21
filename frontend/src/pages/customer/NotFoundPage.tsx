import React from 'react';
import { Link } from 'react-router-dom';
import { Home, ShoppingBag } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <section className="sk-page-container py-16 text-center">
      <div className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white px-6 py-12 shadow-xs">
        <p className="mb-2 text-xs font-semibold tracking-widest text-[#4338CA] uppercase">
          404 Error
        </p>
        <h1 className="mb-3 text-3xl font-bold text-[#111827]">Page not found</h1>
        <p className="mx-auto mb-8 max-w-md text-sm text-[#4B5563]">
          The page you are looking for does not exist or may have been moved. Continue shopping from our catalog.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white transition-colors motion-reduce:transition-none hover:bg-[#4338CA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Back to Home
          </Link>
          <Link
            to="/products"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#1F2937] transition-colors motion-reduce:transition-none hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            Browse Products
          </Link>
        </div>
      </div>
    </section>
  );
};
