import React from 'react';
import { Globe, Moon, Sun } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';

interface ThemeLanguageControlsProps {
  compact?: boolean;
}

export function ThemeLanguageControls({ compact = false }: ThemeLanguageControlsProps) {
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="flex items-center gap-2">
      <div
        className="inline-flex items-center rounded-xl p-1 bg-[#E2E8F0]/70 dark:bg-[#101E36] border border-[#DCE4F0] dark:border-[#1D2F4F]"
        role="group"
        aria-label={t.languageLabel}
      >
        <button
          type="button"
          onClick={() => setLanguage('so')}
          className={`inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            language === 'so'
              ? 'bg-white dark:bg-[#1E3A8A] text-[#0B1528] dark:text-white shadow-sm'
              : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0B1528] dark:hover:text-white'
          }`}
        >
          {!compact && <Globe className="w-3.5 h-3.5" aria-hidden="true" />}
          <span>{compact ? 'SO' : t.somali}</span>
        </button>
        <button
          type="button"
          onClick={() => setLanguage('en')}
          className={`inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            language === 'en'
              ? 'bg-white dark:bg-[#1E3A8A] text-[#0B1528] dark:text-white shadow-sm'
              : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0B1528] dark:hover:text-white'
          }`}
        >
          <span>{compact ? 'EN' : t.english}</span>
        </button>
      </div>

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
        title={theme === 'dark' ? t.themeLight : t.themeDark}
        className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl bg-white dark:bg-[#101E36] border border-[#DCE4F0] dark:border-[#1D2F4F] text-[#334155] dark:text-[#E2E8F0] hover:border-[#14B8A6] transition-colors cursor-pointer shrink-0"
      >
        {theme === 'dark' ? (
          <Sun className="w-4 h-4 text-[#14B8A6]" aria-hidden="true" />
        ) : (
          <Moon className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
