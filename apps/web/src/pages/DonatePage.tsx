import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { donationInputSchema, type DonationInput, type DonationValues } from '@sevasadan/shared';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { useAuthStore } from '@/lib/auth-store';
import { cn } from '@/lib/cn';
import { useConfirmDonation, useCreateDonationOrder } from '@/lib/donation-api';
import { describeError } from '@/lib/error-message';
import { formatRupees } from '@/lib/money';
import { usePublicConfig } from '@/lib/queries';
import { openCheckout } from '@/lib/razorpay';

export function DonatePage() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en';
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const config = usePublicConfig();
  const createOrder = useCreateDonationOrder();
  const confirm = useConfirmDonation();
  const [status, setStatus] = useState<'idle' | 'paying' | 'cancelled'>('idle');
  const [failure, setFailure] = useState<unknown>(null);

  const donation = config.data?.donation;
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<DonationInput, unknown, DonationValues>({
    resolver: zodResolver(donationInputSchema),
    defaultValues: {
      amountRupees: 501,
      donorName: user?.name ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      note: '',
    },
  });
  const amount = Number(useWatch({ control, name: 'amountRupees' })) || 0;

  const onSubmit = handleSubmit(async (values) => {
    setFailure(null);
    setStatus('paying');
    try {
      const order = await createOrder.mutateAsync(values);
      await openCheckout(
        order,
        { name: values.donorName, email: values.email, contact: values.phone },
        `${t('donate.title')} ${order.reference}`,
        {
          onSuccess: (response) => {
            confirm.mutate(
              {
                donationId: order.donationId,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              },
              {
                onSuccess: (paid) => navigate(`/receipt/${paid.receiptToken}`),
                onError: (error) => {
                  setFailure(error);
                  setStatus('idle');
                },
              },
            );
          },
          onDismiss: () => setStatus((current) => (current === 'paying' ? 'cancelled' : current)),
        },
      );
    } catch (error) {
      setFailure(error);
      setStatus('idle');
    }
  });

  if (config.isPending) {
    return (
      <p role="status" className="px-4 py-20 text-center">
        {t('common.loading')}
      </p>
    );
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="font-display text-4xl font-bold">{t('donate.title')}</h1>
      <p className="mt-3 text-lg text-muted-foreground">{t('donate.lead')}</p>

      {!donation?.enabled ? (
        <p role="status" className="mt-8 rounded-md bg-surface p-4">
          {t('donate.closed')}
        </p>
      ) : (
        <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">{t('donate.chooseAmount')}</legend>
            <div className="flex flex-wrap gap-3">
              {donation.suggestedAmountsInr.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={amount === value}
                  onClick={() => setValue('amountRupees', value, { shouldValidate: true })}
                  className={cn(
                    'h-11 rounded-md border px-5 text-base font-semibold transition-colors',
                    amount === value
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border hover:bg-surface',
                  )}
                >
                  {formatRupees(value * 100, language)}
                </button>
              ))}
            </div>
          </fieldset>

          <Field
            label={t('donate.amount')}
            hint={t('donate.min', { amount: donation.minimumAmountInr })}
            error={errors.amountRupees?.message}
          >
            {(props) => (
              <Input
                {...props}
                {...register('amountRupees')}
                type="number"
                min={1}
                inputMode="numeric"
              />
            )}
          </Field>
          <Field label={t('donate.name')} error={errors.donorName?.message}>
            {(props) => <Input {...props} {...register('donorName')} autoComplete="name" />}
          </Field>
          <Field label={t('donate.email')} error={errors.email?.message}>
            {(props) => (
              <Input {...props} {...register('email')} type="email" autoComplete="email" />
            )}
          </Field>
          <Field label={t('donate.phone')} error={errors.phone?.message as string | undefined}>
            {(props) => (
              <Input {...props} {...register('phone')} inputMode="tel" autoComplete="tel" />
            )}
          </Field>
          <Field label={t('donate.note')} error={errors.note?.message as string | undefined}>
            {(props) => <Input {...props} {...register('note')} />}
          </Field>

          <div role="status" aria-live="polite">
            {confirm.isPending ? <p>{t('donate.confirming')}</p> : null}
            {status === 'cancelled' ? <p>{t('donate.cancelled')}</p> : null}
            {failure ? (
              <p role="alert" className="text-danger">
                {describeError(failure, t)}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={status === 'paying' || confirm.isPending || amount < 1}
          >
            {status === 'paying' || createOrder.isPending
              ? t('donate.starting')
              : t('donate.submit', {
                  amount: amount.toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN'),
                })}
          </Button>
          <p className="text-sm text-muted-foreground">{t('donate.secure')}</p>
        </form>
      )}
    </section>
  );
}
