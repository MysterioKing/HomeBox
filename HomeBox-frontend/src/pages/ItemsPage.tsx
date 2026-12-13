import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthProvider';
import { useWorkspace } from '../app/WorkspaceProvider';
import { request } from '../shared/api/client';
import type { Item, List } from '../shared/api/types';
import { useResource } from '../shared/hooks/useResource';
import { Badge, Button, Empty, ErrorBox, Icon, ItemIcon, Modal, PageHeader, Pagination, ResourceState } from '../shared/ui';
import { warrantyLabels } from '../shared/utils/format';

export function ItemsPage({ search = false }: { search?: boolean }) {
  const { token } = useAuth(); const { rooms, categories } = useWorkspace();
  const [params, setParams] = useSearchParams(); const [deleting, setDeleting] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<Error>();
  const limit = 8; const offset = Math.max(0, Number(params.get('offset')) || 0);
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  for (const key of ['q', 'category_id', 'room_id', 'warranty_status']) if (params.get(key)) query.set(key, params.get(key)!);
  const resource = useResource(signal => request<List<Item>>(`/items?${query}`, token, { signal }), token + query.toString());
  function filter(key: string, value: string) { const next = new URLSearchParams(params); value ? next.set(key, value) : next.delete(key); next.delete('offset'); setParams(next); }
  function submitSearch(event: FormEvent<HTMLFormElement>) { event.preventDefault(); filter('q', String(new FormData(event.currentTarget).get('q')).trim()); }
  async function remove() {
    if (!deleting) return; setBusy(true); setError(undefined);
    try { await request(`/items/${deleting.item_id}`, token, { method: 'DELETE' }); setDeleting(null);
      if (resource.data?.items.length === 1 && offset > 0) { const next = new URLSearchParams(params); next.set('offset', String(Math.max(0, offset - limit))); setParams(next); } else resource.reload();
    } catch (error) { setError(error as Error); } finally { setBusy(false); }
  }
  return <><PageHeader title={search ? 'Поиск и фильтрация имущества' : 'Список вещей'} subtitle={search ? 'Найдите нужную вещь по названию, комнате, категории или гарантии' : 'Всё имущество вашей квартиры с возможностью поиска и фильтрации'} action={<Link className="button button--primary" to="/items/new">+ Добавить вещь</Link>} />
    <div className="filters"><form className="search-field" onSubmit={submitSearch}><Icon name="search" /><input key={params.get('q') || ''} name="q" aria-label="Поиск по названию" defaultValue={params.get('q') || ''} placeholder="Поиск по названию вещи…" maxLength={120} /><button className="text-button" type="submit">Найти</button></form>
      <select aria-label="Комната" value={params.get('room_id') || ''} onChange={e => filter('room_id', e.target.value)}><option value="">Комната: Все</option>{rooms.map(r => <option key={r.room_id} value={r.room_id}>{r.name}</option>)}</select>
      <select aria-label="Категория" value={params.get('category_id') || ''} onChange={e => filter('category_id', e.target.value)}><option value="">Категория: Все</option>{categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}</select>
      <select aria-label="Гарантия" value={params.get('warranty_status') || ''} onChange={e => filter('warranty_status', e.target.value)}><option value="">Гарантия: Все</option>{Object.entries(warrantyLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
    </div>
    {Array.from(params).some(([k]) => k !== 'offset') && <div className="filter-summary"><span>Найдено вещей: {resource.data?.total ?? '…'}</span><button className="text-button" onClick={() => setParams({})}>Сбросить фильтры</button></div>}
    {!resource.data ? <ResourceState {...resource} /> : <section className="table-card">{resource.data.items.length ? <table className="items-table"><thead><tr><th aria-label="Предмет" /><th>Название</th><th>Категория</th><th>Комната</th><th>Бренд</th><th>Гарантия</th><th>Действия</th></tr></thead><tbody>{resource.data.items.map(item => <tr key={item.item_id}><td><ItemIcon /></td><td><Link className="item-name" to={`/items/${item.item_id}`}>{item.name}</Link></td><td data-label="Категория">{categories.find(c => c.category_id === item.category_id)?.name}</td><td data-label="Комната">{rooms.find(r => r.room_id === item.room_id)?.name || 'Не указана'}</td><td data-label="Бренд">{item.brand || '—'}</td><td><Badge status={item.warranty_status} /></td><td className="row-actions"><Link className="icon-button" to={`/items/${item.item_id}/edit`} aria-label={`Редактировать ${item.name}`}><Icon name="edit" /></Link><button className="icon-button danger-text" aria-label={`Удалить ${item.name}`} onClick={() => { setDeleting(item); setError(undefined); }}><Icon name="trash" /></button></td></tr>)}</tbody></table> : <Empty title="Вещи не найдены"><p>{params.toString() ? 'Попробуйте изменить или сбросить фильтры.' : 'Создайте первую карточку, чтобы начать свой паспорт квартиры.'}</p><Link to="/items/new" className="button button--primary">Добавить вещь</Link></Empty>}
    <Pagination total={resource.data.total} offset={offset} limit={limit} setOffset={value => { const next = new URLSearchParams(params); next.set('offset', String(value)); setParams(next); }} /></section>}
    {deleting && <Modal title="Удалить вещь?" busy={busy} onClose={() => setDeleting(null)}><p>«{deleting.name}» и связанные документы будут удалены из паспорта. Это действие нельзя отменить.</p><ErrorBox error={error} /><div className="form-actions"><Button variant="secondary" disabled={busy} onClick={() => setDeleting(null)}>Отмена</Button><Button variant="danger" disabled={busy} onClick={remove}>{busy ? 'Удаляем…' : 'Удалить вещь'}</Button></div></Modal>}
  </>;
}
