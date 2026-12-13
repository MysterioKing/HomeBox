export const money = (value: number | null) => value == null ? 'Не указана' :
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2 }).format(value / 100);
export const date = (value: string | null) => value ? new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow' }).format(new Date(value.length === 10 ? value + 'T12:00:00Z' : value)) : 'Не указана';
export const size = (bytes: number) => bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} КБ` : `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
export const docTypes = { receipt: 'Чек', warranty: 'Гарантия', manual: 'Инструкция', other: 'Другое' };
export const warrantyLabels = { not_set: 'Без гарантии', active: 'Гарантия действует', expiring: 'Истекает скоро', expired: 'Гарантия истекла' };
