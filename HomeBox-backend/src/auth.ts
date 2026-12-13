import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { conflict, isDuplicate, nameField, unauthorized } from './http.ts';

const credentials = z.strictObject({
  email: z.email().max(254).transform(email => email.toLowerCase()),
  password: z.string().min(8).max(128),
});
const displayName = nameField(80).nullable();
const register = credentials.extend({ display_name: displayName.optional() });
const profilePatch = z.strictObject({ display_name: displayName });
const publicFields = 'user_id, email, display_name, created_at';
const tokenOptions = { issuer: 'homebox', audience: 'homebox-client' };
const expiresIn = 3600;

function passwordHash(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export function authRoutes(db: DatabaseSync, secret: string) {
  const router = Router();
  const authLimit = rateLimit({ windowMs: 60_000, limit: 20, legacyHeaders: false,
    message: { code: 'rate_limit', message: 'Слишком много попыток, попробуй через минуту' } });
  const publicUser = (id: number) => db.prepare(`SELECT ${publicFields} FROM users WHERE user_id = ?`).get(id);

  // REGISTER: пароль преобразуется в хеш до записи в базу.
  router.post('/users', authLimit, async (req, res) => {
    const { email, password, display_name = null } = register.parse(req.body);
    const salt = randomBytes(16).toString('hex');
    const hash = await passwordHash(password, salt);
    try {
      const created = db.prepare('INSERT INTO users (email, password_hash, display_name, created_at) VALUES (?, ?, ?, ?)')
        .run(email, `${salt}:${hash.toString('hex')}`, display_name, new Date().toISOString());
      res.location('/api/v1/users/me').status(201).json(publicUser(Number(created.lastInsertRowid)));
    } catch (error) {
      if (isDuplicate(error)) throw conflict('Этот email уже зарегистрирован');
      throw error;
    }
  });

  // LOGIN: проверка пароля и выпуск JWT на один час.
  router.post('/auth/login', authLimit, async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const user = db.prepare('SELECT user_id, password_hash FROM users WHERE email = ?').get(email) as
      { user_id: number; password_hash: string } | undefined;
    const [salt, stored] = (user?.password_hash ?? `${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':');
    const actual = await passwordHash(password, salt);
    const expected = Buffer.from(stored ?? '', 'hex');
    if (!user || expected.length !== actual.length || !timingSafeEqual(actual, expected)) {
      res.set('WWW-Authenticate', 'Bearer');
      res.status(401).json({ code: 'unauthorized', message: 'Неверный email или пароль' });
      return;
    }
    const access_token = jwt.sign({}, secret, { ...tokenOptions, algorithm: 'HS256',
      subject: String(user.user_id), expiresIn });
    res.set('Cache-Control', 'no-store').json({ access_token, token_type: 'Bearer', expires_in: expiresIn });
  });

  // REQUIRE_USER: без проверенного JWT защищённые маршруты недоступны.
  const requireUser: RequestHandler = (req, res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.get('authorization') ?? '')?.[1];
    if (!token) throw unauthorized();
    let id: number;
    try {
      const claims = jwt.verify(token, secret, { ...tokenOptions, algorithms: ['HS256'] });
      if (typeof claims === 'string' || typeof claims.exp !== 'number' || !/^\d+$/.test(claims.sub ?? '')) throw unauthorized();
      id = Number(claims.sub);
    } catch { throw unauthorized(); }
    if (!Number.isSafeInteger(id) || id < 1 || !publicUser(id)) throw unauthorized();
    res.locals.userId = id;
    next();
  };

  router.get('/users/me', requireUser, (_req, res) => {
    res.json(publicUser(res.locals.userId));
  });
  router.patch('/users/me', requireUser, (req, res) => {
    const { display_name } = profilePatch.parse(req.body);
    db.prepare('UPDATE users SET display_name = ? WHERE user_id = ?').run(display_name, res.locals.userId);
    res.json(publicUser(res.locals.userId));
  });
  return { router, requireUser };
}
