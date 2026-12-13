import { Link } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthProvider';
import { useWorkspace } from '../app/WorkspaceProvider';
import { allRows, request } from '../shared/api/client';
import type { Dashboard, Item } from '../shared/api/types';
import { useResource } from '../shared/hooks/useResource';
import { date, money } from '../shared/utils/format';
import { Badge, Empty, Icon, ItemIcon, PageHeader, ResourceState } from '../shared/ui';

export function DashboardPage() {
  const { token, user } = useAuth(); const { rooms, categories } = useWorkspace();
  const resource = useResource(async signal => {
    const [dashboard, items] = await Promise.all([request<Dashboard>('/dashboard', token, { signal }), allRows<Item>('/items', token!, signal)]);
    return { dashboard, items };
  }, token!);
  if (!resource.data) return <ResourceState {...resource} />;
  const { dashboard, items } = resource.data;
  const active = items.filter(i => i.warranty_status === 'active' || i.warranty_status === 'expiring').length;
  const expiring = items.filter(i => i.warranty_status === 'expiring').sort((a, b) => a.warranty_end_date!.localeCompare(b.warranty_end_date!)).slice(0, 3);
  return <><PageHeader title={`Добрый день${user?.display_name ? ', ' + user.display_name.split(' ')[0] : ''} 👋`} subtitle="Вот актуальное состояние паспорта вашей квартиры на сегодня" action={<><Link className="notification" to="/items?warranty_status=expiring" aria-label="Гарантии, которые скоро истекают"><Icon name="bell" /></Link><Link className="button button--primary" to="/items/new">+ Добавить вещь</Link></>} />
    <section className="stats" aria-label="Сводка квартиры">{[
      ['Всего вещей', dashboard.items_count, 'Зарегистрировано в паспорте', 'box'],
      ['Активная гарантия', active, 'Предметов на защите', 'shield-check'],
      ['Стоимость покупок', money(items.reduce((sum, item) => sum + (item.purchase_price_kopecks || 0), 0)), 'По указанным ценам вещей', 'coins'],
    ].map(([label, value, hint, icon], i) => <article className={`stat-card${i === 1 ? ' stat-card--accent' : ''}`} key={label}><div className="stat-card__label">{label}<span><Icon name={String(icon)} /></span></div><strong>{value}</strong><small>{hint}</small></article>)}</section>
    <section className="banner"><span className="banner__icon"><Icon name="volume2" /></span><div><strong>Все документы — под рукой</strong><p>{dashboard.documents_count ? `В паспорте сохранено документов: ${dashboard.documents_count}. Чеки, инструкции и гарантийные талоны в одном месте.` : 'Добавьте чеки и инструкции к вещам, чтобы быстро найти их в нужный момент.'}</p></div><Link to="/documents" className="button button--secondary">Открыть документы</Link></section>
    <div className="dashboard-grid"><section className="card"><div className="section-heading"><h2>Ближайшие окончания гарантии</h2><Link to="/items?warranty_status=expiring">Все →</Link></div>{expiring.length ? <div className="compact-list">{expiring.map(item => <Link className="compact-row" key={item.item_id} to={`/items/${item.item_id}`}><span className="status-icon"><Icon name="shield-alert" /></span><span className="compact-row__text"><strong>{item.name}</strong><small>Комната: {rooms.find(r => r.room_id === item.room_id)?.name || 'Не указана'}</small></span><span className="compact-row__end"><small>{date(item.warranty_end_date)}</small><Badge status={item.warranty_status} /></span></Link>)}</div> : <Empty title="Нет срочных гарантий"><p>Здесь появятся вещи, гарантия которых заканчивается в ближайшие 30 дней.</p></Empty>}</section>
      <section className="card"><div className="section-heading"><h2>Недавно добавленные вещи</h2><Link to="/items">Все вещи →</Link></div>{dashboard.recent_items.length ? <div className="compact-list">{dashboard.recent_items.slice(0, 3).map(item => <Link className="compact-row" key={item.item_id} to={`/items/${item.item_id}`}><ItemIcon /><span className="compact-row__text"><strong>{item.name}</strong><small>{categories.find(c => c.category_id === item.category_id)?.name} · {rooms.find(r => r.room_id === item.room_id)?.name || 'Без комнаты'}</small></span><small>{date(item.created_at)}</small></Link>)}</div> : <Empty title="Ваш паспорт пока пуст"><p>Добавьте первую вещь и сохраните информацию о ней.</p><Link className="button button--primary" to="/items/new">Добавить вещь</Link></Empty>}</section></div>
  </>;
}
