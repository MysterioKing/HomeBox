import type { List } from './types';

export class ApiError extends Error {
  constructor(public status: number, message: string, public fields: { field: string; message: string }[] = []) { super(message); }
}
export async function request<T>(path: string, token: string | null, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, { ...options, headers,
      signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000) });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(0, 'Не удалось связаться с сервером. Проверьте подключение и повторите попытку.');
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && token) window.dispatchEvent(new Event('homebox:unauthorized'));
    const message = response.status === 429 ? 'Слишком много попыток. Повторите через минуту.' : data.message || `Ошибка запроса (${response.status})`;
    throw new ApiError(response.status, message, data.details || []);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
export async function allRows<T>(path: string, token: string, signal?: AbortSignal): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 100) {
    const page = await request<List<T>>(`${path}${path.includes('?') ? '&' : '?'}limit=100&offset=${offset}`, token, { signal });
    rows.push(...page.items);
    if (rows.length >= page.total || page.items.length === 0) return rows;
  }
}
export async function downloadFile(id: number, name: string, token: string) {
  let response: Response;
  try { response = await fetch(`/api/v1/documents/${id}/content`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) }); }
  catch { throw new ApiError(0, 'Не удалось скачать документ. Повторите попытку.'); }
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('homebox:unauthorized'));
    throw new ApiError(response.status, 'Документ недоступен. Обновите список.');
  }
  const url = URL.createObjectURL(await response.blob());
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
