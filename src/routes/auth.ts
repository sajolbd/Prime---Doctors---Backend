import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/user.js';
import { ResetCode } from '../models/reset-code.js';
import { USER_COOKIE, attachUser, cookieOptions, requireUser, signUserToken } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../lib/async-handler.js';

export const authRouter = Router();

const BD_PHONE_RE = /^01\d{9}$/;
const DEMO_RESET_CODE = '123456';

authRouter.post('/register', asyncHandler(async (req, res) => {
  const phone = String(req.body?.phone ?? '').trim();
  const name = String(req.body?.name ?? '').trim();
  const password = String(req.body?.password ?? '');

  if (!BD_PHONE_RE.test(phone)) return res.status(400).json({ error: 'invalid_phone' });
  if (name.length < 2) return res.status(400).json({ error: 'invalid_name' });
  if (password.length < 6) return res.status(400).json({ error: 'invalid_password' });

  const existing = await User.findOne({ phone }).lean();
  if (existing) return res.status(409).json({ error: 'phone_taken' });

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ phone, name, passwordHash });
  const payload = { sub: String(user._id), phone: user.phone, name: user.name };
  const token = signUserToken(payload);
  res.cookie(USER_COOKIE, token, cookieOptions(60 * 60 * 24 * 30));
  // Token also goes in the body so cookie-blocked browsers can use the
  // Authorization: Bearer header instead.
  res.json({ user: { phone: user.phone, name: user.name }, token });
}));

authRouter.post('/login', asyncHandler(async (req, res) => {
  const phone = String(req.body?.phone ?? '').trim();
  const password = String(req.body?.password ?? '');
  if (!BD_PHONE_RE.test(phone)) return res.status(400).json({ error: 'invalid_phone' });

  const user = await User.findOne({ phone });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }
  const payload = { sub: String(user._id), phone: user.phone, name: user.name };
  const token = signUserToken(payload);
  res.cookie(USER_COOKIE, token, cookieOptions(60 * 60 * 24 * 30));
  // Token also goes in the body so cookie-blocked browsers can use the
  // Authorization: Bearer header instead.
  res.json({ user: { phone: user.phone, name: user.name }, token });
}));

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(USER_COOKIE, { path: '/' });
  res.json({ ok: true });
});

authRouter.get('/me', attachUser, requireUser, (req, res) => {
  res.json({ user: { phone: req.user!.phone, name: req.user!.name } });
});

/** Demo forgot-password: false when no account exists for the number. */
authRouter.post('/forgot', asyncHandler(async (req, res) => {
  const phone = String(req.body?.phone ?? '').trim();
  const user = await User.findOne({ phone }).lean();
  if (!user) return res.json({ exists: false });

  // Demo: a fixed code, stored hashed with an expiry (swap for SMS later).
  const codeHash = await bcrypt.hash(DEMO_RESET_CODE, 10);
  await ResetCode.deleteMany({ phone });
  await ResetCode.create({
    phone,
    codeHash,
    expiresAt: new Date(Date.now() + env.resetCodeTtlMinutes * 60_000),
  });
  res.json({ exists: true });
}));

authRouter.post('/reset', asyncHandler(async (req, res) => {
  const phone = String(req.body?.phone ?? '').trim();
  const code = String(req.body?.code ?? '').trim();
  const newPassword = String(req.body?.newPassword ?? '');
  if (newPassword.length < 6) return res.status(400).json({ error: 'invalid_password' });

  const record = await ResetCode.findOne({ phone }).sort({ expiresAt: -1 }).lean();
  if (!record || record.expiresAt.getTime() < Date.now()) {
    return res.status(400).json({ error: 'invalid_code' });
  }
  const ok = await bcrypt.compare(code, record.codeHash);
  if (!ok) return res.status(400).json({ error: 'invalid_code' });

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await User.updateOne({ phone }, { passwordHash });
  await ResetCode.deleteMany({ phone });
  res.json({ ok: true });
}));
