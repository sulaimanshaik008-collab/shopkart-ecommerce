import React from 'react';
import { PackageOpen } from 'lucide-react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  headingLevel?: 'h1' | 'h2' | 'h3';
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  headingLevel = 'h2',
}) => {
  const Heading = headingLevel;

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#EEF2FF] text-[#4F46E5]">
        {icon || <PackageOpen className="h-7 w-7" />}
      </div>
      <Heading className="text-lg font-semibold text-[#111827]">{title}</Heading>
      <p className="mt-1.5 max-w-md text-sm text-[#4B5563]">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
};
