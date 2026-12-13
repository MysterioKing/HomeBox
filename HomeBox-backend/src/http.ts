import type { ErrorRequestHandler } from 'express';
import { z } from 'zod';
import { MulterError } from 'multer';

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const notFound = (message: string) => new HttpError(404, 'not_found', message);
export const conflict = (message: string) => new HttpError(409, 'conflict', message);
export const invalid = (message: string) => new HttpError(400, 'validation_error', message);
export const unauthorized = () => new HttpError(401, 'unauthorized', 'Требуется действующий токен');
export const isDuplicate = (error: unknown) => error instanceof Error &&
  (error as Error & { errcode?: number }).errcode === 2067;

export const positiveId = z.number().int().positive();
const urlInteger = z.string().regex(/^\d+$/).transform(Number);
export const urlId = urlInteger.pipe(positiveId);
export const pageFields = {
  limit: urlInteger.pipe(z.number().int().min(1).max(100)).optional().transform(n => n ?? 20),
  offset: urlInteger.pipe(z.number().int().nonnegative()).optional().transform(n => n ?? 0),
};
export const pagination = z.strictObject(pageFields);
export const nameField = (max: number) => z.string().trim().min(1).max(max);
export const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

export const handleError: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof HttpError) {
    if (error.status === 401) res.set('WWW-Authenticate', 'Bearer');
    res.status(error.status).json({ code: error.code, message: error.message });
  } else if (error instanceof z.ZodError) {
    res.status(400).json({ code: 'validation_error', message: 'Проверь данные запроса',
      details: error.issues.map(issue => ({ field: issue.path.join('.') || 'body', message: issue.message })) });
  } else if (error instanceof MulterError) {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    res.status(tooLarge ? 413 : 400).json({ code: tooLarge ? 'file_too_large' : 'validation_error',
      message: tooLarge ? 'Файл превышает 10 МиБ' : 'Отправь один файл file и одно поле document_type' });
  } else if (error instanceof Error && 'type' in error && error.type === 'entity.parse.failed') {
    res.status(400).json({ code: 'validation_error', message: 'Некорректный JSON' });
  } else if (error instanceof Error && 'type' in error && error.type === 'entity.too.large') {
    res.status(413).json({ code: 'payload_too_large', message: 'Слишком большой запрос' });
  } else {
    console.error('HomeBox: непредвиденная ошибка', error instanceof Error ? error.name : 'unknown');
    res.status(500).json({ code: 'internal_error', message: 'Внутренняя ошибка сервера' });
  }
};
