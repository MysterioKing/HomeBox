import { Router } from 'express';
import multer from 'multer';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { z } from 'zod';
import { ownApartment } from './apartment.ts';
import { invalid, notFound, pageFields, urlId } from './http.ts';
import { checkDocumentFile, FileStorage, MAX_FILE_BYTES } from './storage.ts';
import type { Document } from './models.ts';

const documentType = z.enum(['receipt', 'warranty', 'manual', 'other']);
const uploadFields = z.strictObject({ document_type: documentType });
const filters = z.strictObject({ ...pageFields, q: z.string().trim().max(120).optional(),
  item_id: urlId.optional(), document_type: documentType.optional() });
const publicDocument = ({ storage_key: _key, ...rest }: Document) => rest;

export function documentRoutes(db: DatabaseSync, storage: FileStorage) {
  const router = Router();
  const upload = multer({ storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 1, parts: 3, fieldSize: 100 } });

  function ownDocument(id: number, userId: number) {
    const row = db.prepare(`SELECT d.* FROM documents d
      JOIN items i ON i.item_id = d.item_id JOIN apartments a ON a.apartment_id = i.apartment_id
      WHERE d.document_id = ? AND a.user_id = ?`).get(id, userId) as unknown as Document | undefined;
    if (!row) throw notFound('Документ не найден');
    return row;
  }

  // FIND_DOCUMENTS: поиск только среди документов своей квартиры.
  router.get('/documents', (req, res) => {
    const { apartment_id } = ownApartment(db, res.locals.userId);
    const { limit, offset, q, item_id, document_type } = filters.parse(req.query);
    const conditions = ['i.apartment_id = ?'];
    const params: SQLInputValue[] = [apartment_id];
    if (q) { conditions.push('instr(fold(d.file_name), fold(?)) > 0'); params.push(q); }
    if (item_id) { conditions.push('d.item_id = ?'); params.push(item_id); }
    if (document_type) { conditions.push('d.document_type = ?'); params.push(document_type); }
    const from = `FROM documents d JOIN items i ON i.item_id = d.item_id WHERE ${conditions.join(' AND ')}`;
    const rows = db.prepare(`SELECT d.* ${from} ORDER BY d.created_at DESC, d.document_id DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset) as unknown as Document[];
    res.json({ items: rows.map(publicDocument), limit, offset,
      total: db.prepare(`SELECT COUNT(*) AS n ${from}`).get(...params)?.n });
  });

  // UPLOAD_DOCUMENT: сначала проверка владельца, затем приём файла.
  router.post('/items/:id/documents', (req, res, next) => {
    const id = urlId.parse(req.params.id);
    const { apartment_id } = ownApartment(db, res.locals.userId);
    if (!db.prepare('SELECT 1 FROM items WHERE item_id = ? AND apartment_id = ?').get(id, apartment_id)) {
      throw notFound('Вещь не найдена');
    }
    res.locals.itemId = id;
    next();
  }, upload.single('file'), (req, res) => {
    const { document_type } = uploadFields.parse(req.body);
    if (!req.file) throw invalid('Прикрепи один файл в поле file');
    const mime = checkDocumentFile(req.file);
    // Multipart-клиенты часто отправляют UTF-8 имя без charset, Multer читает его как latin1.
    let originalName = req.file.originalname;
    try { originalName = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(originalName, 'latin1')); }
    catch { /* Имя уже было передано в другой кодировке: сохраняем исходное. */ }
    const fileName = originalName.split(/[\\/]/).pop()?.replace(/[\x00-\x1f\x7f]/g, '').slice(0, 255) || 'document';
    const storageKey = storage.save(req.file.buffer);
    let id: number;
    try {
      const result = db.prepare(`INSERT INTO documents
        (item_id, document_type, file_name, storage_key, mime_type, size_bytes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`).run(res.locals.itemId, document_type, fileName,
          storageKey, mime, req.file.size, new Date().toISOString());
      id = Number(result.lastInsertRowid);
    } catch (error) {
      storage.removeAfterCommit([storageKey]);
      throw error;
    }
    res.location(`/api/v1/documents/${id}/content`).status(201)
      .json(publicDocument(ownDocument(id, res.locals.userId)));
  });

  // DOWNLOAD_DOCUMENT: защищённая выдача файла, приватный каталог не публикуется.
  router.get('/documents/:id/content', (req, res) => {
    const doc = ownDocument(urlId.parse(req.params.id), res.locals.userId);
    if (!storage.exists(doc.storage_key)) throw notFound('Файл документа не найден');
    res.set('X-Content-Type-Options', 'nosniff').set('Cache-Control', 'private, no-store').type(doc.mime_type);
    res.download(storage.path(doc.storage_key), doc.file_name);
  });

  router.delete('/documents/:id', (req, res) => {
    const doc = ownDocument(urlId.parse(req.params.id), res.locals.userId);
    db.prepare('DELETE FROM documents WHERE document_id = ?').run(doc.document_id);
    storage.removeAfterCommit([doc.storage_key]);
    res.status(204).end();
  });
  return router;
}
