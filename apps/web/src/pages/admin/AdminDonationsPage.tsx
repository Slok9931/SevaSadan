import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { downloadDonationsCsv, useAdminDonations } from '@/lib/donation-api';
import { describeError } from '@/lib/error-message';
import { formatRupees } from '@/lib/money';
import { useCan } from '@/lib/use-can';
import { RequirePermission } from '@/components/auth/RequirePermission';

function DonationsContent() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en';
  const [range, setRange] = useState({ from: '', to: '' });
  const donations = useAdminDonations(range);
  const canExport = useCan('donation:export');
  const [exportError, setExportError] = useState<unknown>(null);

  const formatDate = (iso?: string) =>
    iso
      ? new Date(iso).toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', {
          timeZone: 'Asia/Kolkata',
        })
      : '';

  return (
    <section className="space-y-6">
      <h1 className="font-display text-3xl font-bold">{t('adminDonations.title')}</h1>

      <div className="flex flex-wrap items-end gap-4">
        <Field label={t('adminDonations.from')}>
          {(props) => (
            <Input
              {...props}
              type="date"
              value={range.from}
              onChange={(event) => setRange({ ...range, from: event.target.value })}
            />
          )}
        </Field>
        <Field label={t('adminDonations.to')}>
          {(props) => (
            <Input
              {...props}
              type="date"
              value={range.to}
              onChange={(event) => setRange({ ...range, to: event.target.value })}
            />
          )}
        </Field>
        {canExport ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => {
              setExportError(null);
              downloadDonationsCsv(range).catch(setExportError);
            }}
          >
            {t('adminDonations.export')}
          </Button>
        ) : null}
      </div>
      {exportError ? (
        <p role="alert" className="text-danger">
          {describeError(exportError, t)}
        </p>
      ) : null}

      {donations.isPending ? <p role="status">{t('common.loading')}</p> : null}
      {donations.isError ? (
        <p role="alert" className="text-danger">
          {describeError(donations.error, t)}
        </p>
      ) : null}

      {donations.data ? (
        <>
          <p className="text-lg">
            <span className="text-muted-foreground">{t('adminDonations.total')}: </span>
            <strong className="font-display text-2xl text-primary">
              {formatRupees(donations.data.summary.totalPaise, language)}
            </strong>{' '}
            <span className="text-muted-foreground">
              ({t('adminDonations.count', { count: donations.data.summary.count })})
            </span>
          </p>
          {donations.data.data.length === 0 ? (
            <p className="text-muted-foreground">{t('adminDonations.empty')}</p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left">
                <thead className="bg-surface text-sm">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      {t('adminDonations.receipt')}
                    </th>
                    <th scope="col" className="px-4 py-3">
                      {t('adminDonations.date')}
                    </th>
                    <th scope="col" className="px-4 py-3">
                      {t('adminDonations.donor')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      {t('adminDonations.amount')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {donations.data.data.map((item) => (
                    <tr key={item.id} className="border-t border-border">
                      <td className="px-4 py-3 font-semibold">{item.receiptNumber ?? '—'}</td>
                      <td className="px-4 py-3">{formatDate(item.paidAt)}</td>
                      <td className="px-4 py-3">{item.donorName}</td>
                      <td className="px-4 py-3 text-right">
                        {formatRupees(item.amountPaise, language)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}

export function AdminDonationsPage() {
  return (
    <RequirePermission permission="donation:read_all">
      <DonationsContent />
    </RequirePermission>
  );
}
