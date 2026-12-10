import { Router } from 'express';
import { Doctor } from '../models/doctor.js';
import { suggestSpeciality } from '../lib/suggest.js';

export const metaRouter = Router();

/** Division > district > area tree derived from doctor chambers. */
metaRouter.get('/locations', async (_req, res) => {
  const doctors = await Doctor.find().select('division district area').lean();
  const tree = new Map<string, Map<string, Set<string>>>();
  for (const d of doctors) {
    const districts = tree.get(d.division) ?? new Map<string, Set<string>>();
    const areas = districts.get(d.district) ?? new Set<string>();
    areas.add(d.area);
    districts.set(d.district, areas);
    tree.set(d.division, districts);
  }
  const items = [...tree.entries()]
    .map(([division, districts]) => ({
      division,
      districts: [...districts.entries()]
        .map(([district, areas]) => ({ district, areas: [...areas].sort() }))
        .sort((a, b) => a.district.localeCompare(b.district)),
    }))
    .sort((a, b) => a.division.localeCompare(b.division));
  res.json({ items });
});

metaRouter.get('/fee-bounds', async (_req, res) => {
  const doctors = await Doctor.find().select('fee').lean();
  const fees = doctors.map((d) => d.fee);
  res.json({ min: fees.length ? Math.min(...fees) : 0, max: fees.length ? Math.max(...fees) : 0 });
});

/** Rule-based keyword triage (GET for easy cacheable use). */
metaRouter.get('/suggest', async (req, res) => {
  res.json(await suggestSpeciality(String(req.query.q ?? '')));
});
