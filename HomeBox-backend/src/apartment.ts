import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { conflict, isDuplicate, nameField, notFound, optionalText, pagination, urlId } from './http.ts';

const apartmentForm = z.strictObject({ name: nameField(100), address: optionalText(300) });
const apartmentPatch = apartmentForm.partial().refine(v => Object.keys(v).length > 0, 'Укажи хотя бы одно поле');
const roomForm = z.strictObject({ name: nameField(80) });

export function ownApartment(db: DatabaseSync, userId: number) {
  const row = db.prepare('SELECT apartment_id, name, address, created_at FROM apartments WHERE user_id = ?').get(userId) as
    { apartment_id: number; name: string; address: string | null; created_at: string } | undefined;
  if (!row) throw notFound('Сначала создай квартиру');
  return row;
}

export function apartmentRoutes(db: DatabaseSync) {
  const router = Router();
  const getRoom = (id: number, apartment: number) => db.prepare('SELECT * FROM rooms WHERE room_id = ? AND apartment_id = ?').get(id, apartment);

  router.post('/apartment', (req, res) => {
    const { name, address = null } = apartmentForm.parse(req.body);
    try {
      db.prepare('INSERT INTO apartments (user_id, name, address, created_at) VALUES (?, ?, ?, ?)')
        .run(res.locals.userId, name, address, new Date().toISOString());
    } catch (error) {
      if (isDuplicate(error)) throw conflict('У тебя уже есть квартира');
      throw error;
    }
    res.location('/api/v1/apartment').status(201).json(ownApartment(db, res.locals.userId));
  });
  router.get('/apartment', (_req, res) => { res.json(ownApartment(db, res.locals.userId)); });
  router.patch('/apartment', (req, res) => {
    const current = ownApartment(db, res.locals.userId);
    const patch = apartmentPatch.parse(req.body);
    const updated = { ...current, ...patch };
    db.prepare('UPDATE apartments SET name = ?, address = ? WHERE user_id = ?').run(updated.name, updated.address, res.locals.userId);
    res.json(updated);
  });

  router.get('/rooms', (req, res) => {
    const { apartment_id } = ownApartment(db, res.locals.userId);
    const { limit, offset } = pagination.parse(req.query);
    const items = db.prepare('SELECT * FROM rooms WHERE apartment_id = ? ORDER BY room_id LIMIT ? OFFSET ?').all(apartment_id, limit, offset);
    const total = db.prepare('SELECT COUNT(*) AS n FROM rooms WHERE apartment_id = ?').get(apartment_id)?.n;
    res.json({ items, limit, offset, total });
  });
  router.post('/rooms', (req, res) => {
    const { apartment_id } = ownApartment(db, res.locals.userId);
    const { name } = roomForm.parse(req.body);
    try {
      const result = db.prepare('INSERT INTO rooms (apartment_id, name, created_at) VALUES (?, ?, ?)')
        .run(apartment_id, name, new Date().toISOString());
      res.location('/api/v1/rooms').status(201).json(getRoom(Number(result.lastInsertRowid), apartment_id));
    } catch (error) {
      if (isDuplicate(error)) throw conflict('Комната с таким названием уже существует');
      throw error;
    }
  });
  router.patch('/rooms/:id', (req, res) => {
    const { apartment_id } = ownApartment(db, res.locals.userId);
    const id = urlId.parse(req.params.id);
    const { name } = roomForm.parse(req.body);
    try {
      const result = db.prepare('UPDATE rooms SET name = ? WHERE room_id = ? AND apartment_id = ?').run(name, id, apartment_id);
      if (!result.changes) throw notFound('Комната не найдена');
    } catch (error) {
      if (isDuplicate(error)) throw conflict('Комната с таким названием уже существует');
      throw error;
    }
    res.json(getRoom(id, apartment_id));
  });
  router.delete('/rooms/:id', (req, res) => {
    const { apartment_id } = ownApartment(db, res.locals.userId);
    const id = urlId.parse(req.params.id);
    if (!getRoom(id, apartment_id)) throw notFound('Комната не найдена');
    // Если удаление не получится, отвязка вещей тоже отменится.
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE items SET room_id = NULL, updated_at = ? WHERE room_id = ? AND apartment_id = ?')
        .run(new Date().toISOString(), id, apartment_id);
      db.prepare('DELETE FROM rooms WHERE room_id = ? AND apartment_id = ?').run(id, apartment_id);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    res.status(204).end();
  });
  return router;
}
