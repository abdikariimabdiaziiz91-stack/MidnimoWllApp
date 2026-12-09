import React from 'react';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'teal' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white border border-transparent shadow-sm dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]',
  teal:
    'bg-[#0D9488] hover:bg-[#0F766E] text-white border border-transparent shadow-sm dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]',
  secondary:
    'bg-white hover:bg-[#F8FAFC] text-[#0B1528] border border-[#DCE4F0] dark:bg-[#101E36] dark:hover:bg-[#162744] dark:text-[#F1F5F9] dark:border-[#1D2F4F]',
  ghost:
    'bg-transparent hover:bg-[#E2E8F0]/60 text-[#334155] border border-transparent dark:hover:bg-[#101E36] dark:text-[#CBD5E1]',
  danger:
    'bg-[#DC2626] hover:bg-[#B91C1C] text-white border border-transparent shadow-sm',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[40px] px-3.5 py-2 text-xs',
  md: 'min-h-[44px] px-5 py-2.5 text-sm',
  lg: 'min-h-[48px] px-6 py-3 text-sm',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  className = '',
  disabled,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8A6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F4F7FB] dark:focus-visible:ring-offset-[#060D1A] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}
