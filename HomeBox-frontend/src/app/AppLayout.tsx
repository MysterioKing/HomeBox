import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthProvider';
import { useWorkspace } from './WorkspaceProvider';
import { Brand, Icon } from '../shared/ui';
import { SetupPage } from '../pages/SetupPage';

const navigation = [ ['/', 'layout-dashboard', 'Панель управления'], ['/items', 'list', 'Список вещей'], ['/documents', 'file', 'Документы и чеки'], ['/search', 'search', 'Поиск и фильтры'], ['/profile', 'settings', 'Профиль и квартира'] ];
export function AppLayout() {
  const { pathname } = useLocation();
  const { user, logout } = useAuth(); const { apartment } = useWorkspace();
  const initials = (user?.display_name || user?.email || 'H').split(/\s+/).map(s => s[0]).slice(0, 2).join('').toUpperCase();
  return <div className="app-layout"><a className="skip-link" href="#main">К содержимому</a><aside className="sidebar"><Brand /><nav aria-label="Основная навигация">{navigation.map(([to, icon, label]) => <NavLink to={to} end={to === '/'} key={to} className={({ isActive }) => `sidebar__link${isActive ? ' is-active' : ''}`}><Icon name={icon} /><span>{label}</span></NavLink>)}</nav>
    <footer className="sidebar__footer"><Link className="profile-short" to="/profile"><span className="avatar">{initials}</span><span><strong>{user?.display_name || 'Мой профиль'}</strong><small>{apartment ? `ID квартиры: #${apartment.apartment_id}` : 'Новая квартира'}</small></span></Link><button className="icon-button" onClick={logout} aria-label="Выйти из аккаунта"><Icon name="log-out" /></button></footer></aside>
    <div className="mobile-header"><Brand /><Link to="/documents" aria-label="Документы и чеки"><Icon name="file" /></Link><button className="icon-button" onClick={logout} aria-label="Выйти из аккаунта"><Icon name="log-out" /></button></div>
    <main className="workspace" id="main">{apartment ? <Outlet /> : <SetupPage />}</main>
    <nav className="bottom-nav" aria-label="Мобильная навигация"><NavLink to="/" end><Icon name={pathname === '/' ? 'nav-dashboard-active' : 'nav-dashboard'} /><span>Панель</span></NavLink><NavLink to="/items" end><Icon name={pathname === '/items' ? 'nav-items-active' : 'nav-items'} /><span>Вещи</span></NavLink><NavLink to="/items/new"><Icon name="nav-add" /><span>Добавить</span></NavLink><NavLink to="/profile"><Icon name="nav-profile" /><span>Профиль</span></NavLink></nav>
  </div>;
}
