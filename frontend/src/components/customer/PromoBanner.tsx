import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Tag } from 'lucide-react';

export const PromoBanner: React.FC = () => {
  return (
    <section id="offers" className="sk-page-container py-10 sm:py-12">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#4F46E5] via-[#4338CA] to-[#111827] px-7 py-12 text-white shadow-lg sm:px-14">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-indigo-100">
              <Tag className="h-3.5 w-3.5" />
              <span>Limited Time Member Event</span>
            </div>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Save Up to 25% on Curated Bundles & Best Sellers
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-indigo-100 sm:text-base">
              Upgrade your home office, wardrobe, and morning coffee ritual with seasonal
              markdowns across top-rated ShopKart collections.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/products?sort=featured"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-[#111827] shadow-xs transition-colors hover:bg-gray-100 sm:text-base"
              >
                <span>Shop Now</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/products?inStock=true"
                className="inline-flex min-h-12 items-center rounded-xl border border-white/30 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 sm:text-base"
              >
                View In-Stock Deals
              </Link>
            </div>
          </div>

          <div className="hidden lg:col-span-5 lg:block">
            <div className="overflow-hidden rounded-2xl border border-white/15 bg-white/10 p-2 backdrop-blur-xs">
              <img
                src="https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80"
                alt="Curated minimalist watch and lifestyle accessories"
                loading="lazy"
                decoding="async"
                className="h-60 w-full rounded-xl object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
