import React from 'react';
import { isSafeHttpUrl } from '../../lib/urlSafety';

interface AvatarBadgeProps {
  name: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  online?: boolean;
  className?: string;
}

const SIZE_MAP: Record<NonNullable<AvatarBadgeProps['size']>, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-20 h-20 text-xl',
};

export function AvatarBadge({
  name,
  avatarUrl,
  size = 'md',
  online = false,
  className = '',
}: AvatarBadgeProps) {
  const initials = (name || 'U').trim().slice(0, 2).toUpperCase();
  const dotSize = size === 'lg' || size === 'xl' ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5';

  return (
    <div className={`relative shrink-0 ${SIZE_MAP[size]} ${className}`}>
      <div className="w-full h-full rounded-full bg-gradient-to-br from-[#1D4ED8] to-[#0D9488] text-white font-semibold flex items-center justify-center overflow-hidden border border-[#DCE4F0] dark:border-[#1D2F4F]">
        {isSafeHttpUrl(avatarUrl) ? (
          <img
            src={avatarUrl}
            alt={name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      {online && (
        <span
          aria-label="Online"
          className={`absolute bottom-0 right-0 ${dotSize} rounded-full bg-[#10B981] ring-2 ring-white dark:ring-[#0B1528]`}
        />
      )}
    </div>
  );
}
