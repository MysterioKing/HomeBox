import { useEffect, useRef, type ReactNode, type ButtonHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import type { WarrantyStatus } from '../api/types';
import { warrantyLabels } from '../utils/format';
import { ApiError } from '../api/client';

export function Icon({ name }: { name: string }) { return <img className="icon" src={`/assets/${name}.svg`} alt="" aria-hidden="true" />; }
export function Brand() { return <Link className="brand" to="/"><span className="brand__mark">H</span><span>HomeBox</span></Link>; }
export function Button({ children, className = '', variant = 'primary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' }) {
  return <button className={`button button--${variant} ${className}`} {...props}>{children}</button>;
}
export function ErrorBox({ error }: { error?: Error | string | null }) {
  if (!error) return null;
  const names: Record<string, string> = { name: 'Название', category_id: 'Категория', room_id: 'Комната', purchase_date: 'Дата покупки', warranty_end_date: 'Конец гарантии', purchase_price_kopecks: 'Стоимость', email: 'Email', password: 'Пароль', notes: 'Заметка', display_name: 'Имя' };
  return <div className="notice notice--error" role="alert"><strong>{typeof error === 'string' ? error : error.message}</strong>
    {error instanceof ApiError && error.fields.length > 0 && <p>Проверьте поля: {error.fields.map(f => names[f.field] || f.field).join(', ')}.</p>}</div>;
}
export function ResourceState({ loading, error, reload }: { loading: boolean; error?: Error; reload: () => void }) {
  if (loading) return <div className="loading" role="status"><span className="spinner" />Загружаем паспорт…</div>;
  return <div className="state"><ErrorBox error={error} /><Button variant="secondary" onClick={reload}>Повторить</Button></div>;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><span className="empty__icon"><Icon name="box" /></span><h2>{title}</h2>{children}</div>;
}
export function Badge({ status }: { status: WarrantyStatus }) { return <span className={`badge badge--${status}`}>{warrantyLabels[status]}</span>; }
export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <header className="page-header"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div><div className="page-header__actions">{action}</div></header>;
}
export function Pagination({ total, offset, limit, setOffset }: { total: number; offset: number; limit: number; setOffset: (offset: number) => void }) {
  return <footer className="pagination"><span>Показано {total ? offset + 1 : 0}–{Math.min(offset + limit, total)} из {total}</span><div>
    <Button variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>Назад</Button>
    <span className="pagination__current">{Math.floor(offset / limit) + 1}</span>
    <Button variant="secondary" disabled={offset + limit >= total} onClick={() => setOffset(offset + limit)}>Вперёд</Button></div></footer>;
}
export function Modal({ title, children, onClose, busy = false }: { title: string; children: ReactNode; onClose: () => void; busy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current!; dialog.showModal(); return () => dialog.close(); }, []);
  return <dialog className="modal" ref={ref} aria-label={title} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className="modal__header"><h2>{title}</h2><button className="icon-button" disabled={busy} onClick={onClose} aria-label="Закрыть окно">×</button></div>{children}</dialog>;
}
export function ItemIcon() { return <span className="item-icon"><Icon name="box" /></span>; }
