import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Category } from '../../types';

export interface CategoryCardProps {
  category: Category;
}

const FALLBACK_CAT_IMAGE =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="%23EEF2FF"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%234F46E5" font-family="Inter,sans-serif" font-size="18">Category</text></svg>';

export const CategoryCard: React.FC<CategoryCardProps> = ({ category }) => {
  return (
    <Link
      to={`/products?category=${encodeURIComponent(category.id)}`}
      className="group flex items-center gap-4 overflow-hidden rounded-2xl border border-gray-200 bg-white p-3.5 shadow-xs transition-all duration-200 motion-reduce:transition-none motion-reduce:transform-none hover:-translate-y-0.5 hover:border-[#4F46E5]/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
    >
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-gray-100">
        <img
          src={category.image || FALLBACK_CAT_IMAGE}
          alt={category.name}
          loading="lazy"
          decoding="async"
          onError={(e) => {
            e.currentTarget.src = FALLBACK_CAT_IMAGE;
          }}
          className="h-full w-full object-cover transition-transform duration-300 motion-reduce:transition-none motion-reduce:transform-none group-hover:scale-105"
        />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-lg font-semibold text-[#111827] group-hover:text-[#4F46E5]">
          {category.name}
        </h3>
        <p className="mt-0.5 line-clamp-1 text-[13px] text-[#4B5563]">
          {category.description}
        </p>
        <div className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-[#4338CA]">
          <span>{category.productCount} products</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform motion-reduce:transition-none group-hover:translate-x-0.5" />
        </div>
      </div>
    </Link>
  );
};
