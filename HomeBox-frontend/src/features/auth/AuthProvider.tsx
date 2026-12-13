import { createContext, useCallback, useContext, useEffect, useReducer, type ReactNode } from 'react';
import { request } from '../../shared/api/client';
import type { User } from '../../shared/api/types';

type State = { token: string | null; user: User | null; loading: boolean; error: string | null };
type Action = { type: 'ready'; token: string; user: User } | { type: 'logout' } | { type: 'error'; message: string };
function reducer(state: State, action: Action): State {
  if (action.type === 'ready') return { token: action.token, user: action.user, loading: false, error: null };
  if (action.type === 'error') return { ...state, loading: false, error: action.message };
  return { token: null, user: null, loading: false, error: null };
}
const Context = createContext<(State & {
  login: (email: string, password: string, remember: boolean) => Promise<void>;
  logout: () => void; refreshUser: () => Promise<void>;
}) | null>(null);
const stored = () => sessionStorage.getItem('homebox.token') || localStorage.getItem('homebox.token');
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({ token: stored(), user: null, loading: !!stored(), error: null }));
  const logout = useCallback(() => {
    localStorage.removeItem('homebox.token'); sessionStorage.removeItem('homebox.token'); dispatch({ type: 'logout' });
  }, []);
  useEffect(() => {
    window.addEventListener('homebox:unauthorized', logout);
    return () => window.removeEventListener('homebox:unauthorized', logout);
  }, [logout]);
  useEffect(() => {
    if (!state.token || state.user) return;
    const controller = new AbortController();
    request<User>('/users/me', state.token, { signal: controller.signal })
      .then(user => dispatch({ type: 'ready', token: state.token!, user }))
      .catch(error => { if (!controller.signal.aborted) dispatch({ type: 'error', message: error.message }); });
    return () => controller.abort();
  }, [state.token, state.user]);
  async function login(email: string, password: string, remember: boolean) {
    const result = await request<{ access_token: string }>('/auth/login', null, { method: 'POST', body: JSON.stringify({ email, password }) });
    const user = await request<User>('/users/me', result.access_token);
    localStorage.removeItem('homebox.token'); sessionStorage.removeItem('homebox.token');
    (remember ? localStorage : sessionStorage).setItem('homebox.token', result.access_token);
    dispatch({ type: 'ready', token: result.access_token, user });
  }
  async function refreshUser() {
    if (state.token) dispatch({ type: 'ready', token: state.token, user: await request<User>('/users/me', state.token) });
  }
  return <Context.Provider value={{ ...state, login, logout, refreshUser }}>{children}</Context.Provider>;
}
export function useAuth() {
  const value = useContext(Context); if (!value) throw new Error('AuthProvider required'); return value;
}
