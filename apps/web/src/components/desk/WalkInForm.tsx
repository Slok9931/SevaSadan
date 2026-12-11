import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import {
  walkInInputSchema,
  type Room,
  type WalkInInput,
  type WalkInValues,
} from '@sevasadan/shared';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { useWalkIn } from '@/lib/desk-api';
import { describeError } from '@/lib/error-message';
import { RoomChooser } from './RoomChooser';

interface WalkInFormProps {
  premisesId: string;
  rooms: Room[];
}

export function WalkInForm({ premisesId, rooms }: WalkInFormProps) {
  const { t } = useTranslation();
  const walkIn = useWalkIn();
  const [roomIds, setRoomIds] = useState<string[]>([]);
  const [roomError, setRoomError] = useState(false);
  const [done, setDone] = useState<string>();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<WalkInInput, unknown, WalkInValues>({
    resolver: zodResolver(walkInInputSchema),
    defaultValues: {
      premisesId,
      name: '',
      phone: '',
      adults: 1,
      children: 0,
      nights: 1,
      roomIds: [],
    },
  });

  const onSubmit = handleSubmit((values) => {
    if (roomIds.length === 0) return setRoomError(true);
    setRoomError(false);
    walkIn.mutate(
      { ...values, premisesId, roomIds },
      {
        onSuccess: (booking) => {
          setDone(
            t('desk.walkIn.done', {
              name: booking.leadName,
              rooms: booking.roomNumbers.join(', '),
            }),
          );
          setRoomIds([]);
          reset({
            premisesId,
            name: '',
            phone: '',
            adults: 1,
            children: 0,
            nights: 1,
            roomIds: [],
          });
        },
      },
    );
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('desk.walkIn.name')} error={errors.name?.message}>
          {(props) => <Input {...props} {...register('name')} />}
        </Field>
        <Field label={t('desk.walkIn.phone')} error={errors.phone?.message}>
          {(props) => <Input {...props} {...register('phone')} inputMode="tel" />}
        </Field>
        <Field label={t('book.adults')} error={errors.adults?.message}>
          {(props) => <Input {...props} {...register('adults')} type="number" min={1} />}
        </Field>
        <Field label={t('book.children')} error={errors.children?.message}>
          {(props) => <Input {...props} {...register('children')} type="number" min={0} />}
        </Field>
        <Field label={t('desk.walkIn.nights')} error={errors.nights?.message}>
          {(props) => <Input {...props} {...register('nights')} type="number" min={1} />}
        </Field>
      </div>

      <div className="space-y-2">
        <p className="font-semibold">{t('desk.chooseRooms')}</p>
        <RoomChooser rooms={rooms} selected={roomIds} onChange={setRoomIds} />
        {roomError ? (
          <p role="alert" className="text-danger">
            {t('desk.needRooms')}
          </p>
        ) : null}
      </div>

      {walkIn.isError ? (
        <p role="alert" className="text-danger">
          {describeError(walkIn.error, t)}
        </p>
      ) : null}
      {done && !walkIn.isPending ? (
        <p role="status" className="text-success">
          {done}
        </p>
      ) : null}
      <Button type="submit" size="lg" disabled={walkIn.isPending}>
        {t('desk.walkIn.submit')}
      </Button>
    </form>
  );
}
