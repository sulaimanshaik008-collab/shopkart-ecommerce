import React, { useId } from 'react';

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
  'aria-describedby': ariaDescribedByProp,
  ...props
}) => {
  const generatedId = useId();
  const slug = label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined;
  const inputId = id || (slug ? `${slug}-${generatedId}` : generatedId);
  const errorId = error ? `${inputId}-error` : undefined;
  const helperId = !error && helperText ? `${inputId}-helper` : undefined;
  const describedBy =
    [ariaDescribedByProp, errorId, helperId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-sm font-medium text-[#1F2937]"
        >
          {label}
          {required && <span className="ml-1 text-[#B91C1C]">*</span>}
        </label>
      )}
      <div className="relative">
        {leftAdornment && (
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#4B5563]">
            {leftAdornment}
          </div>
        )}
        <input
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={`min-h-11 w-full rounded-xl border bg-white py-2.5 text-sm text-[#1F2937] placeholder:text-[#4B5563]/75 transition-colors motion-reduce:transition-none focus:outline-none focus:ring-2 ${
            leftAdornment ? 'pl-10' : 'px-3.5'
          } ${rightAdornment ? 'pr-11' : 'pr-3.5'} ${
            error
              ? 'border-[#B91C1C] focus:border-[#B91C1C] focus:ring-[#B91C1C]/20'
              : 'border-gray-300 focus:border-[#4F46E5] focus:ring-[#4F46E5]/20'
          } ${className}`}
          {...props}
        />
        {rightAdornment && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-2.5">
            {rightAdornment}
          </div>
        )}
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 text-[13px] font-medium text-[#B91C1C]">
          {error}
        </p>
      )}
      {!error && helperText && (
        <p id={helperId} className="mt-1.5 text-[13px] text-[#4B5563]">
          {helperText}
        </p>
      )}
    </div>
  );
};
