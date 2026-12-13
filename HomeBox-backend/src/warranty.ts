export type WarrantyStatus = 'not_set' | 'expired' | 'expiring' | 'active';

export function warrantyDates(now = new Date()) {
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Moscow', dateStyle: 'short',
  }).format(now);
  const cutoff = new Date(today + 'T00:00:00Z');
  cutoff.setUTCDate(cutoff.getUTCDate() + 30);
  return { today, soon: cutoff.toISOString().slice(0, 10) };
}

export function warrantyStatus(end: string | null, dates = warrantyDates()): WarrantyStatus {
  if (end === null) return 'not_set';
  if (end < dates.today) return 'expired';
  if (end <= dates.soon) return 'expiring';
  return 'active';
}

export function itemResponse(row: Record<string, unknown>, dates = warrantyDates()) {
  return { ...row, warranty_status: warrantyStatus(row.warranty_end_date as string | null, dates) };
}
