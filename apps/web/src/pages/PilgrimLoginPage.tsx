import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { pilgrimCodeRequestSchema, pilgrimCodeVerifySchema } from '@sevasadan/shared';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { useRequestPilgrimCode, useVerifyPilgrimCode } from '@/lib/auth-api';
import { useAuthStore } from '@/lib/auth-store';
import { describeError } from '@/lib/error-message';

type DetailsInput = z.input<typeof pilgrimCodeRequestSchema>;
type DetailsValues = z.output<typeof pilgrimCodeRequestSchema>;
type CodeInput = z.input<typeof pilgrimCodeVerifySchema>;
type CodeValues = z.output<typeof pilgrimCodeVerifySchema>;

export function PilgrimLoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  // Only paths inside this site are allowed, so the link cannot send people elsewhere.
  const requested = searchParams.get('next') ?? '/';
  const next = requested.startsWith('/') && !requested.startsWith('//') ? requested : '/';
  const [pending, setPending] = useState<DetailsValues | null>(null);
  const requestCode = useRequestPilgrimCode();
  const verifyCode = useVerifyPilgrimCode();

  const details = useForm<DetailsInput, unknown, DetailsValues>({
    resolver: zodResolver(pilgrimCodeRequestSchema),
    defaultValues: { name: '', phone: '', email: '' },
  });
  const code = useForm<CodeInput, unknown, CodeValues>({
    resolver: zodResolver(pilgrimCodeVerifySchema),
    defaultValues: { email: '', code: '' },
  });

  if (user) return <Navigate to={next} replace />;

  const sendCode = details.handleSubmit((values) =>
    requestCode.mutate(values, {
      onSuccess: () => {
        setPending(values);
        code.reset({ email: values.email, code: '' });
      },
    }),
  );

  const verify = code.handleSubmit((values) =>
    verifyCode.mutate(values, { onSuccess: () => navigate(next, { replace: true }) }),
  );

  return (
    <section className="mx-auto max-w-lg px-4 py-16">
      <h1 className="font-display text-4xl font-bold">{t('auth.pilgrim.title')}</h1>

      {pending ? (
        <form onSubmit={verify} className="mt-6 space-y-5" noValidate>
          <p className="text-lg text-muted-foreground">
            {t('auth.pilgrim.codeSent', { email: pending.email })}
          </p>
          <Field label={t('auth.pilgrim.code')} error={code.formState.errors.code?.message}>
            {(props) => (
              <Input
                {...props}
                {...code.register('code')}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
              />
            )}
          </Field>
          {verifyCode.isError ? (
            <p role="alert" className="text-danger">
              {describeError(verifyCode.error, t)}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" size="lg" disabled={verifyCode.isPending}>
              {verifyCode.isPending ? t('auth.pilgrim.verifying') : t('auth.pilgrim.verify')}
            </Button>
            <Button type="button" size="lg" variant="ghost" onClick={() => setPending(null)}>
              {t('auth.pilgrim.changeDetails')}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={sendCode} className="mt-6 space-y-5" noValidate>
          <p className="text-lg text-muted-foreground">{t('auth.pilgrim.lead')}</p>
          <Field label={t('auth.pilgrim.name')} error={details.formState.errors.name?.message}>
            {(props) => <Input {...props} {...details.register('name')} autoComplete="name" />}
          </Field>
          <Field
            label={t('auth.pilgrim.phone')}
            hint={t('auth.pilgrim.phoneNote')}
            error={details.formState.errors.phone?.message}
          >
            {(props) => (
              <Input {...props} {...details.register('phone')} inputMode="tel" autoComplete="tel" />
            )}
          </Field>
          <Field label={t('auth.pilgrim.email')} error={details.formState.errors.email?.message}>
            {(props) => (
              <Input {...props} {...details.register('email')} type="email" autoComplete="email" />
            )}
          </Field>
          {requestCode.isError ? (
            <p role="alert" className="text-danger">
              {describeError(requestCode.error, t)}
            </p>
          ) : null}
          <Button type="submit" size="lg" disabled={requestCode.isPending}>
            {requestCode.isPending ? t('auth.pilgrim.sending') : t('auth.pilgrim.sendCode')}
          </Button>
        </form>
      )}
    </section>
  );
}
