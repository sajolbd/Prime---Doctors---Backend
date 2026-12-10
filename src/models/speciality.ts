import { Schema, model, Types } from 'mongoose';

export interface SpecialityDoc {
  _id: Types.ObjectId;
  name_en: string;
  name_bn: string;
  description_en: string;
  description_bn: string;
  icon: string;
}

const specialitySchema = new Schema<SpecialityDoc>(
  {
    name_en: { type: String, required: true, trim: true },
    name_bn: { type: String, required: true, trim: true },
    description_en: { type: String, default: '' },
    description_bn: { type: String, default: '' },
    icon: { type: String, default: 'stethoscope' },
  },
  { timestamps: true },
);

export const Speciality = model<SpecialityDoc>('Speciality', specialitySchema);
