import React from 'react';
import { AlertCircle, CheckCircle2, Inbox, Loader2 } from 'lucide-react';
import { Button } from './Button';

interface StateViewProps {
  variant: 'loading' | 'empty' | 'error' | 'success';
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export function StateView({
  variant,
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: StateViewProps) {
  const iconNode =
    icon ||
    (variant === 'loading' ? (
      <Loader2 className="w-6 h-6 text-[#1D4ED8] dark:text-[#14B8A6] animate-spin" aria-hidden="true" />
    ) : variant === 'error' ? (
      <AlertCircle className="w-6 h-6 text-[#DC2626] dark:text-[#F87171]" aria-hidden="true" />
    ) : variant === 'success' ? (
      <CheckCircle2 className="w-6 h-6 text-[#16A34A] dark:text-[#4ADE80]" aria-hidden="true" />
    ) : (
      <Inbox className="w-6 h-6 text-[#1D4ED8] dark:text-[#60A5FA]" aria-hidden="true" />
    ));

  const containerTint =
    variant === 'error'
      ? 'bg-[#FEF2F2] dark:bg-[#2A0E12]/60 border-[#FECACA] dark:border-[#7F1D1D]'
      : variant === 'success'
      ? 'bg-[#F0FDF4] dark:bg-[#0B291B]/60 border-[#BBF7D0] dark:border-[#14532D]'
      : 'bg-white dark:bg-[#0B1528] border-[#DCE4F0] dark:border-[#1D2F4F]';

  return (
    <div
      className={`rounded-2xl border p-6 sm:p-8 text-center flex flex-col items-center justify-center gap-3 animate-fade-up ${containerTint}`}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      <div className="w-12 h-12 rounded-2xl bg-[#F4F7FB] dark:bg-[#101E36] border border-[#DCE4F0] dark:border-[#1D2F4F] flex items-center justify-center">
        {iconNode}
      </div>
      <div className="max-w-md space-y-1">
        <h3 className="text-base font-semibold text-[#0B1528] dark:text-[#F1F5F9]">
          {title}
        </h3>
        {description && (
          <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actionLabel && onAction && (
        <div className="pt-2">
          <Button variant={variant === 'error' ? 'secondary' : 'primary'} size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
