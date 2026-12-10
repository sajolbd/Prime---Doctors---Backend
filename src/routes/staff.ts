import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { Staff } from '../models/staff.js';
import { attachAdmin, requireAdmin, requireAdminRole } from '../middleware/auth.js';
import { serialize } from '../lib/serialize.js';

export const staffRouter = Router();

staffRouter.use(attachAdmin);

/** Public shape — never exposes password hashes. */
type PublicStaff = { id: string; name: string; role: 'admin' | 'staff'; phone: string; active: boolean; username: string };

function toPublic(doc: unknown): PublicStaff {
  const s = serialize<{ id: string; name: string; role: 'admin' | 'staff'; phone: string; active: boolean; username: string; passwordHash?: string }>(doc as never)!;
  const { passwordHash: _hash, ...rest } = s;
  return rest;
}

staffRouter.get('/', requireAdmin, async (_req, res) => {
  const list = await Staff.find().sort({ createdAt: 1 }).lean();
  res.json({ items: list.map(toPublic) });
});

staffRouter.post('/', requireAdminRole, async (req, res) => {
  const { name, role, phone, active, username, password } = req.body ?? {};
  if (!name || !username || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'invalid_body' });
  }
  const exists = await Staff.findOne({ username: username.toLowerCase() }).lean();
  if (exists) return res.status(409).json({ error: 'username_taken' });

  const passwordHash = await bcrypt.hash(password, 10);
  const created = await Staff.create({
    name,
    role: role === 'admin' ? 'admin' : 'staff',
    phone: phone ?? '',
    active: active !== false,
    username: username.toLowerCase(),
    passwordHash,
  });
  res.status(201).json(toPublic(created));
});

staffRouter.put('/:id', requireAdminRole, async (req, res) => {
  const { name, role, phone, active, password } = req.body ?? {};
  const update: Record<string, unknown> = {
    name,
    role: role === 'admin' ? 'admin' : 'staff',
    phone: phone ?? '',
    active: active !== false,
  };
  if (typeof password === 'string' && password.length > 0) {
    if (password.length < 6) return res.status(400).json({ error: 'invalid_password' });
    update.passwordHash = await bcrypt.hash(password, 10);
  }
  const updated = await Staff.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
  if (!updated) return res.status(404).json({ error: 'not_found' });
  res.json(toPublic(updated));
});

staffRouter.delete('/:id', requireAdminRole, async (req, res) => {
  // The last active admin cannot be removed — keeps the panel reachable.
  const target = await Staff.findById(req.params.id);
  if (!target) return res.status(404).json({ error: 'not_found' });
  if (target.role === 'admin' && target.active) {
    const activeAdmins = await Staff.countDocuments({ role: 'admin', active: true, _id: { $ne: target._id } });
    if (activeAdmins === 0) return res.status(409).json({ error: 'last_admin' });
  }
  await Staff.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});
