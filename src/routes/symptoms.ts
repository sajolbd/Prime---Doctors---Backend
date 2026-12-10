import { Router } from 'express';
import { isValidObjectId, Types } from 'mongoose';
import { Symptom } from '../models/symptom.js';
import { attachAdmin, requireAdmin } from '../middleware/auth.js';
import { serialize, serializeList } from '../lib/serialize.js';

export const symptomsRouter = Router();

symptomsRouter.use(attachAdmin);

function toObjectId(value: unknown): Types.ObjectId | null {
  return typeof value === 'string' && isValidObjectId(value) ? new Types.ObjectId(value) : null;
}

symptomsRouter.get('/', async (_req, res) => {
  const list = await Symptom.find().lean();
  res.json({ items: serializeList(list) });
});

symptomsRouter.post('/', requireAdmin, async (req, res) => {
  const { keywords_en, keywords_bn, specialityId, emergency, popular } = req.body ?? {};
  const specialityRef = toObjectId(specialityId);
  if (!Array.isArray(keywords_en) || !Array.isArray(keywords_bn) || !specialityRef) {
    return res.status(400).json({ error: 'invalid_body' });
  }
  const created = await Symptom.create({ keywords_en, keywords_bn, specialityId: specialityRef, emergency, popular });
  res.status(201).json(serialize(created));
});

symptomsRouter.put('/:id', requireAdmin, async (req, res) => {
  const { keywords_en, keywords_bn, specialityId, emergency, popular } = req.body ?? {};
  const specialityRef = toObjectId(specialityId);
  if (!Array.isArray(keywords_en) || !Array.isArray(keywords_bn) || !specialityRef) {
    return res.status(400).json({ error: 'invalid_body' });
  }
  const updated = await Symptom.findByIdAndUpdate(
    req.params.id,
    { keywords_en, keywords_bn, specialityId: specialityRef, emergency, popular },
    { new: true, runValidators: true },
  );
  if (!updated) return res.status(404).json({ error: 'not_found' });
  res.json(serialize(updated));
});

symptomsRouter.delete('/:id', requireAdmin, async (req, res) => {
  await Symptom.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});
