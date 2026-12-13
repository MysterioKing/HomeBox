import { useState, type FormEvent } from 'react';
import { useAuth } from '../features/auth/AuthProvider';
import { useWorkspace } from '../app/WorkspaceProvider';
import { request } from '../shared/api/client';
import { Button, ErrorBox, PageHeader } from '../shared/ui';

export function SetupPage() {
  const { token } = useAuth(); const { refresh } = useWorkspace();
  const [busy, setBusy] = useState(false); const [error, setError] = useState<Error>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget); setBusy(true); setError(undefined);
    try { await request('/apartment', token, { method: 'POST', body: JSON.stringify({ name: data.get('name'), address: data.get('address') || null }) }); refresh(); }
    catch (error) { setError(error as Error); setBusy(false); }
  }
  return <><PageHeader title="Начнём с вашей квартиры" subtitle="Один простой шаг — и всё важное будет на своём месте" /><form className="card setup-form" onSubmit={submit}><span className="step-label">ВАШ HOMEBOX</span><h2>Создать паспорт квартиры</h2><p className="muted">Укажите удобное название. Комнаты и вещи можно добавить после создания.</p><ErrorBox error={error} /><label className="field"><span>Название квартиры</span><input name="name" placeholder="Моя квартира" required maxLength={100} /></label><label className="field"><span>Адрес · необязательно</span><input name="address" placeholder="Город, улица, дом" maxLength={300} /></label><Button disabled={busy}>{busy ? 'Создаём…' : 'Создать квартиру'}</Button></form></>;
}
