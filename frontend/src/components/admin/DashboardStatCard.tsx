import React from 'react';
import { Link } from 'react-router-dom';
import { LucideIcon, TrendingDown, TrendingUp } from 'lucide-react';

export interface DashboardStatCardProps {
  title: string;
  value: string;
  changeText?: string;
  isPositive?: boolean;
  icon: LucideIcon;
  subtitle?: string;
  to?: string;
}

export const DashboardStatCard: React.FC<DashboardStatCardProps> = ({
  title,
  value,
  changeText,
  isPositive = true,
  icon: Icon,
  subtitle,
  to,
}) => {
  const isUnavailable = value === 'Unavailable';
  const cardBody = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wider text-[#4B5563] uppercase">
            {title}
          </p>
          <p
            className={`mt-2 text-2xl font-bold ${
              isUnavailable ? 'text-[#B45309]' : 'text-[#111827]'
            }`}
          >
            {value}
          </p>
        </div>
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4338CA]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>

      {(changeText || subtitle) && (
        <div className="mt-4 flex items-center gap-2 text-xs">
          {changeText && (
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                isPositive ? 'text-[#15803D]' : 'text-[#B91C1C]'
              }`}
            >
              {isPositive ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              {changeText}
            </span>
          )}
          {subtitle && <span className="text-[#4B5563]">{subtitle}</span>}
        </div>
      )}
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="block rounded-2xl border border-gray-200 bg-white p-5 shadow-xs transition-all motion-reduce:transition-none hover:border-[#4F46E5]/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
      >
        {cardBody}
      </Link>
    );
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
      {cardBody}
    </div>
  );
};
