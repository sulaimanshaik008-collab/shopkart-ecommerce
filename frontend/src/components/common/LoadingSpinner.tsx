import React from 'react';

export interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

const SIZE_CLASSES: Record<NonNullable<LoadingSpinnerProps['size']>, string> = {
  sm: 'h-5 w-5 border-2',
  md: 'h-8 w-8 border-[3px]',
  lg: 'h-12 w-12 border-4',
};

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'md',
  label = 'Loading...',
}) => {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10" role="status">
      <div
        aria-hidden="true"
        className={`animate-spin motion-reduce:animate-none rounded-full border-[#4F46E5] border-t-transparent ${SIZE_CLASSES[size]}`}
      />
      {label && <p className="text-sm font-medium text-[#4B5563]">{label}</p>}
    </div>
  );
};
