import { Router } from 'express';
import { Appointment } from '../models/appointment.js';
import { Doctor } from '../models/doctor.js';
import { attachAdmin, attachUser, requireAdmin, requireUser } from '../middleware/auth.js';
import { serialize, serializeList } from '../lib/serialize.js';
import { todayISO } from '../lib/slots.js';

export const appointmentsRouter = Router();

appointmentsRouter.use(attachUser);
appointmentsRouter.use(attachAdmin);

/** Book an appointment (patient). Login required — booking panel gates on it. */
appointmentsRouter.post('/', requireUser, async (req, res) => {
  const { doctorId, date, slot, patientName, phone, age, gender, problem, mode } = req.body ?? {};
  if (!doctorId || !/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || !slot || !patientName || !phone) {
    return res.status(400).json({ error: 'invalid_body' });
  }

  const doctor = await Doctor.findById(doctorId).lean();
  if (!doctor) return res.status(404).json({ error: 'doctor_not_found' });

  // Capacity guard: a slot stops accepting bookings once full.
  const slotRow = doctor.schedule.find((row) => `${row.start}-${row.end}` === slot);
  const capacity = slotRow?.capacity ?? 20;
  const activeCount = await Appointment.countDocuments({ doctorId, date, slot, status: { $ne: 'cancelled' } });
  if (activeCount >= capacity) return res.status(409).json({ error: 'slot_full' });

  const serial = activeCount + 1;
  const created = await Appointment.create({
    doctorId,
    patientAccountPhone: req.user!.phone,
    date,
    slot,
    serial,
    patientName,
    phone,
    age: age ? Number(age) : undefined,
    gender,
    problem: problem ?? '',
    mode: mode === 'online' ? 'online' : 'physical',
    status: 'pending',
  });

  res.status(201).json(serialize(created));
});

/** The logged-in patient's appointments. */
appointmentsRouter.get('/mine', requireUser, async (req, res) => {
  const list = await Appointment.find({ patientAccountPhone: req.user!.phone })
    .sort({ date: -1, createdAt: -1 })
    .lean();
  res.json({ items: serializeList(list) });
});

/** Admin: every appointment. */
appointmentsRouter.get('/', async (_req, res) => {
  const list = await Appointment.find().sort({ date: -1, createdAt: -1 }).lean();
  res.json({ items: serializeList(list) });
});

/** Patient actions on their own appointments (demo parity: confirm + cancel). */
async function ownedAppointment(req: { user?: { phone: string } }, id: string) {
  return Appointment.findOne({ _id: id, patientAccountPhone: req.user?.phone });
}

appointmentsRouter.patch('/:id/cancel', requireUser, async (req, res) => {
  const target = await ownedAppointment(req, req.params.id);
  if (!target) return res.status(404).json({ error: 'not_found' });
  target.status = 'cancelled';
  await target.save();
  res.json(serialize(target));
});

appointmentsRouter.patch('/:id/confirm', requireUser, async (req, res) => {
  const target = await ownedAppointment(req, req.params.id);
  if (!target) return res.status(404).json({ error: 'not_found' });
  target.status = 'confirmed';
  await target.save();
  res.json(serialize(target));
});

/** Admin status changes. */
appointmentsRouter.patch('/:id/status', async (req, res) => {
  const { status } = req.body ?? {};
  if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: 'invalid_status' });
  }
  const updated = await Appointment.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!updated) return res.status(404).json({ error: 'not_found' });
  res.json(serialize(updated));
});

/** Admin: set the serial number the patient sees for this appointment. */
appointmentsRouter.patch('/:id/serial', requireAdmin, async (req, res) => {
  const serial = Number(req.body?.serial);
  if (!Number.isInteger(serial) || serial < 1) return res.status(400).json({ error: 'invalid_serial' });
  const updated = await Appointment.findByIdAndUpdate(req.params.id, { serial }, { new: true });
  if (!updated) return res.status(404).json({ error: 'not_found' });
  res.json(serialize(updated));
});

/** Debug/health helper for the demo: total count including seeded rows. */
appointmentsRouter.get('/count', async (_req, res) => {
  res.json({ total: await Appointment.countDocuments(), today: todayISO() });
});
