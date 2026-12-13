import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { useWorkspace } from '../../app/WorkspaceProvider';
import { request } from '../../shared/api/client';
import type { Item } from '../../shared/api/types';
import { Button, ErrorBox } from '../../shared/ui';

export function ItemForm({ item }: { item?: Item }) {
  const { token } = useAuth(); const { categories, rooms } = useWorkspace(); const navigate = useNavigate();
  const [error, setError] = useState<Error>(); const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState<number>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); setError(undefined);
    const price = String(form.get('price')).replace(',', '.');
    if (price && (!/^\d+(\.\d{1,2})?$/.test(price) || !Number.isSafeInteger(Math.round(Number(price) * 100)))) { setError(new Error('Введите неотрицательную цену в рублях, не более двух знаков после запятой.')); return; }
    if (form.get('purchase_date') && form.get('warranty_end_date') && String(form.get('warranty_end_date')) < String(form.get('purchase_date'))) { setError(new Error('Гарантия не может закончиться раньше покупки.')); return; }
    const file = form.get('file') as File | null;
    if (file?.size && file.size > 10 * 1024 * 1024) { setError(new Error('Размер документа не должен превышать 10 МБ.')); return; }
    const payload = { name: String(form.get('name')).trim(), category_id: Number(form.get('category_id')),
      room_id: form.get('room_id') ? Number(form.get('room_id')) : null,
      purchase_price_kopecks: price ? Math.round(Number(price) * 100) : null,
      ...Object.fromEntries(['brand', 'model', 'serial_number', 'purchase_date', 'warranty_end_date', 'notes'].map(k => [k, form.get(k) || null])) };
    setBusy(true);
    try {
      // Если карточка уже создана, повтор после ошибки загрузки меняет её, а не создаёт дубликат.
      const id = item?.item_id || savedId;
      const result = await request<Item>(id ? `/items/${id}` : '/items', token, { method: id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
      setSavedId(result.item_id);
      if (file?.size) {
        const body = new FormData(); body.set('file', file); body.set('document_type', 'receipt');
        try { await request(`/items/${result.item_id}/documents`, token, { method: 'POST', body }); }
        catch (error) { setError(new Error(`Вещь сохранена, но документ не загружен. ${(error as Error).message} Можно повторить сохранение или открыть карточку.`)); setBusy(false); return; }
      }
      navigate(`/items/${result.item_id}`, { replace: true });
    } catch (error) { setError(error as Error); } finally { setBusy(false); }
  }
  return <form className="card item-form" onSubmit={submit}><ErrorBox error={error} />{savedId && error && <Link to={`/items/${savedId}`}>Открыть сохранённую карточку →</Link>}
    <div className="form-grid"><label className="field"><span>Название вещи *</span><input name="name" required maxLength={120} defaultValue={item?.name} placeholder="Робот-пылесос Xiaomi S10" /></label>
      <label className="field"><span>Категория *</span><select name="category_id" required defaultValue={item?.category_id || ''}><option value="" disabled>Выберите категорию</option>{categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}</select></label>
      <label className="field"><span>Комната</span><select name="room_id" defaultValue={item?.room_id || ''}><option value="">Без комнаты</option>{rooms.map(r => <option key={r.room_id} value={r.room_id}>{r.name}</option>)}</select></label>
      <label className="field"><span>Бренд</span><input name="brand" maxLength={80} defaultValue={item?.brand || ''} placeholder="Xiaomi" /></label>
      <label className="field"><span>Модель</span><input name="model" maxLength={120} defaultValue={item?.model || ''} placeholder="S10 Plus" /></label>
      <label className="field"><span>Серийный номер</span><input name="serial_number" maxLength={120} defaultValue={item?.serial_number || ''} placeholder="SN-88402129-X" /></label>
      <label className="field"><span>Дата покупки</span><input name="purchase_date" type="date" defaultValue={item?.purchase_date || ''} /></label>
      <label className="field"><span>Конец гарантии</span><input name="warranty_end_date" type="date" defaultValue={item?.warranty_end_date || ''} /></label>
      <label className="field"><span>Стоимость в рублях</span><input name="price" inputMode="decimal" defaultValue={item?.purchase_price_kopecks == null ? '' : item.purchase_price_kopecks / 100} placeholder="24 990" /></label>
    </div><div className="form-grid form-grid--two"><label className="field"><span>Заметка</span><textarea name="notes" rows={4} maxLength={2000} defaultValue={item?.notes || ''} placeholder="Где купили, особенности обслуживания, важные детали…" /></label>
      <label className="field"><span>Добавить чек · необязательно</span><span className="upload-zone"><strong>Прикрепить документ</strong><small>PDF, PNG или JPG · до 10 МБ</small><input name="file" type="file" accept=".pdf,.png,.jpg,.jpeg" /></span></label></div>
    {!rooms.length && <p className="muted">Комнаты можно добавить в разделе <Link to="/profile">«Профиль и квартира»</Link>.</p>}
    <div className="form-actions"><Link className="button button--secondary" to={item ? `/items/${item.item_id}` : '/items'}>Отменить</Link><Button disabled={busy}>{busy ? 'Сохраняем…' : item || savedId ? 'Сохранить изменения' : 'Сохранить вещь в паспорт'}</Button></div>
  </form>;
}
