import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useStoreData } from '../../hooks/useStoreData';

export const HeroBanner: React.FC = () => {
  const { categories } = useStoreData();
  const electronicsId = categories.find((c) => c.slug === 'electronics')?.id;
  const homeId = categories.find((c) => c.slug === 'home-appliances')?.id;
  return (
    <section className="w-full px-4 pt-6 pb-8 sm:px-6 lg:px-10">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Primary Lifestyle Hero */}
        <div className="relative overflow-hidden rounded-3xl bg-[#111827] text-white lg:col-span-8">
          <img
            src="https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1400&q=80"
            alt="Modern curated living space and lifestyle essentials"
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#111827] via-[#111827]/80 to-transparent" />

          <div className="relative z-10 flex min-h-[380px] flex-col justify-center px-6 py-10 sm:min-h-[440px] sm:px-12 sm:py-12">
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-200 backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
              <span>New Season Collection 2026</span>
            </div>

            <h1 className="mt-5 max-w-xl text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
              Elevate Your Everyday Living & Workspace
            </h1>

            <p className="mt-4 max-w-lg text-sm leading-relaxed text-gray-200 sm:text-base">
              Discover flagship audio, tailored outerwear, smart home appliances, and
              precision accessories crafted for quality and modern comfort.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/products"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#4F46E5] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA] sm:text-base"
              >
                <span>Shop Now</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/products?sort=newest"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20 sm:text-base"
              >
                <span>Explore Products</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Secondary Promotional Highlights */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1">
          <Link
            to={electronicsId ? `/products?category=${encodeURIComponent(electronicsId)}` : '/products'}
            className="group relative flex min-h-[208px] flex-col justify-between overflow-hidden rounded-3xl bg-white p-6 shadow-xs ring-1 ring-gray-200 transition-shadow hover:shadow-md"
          >
            <img
              src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80"
              alt="Wireless Audio Series"
              className="absolute right-0 bottom-0 h-32 w-32 translate-x-3 translate-y-3 rounded-tl-3xl object-cover opacity-90 transition-transform duration-300 group-hover:scale-105 sm:h-36 sm:w-36"
            />
            <div className="relative z-10 max-w-[60%]">
              <span className="inline-block rounded-full bg-[#EEF2FF] px-2.5 py-1 text-xs font-bold text-[#4F46E5] uppercase">
                Up to 25% Off
              </span>
              <h2 className="mt-3 text-xl font-bold text-[#111827]">
                Studio Audio & Tech
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#6B7280]">
                Flagship headphones, keyboards & smart wearables.
              </p>
            </div>
            <span className="relative z-10 mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#4F46E5]">
              Shop Electronics <ArrowRight className="h-4 w-4" />
            </span>
          </Link>

          <Link
            to={homeId ? `/products?category=${encodeURIComponent(homeId)}` : '/products'}
            className="group relative flex min-h-[208px] flex-col justify-between overflow-hidden rounded-3xl bg-[#EEF2FF] p-6 ring-1 ring-indigo-100 transition-shadow hover:shadow-md"
          >
            <img
              src="https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=800&q=80"
              alt="Barista Espresso Maker"
              className="absolute right-0 bottom-0 h-32 w-32 translate-x-3 translate-y-3 rounded-tl-3xl object-cover opacity-90 transition-transform duration-300 group-hover:scale-105 sm:h-36 sm:w-36"
            />
            <div className="relative z-10 max-w-[60%]">
              <span className="inline-block rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#111827] uppercase">
                Best Seller
              </span>
              <h2 className="mt-3 text-xl font-bold text-[#111827]">
                Modern Home Craft
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#6B7280]">
                Precision espresso makers & smart air purifiers.
              </p>
            </div>
            <span className="relative z-10 mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#4F46E5]">
              Explore Home <ArrowRight className="h-4 w-4" />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
};
