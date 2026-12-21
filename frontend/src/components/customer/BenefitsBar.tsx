import React from 'react';
import { Headphones, RotateCcw, ShieldCheck, Truck } from 'lucide-react';

const BENEFITS = [
  {
    icon: Truck,
    title: 'Free Delivery',
    description: 'Complimentary express shipping on orders over ₹999.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Payments',
    description: 'Protected checkout flow built with industry-standard safeguards.',
  },
  {
    icon: RotateCcw,
    title: 'Easy Returns',
    description: 'Hassle-free 30-day return window on eligible items.',
  },
  {
    icon: Headphones,
    title: 'Customer Support',
    description: 'Dedicated support specialists available 7 days a week.',
  },
];

export const BenefitsBar: React.FC = () => {
  return (
    <section className="sk-page-container py-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {BENEFITS.map(({ icon: Icon, title, description }) => (
          <div
            key={title}
            className="flex items-start gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4338CA]">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#111827]">{title}</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-[#4B5563]">{description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
