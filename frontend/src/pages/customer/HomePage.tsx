import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { Product } from '../../types';
import { useStoreData } from '../../hooks/useStoreData';
import { normalizeAxiosError } from '../../services/apiClient';
import { productService } from '../../services/productService';
import {
  Button,
  CategoryCardSkeleton,
  EmptyState,
  ProductCardSkeleton,
} from '../../components/common';
import { HeroBanner } from '../../components/customer/HeroBanner';
import { BenefitsBar } from '../../components/customer/BenefitsBar';
import { CategoryCard } from '../../components/customer/CategoryCard';
import { ProductCard } from '../../components/customer/ProductCard';
import { PromoBanner } from '../../components/customer/PromoBanner';

export const HomePage: React.FC = () => {
  const { categories, categoriesLoading, categoriesError, reloadCatalog } = useStoreData();

  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [featuredError, setFeaturedError] = useState<string | null>(null);

  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);
  const [trendingLoading, setTrendingLoading] = useState(true);
  const [trendingError, setTrendingError] = useState<string | null>(null);

  const loadHighlights = useCallback(async () => {
    setFeaturedLoading(true);
    setTrendingLoading(true);
    setFeaturedError(null);
    setTrendingError(null);

    const [featRes, trendRes] = await Promise.allSettled([
      productService.getFeaturedProducts(),
      productService.getTrendingProducts(),
    ]);

    if (featRes.status === 'fulfilled') {
      setFeaturedProducts(featRes.value.slice(0, 8));
    } else {
      setFeaturedProducts([]);
      setFeaturedError(normalizeAxiosError(featRes.reason).message);
    }
    setFeaturedLoading(false);

    if (trendRes.status === 'fulfilled') {
      setTrendingProducts(trendRes.value.slice(0, 8));
    } else {
      setTrendingProducts([]);
      setTrendingError(normalizeAxiosError(trendRes.reason).message);
    }
    setTrendingLoading(false);
  }, []);

  useEffect(() => {
    void loadHighlights();
  }, [loadHighlights]);

  const activeCategories = categories.filter((c) => c.isActive).slice(0, 6);

  return (
    <div className="pb-14">
      <HeroBanner />
      <BenefitsBar />

      {/* Product Categories */}
      <section id="categories" className="sk-page-container pt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold tracking-wider text-[#4338CA] uppercase">
              Browse Departments
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              Shop by Category
            </h2>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4F46E5] hover:text-[#4338CA]"
          >
            <span>All Categories</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {categoriesLoading ? (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 6 }, (_, idx) => (
              <CategoryCardSkeleton key={idx} />
            ))}
          </div>
        ) : categoriesError ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{categoriesError}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => void reloadCatalog()}>
              Retry
            </Button>
          </div>
        ) : activeCategories.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No categories available"
              description="Departments will appear here once active categories are added."
            />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeCategories.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
        )}
      </section>

      {/* Featured Products */}
      <section className="sk-page-container pt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold tracking-wider text-[#4338CA] uppercase">
              Handpicked Selection
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              Featured Products
            </h2>
          </div>
          <Link
            to="/products?sort=featured"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4F46E5] hover:text-[#4338CA]"
          >
            <span>View All Featured</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {featuredLoading ? (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
            {Array.from({ length: 4 }, (_, idx) => (
              <ProductCardSkeleton key={idx} />
            ))}
          </div>
        ) : featuredError ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{featuredError}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadHighlights()}>
              Retry
            </Button>
          </div>
        ) : featuredProducts.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No featured products available"
              description="Check back soon or browse our full product catalog."
              action={
                <Link to="/products">
                  <Button>Browse Catalog</Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <PromoBanner />

      {/* Trending Products */}
      <section className="sk-page-container pt-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold tracking-wider text-[#4338CA] uppercase">
              Customer Favorites
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              Trending Now
            </h2>
          </div>
          <Link
            to="/products?sort=newest"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4F46E5] hover:text-[#4338CA]"
          >
            <span>Explore New Arrivals</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {trendingLoading ? (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
            {Array.from({ length: 4 }, (_, idx) => (
              <ProductCardSkeleton key={idx} />
            ))}
          </div>
        ) : trendingError ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{trendingError}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadHighlights()}>
              Retry
            </Button>
          </div>
        ) : trendingProducts.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No trending products available"
              description="Explore the full catalog for our latest offerings."
            />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {trendingProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
