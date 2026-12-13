import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { ownApartment } from './apartment.ts';
import { itemResponse, warrantyDates } from './warranty.ts';

export function dashboardRoutes(db: DatabaseSync) {
  const router = Router();
  // DASHBOARD: агрегаты считаются по текущей квартире, не по всей базе.
  router.get('/dashboard', (_req, res) => {
    const { apartment_id } = ownApartment(db, res.locals.userId);
    const dates = warrantyDates();
    const count = (sql: string, ...params: (string | number)[]) => Number(db.prepare(sql).get(...params)?.n ?? 0);
    const recent = db.prepare(`SELECT i.*,
      (SELECT COUNT(*) FROM documents d WHERE d.item_id = i.item_id) AS document_count
      FROM items i WHERE i.apartment_id = ? ORDER BY i.created_at DESC, i.item_id DESC LIMIT 5`).all(apartment_id);
    res.json({ items_count: count('SELECT COUNT(*) AS n FROM items WHERE apartment_id = ?', apartment_id),
      documents_count: count('SELECT COUNT(*) AS n FROM documents d JOIN items i ON i.item_id = d.item_id WHERE i.apartment_id = ?', apartment_id),
      expiring_warranties_count: count('SELECT COUNT(*) AS n FROM items WHERE apartment_id = ? AND warranty_end_date BETWEEN ? AND ?', apartment_id, dates.today, dates.soon),
      as_of_date: dates.today, recent_items: recent.map(row => itemResponse(row, dates)) });
  });
  return router;
}
