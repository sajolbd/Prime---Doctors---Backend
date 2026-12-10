import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { Staff } from '../models/staff.js';
import { ADMIN_COOKIE, attachAdmin, cookieOptions, signAdminToken } from '../middleware/auth.js';
import { asyncHandler } from '../lib/async-handler.js';

export const adminAuthRouter = Router();

adminAuthRouter.post('/login', asyncHandler(async (req, res) => {
  const username = String(req.body?.username ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  const staff = await Staff.findOne({ username });
  if (!staff || !staff.active || !(await bcrypt.compare(password, staff.passwordHash))) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }

  const payload = { sub: String(staff._id), username: staff.username, role: staff.role };
  const token = signAdminToken(payload);
  res.cookie(ADMIN_COOKIE, token, cookieOptions(60 * 60 * 24 * 7));
  // The token is also returned in the body so cookie-blocked browsers can
  // authenticate with an Authorization: Bearer header instead.
  res.json({ user: { username: staff.username, role: staff.role }, token });
}));

adminAuthRouter.get('/me', attachAdmin, (req, res) => {
  if (!req.admin) return res.json({ user: null });
  res.json({ user: { username: req.admin.username, role: req.admin.role } });
});

adminAuthRouter.post('/logout', (_req, res) => {
  res.clearCookie(ADMIN_COOKIE, { path: '/' });
  res.json({ ok: true });
});
