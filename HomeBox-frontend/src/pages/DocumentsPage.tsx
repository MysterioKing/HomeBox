import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthProvider';
import { allRows, downloadFile, request } from '../shared/api/client';
import type { DocumentRecord, Item, List } from '../shared/api/types';
import { useResource } from '../shared/hooks/useResource';
import { date, docTypes, size } from '../shared/utils/format';
import { Button, Empty, ErrorBox, Icon, Modal, PageHeader, Pagination, ResourceState } from '../shared/ui';
import { UploadForm } from '../features/documents/UploadForm';

export function DocumentsPage() {
  const { token } = useAuth(); const [params, setParams] = useSearchParams();
  const [upload, setUpload] = useState(false); const [deleting, setDeleting] = useState<DocumentRecord | null>(null);
  const [error, setError] = useState<Error>(); const [busy, setBusy] = useState(false); const [downloading, setDownloading] = useState<number>();
  const offset = Math.max(0, Number(params.get('offset')) || 0); const limit = 8;
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  for (const key of ['q', 'document_type']) if (params.get(key)) query.set(key, params.get(key)!);
  const resource = useResource(async signal => {
    const [documents, items] = await Promise.all([request<List<DocumentRecord>>(`/documents?${query}`, token, { signal }), allRows<Item>('/items', token!, signal)]);
    return { documents, items };
  }, token + query.toString());
  function filter(key: string, value: string) { const next = new URLSearchParams(params); value ? next.set(key, value) : next.delete(key); next.delete('offset'); setParams(next); }
  function search(event: FormEvent<HTMLFormElement>) { event.preventDefault(); filter('q', String(new FormData(event.currentTarget).get('q')).trim()); }
  async function download(doc: DocumentRecord) {
    setDownloading(doc.document_id); setError(undefined);
    try { await downloadFile(doc.document_id, doc.file_name, token!); }
    catch (error) { setError(error as Error); } finally { setDownloading(undefined); }
  }
  async function remove() {
    if (!deleting) return; setBusy(true); setError(undefined);
    try { await request(`/documents/${deleting.document_id}`, token, { method: 'DELETE' }); setDeleting(null);
      if (offset > 0 && resource.data?.documents.items.length === 1) { const next = new URLSearchParams(params); next.set('offset', String(Math.max(0, offset - limit))); setParams(next); } else resource.reload();
    } catch (error) { setError(error as Error); } finally { setBusy(false); }
  }
  return <><PageHeader title="Документы" subtitle="Все чеки, гарантийные талоны и руководства в единой базе" action={<Button onClick={() => setUpload(true)}>+ Загрузить документ</Button>} />
    <div className="filters"><form className="search-field" onSubmit={search}><Icon name="search" /><input name="q" aria-label="Поиск документов" key={params.get('q') || ''} defaultValue={params.get('q') || ''} placeholder="Поиск по имени документа…" maxLength={120} /><button className="text-button">Найти</button></form><select aria-label="Вид документа" value={params.get('document_type') || ''} onChange={e => filter('document_type', e.target.value)}><option value="">Тип: Все</option>{Object.entries(docTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>{params.toString() && <button className="text-button" onClick={() => setParams({})}>Сбросить</button>}</div>
    {!deleting && <ErrorBox error={error} />}
    {!resource.data ? <ResourceState {...resource} /> : <section className="table-card">{resource.data.documents.items.length ? <table className="documents-table"><thead><tr><th>Формат</th><th>Название документа</th><th>Связанная вещь</th><th>Тип</th><th>Дата</th><th>Размер</th><th>Действия</th></tr></thead><tbody>{resource.data.documents.items.map(doc => <tr key={doc.document_id}><td><span className="file-label">{doc.mime_type === 'application/pdf' ? 'PDF' : 'IMG'}</span></td><td><button className="text-button document-name" disabled={downloading === doc.document_id} onClick={() => download(doc)}>{doc.file_name}</button></td><td><Link to={`/items/${doc.item_id}`}>{resource.data!.items.find(i => i.item_id === doc.item_id)?.name || 'Вещь'}</Link></td><td>{docTypes[doc.document_type]}</td><td>{date(doc.created_at)}</td><td>{size(doc.size_bytes)}</td><td className="row-actions"><button className="icon-button" disabled={downloading === doc.document_id} aria-label={`Скачать ${doc.file_name}`} onClick={() => download(doc)}><Icon name="download" /></button><button className="icon-button danger-text" aria-label={`Удалить ${doc.file_name}`} onClick={() => { setDeleting(doc); setError(undefined); }}>×</button></td></tr>)}</tbody></table> : <Empty title="Документы не найдены"><p>{params.toString() ? 'Измените условия поиска.' : 'Сохраните первый чек или инструкцию — они будут доступны здесь.'}</p></Empty>}
      <Pagination total={resource.data.documents.total} limit={limit} offset={offset} setOffset={value => { const next = new URLSearchParams(params); next.set('offset', String(value)); setParams(next); }} /></section>}
    {upload && <Modal title="Загрузить документ" onClose={() => setUpload(false)}>{resource.data?.items.length ? <UploadForm items={resource.data.items} onSuccess={() => { setUpload(false); resource.reload(); }} /> : <Empty title="Сначала добавьте вещь"><p>Документ хранится в карточке конкретного предмета.</p><Link className="button button--primary" to="/items/new">Добавить вещь</Link></Empty>}</Modal>}
    {deleting && <Modal title="Удалить документ?" busy={busy} onClose={() => setDeleting(null)}><p>Файл «{deleting.file_name}» будет удалён. Карточка вещи сохранится.</p><ErrorBox error={error} /><div className="form-actions"><Button variant="secondary" disabled={busy} onClick={() => setDeleting(null)}>Отмена</Button><Button variant="danger" disabled={busy} onClick={remove}>Удалить документ</Button></div></Modal>}
  </>;
}
