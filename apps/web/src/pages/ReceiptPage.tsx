import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BRAND } from '@sevasadan/shared';
import { Button } from '@/components/ui/button';
import { useReceipt } from '@/lib/donation-api';
import { formatRupees } from '@/lib/money';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-3 border-b border-border py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

/** A printable receipt, opened from the secret link in the donor's email. */
export function ReceiptPage() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en';
  const { token } = useParams<{ token: string }>();
  const receipt = useReceipt(token);

  if (receipt.isError) {
    return (
      <section className="mx-auto max-w-lg px-4 py-20">
        <p role="alert" className="text-lg">
          {t('receipt.notFound')}
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/">{t('common.backHome')}</Link>
        </Button>
      </section>
    );
  }
  if (!receipt.data) {
    return (
      <p role="status" className="px-4 py-20 text-center text-muted-foreground">
        {t('receipt.preparing')}
      </p>
    );
  }

  const { organisation, ...data } = receipt.data;
  const paidOn = new Date(data.paidAt).toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

  return (
    <section className="mx-auto max-w-2xl px-4 py-12">
      <article className="rounded-lg border-2 border-primary p-8">
        <header className="border-b-2 border-primary pb-4 text-center">
          <p lang="hi" className="font-display text-3xl font-bold text-primary">
            {BRAND.name.hi}
          </p>
          <p lang="hi">{BRAND.subtitle.hi}</p>
          <p className="mt-2 font-semibold">{organisation.legalName}</p>
          {organisation.address ? (
            <p className="text-sm text-muted-foreground">{organisation.address}</p>
          ) : null}
          <p className="mt-1 text-sm text-muted-foreground">
            {[
              organisation.registrationNumber &&
                `${t('receipt.registration')} ${organisation.registrationNumber}`,
              organisation.pan && `${t('receipt.pan')} ${organisation.pan}`,
              organisation.section80G && `${t('receipt.section80G')}: ${organisation.section80G}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </header>

        <h1 className="mt-6 text-center font-display text-2xl font-bold">{t('receipt.title')}</h1>
        <dl className="mt-4">
          <Row label={t('receipt.number')}>{data.receiptNumber}</Row>
          <Row label={t('receipt.date')}>{paidOn}</Row>
          <Row label={t('receipt.from')}>{data.donorName}</Row>
          <Row label={t('receipt.amount')}>
            <span className="font-display text-2xl text-primary">
              {formatRupees(data.amountPaise, language)}
            </span>
          </Row>
          {data.paymentId ? <Row label={t('receipt.paymentId')}>{data.paymentId}</Row> : null}
          {data.note ? <Row label={t('receipt.note')}>{data.note}</Row> : null}
        </dl>
        <p className="mt-6 text-center text-muted-foreground">{t('receipt.thanks')}</p>
      </article>
      <div className="mt-6 text-center print:hidden">
        <Button type="button" variant="outline" onClick={() => window.print()}>
          {t('pass.print')}
        </Button>
      </div>
    </section>
  );
}
