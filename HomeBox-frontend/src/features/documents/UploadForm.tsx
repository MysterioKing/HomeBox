import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { request } from '../../shared/api/client';
import type { Item } from '../../shared/api/types';
import { Button, ErrorBox } from '../../shared/ui';
import { docTypes } from '../../shared/utils/format';

export function UploadForm({ itemId, items = [], onSuccess }: { itemId?: number; items?: Item[]; onSuccess: () => void }) {
  const { token } = useAuth(); const [error, setError] = useState<Error>(); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget); const id = itemId || Number(data.get('item_id')); data.delete('item_id');
    const file = data.get('file') as File;
    if (file.size > 10 * 1024 * 1024 || file.size === 0) { setError(new Error('Выберите непустой файл размером до 10 МБ.')); return; }
    setBusy(true); setError(undefined);
    try { await request(`/items/${id}/documents`, token, { method: 'POST', body: data }); onSuccess(); }
    catch (error) { setError(error as Error); } finally { setBusy(false); }
  }
  return <form className="stack-form" onSubmit={submit}><ErrorBox error={error} />{!itemId && <label className="field"><span>Связанная вещь</span><select name="item_id" required defaultValue=""><option value="" disabled>Выберите вещь</option>{items.map(i => <option key={i.item_id} value={i.item_id}>{i.name}</option>)}</select></label>}
    <label className="field"><span>Вид документа</span><select name="document_type" defaultValue="receipt">{Object.entries(docTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    <label className="upload-zone"><strong>Выберите документ</strong><small>PDF, JPEG или PNG · до 10 МБ</small><input type="file" name="file" accept=".pdf,.png,.jpg,.jpeg" required /></label>
    <Button disabled={busy} type="submit">{busy ? 'Загружаем…' : 'Сохранить документ'}</Button></form>;
}
