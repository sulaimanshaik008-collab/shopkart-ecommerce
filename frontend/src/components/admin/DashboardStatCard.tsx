import React from 'react';
import { LucideIcon, TrendingDown, TrendingUp } from 'lucide-react';

export interface DashboardStatCardProps {
  title: string;
  value: string;
  changeText?: string;
  isPositive?: boolean;
  icon: LucideIcon;
  subtitle?: string;
}

export const DashboardStatCard: React.FC<DashboardStatCardProps> = ({
  title,
  value,
  changeText,
  isPositive = true,
  icon: Icon,
  subtitle,
}) => {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#6B7280] uppercase">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold text-[#111827]">{value}</p>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5]">
          <Icon className="h-5 w-5" />
        </div>
      </div>

      {(changeText || subtitle) && (
        <div className="mt-4 flex items-center gap-2 text-xs">
          {changeText && (
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                isPositive ? 'text-[#16A34A]' : 'text-[#DC2626]'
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
          {subtitle && <span className="text-[#6B7280]">{subtitle}</span>}
        </div>
      )}
    </div>
  );
};
