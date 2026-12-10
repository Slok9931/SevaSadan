import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import {
  ROOM_STATUSES,
  ROOM_TYPES,
  roomInputSchema,
  type Room,
  type RoomInput,
  type RoomValues,
} from '@sevasadan/shared';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { describeError } from '@/lib/error-message';
import { useDeleteRoom, useRooms, useSaveRoom } from '@/lib/premises-api';

interface RoomsManagerProps {
  premisesId: string;
  canManage: boolean;
}

export function RoomsManager({ premisesId, canManage }: RoomsManagerProps) {
  const { t } = useTranslation();
  const rooms = useRooms(premisesId);
  const deleteRoom = useDeleteRoom(premisesId);
  const [editing, setEditing] = useState<Room | null>(null);
  const [formKey, setFormKey] = useState(0);

  const startEditing = (room: Room | null) => {
    setEditing(room);
    setFormKey((key) => key + 1);
  };

  const confirmDelete = (room: Room) => {
    if (window.confirm(t('rooms.confirmDelete', { number: room.number })))
      deleteRoom.mutate(room.id);
  };

  return (
    <section aria-labelledby="rooms-title" className="space-y-6">
      <h2 id="rooms-title" className="font-display text-2xl font-bold">
        {t('rooms.title')}
      </h2>

      {rooms.isPending ? <p role="status">{t('common.loading')}</p> : null}
      {rooms.isError ? (
        <p role="alert" className="text-danger">
          {describeError(rooms.error, t)}
        </p>
      ) : null}
      {rooms.data && rooms.data.length === 0 ? (
        <p className="text-muted-foreground">{t('rooms.empty')}</p>
      ) : null}

      {rooms.data && rooms.data.length > 0 ? (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-left">
            <thead className="bg-surface text-sm">
              <tr>
                <th scope="col" className="px-4 py-3">
                  {t('rooms.number')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('rooms.type')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('rooms.capacity')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('rooms.status')}
                </th>
                {canManage ? <td className="px-4 py-3" /> : null}
              </tr>
            </thead>
            <tbody>
              {rooms.data.map((room) => (
                <tr key={room.id} className="border-t border-border">
                  <th scope="row" className="px-4 py-3 font-semibold">
                    {room.number}
                  </th>
                  <td className="px-4 py-3">{t(`rooms.types.${room.type}`)}</td>
                  <td className="px-4 py-3">{room.capacity}</td>
                  <td className="px-4 py-3">{t(`rooms.statuses.${room.status}`)}</td>
                  {canManage ? (
                    <td className="space-x-2 px-4 py-3 text-right whitespace-nowrap">
                      <Button type="button" variant="ghost" onClick={() => startEditing(room)}>
                        {t('premises.edit')}
                      </Button>
                      <Button type="button" variant="ghost" onClick={() => confirmDelete(room)}>
                        {t('rooms.delete')}
                      </Button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {deleteRoom.isError ? (
        <p role="alert" className="text-danger">
          {describeError(deleteRoom.error, t)}
        </p>
      ) : null}

      {canManage ? (
        <RoomForm
          key={formKey}
          premisesId={premisesId}
          room={editing}
          onDone={() => startEditing(null)}
        />
      ) : (
        <p className="text-muted-foreground">{t('rooms.readOnly')}</p>
      )}
    </section>
  );
}

interface RoomFormProps {
  premisesId: string;
  room: Room | null;
  onDone: () => void;
}

function RoomForm({ premisesId, room, onDone }: RoomFormProps) {
  const { t } = useTranslation();
  const save = useSaveRoom(premisesId, room?.id);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RoomInput, unknown, RoomValues>({
    resolver: zodResolver(roomInputSchema),
    defaultValues: {
      number: room?.number ?? '',
      type: room?.type ?? 'ROOM',
      capacity: room?.capacity ?? 2,
      floor: room?.floor ?? '',
      status: room?.status ?? 'AVAILABLE',
      notes: room?.notes ?? '',
    },
  });

  return (
    <form
      onSubmit={handleSubmit((values) => save.mutate(values, { onSuccess: onDone }))}
      className="space-y-5 rounded-md border border-border bg-surface p-5"
      noValidate
    >
      <h3 className="text-lg font-semibold">{room ? t('rooms.update') : t('rooms.add')}</h3>
      <div className="grid gap-5 md:grid-cols-3">
        <Field label={t('rooms.number')} error={errors.number?.message}>
          {(props) => <Input {...props} {...register('number')} />}
        </Field>
        <Field label={t('rooms.type')} error={errors.type?.message}>
          {(props) => (
            <Select {...props} {...register('type')}>
              {ROOM_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`rooms.types.${type}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('rooms.capacity')} error={errors.capacity?.message}>
          {(props) => <Input {...props} {...register('capacity')} type="number" min={1} />}
        </Field>
        <Field label={t('rooms.floor')} error={errors.floor?.message as string | undefined}>
          {(props) => <Input {...props} {...register('floor')} type="number" min={0} />}
        </Field>
        <Field label={t('rooms.status')} error={errors.status?.message}>
          {(props) => (
            <Select {...props} {...register('status')}>
              {ROOM_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t(`rooms.statuses.${status}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('rooms.notes')} error={errors.notes?.message}>
          {(props) => <Input {...props} {...register('notes')} />}
        </Field>
      </div>
      {save.isError ? (
        <p role="alert" className="text-danger">
          {describeError(save.error, t)}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? t('premises.saving') : room ? t('rooms.update') : t('rooms.add')}
        </Button>
        {room ? (
          <Button type="button" variant="outline" onClick={onDone}>
            {t('rooms.cancel')}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
