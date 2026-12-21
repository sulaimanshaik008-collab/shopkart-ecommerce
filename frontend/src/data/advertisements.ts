export interface HeroAdvertisement {
  id: string;
  badge: string;
  headline: string;
  description: string;
  primaryCtaLabel: string;
  primaryCtaPath: string;
  secondaryCtaLabel: string;
  secondaryCtaPath: string;
  imageUrl: string;
  imageAlt: string;
  accentGradient: string;
}

export const HERO_ADVERTISEMENTS: HeroAdvertisement[] = [
  {
    id: 'season-collection-2026',
    badge: 'New Season Collection 2026',
    headline: 'Elevate Your Everyday Living & Workspace',
    description:
      'Discover flagship audio, tailored outerwear, smart home appliances, and precision accessories crafted for quality and modern comfort.',
    primaryCtaLabel: 'Shop Now',
    primaryCtaPath: '/products',
    secondaryCtaLabel: 'Explore Products',
    secondaryCtaPath: '/products?sort=newest',
    imageUrl:
      'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1400&q=80',
    imageAlt: 'Modern curated living space and lifestyle essentials',
    accentGradient: 'from-[#111827] via-[#111827]/80 to-[#111827]/25',
  },
  {
    id: 'studio-audio-drops',
    badge: 'Up to 25% Off • Flash Event',
    headline: 'Studio-Grade Wireless Audio & Pro Gear',
    description:
      'Upgrade your setup with active noise-cancelling headphones, mechanical keyboards, and creator essentials built for focus.',
    primaryCtaLabel: 'Shop Electronics',
    primaryCtaPath: '/products?sort=featured',
    secondaryCtaLabel: 'View In-Stock Deals',
    secondaryCtaPath: '/products?inStock=true',
    imageUrl:
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1400&q=80',
    imageAlt: 'Minimalist studio wireless headphones promotional showcase',
    accentGradient: 'from-[#111827] via-[#1E1B4B]/85 to-[#4F46E5]/30',
  },
  {
    id: 'artisan-home-brew',
    badge: 'Bestseller Spotlight',
    headline: 'Precision Coffee & Smart Home Comfort',
    description:
      'Bring cafe-caliber espresso, crisp air filtration, and clean kitchen hardware to your morning ritual with free shipping over ₹999.',
    primaryCtaLabel: 'Shop Home Craft',
    primaryCtaPath: '/products',
    secondaryCtaLabel: 'New Arrivals',
    secondaryCtaPath: '/products?sort=newest',
    imageUrl:
      'https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=1400&q=80',
    imageAlt: 'Specialty roasted coffee and modern home espresso showcase',
    accentGradient: 'from-[#111827] via-[#1F2937]/85 to-[#111827]/30',
  },
  {
    id: 'everyday-minimal-carry',
    badge: 'Weekend Curated Picks',
    headline: 'Timeless Accessories & Everyday Carry',
    description:
      'Explore minimalist watches, structured travel backpacks, and refined leather staples designed for daily commutes and getaways.',
    primaryCtaLabel: 'Shop Accessories',
    primaryCtaPath: '/products?sort=price-asc',
    secondaryCtaLabel: 'Browse Catalog',
    secondaryCtaPath: '/products',
    imageUrl:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1400&q=80',
    imageAlt: 'Minimalist smartwatch and precision everyday carry gear',
    accentGradient: 'from-[#111827] via-[#111827]/80 to-[#4338CA]/35',
  },
];
