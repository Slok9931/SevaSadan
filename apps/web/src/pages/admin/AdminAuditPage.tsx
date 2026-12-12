import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { apiRequest } from '@/lib/api';
import { describeError } from '@/lib/error-message';

const auditResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      at: z.string(),
      actorName: z.string(),
      actorRole: z.string(),
      summary: z.string(),
    }),
  ),
});

function AuditContent() {
  const { t, i18n } = useTranslation();
  const entries = useQuery({
    queryKey: ['audit'],
    queryFn: async () =>
      (await apiRequest('/admin/audit?limit=100', auditResponseSchema, { auth: true })).data,
  });
  const locale = i18n.resolvedLanguage === 'hi' ? 'hi-IN' : 'en-IN';

  return (
    <section className="space-y-6">
      <h1 className="font-display text-3xl font-bold">{t('audit.title')}</h1>
      {entries.isPending ? <p role="status">{t('common.loading')}</p> : null}
      {entries.isError ? (
        <p role="alert" className="text-danger">
          {describeError(entries.error, t)}
        </p>
      ) : null}
      {entries.data?.length === 0 ? (
        <p className="text-muted-foreground">{t('audit.empty')}</p>
      ) : null}
      {entries.data && entries.data.length > 0 ? (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-left">
            <thead className="bg-surface text-sm">
              <tr>
                <th scope="col" className="px-4 py-3">
                  {t('audit.when')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('audit.who')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('audit.what')}
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.data.map((entry) => (
                <tr key={entry.id} className="border-t border-border align-top">
                  <td className="whitespace-nowrap px-4 py-3">
                    {new Date(entry.at).toLocaleString(locale, { timeZone: 'Asia/Kolkata' })}
                  </td>
                  <td className="px-4 py-3">
                    {entry.actorName}
                    <span className="block text-sm text-muted-foreground">{entry.actorRole}</span>
                  </td>
                  <td className="px-4 py-3">{entry.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

export function AdminAuditPage() {
  return (
    <RequirePermission permission="audit:view">
      <AuditContent />
    </RequirePermission>
  );
}
