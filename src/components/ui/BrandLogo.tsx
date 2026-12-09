import React from 'react';

interface BrandLogoProps {
  showWordmark?: boolean;
  size?: 'sm' | 'md';
}

export function BrandLogo({ showWordmark = true, size = 'md' }: BrandLogoProps) {
  const iconSize = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="10" fill="#0B1528" />
        <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="9.25" stroke="#1D2F4F" strokeWidth="1.5" />
        <path
          d="M10 22.5V13.5L15.2 18.7L20.4 13.5V22.5"
          stroke="#F1F5F9"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M23.5 13.5C25.7 15.1 26.8 16.6 26.8 18C26.8 19.4 25.7 20.9 23.5 22.5"
          stroke="#14B8A6"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span className={`font-display font-bold tracking-tight text-[#0B1528] dark:text-[#F1F5F9] ${textSize}`}>
          MidnimoWllApp
        </span>
      )}
    </span>
  );
}
