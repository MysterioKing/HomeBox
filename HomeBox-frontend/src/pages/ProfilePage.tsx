import { useState, type FormEvent } from 'react';
import { useAuth } from '../features/auth/AuthProvider';
import { useWorkspace } from '../app/WorkspaceProvider';
import { request } from '../shared/api/client';
import type { Room } from '../shared/api/types';
import { Button, ErrorBox, Modal, PageHeader } from '../shared/ui';

export function ProfilePage() {
  const auth = useAuth(); const { apartment, rooms, refresh } = useWorkspace();
  const [error, setError] = useState<Error>(); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState('');
  const [room, setRoom] = useState<Room | 'new' | null>(null); const [deleting, setDeleting] = useState<Room | null>(null);
  async function save(event: FormEvent<HTMLFormElement>, kind: 'profile' | 'apartment' | 'room') {
    event.preventDefault(); const form = event.currentTarget; const values = Object.fromEntries(new FormData(form)); setError(undefined); setNotice(''); setBusy(kind);
    const path = kind === 'profile' ? '/users/me' : kind === 'apartment' ? '/apartment' : room === 'new' ? '/rooms' : `/rooms/${(room as Room).room_id}`;
    const body = kind === 'profile' ? { display_name: values.display_name || null } : kind === 'apartment' ? { name: values.name, address: values.address || null } : { name: values.name };
    try {
      await request(path, auth.token, { method: kind === 'room' && room === 'new' ? 'POST' : 'PATCH', body: JSON.stringify(body) });
      if (kind === 'profile') { await auth.refreshUser(); setNotice('Имя сохранено'); }
      else { setRoom(null); refresh(); }
    } catch (error) { setError(error as Error); } finally { setBusy(''); }
  }
  async function remove() {
    if (!deleting) return; setBusy('delete'); setError(undefined);
    try { await request(`/rooms/${deleting.room_id}`, auth.token, { method: 'DELETE' }); setDeleting(null); refresh(); }
    catch (error) { setError(error as Error); } finally { setBusy(''); }
  }
  return <><PageHeader title="Профиль и данные квартиры" subtitle="Управляйте учётной записью, адресом и комнатами" />{!room && !deleting && <ErrorBox error={error} />}{notice && <p role="status" className="notice notice--success">{notice}</p>}
    <div className="profile-grid"><form className="card stack-form" onSubmit={e => save(e, 'profile')}><h2>Персональные данные</h2><label className="field"><span>Имя</span><input name="display_name" defaultValue={auth.user?.display_name || ''} maxLength={80} /></label><label className="field"><span>Электронная почта</span><input value={auth.user?.email || ''} readOnly /></label><Button disabled={!!busy}>Сохранить имя</Button></form>
    <form className="card stack-form" onSubmit={e => save(e, 'apartment')}><h2>Характеристики квартиры</h2><label className="field"><span>Название</span><input name="name" required maxLength={100} defaultValue={apartment?.name} /></label><label className="field"><span>Адрес</span><input name="address" maxLength={300} defaultValue={apartment?.address || ''} placeholder="Город, улица, дом" /></label><Button disabled={!!busy}>Сохранить квартиру</Button></form></div>
    <section className="card"><div className="section-heading"><h2>Комнаты квартиры</h2><Button variant="secondary" onClick={() => { setRoom('new'); setError(undefined); }}>+ Добавить комнату</Button></div><p className="muted">Распределите вещи по комнатам, чтобы быстрее находить нужное.</p>{rooms.length ? <ul className="rooms-list">{rooms.map(r => <li key={r.room_id}><span>{r.name}</span><div><button className="text-button" aria-label={`Переименовать ${r.name}`} onClick={() => { setRoom(r); setError(undefined); }}>Изменить</button><button className="text-button danger-text" aria-label={`Удалить комнату ${r.name}`} onClick={() => { setDeleting(r); setError(undefined); }}>Удалить</button></div></li>)}</ul> : <p className="notice">Комнат пока нет. Вещи можно хранить и без привязки к комнате.</p>}</section>
    {room && <Modal title={room === 'new' ? 'Добавить комнату' : 'Изменить комнату'} busy={!!busy} onClose={() => setRoom(null)}><form className="stack-form" onSubmit={e => save(e, 'room')}><ErrorBox error={error} /><label className="field"><span>Название комнаты</span><input name="name" required maxLength={80} autoFocus defaultValue={room === 'new' ? '' : room.name} placeholder="Например, кухня" /></label><Button disabled={!!busy}>Сохранить комнату</Button></form></Modal>}
    {deleting && <Modal title="Удалить комнату?" busy={!!busy} onClose={() => setDeleting(null)}><p>Комната «{deleting.name}» будет удалена. Все вещи останутся в паспорте без привязки к этой комнате.</p><ErrorBox error={error} /><div className="form-actions"><Button variant="secondary" disabled={!!busy} onClick={() => setDeleting(null)}>Отмена</Button><Button variant="danger" disabled={!!busy} onClick={remove}>Удалить комнату</Button></div></Modal>}
  </>;
}
