import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '@sevasadan/shared';
import { cn } from '@/lib/cn';

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();

  return (
    <div
      role="group"
      aria-label={t('language.label')}
      className="inline-flex overflow-hidden rounded-md border border-border"
    >
      {LANGUAGES.map((language) => {
        const active = i18n.resolvedLanguage === language;
        return (
          <button
            key={language}
            type="button"
            lang={language}
            aria-pressed={active}
            onClick={() => void i18n.changeLanguage(language)}
            className={cn(
              'px-3 py-1.5 text-sm font-semibold transition-colors',
              active ? 'bg-primary text-primary-foreground' : 'text-primary hover:bg-surface',
            )}
          >
            {t(`language.${language}`)}
          </button>
        );
      })}
    </div>
  );
}
