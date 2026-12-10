import { Router } from 'express';
import { Speciality } from '../models/speciality.js';
import { Symptom } from '../models/symptom.js';
import { Doctor } from '../models/doctor.js';
import { attachAdmin, requireAdmin } from '../middleware/auth.js';
import { serialize, serializeList } from '../lib/serialize.js';

export const specialitiesRouter = Router();

specialitiesRouter.use(attachAdmin);

specialitiesRouter.get('/', async (_req, res) => {
  const list = await Speciality.find().sort({ name_en: 1 }).lean();
  res.json({ items: serializeList(list) });
});

specialitiesRouter.get('/:id', async (req, res) => {
  const item = await Speciality.findById(req.params.id).lean();
  if (!item) return res.status(404).json({ error: 'not_found' });
  res.json(serialize(item));
});

specialitiesRouter.post('/', requireAdmin, async (req, res) => {
  const { name_en, name_bn, description_en, description_bn, icon } = req.body ?? {};
  if (!name_en || !name_bn) return res.status(400).json({ error: 'invalid_body' });
  const created = await Speciality.create({ name_en, name_bn, description_en, description_bn, icon });
  res.status(201).json(serialize(created));
});

specialitiesRouter.put('/:id', requireAdmin, async (req, res) => {
  const { name_en, name_bn, description_en, description_bn, icon } = req.body ?? {};
  const updated = await Speciality.findByIdAndUpdate(
    req.params.id,
    { name_en, name_bn, description_en, description_bn, icon },
    { new: true, runValidators: true },
  );
  if (!updated) return res.status(404).json({ error: 'not_found' });
  res.json(serialize(updated));
});

specialitiesRouter.delete('/:id', requireAdmin, async (req, res) => {
  const inUse = await Doctor.countDocuments({ specialityId: req.params.id });
  if (inUse > 0) return res.status(409).json({ error: 'in_use', count: inUse });
  await Symptom.deleteMany({ specialityId: req.params.id });
  await Speciality.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});
