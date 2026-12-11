import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useMyDonations } from '@/lib/donation-api';
import { formatRupees } from '@/lib/money';

export function MyDonations() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en';
  const donations = useMyDonations();

  return (
    <section className="mt-14" aria-labelledby="my-donations-title">
      <h2 id="my-donations-title" className="font-display text-3xl font-bold">
        {t('myDonations.title')}
      </h2>
      {donations.data?.length === 0 ? (
        <p className="mt-4 text-muted-foreground">{t('myDonations.empty')}</p>
      ) : null}
      <ul className="mt-4 space-y-3">
        {donations.data?.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4"
          >
            <div>
              <p className="font-semibold">{formatRupees(item.amountPaise, language)}</p>
              <p className="text-sm text-muted-foreground">{item.receiptNumber}</p>
            </div>
            {item.receiptToken ? (
              <Button asChild variant="outline">
                <Link to={`/receipt/${item.receiptToken}`}>{t('myDonations.viewReceipt')}</Link>
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
