import React, { useState } from 'react';
import { SalesDataPoint } from '../../types';
import { formatCurrency } from '../../utils/formatters';

export interface SalesOverviewChartProps {
  data: SalesDataPoint[];
}

export const SalesOverviewChart: React.FC<SalesOverviewChartProps> = ({ data }) => {
  const [metric, setMetric] = useState<'revenue' | 'orders'>('revenue');

  const maxValue = Math.max(
    ...data.map((d) => (metric === 'revenue' ? d.revenue : d.orders)),
    1
  );

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#111827]">Sales Overview</h2>
          <p className="text-xs text-[#4B5563]">
            6-month sample trend (mock data preview)
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-gray-200 bg-[#F9FAFB] p-1">
          <button
            type="button"
            aria-pressed={metric === 'revenue'}
            onClick={() => setMetric('revenue')}
            className={`min-h-9 rounded-lg px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
              metric === 'revenue'
                ? 'bg-white text-[#4338CA] shadow-xs'
                : 'text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            Revenue
          </button>
          <button
            type="button"
            aria-pressed={metric === 'orders'}
            onClick={() => setMetric('orders')}
            className={`min-h-9 rounded-lg px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
              metric === 'orders'
                ? 'bg-white text-[#4338CA] shadow-xs'
                : 'text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            Orders
          </button>
        </div>
      </div>

      <div className="mt-8 grid h-56 grid-cols-6 items-end gap-3 sm:gap-5">
        {data.map((item) => {
          const value = metric === 'revenue' ? item.revenue : item.orders;
          const heightPct = Math.max(12, Math.round((value / maxValue) * 100));
          const formatted =
            metric === 'revenue' ? formatCurrency(item.revenue) : `${item.orders} orders`;

          return (
            <div
              key={item.month}
              tabIndex={0}
              aria-label={`${item.month}: ${formatted}`}
              className="group flex h-full flex-col items-center justify-end rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            >
              <div className="mb-2 opacity-0 transition-opacity motion-reduce:transition-none group-hover:opacity-100 group-focus-within:opacity-100 group-focus:opacity-100">
                <span className="rounded-md bg-[#111827] px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white shadow-xs">
                  {formatted}
                </span>
              </div>
              <div className="flex w-full max-w-[44px] flex-1 items-end justify-center rounded-xl bg-gray-100/80 p-1">
                <div
                  style={{ height: `${heightPct}%` }}
                  className="w-full rounded-lg bg-[#4F46E5] transition-all duration-300 motion-reduce:transition-none group-hover:bg-[#4338CA]"
                />
              </div>
              <span className="mt-2.5 text-xs font-medium text-[#4B5563]">{item.month}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
