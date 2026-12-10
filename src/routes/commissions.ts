import { Router } from 'express';
import { Commission } from '../models/commission.js';
import { Doctor } from '../models/doctor.js';
import { attachAdmin, requireAdmin, requireAdminRole } from '../middleware/auth.js';

export const commissionsRouter = Router();

commissionsRouter.use(attachAdmin);

/** PRIVATE: per-doctor commission % — admin panel only, never public. */
commissionsRouter.get('/', requireAdmin, async (_req, res) => {
  const [rows, doctors] = await Promise.all([
    Commission.find().lean(),
    Doctor.find().select('code').lean(),
  ]);
  // Key by the doctor id the frontend uses; fall back to the raw code.
  const idByCode = new Map(doctors.map((d) => [d.code, String(d._id)]));
  const map: Record<string, number> = {};
  for (const row of rows) {
    const doctorId = idByCode.get(row.doctorCode) ?? row.doctorCode;
    map[doctorId] = row.percent;
  }
  res.json(map);
});

commissionsRouter.put('/:doctorId', requireAdminRole, async (req, res) => {
  const percent = Number(req.body?.percent);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    return res.status(400).json({ error: 'invalid_percent' });
  }

  const doctor = await Doctor.findById(req.params.doctorId).select('code').lean();
  const code = doctor?.code ?? String(req.params.doctorId);

  await Commission.updateOne({ doctorCode: code }, { percent }, { upsert: true });
  res.json({ doctorId: req.params.doctorId, percent });
});
