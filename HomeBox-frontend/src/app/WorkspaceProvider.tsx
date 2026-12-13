import { createContext, useContext, type ReactNode } from 'react';
import { allRows, ApiError, request } from '../shared/api/client';
import type { Apartment, Category, Room } from '../shared/api/types';
import { useResource } from '../shared/hooks/useResource';
import { useAuth } from '../features/auth/AuthProvider';
import { ResourceState } from '../shared/ui';

type Workspace = { apartment: Apartment | null; rooms: Room[]; categories: Category[]; refresh: () => void };
const Context = createContext<Workspace | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const resource = useResource(async signal => {
    let apartment: Apartment | null;
    try { apartment = await request<Apartment>('/apartment', token, { signal }); }
    catch (error) { if (error instanceof ApiError && error.status === 404) apartment = null; else throw error; }
    const [categories, rooms] = await Promise.all([
      allRows<Category>('/categories', token!, signal), apartment ? allRows<Room>('/rooms', token!, signal) : Promise.resolve([]),
    ]);
    return { apartment, categories, rooms };
  }, token || '');
  if (!resource.data) return <main className="boot-state"><ResourceState {...resource} /></main>;
  return <Context.Provider value={{ ...resource.data, refresh: resource.reload }}>{children}</Context.Provider>;
}
export function useWorkspace() {
  const value = useContext(Context); if (!value) throw new Error('WorkspaceProvider required'); return value;
}
