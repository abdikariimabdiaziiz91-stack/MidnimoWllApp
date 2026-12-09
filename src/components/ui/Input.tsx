import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function Input({
  label,
  error,
  hint,
  id,
  className = '',
  ...rest
}: InputProps) {
  const inputId = id || label.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-[#0B1528] dark:text-[#E2E8F0]"
      >
        {label}
      </label>
      <input
        id={inputId}
        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm bg-white dark:bg-[#060D1A] text-[#0B1528] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] border transition-colors focus:outline-none focus:ring-2 focus:ring-[#14B8A6] ${
          error
            ? 'border-[#DC2626] focus:ring-[#DC2626]'
            : 'border-[#DCE4F0] dark:border-[#1D2F4F] hover:border-[#94A3B8] dark:hover:border-[#334E7A]'
        } ${className}`}
        {...rest}
      />
      {error ? (
        <p className="text-xs text-[#DC2626] dark:text-[#F87171]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{hint}</p>
      ) : null}
    </div>
  );
}
