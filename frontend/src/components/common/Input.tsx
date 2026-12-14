import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftAdornment?: React.ReactNode;
  rightAdornment?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  leftAdornment,
  rightAdornment,
  id,
  className = '',
  required,
  ...props
}) => {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-sm font-medium text-[#1F2937]"
        >
          {label}
          {required && <span className="ml-1 text-[#DC2626]">*</span>}
        </label>
      )}
      <div className="relative">
        {leftAdornment && (
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#6B7280]">
            {leftAdornment}
          </div>
        )}
        <input
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`min-h-11 w-full rounded-xl border bg-white py-2.5 text-sm text-[#1F2937] placeholder:text-[#6B7280] transition-colors focus:outline-none focus:ring-2 ${
            leftAdornment ? 'pl-10' : 'px-3.5'
          } ${rightAdornment ? 'pr-11' : 'pr-3.5'} ${
            error
              ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-red-200'
              : 'border-gray-300 focus:border-[#4F46E5] focus:ring-indigo-100'
          } ${className}`}
          {...props}
        />
        {rightAdornment && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-2.5">
            {rightAdornment}
          </div>
        )}
      </div>
      {error && <p className="mt-1.5 text-[13px] font-medium text-[#DC2626]">{error}</p>}
      {!error && helperText && <p className="mt-1.5 text-[13px] text-[#6B7280]">{helperText}</p>}
    </div>
  );
};
