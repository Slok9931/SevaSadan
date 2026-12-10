import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { premisesInputSchema, type Premises, type PremisesInput } from '@sevasadan/shared';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';

type FormInput = z.input<typeof premisesInputSchema>;

interface PremisesFormProps {
  initial?: Premises;
  readOnly: boolean;
  isSaving: boolean;
  saved: boolean;
  errorMessage?: string;
  onSubmit: (values: PremisesInput) => void;
}

export function PremisesForm({
  initial,
  readOnly,
  isSaving,
  saved,
  errorMessage,
  onSubmit,
}: PremisesFormProps) {
  const { t } = useTranslation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput, unknown, PremisesInput>({
    resolver: zodResolver(premisesInputSchema),
    defaultValues: {
      name: initial?.name ?? { en: '', hi: '' },
      address: initial?.address ?? { en: '', hi: '' },
      contactPhone: initial?.contactPhone ?? '',
      isActive: initial?.isActive ?? true,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <fieldset disabled={readOnly} className="grid gap-5 md:grid-cols-2">
        <Field label={t('premises.nameEn')} error={errors.name?.en?.message}>
          {(props) => <Input {...props} {...register('name.en')} lang="en" />}
        </Field>
        <Field label={t('premises.nameHi')} error={errors.name?.hi?.message}>
          {(props) => <Input {...props} {...register('name.hi')} lang="hi" />}
        </Field>
        <Field label={t('premises.addressEn')} error={errors.address?.en?.message}>
          {(props) => <Input {...props} {...register('address.en')} lang="en" />}
        </Field>
        <Field label={t('premises.addressHi')} error={errors.address?.hi?.message}>
          {(props) => <Input {...props} {...register('address.hi')} lang="hi" />}
        </Field>
        <Field
          label={t('premises.contactPhone')}
          error={errors.contactPhone?.message as string | undefined}
        >
          {(props) => <Input {...props} {...register('contactPhone')} inputMode="tel" />}
        </Field>
        <div className="flex items-start gap-3 pt-7">
          <input
            id="premises-active"
            type="checkbox"
            className="mt-1 h-5 w-5 accent-primary"
            {...register('isActive')}
          />
          <label htmlFor="premises-active">
            <span className="block font-semibold">{t('premises.active')}</span>
            <span className="block text-sm text-muted-foreground">{t('premises.activeHint')}</span>
          </label>
        </div>
      </fieldset>

      {readOnly ? (
        <p className="text-muted-foreground">{t('premises.readOnly')}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" size="lg" disabled={isSaving}>
            {isSaving ? t('premises.saving') : t('premises.save')}
          </Button>
          {saved && !isSaving ? (
            <p role="status" className="text-success">
              {t('premises.saved')}
            </p>
          ) : null}
          {errorMessage ? (
            <p role="alert" className="text-danger">
              {errorMessage}
            </p>
          ) : null}
        </div>
      )}
    </form>
  );
}
