import { Router, type Request, type Response } from 'express';
import { isValidObjectId } from 'mongoose';
import { Doctor } from '../models/doctor.js';
import { attachAdmin, requireAdmin } from '../middleware/auth.js';
import { serialize, serializeList } from '../lib/serialize.js';
import { addDaysISO, isAvailableOn, nextAvailableDate, todayISO } from '../lib/slots.js';
import type { DoctorDoc } from '../models/doctor.js';

export const doctorsRouter = Router();

doctorsRouter.use(attachAdmin);

const WEEK_DAYS = new Set(['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri']);

function cleanSchedule(input: unknown): DoctorDoc['schedule'] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null)
    .map((row) => ({
      day: String(row.day) as DoctorDoc['schedule'][number]['day'],
      start: String(row.start ?? '17:00'),
      end: String(row.end ?? '21:00'),
      capacity: Number(row.capacity ?? 20),
    }))
    .filter((row) => WEEK_DAYS.has(row.day) && row.start < row.end);
}

function score(doctor: DoctorDoc, q: string): number {
  if (doctor.name_en.toLowerCase().includes(q) || doctor.name_bn.toLowerCase().includes(q)) return 2;
  return 1;
}

function daysUntil(date: string): number {
  return Math.round(
    (new Date(`${date}T00:00:00Z`).getTime() - new Date(`${todayISO()}T00:00:00Z`).getTime()) / 86_400_000,
  );
}

doctorsRouter.get('/', async (req: Request, res: Response) => {
  const {
    specialityId,
    mode,
    division,
    district,
    area,
    maxFee,
    minExperience,
    gender,
    language,
    availability,
    query,
    sort = 'best_match',
    page = '1',
    pageSize = '6',
  } = req.query as Record<string, string | undefined>;

  const conditions: Record<string, unknown>[] = [];
  if (specialityId && isValidObjectId(specialityId)) conditions.push({ specialityId });
  if (division) conditions.push({ division });
  if (district) conditions.push({ district });
  if (area) conditions.push({ area });

  let list = (await Doctor.find(conditions.length > 0 ? { $and: conditions } : {}).lean()) as unknown as DoctorDoc[];

  list = list.filter((d) => {
    if (mode && mode !== 'any' && d.mode !== mode && d.mode !== 'both') return false;
    if (maxFee && d.fee > Number(maxFee)) return false;
    if (minExperience && d.experienceYears < Number(minExperience)) return false;
    if (gender && gender !== 'any' && d.gender !== gender) return false;
    if (language && language !== 'any' && !d.languages.includes(language)) return false;
    if (query) {
      const q = query.toLowerCase();
      const hay = `${d.name_en} ${d.name_bn} ${(d.degrees ?? []).join(' ')} ${d.area}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (availability && availability !== 'any') {
      const today = todayISO();
      if (availability === 'today' && !isAvailableOn(d, today)) return false;
      if (availability === 'tomorrow' && !isAvailableOn(d, addDaysISO(today, 1))) return false;
      if (availability === 'this_week' && !nextAvailableDate(d, 7)) return false;
    }
    return true;
  });

  if (sort === 'lowest_fee') {
    list.sort((a, b) => a.fee - b.fee);
  } else if (sort === 'earliest') {
    list.sort((a, b) => daysUntil(nextAvailableDate(a, 14)) - daysUntil(nextAvailableDate(b, 14)));
  } else if (query) {
    const q = query.toLowerCase();
    list.sort((a, b) => score(b, q) - score(a, q));
  }

  const total = list.length;
  const size = Math.max(1, Number(pageSize) || 6);
  const totalPages = Math.max(1, Math.ceil(total / size));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (safePage - 1) * size;

  res.json({
    items: serializeList(list.slice(start, start + size)),
    total,
    page: safePage,
    totalPages,
  });
});

doctorsRouter.get('/:id', async (req, res) => {
  const doctor = await Doctor.findById(req.params.id).lean();
  if (!doctor) return res.status(404).json({ error: 'not_found' });
  res.json(serialize(doctor));
});

doctorsRouter.post('/', requireAdmin, async (req, res) => {
  const body = req.body ?? {};
  if (!body.name_en || !body.name_bn || !isValidObjectId(String(body.specialityId))) {
    return res.status(400).json({ error: 'invalid_body' });
  }
  const created = await Doctor.create({
    code: body.code || undefined,
    name_en: body.name_en,
    name_bn: body.name_bn,
    photo: body.photo,
    bmdcNo: body.bmdcNo,
    degrees: Array.isArray(body.degrees) ? body.degrees : [],
    specialityId: body.specialityId,
    fee: Number(body.fee ?? 0),
    mode: body.mode ?? 'physical',
    division: body.division ?? 'Dhaka',
    district: body.district ?? 'Dhaka',
    area: body.area ?? '',
    schedule: cleanSchedule(body.schedule),
    experienceYears: Number(body.experienceYears ?? 0),
    gender: body.gender === 'female' ? 'female' : 'male',
    languages: Array.isArray(body.languages) ? body.languages : ['bn'],
    bio_en: body.bio_en ?? '',
    bio_bn: body.bio_bn ?? '',
  });
  res.status(201).json(serialize(created));
});

doctorsRouter.put('/:id', requireAdmin, async (req, res) => {
  const body = req.body ?? {};
  const updated = await Doctor.findByIdAndUpdate(
    req.params.id,
    {
      name_en: body.name_en,
      name_bn: body.name_bn,
      photo: body.photo,
      bmdcNo: body.bmdcNo,
      degrees: Array.isArray(body.degrees) ? body.degrees : [],
      specialityId: body.specialityId,
      fee: Number(body.fee ?? 0),
      mode: body.mode ?? 'physical',
      division: body.division ?? 'Dhaka',
      district: body.district ?? 'Dhaka',
      area: body.area ?? '',
      schedule: cleanSchedule(body.schedule),
      experienceYears: Number(body.experienceYears ?? 0),
      gender: body.gender === 'female' ? 'female' : 'male',
      languages: Array.isArray(body.languages) ? body.languages : ['bn'],
      bio_en: body.bio_en ?? '',
      bio_bn: body.bio_bn ?? '',
    },
    { new: true, runValidators: true },
  );
  if (!updated) return res.status(404).json({ error: 'not_found' });
  res.json(serialize(updated));
});

doctorsRouter.delete('/:id', requireAdmin, async (req, res) => {
  const doctor = await Doctor.findById(req.params.id).lean();
  if (!doctor) return res.status(404).json({ error: 'not_found' });
  const { Appointment } = await import('../models/appointment.js');
  const upcoming = await Appointment.countDocuments({ doctorId: req.params.id, status: { $ne: 'cancelled' } });
  if (upcoming > 0) {
    return res.status(409).json({ error: 'has_appointments', count: upcoming });
  }
  await Doctor.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});
