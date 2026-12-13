import { Component, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '../features/auth/AuthProvider';
import { WorkspaceProvider } from './WorkspaceProvider';
import { AppLayout } from './AppLayout';
import { AuthPage } from '../pages/AuthPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ItemsPage } from '../pages/ItemsPage';
import { ItemEditorPage, ItemPage } from '../pages/ItemPage';
import { DocumentsPage } from '../pages/DocumentsPage';
import { ProfilePage } from '../pages/ProfilePage';
import { Button, ErrorBox } from '../shared/ui';

function ProtectedRoute() {
  const auth = useAuth();
  if (auth.loading) return <main className="boot-state"><p role="status">Открываем HomeBox…</p></main>;
  if (auth.error && auth.token && !auth.user) return <main className="boot-state"><ErrorBox error={auth.error} /><Button onClick={() => window.location.reload()}>Повторить</Button><Button variant="secondary" onClick={auth.logout}>Вернуться ко входу</Button></main>;
  return auth.user ? <Outlet /> : <Navigate to="/login" replace />;
}
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('HomeBox: ошибка отображения', error.name, info.componentStack); }
  render() { return this.state.failed ? <main className="boot-state"><h1>Не удалось открыть страницу</h1><p>Обновите HomeBox, чтобы продолжить работу.</p><Button onClick={() => window.location.reload()}>Обновить страницу</Button></main> : this.props.children; }
}
export function App() {
  return <ErrorBoundary><BrowserRouter><AuthProvider><Routes>
    <Route path="login" element={<AuthPage />} /><Route path="register" element={<AuthPage key="register" register />} />
    <Route element={<ProtectedRoute />}><Route element={<WorkspaceProvider><AppLayout /></WorkspaceProvider>}>
      <Route index element={<DashboardPage />} /><Route path="items" element={<ItemsPage />} /><Route path="search" element={<ItemsPage search />} />
      <Route path="items/new" element={<ItemEditorPage />} /><Route path="items/:id" element={<ItemPage />} /><Route path="items/:id/edit" element={<ItemEditorPage edit />} />
      <Route path="documents" element={<DocumentsPage />} /><Route path="profile" element={<ProfilePage />} />
      <Route path="*" element={<section className="empty"><h1>Страница не найдена</h1><Link to="/">На главную</Link></section>} />
    </Route></Route>
  </Routes></AuthProvider></BrowserRouter></ErrorBoundary>;
}
