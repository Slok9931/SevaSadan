import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PremisesForm } from '@/components/admin/PremisesForm';
import { RoomsManager } from '@/components/admin/RoomsManager';
import { describeError } from '@/lib/error-message';
import { useAdminPremises, useSavePremises } from '@/lib/premises-api';
import { useCan } from '@/lib/use-can';

/** Creates a premises (at /admin/premises/new) or edits one and its rooms. */
export function PremisesEditPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const premises = useAdminPremises(id);
  const save = useSavePremises(id);
  const canManagePremises = useCan('premises:manage');
  const canManageRooms = useCan('room:manage');

  const isNew = !id;
  const backLink = (
    <Link to="/admin/premises" className="text-primary underline underline-offset-4">
      {t('premises.back')}
    </Link>
  );

  if (!isNew && premises.isPending) return <p role="status">{t('common.loading')}</p>;
  if (!isNew && premises.isError) {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-danger">
          {describeError(premises.error, t)}
        </p>
        {backLink}
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="space-y-3">
        {backLink}
        <h1 className="font-display text-3xl font-bold">
          {isNew ? t('premises.newTitle') : premises.data?.name.en}
        </h1>
      </div>

      <PremisesForm
        initial={premises.data}
        readOnly={!canManagePremises}
        isSaving={save.isPending}
        saved={save.isSuccess}
        errorMessage={save.isError ? describeError(save.error, t) : undefined}
        onSubmit={(values) =>
          save.mutate(values, {
            onSuccess: (saved) => {
              if (isNew) navigate(`/admin/premises/${saved.id}`, { replace: true });
            },
          })
        }
      />

      {id ? <RoomsManager premisesId={id} canManage={canManageRooms} /> : null}
    </div>
  );
}
