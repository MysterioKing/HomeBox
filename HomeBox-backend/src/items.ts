import { Router } from 'express';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { z } from 'zod';
import { ownApartment } from './apartment.ts';
import { invalid, nameField, notFound, optionalText, pageFields, pagination, positiveId, urlId } from './http.ts';
import { itemResponse, warrantyDates } from './warranty.ts';
import type { FileStorage } from './storage.ts';

const dateField = z.iso.date().nullable().optional();
const itemForm = z.strictObject({
  name: nameField(120), category_id: positiveId, room_id: positiveId.nullable().optional(),
  brand: optionalText(80), model: optionalText(120), serial_number: optionalText(120),
  purchase_date: dateField, warranty_end_date: dateField,
  purchase_price_kopecks: z.number().int().nonnegative().nullable().optional(), notes: optionalText(2000),
});
type ItemForm = z.infer<typeof itemForm>;
const itemPatch = itemForm.partial().refine(v => Object.keys(v).length > 0, 'Укажи хотя бы одно поле');
const itemFilters = z.strictObject({ ...pageFields, q: z.string().trim().max(120).optional(),
  room_id: urlId.optional(), category_id: urlId.optional(),
  warranty_status: z.enum(['not_set', 'active', 'expiring', 'expired']).optional() });

const itemSelect = `SELECT i.*, (SELECT COUNT(*) FROM documents d WHERE d.item_id = i.item_id) AS document_count FROM items i`;

export function itemRoutes(db: DatabaseSync, storage: FileStorage) {
  const router = Router();
  function ownItem(id: number, apartment: number) {
    const row = db.prepare(`${itemSelect} WHERE i.item_id = ? AND i.apartment_id = ?`).get(id, apartment);
    if (!row) throw notFound('Вещь не найдена');
    return row as typeof row & ItemForm;
  }
  function validateItem(data: ItemForm, apartment: number) {
    if (!db.prepare('SELECT 1 FROM categories WHERE category_id = ?').get(data.category_id)) throw invalid('Категория не найдена');
    if (data.room_id != null && !db.prepare('SELECT 1 FROM rooms WHERE room_id = ? AND apartment_id = ?').get(data.room_id, apartment)) {
      throw invalid('Комната не найдена в твоей квартире');
    }
    if (data.purchase_date && data.warranty_end_date && data.warranty_end_date < data.purchase_date) {
      throw invalid('Гарантия не может закончиться раньше покупки');
    }
  }
  const columns = Object.keys(itemForm.shape) as (keyof ItemForm)[];
  const values = (data: ItemForm) => columns.map(key => data[key] ?? null);

  router.get('/categories', (req, res) => {
    const { limit, offset } = pagination.parse(req.query);
    const items = db.prepare('SELECT * FROM categories ORDER BY category_id LIMIT ? OFFSET ?').all(limit, offset);
    res.json({ items, limit, offset, total: db.prepare('SELECT COUNT(*) AS n FROM categories').get()?.n });
  });

  // FIND_ITEMS: фильтры и параметры всегда ограничены квартирой пользователя.
  router.get('/items', (req, res) => {
    const { apartment_id } = ownApartment(db, res.locals.userId);
    const { limit, offset, q, room_id, category_id, warranty_status } = itemFilters.parse(req.query);
    const dates = warrantyDates();
    const conditions = ['i.apartment_id = ?'];
    const params: SQLInputValue[] = [apartment_id];
    // Текст запроса формируется из наших условий, данные пользователя идут отдельно.
    if (q) { conditions.push('instr(fold(i.name), fold(?)) > 0'); params.push(q); }
    if (room_id) { conditions.push('i.room_id = ?'); params.push(room_id); }
    if (category_id) { conditions.push('i.category_id = ?'); params.push(category_id); }
    if (warranty_status === 'not_set') conditions.push('i.warranty_end_date IS NULL');
    if (warranty_status === 'expired') { conditions.push('i.warranty_end_date < ?'); params.push(dates.today); }
    if (warranty_status === 'expiring') { conditions.push('i.warranty_end_date BETWEEN ? AND ?'); params.push(dates.today, dates.soon); }
    if (warranty_status === 'active') { conditions.push('i.warranty_end_date > ?'); params.push(dates.soon); }
    const where = conditions.join(' AND ');
    const rows = db.prepare(`${itemSelect} WHERE ${where} ORDER BY i.created_at DESC, i.item_id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
    const total = db.prepare(`SELECT COUNT(*) AS n FROM items i WHERE ${where}`).get(...params)?.n;
    res.json({ items: rows.map(row => itemResponse(row, dates)), limit, offset, total });
  });

  // CREATE_ITEM: проверка тела, бизнес-правил и INSERT в SQLite.
  router.post('/items', (req, res) => {
    const { apartment_id } = ownApartment(db, res.locals.userId);
    const data = itemForm.parse(req.body);
    validateItem(data, apartment_id);
    const now = new Date().toISOString();
    const result = db.prepare(`INSERT INTO items (apartment_id, ${columns.join(', ')}, created_at, updated_at)
      VALUES (?, ${columns.map(() => '?').join(', ')}, ?, ?)`).run(apartment_id, ...values(data), now, now);
    const id = Number(result.lastInsertRowid);
    res.location(`/api/v1/items/${id}`).status(201).json(itemResponse(ownItem(id, apartment_id)));
  });
  router.get('/items/:id', (req, res) => {
    const { apartment_id } = ownApartment(db, res.locals.userId);
    res.json(itemResponse(ownItem(urlId.parse(req.params.id), apartment_id)));
  });
  // UPDATE_ITEM: пропущенные поля сохраняются, null очищает необязательное поле.
  router.patch('/items/:id', (req, res) => {
    const { apartment_id } = ownApartment(db, res.locals.userId);
    const id = urlId.parse(req.params.id);
    const data = { ...ownItem(id, apartment_id), ...itemPatch.parse(req.body) };
    validateItem(data, apartment_id);
    db.prepare(`UPDATE items SET ${columns.map(col => `${col} = ?`).join(', ')}, updated_at = ? WHERE item_id = ? AND apartment_id = ?`)
      .run(...values(data), new Date().toISOString(), id, apartment_id);
    res.json(itemResponse(ownItem(id, apartment_id)));
  });
  router.delete('/items/:id', (req, res) => {
    const { apartment_id } = ownApartment(db, res.locals.userId);
    const id = urlId.parse(req.params.id);
    ownItem(id, apartment_id);
    const keys = db.prepare('SELECT storage_key FROM documents WHERE item_id = ?').all(id).map(row => String(row.storage_key));
    const result = db.prepare('DELETE FROM items WHERE item_id = ? AND apartment_id = ?').run(id, apartment_id);
    if (!result.changes) throw notFound('Вещь не найдена');
    storage.removeAfterCommit(keys);
    res.status(204).end();
  });
  return router;
}
