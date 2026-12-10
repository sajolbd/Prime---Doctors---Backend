import { Schema, model, Types } from 'mongoose';

export interface SymptomDoc {
  _id: Types.ObjectId;
  keywords_en: string[];
  keywords_bn: string[];
  specialityId: Types.ObjectId;
  emergency?: boolean;
  popular?: boolean;
}

const symptomSchema = new Schema<SymptomDoc>(
  {
    keywords_en: { type: [String], default: [] },
    keywords_bn: { type: [String], default: [] },
    specialityId: { type: Schema.Types.ObjectId, ref: 'Speciality', required: true },
    emergency: { type: Boolean, default: false },
    popular: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const Symptom = model<SymptomDoc>('Symptom', symptomSchema);
