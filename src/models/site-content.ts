import { Schema, model } from 'mongoose';

export interface SiteContentDoc {
  _id: unknown;
  /** Section key: "hero" | "banner" | "contact" | ... */
  key: string;
  /** Free-form bilingual payload, shape owned by the admin UI per section. */
  values: Record<string, string>;
  updatedBy?: string;
}

const siteContentSchema = new Schema<SiteContentDoc>({
  key: { type: String, required: true, unique: true, trim: true },
  values: { type: Schema.Types.Mixed, default: {} },
  updatedBy: String,
});

export const SiteContent = model<SiteContentDoc>('SiteContent', siteContentSchema);
