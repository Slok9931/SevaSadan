import { useTranslation } from 'react-i18next';
import { BRAND } from '@sevasadan/shared';
import { usePublicConfig } from '@/lib/queries';
import { ServerStatus } from './ServerStatus';

export function Footer() {
  const { t, i18n } = useTranslation();
  const { data: config } = usePublicConfig();
  const language = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en';
  const contact = config?.contact;

  return (
    <footer className="bg-footer text-footer-foreground print:hidden">
      <div className="mx-auto grid max-w-container gap-6 px-4 py-10 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <p lang="hi" className="font-display text-2xl font-bold text-primary-foreground">
            {BRAND.name.hi}
          </p>
          <p lang="hi">{BRAND.subtitle.hi}</p>
          <p lang="en" className="mt-1 text-sm opacity-80">
            {BRAND.name.en} · {BRAND.subtitle.en}
          </p>
        </div>
        <div className="space-y-1 text-sm md:text-right">
          {contact?.helplineNumber ? (
            <p>
              {t('footer.helpline')}:{' '}
              <a href={`tel:${contact.helplineNumber}`} className="underline underline-offset-4">
                {contact.helplineNumber}
              </a>
            </p>
          ) : null}
          {contact?.supportEmail ? (
            <p>
              {t('footer.email')}:{' '}
              <a href={`mailto:${contact.supportEmail}`} className="underline underline-offset-4">
                {contact.supportEmail}
              </a>
            </p>
          ) : null}
          <ServerStatus />
        </div>
      </div>
      <p lang={language} className="border-t border-footer-foreground/20 py-4 text-center text-xs">
        © {new Date().getFullYear()} {BRAND.name[language]}. {t('footer.rights')}
      </p>
    </footer>
  );
}
