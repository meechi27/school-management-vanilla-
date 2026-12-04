import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { z } from 'zod';

import { createSchoolData } from './data/schoolData.js';
import { handleAction } from './actions.js';
import {
  findActorByEmail,
  findActorById,
  initDb,
  isDbConfigured,
  listAccounts,
  loadSchoolData,
  saveSchoolData,
} from './db.js';

const DEMO_PASSWORD_HASH = '$2b$12$hAMvkH4mVG9e7Jr0hjcwWuy56zQs48n8vIrT/R6QomFrF3EnnhyCu';

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});

const actionSchema = z.object({
  type: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
});

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const revokedTokens = new Set();

function signToken(actorId, secret) {
  const payload = Buffer.from(
    JSON.stringify({ actorId, exp: Date.now() + SESSION_TTL_MS }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token, secret) {
  if (!token || revokedTokens.has(token)) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.exp > Date.now() ? data.actorId : null;
  } catch {
    return null;
  }
}

function getToken(req) {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim();
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|;\s*)sid=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function sendError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function publicUser(actor) {
  return {
    id: actor.id,
    actorId: actor.id,
    role: actor.role,
    name: actor.name,
    title: actor.title,
    email: actor.email,
  };
}

function requireLogin(req, res, next) {
  if (!req.actorId) {
    return sendError(res, 401, 'LOGIN_REQUIRED', 'Please log in to continue.');
  }
  return next();
}

export function createApp(sessionSecret = process.env.SESSION_SECRET) {
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error('Set SESSION_SECRET to a value with at least 32 characters.');
  }

  const app = express();
  const schoolData = createSchoolData();
  const isProduction = process.env.NODE_ENV === 'production';

  // 1. Security, CORS, JSON parsing, and stateless signed sessions
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  }));
  app.use(express.json({ limit: '100kb' }));
  app.use((req, res, next) => {
    req.token = getToken(req);
    req.actorId = verifyToken(req.token, sessionSecret);
    next();
  });

  const loginLimiter = rateLimit({
    windowMs: 30 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) =>
      sendError(
        res,
        429,
        'TOO_MANY_LOGIN_ATTEMPTS',
        'Too many failed login attempts. Please wait 30 seconds before trying again.',
      ),
  });

  // 2. Authentication routes
  app.get('/api/accounts', async (req, res, next) => {
    try {
      let accounts;
      if (isDbConfigured()) {
        await initDb();
        accounts = await listAccounts();
      } else {
        accounts = schoolData.actors.map(({ id, role, email }) => ({ id, role, email }));
      }
      return res.json({ accounts });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/auth/session', async (req, res, next) => {
    try {
      if (!req.actorId) return res.json({ user: null });
      let actor;
      if (isDbConfigured()) {
        await initDb();
        actor = await findActorById(req.actorId);
      } else {
        actor = schoolData.actors.find((item) => item.id === req.actorId);
      }
      return res.json({ user: actor ? publicUser(actor) : null });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/auth/login', loginLimiter, async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendError(res, 400, 'INVALID_LOGIN', 'Enter a valid email address and password.');
      }

      const email = parsed.data.email.trim().toLowerCase();
      let actor;
      let passwordHash = DEMO_PASSWORD_HASH;

      if (isDbConfigured()) {
        await initDb();
        actor = await findActorByEmail(email);
        if (actor) passwordHash = actor.password_hash;
      } else {
        actor = schoolData.actors.find((item) => item.email.toLowerCase() === email);
      }

      const passwordMatches = await bcrypt.compare(parsed.data.password, passwordHash);

      if (!actor || !passwordMatches) {
        return sendError(res, 401, 'LOGIN_FAILED', 'Email or password is incorrect.');
      }

      const token = signToken(actor.id, sessionSecret);
      res.cookie('sid', token, {
        httpOnly: true,
        sameSite: isProduction ? 'none' : 'lax',
        secure: isProduction,
        maxAge: SESSION_TTL_MS,
      });

      return res.json({ user: publicUser(actor), token });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    if (req.token) revokedTokens.add(req.token);
    res.clearCookie('sid', {
      httpOnly: true,
      sameSite: isProduction ? 'none' : 'lax',
      secure: isProduction,
    });
    return res.json({ message: 'You are logged out.' });
  });

  // 3. School data and actions
  app.get('/api/school-data', requireLogin, async (req, res, next) => {
    try {
      if (isDbConfigured()) {
        await initDb();
        return res.json({ data: await loadSchoolData() });
      }
      return res.json({ data: schoolData });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/actions', requireLogin, async (req, res, next) => {
    try {
      if (!actionSchema.safeParse(req.body).success) {
        return sendError(res, 400, 'INVALID_ACTION', 'Send an action with a type and an object payload.');
      }

      const useDb = isDbConfigured();
      let currentData = schoolData;
      if (useDb) {
        await initDb();
        currentData = await loadSchoolData();
      }

      const result = handleAction(req.body.type, req.body.payload, currentData, useDb);

      if (result.error) {
        return sendError(res, 422, 'ACTION_FAILED', result.error);
      }

      if (useDb) {
        await saveSchoolData(result.data);
      }

      return res.json({ data: result.data, message: result.message });
    } catch (error) {
      return next(error);
    }
  });

  // 4. Fallback 404 and error handler
  app.use((req, res) => {
    return sendError(res, 404, 'NOT_FOUND', 'This API route does not exist.');
  });

  app.use((error, req, res, next) => {
    if (error.type === 'entity.parse.failed') {
      return sendError(res, 400, 'INVALID_JSON', 'Send a valid JSON request body.');
    }
    if (error.type === 'entity.too.large') {
      return sendError(res, 413, 'REQUEST_TOO_LARGE', 'The request body is too large.');
    }
    console.error(error);
    return sendError(res, 500, 'SERVER_ERROR', 'The server could not complete the request.');
  });

  return app;
}
