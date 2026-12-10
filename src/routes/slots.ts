import { Router } from 'express';
import { Doctor } from '../models/doctor.js';
import { slotsFor } from '../lib/slots.js';

export const slotsRouter = Router();

/** GET /api/doctors/:id/slots?date=YYYY-MM-DD */
slotsRouter.get('/:id/slots', async (req, res) => {
  const date = String(req.query.date ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'invalid_date' });

  const doctor = await Doctor.findById(req.params.id).lean();
  if (!doctor) return res.status(404).json({ error: 'not_found' });

  res.json({ items: await slotsFor(doctor, date) });
});
