import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddingMap = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export function Card({ children, className = '', padding = 'md' }: CardProps) {
  return (
    <div
      className={`rounded-2xl bg-white dark:bg-[#0B1528] border border-[#DCE4F0] dark:border-[#1D2F4F] shadow-xs transition-colors duration-150 ${paddingMap[padding]} ${className}`}
    >
      {children}
    </div>
  );
}
