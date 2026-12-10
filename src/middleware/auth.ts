import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Staff, type AdminRole } from '../models/staff.js';

export const USER_COOKIE = 'pd_token';
export const ADMIN_COOKIE = 'pd_admin_token';

export interface UserTokenPayload {
  sub: string;
  phone: string;
  name: string;
}

export interface AdminTokenPayload {
  sub: string;
  username: string;
  role: AdminRole;
}

export function signUserToken(payload: UserTokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: '30d' });
}

export function signAdminToken(payload: AdminTokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: '7d' });
}

export function cookieOptions(maxAgeSeconds: number) {
  // On Vercel the website and API live on different domains, so the auth
  // cookie must be SameSite=None+Secure to survive the cross-site request.
  const onVercel = process.env.VERCEL === '1';
  return {
    httpOnly: true,
    sameSite: (onVercel ? 'none' : 'lax') as 'none' | 'lax',
    secure: onVercel || process.env.NODE_ENV === 'production',
    maxAge: maxAgeSeconds * 1000,
  };
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: UserTokenPayload;
      admin?: AdminTokenPayload;
      staffDoc?: { role: AdminRole; active: boolean };
    }
  }
}

function readToken(req: Request, cookieName: string): string | null {
  const fromCookie = req.cookies?.[cookieName];
  if (fromCookie) return fromCookie;
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return null;
}

/** Optional: attaches the patient user when a valid token is present. */
export function attachUser(req: Request, _res: Response, next: NextFunction): void {
  const token = readToken(req, USER_COOKIE);
  if (token) {
    try {
      req.user = jwt.verify(token, env.jwtSecret) as UserTokenPayload;
    } catch {
      // invalid/expired token — treat as anonymous
    }
  }
  next();
}

/** Optional: attaches the admin/staff identity when a valid token is present. */
export async function attachAdmin(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = readToken(req, ADMIN_COOKIE);
  if (token) {
    try {
      const payload = jwt.verify(token, env.jwtSecret) as AdminTokenPayload;
      const staff = await Staff.findById(payload.sub).lean();
      if (staff && staff.active) {
        req.admin = payload;
        req.staffDoc = { role: staff.role, active: staff.active };
      }
    } catch {
      // invalid/expired token — treat as anonymous
    }
  }
  next();
}

export function requireUser(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.admin) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  next();
}

/** Admin-only actions (staff management, commissions, reports). */
export function requireAdminRole(req: Request, res: Response, next: NextFunction): void {
  if (!req.admin) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  if (req.admin.role !== 'admin') {
    res.status(403).json({ error: 'forbidden' });
    return;
  }
  next();
}
