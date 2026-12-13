import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthProvider';
import { useWorkspace } from '../app/WorkspaceProvider';
import { allRows, downloadFile, request } from '../shared/api/client';
import type { DocumentRecord, Item } from '../shared/api/types';
import { useResource } from '../shared/hooks/useResource';
import { date, money, size, docTypes } from '../shared/utils/format';
import { Badge, Button, Empty, ErrorBox, Icon, Modal, PageHeader, ResourceState } from '../shared/ui';
import { ItemForm } from '../features/items/ItemForm';
import { UploadForm } from '../features/documents/UploadForm';

export function ItemEditorPage({ edit = false }: { edit?: boolean }) {
  const { id } = useParams(); const { token } = useAuth();
  const resource = useResource(signal => edit ? request<Item>(`/items/${id}`, token, { signal }) : Promise.resolve(null), token + (id || 'new'));
  return <><Link className="back-link" to={edit ? `/items/${id}` : '/items'}><Icon name="arrow-left" />Назад {edit ? 'к карточке' : 'к списку вещей'}</Link><PageHeader title={edit ? 'Редактировать вещь' : 'Добавить новую вещь'} subtitle="Сохраните характеристики предмета, сведения о покупке и документы" />
    {resource.loading || resource.error ? <ResourceState {...resource} /> : <ItemForm key={id || 'new'} item={resource.data || undefined} />}</>;
}
export function ItemPage() {
  const { id } = useParams(); const { token } = useAuth(); const { categories, rooms } = useWorkspace();
  const [upload, setUpload] = useState(false); const [error, setError] = useState<Error>(); const [downloading, setDownloading] = useState<number>();
  const resource = useResource(async signal => {
    const [item, documents] = await Promise.all([request<Item>(`/items/${id}`, token, { signal }), allRows<DocumentRecord>(`/documents?item_id=${id}`, token!, signal)]);
    return { item, documents };
  }, token + String(id));
  async function download(doc: DocumentRecord) {
    setDownloading(doc.document_id); setError(undefined);
    try { await downloadFile(doc.document_id, doc.file_name, token!); }
    catch (error) { setError(error as Error); } finally { setDownloading(undefined); }
  }
  if (!resource.data) return <ResourceState {...resource} />;
  const { item, documents } = resource.data;
  const rows = [ ['Категория', categories.find(c => c.category_id === item.category_id)?.name], ['Комната', rooms.find(r => r.room_id === item.room_id)?.name || 'Не указана'], ['Бренд', item.brand], ['Модель', item.model], ['Серийный номер', item.serial_number], ['Дата покупки', date(item.purchase_date)], ['Стоимость', money(item.purchase_price_kopecks)] ];
  return <><Link className="back-link" to="/items"><Icon name="arrow-left" />Назад к списку вещей</Link><PageHeader title={item.name} subtitle={`${categories.find(c => c.category_id === item.category_id)?.name} / ${rooms.find(r => r.room_id === item.room_id)?.name || 'Без комнаты'}`} />
    <div className="detail-grid"><section className="card"><div className="section-heading"><h2>Технические характеристики</h2><Link className="button button--secondary button--small" to={`/items/${item.item_id}/edit`}>Редактировать</Link></div><dl className="details">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Не указано'}</dd></div>)}</dl><div className="item-note"><strong>Заметка</strong><p>{item.notes || 'Заметок пока нет.'}</p></div></section>
      <div className="detail-side"><section className="card"><h2>Статус гарантии</h2><div className="warranty-panel"><Badge status={item.warranty_status} /><p className="muted">Дата окончания: {date(item.warranty_end_date)}</p></div></section>
      <section className="card"><div className="section-heading"><h2>Связанные документы ({documents.length})</h2><button className="icon-button" aria-label="Прикрепить документ" onClick={() => setUpload(true)}><Icon name="upload" /></button></div><ErrorBox error={error} />{documents.length ? <div className="compact-list">{documents.map(doc => <button className="document-row" key={doc.document_id} disabled={downloading === doc.document_id} onClick={() => download(doc)}><span className="file-label">{doc.mime_type === 'application/pdf' ? 'PDF' : 'IMG'}</span><span><strong>{doc.file_name}</strong><small>{docTypes[doc.document_type]} · {size(doc.size_bytes)}</small></span><Icon name="download" /></button>)}</div> : <Empty title="Нет документов"><p>Прикрепите чек, инструкцию или гарантийный талон.</p><Button onClick={() => setUpload(true)}>Загрузить документ</Button></Empty>}</section></div></div>
    {upload && <Modal title="Прикрепить документ" onClose={() => setUpload(false)}><UploadForm itemId={item.item_id} onSuccess={() => { setUpload(false); resource.reload(); }} /></Modal>}
  </>;
}
