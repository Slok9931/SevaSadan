import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  addDays,
  bookingInputSchema,
  todayInIndia,
  type BookingInput,
  type BookingValues,
} from '@sevasadan/shared';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { useAvailability, useCreateBooking } from '@/lib/booking-api';
import { describeError } from '@/lib/error-message';
import { usePublicPremises } from '@/lib/premises-api';

export function BookPage() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'hi' ? 'hi' : 'en';
  const navigate = useNavigate();
  const premises = usePublicPremises();
  const create = useCreateBooking();
  const today = todayInIndia();

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<BookingInput, unknown, BookingValues>({
    resolver: zodResolver(bookingInputSchema),
    defaultValues: {
      premisesId: '',
      arrivalDate: today,
      departureDate: addDays(today, 1),
      adults: 2,
      children: 0,
      aadhaarNumber: '',
    },
  });

  const [premisesId = '', arrivalDate = '', departureDate = '', adults, children] = useWatch({
    control,
    name: ['premisesId', 'arrivalDate', 'departureDate', 'adults', 'children'],
  });

  // Pick the first place automatically once the list has loaded.
  useEffect(() => {
    if (premises.data?.[0] && !premisesId) setValue('premisesId', premises.data[0].id);
  }, [premises.data, premisesId, setValue]);

  const availability = useAvailability({ premisesId, arrivalDate, departureDate });
  const people = (Number(adults) || 0) + (Number(children) || 0);
  const maxPeople = availability.data?.maxPeople;
  const groupTooLarge = maxPeople !== undefined && people > maxPeople;

  const onSubmit = handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: (booking) => navigate(`/pass/${booking.reference}?code=${booking.passCode ?? ''}`),
    }),
  );

  return (
    <section className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="font-display text-4xl font-bold">{t('book.title')}</h1>
      <p className="mt-3 text-lg text-muted-foreground">{t('book.lead')}</p>

      {premises.data && premises.data.length === 0 ? (
        <p className="mt-8 rounded-md bg-surface p-4">{t('book.noPremises')}</p>
      ) : (
        <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
          <Field label={t('book.premises')} error={errors.premisesId?.message}>
            {(props) => (
              <Select {...props} {...register('premisesId')} lang={language}>
                {premises.data?.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name[language]}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t('book.arrival')} error={errors.arrivalDate?.message}>
              {(props) => <Input {...props} {...register('arrivalDate')} type="date" min={today} />}
            </Field>
            <Field label={t('book.departure')} error={errors.departureDate?.message}>
              {(props) => (
                <Input
                  {...props}
                  {...register('departureDate')}
                  type="date"
                  min={arrivalDate ? addDays(arrivalDate, 1) : today}
                />
              )}
            </Field>
            <Field label={t('book.adults')} error={errors.adults?.message}>
              {(props) => <Input {...props} {...register('adults')} type="number" min={1} />}
            </Field>
            <Field label={t('book.children')} error={errors.children?.message}>
              {(props) => <Input {...props} {...register('children')} type="number" min={0} />}
            </Field>
          </div>

          <Field
            label={t('book.aadhaar')}
            hint={t('book.aadhaarNote')}
            error={errors.aadhaarNumber?.message as string | undefined}
          >
            {(props) => (
              <Input
                {...props}
                {...register('aadhaarNumber')}
                inputMode="numeric"
                autoComplete="off"
              />
            )}
          </Field>

          <div role="status" aria-live="polite" className="min-h-6">
            {availability.isFetching ? (
              <p className="text-muted-foreground">{t('book.checking')}</p>
            ) : availability.data ? (
              maxPeople === 0 ? (
                <p className="font-semibold text-danger">{t('book.full')}</p>
              ) : groupTooLarge ? (
                <p className="font-semibold text-danger">
                  {t('book.tooMany', { count: maxPeople })}
                </p>
              ) : (
                <p className="text-success">{t('book.space', { count: maxPeople })}</p>
              )
            ) : availability.isError ? (
              <p className="text-danger">{describeError(availability.error, t)}</p>
            ) : null}
          </div>

          {create.isError ? (
            <p role="alert" className="text-danger">
              {describeError(create.error, t)}
            </p>
          ) : null}

          <Button
            type="submit"
            size="lg"
            disabled={create.isPending || groupTooLarge || maxPeople === 0}
          >
            {create.isPending ? t('book.submitting') : t('book.submit')}
          </Button>
        </form>
      )}
    </section>
  );
}
