import { Router } from 'express';
import { SiteContent } from '../models/site-content.js';
import { attachAdmin, requireAdmin } from '../middleware/auth.js';

export const cmsRouter = Router();

cmsRouter.use(attachAdmin);

const ALLOWED_KEYS = new Set(['hero', 'banner', 'contact', 'about', 'footer']);

/** Public: full content map — pages merge these over their translation defaults. */
cmsRouter.get('/', async (_req, res) => {
  const rows = await SiteContent.find().lean();
  const content: Record<string, Record<string, string>> = {};
  for (const row of rows) content[row.key] = row.values ?? {};
  res.json(content);
});

cmsRouter.get('/:key', async (req, res) => {
  const row = await SiteContent.findOne({ key: req.params.key }).lean();
  res.json(row?.values ?? {});
});

cmsRouter.put('/:key', requireAdmin, async (req, res) => {
  const key = req.params.key;
  if (!ALLOWED_KEYS.has(key)) return res.status(400).json({ error: 'unknown_section' });
  const values = req.body?.values;
  if (typeof values !== 'object' || values === null) return res.status(400).json({ error: 'invalid_body' });

  // Only string values land in CMS fields.
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(values as Record<string, unknown>)) {
    if (typeof v === 'string') clean[k] = v;
  }

  const updated = await SiteContent.findOneAndUpdate(
    { key },
    { key, values: clean, updatedBy: req.admin!.username },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  res.json({ key: updated!.key, values: updated!.values });
});
