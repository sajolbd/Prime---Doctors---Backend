import { Schema, model, Types } from 'mongoose';

export type WeekDay = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri';
export type ConsultMode = 'physical' | 'online' | 'both';

export interface ScheduleRowDoc {
  day: WeekDay;
  start: string;
  end: string;
  capacity?: number;
}

export interface DoctorDoc {
  _id: Types.ObjectId;
  code: string; // human-readable id kept from seed data (e.g. "d-01")
  name_en: string;
  name_bn: string;
  photo?: string;
  bmdcNo: string;
  degrees: string[];
  specialityId: Types.ObjectId;
  fee: number;
  mode: ConsultMode;
  division: string;
  district: string;
  area: string;
  schedule: ScheduleRowDoc[];
  experienceYears: number;
  gender: 'male' | 'female';
  languages: string[];
  bio_en: string;
  bio_bn: string;
}

const scheduleRowSchema = new Schema<ScheduleRowDoc>(
  {
    day: { type: String, required: true, enum: ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'] },
    start: { type: String, required: true },
    end: { type: String, required: true },
    capacity: { type: Number, default: 20 },
  },
  { _id: false },
);

const doctorSchema = new Schema<DoctorDoc>(
  {
    code: { type: String, unique: true, sparse: true },
    name_en: { type: String, required: true, trim: true },
    name_bn: { type: String, required: true, trim: true },
    photo: String,
    bmdcNo: { type: String, default: '' },
    degrees: { type: [String], default: [] },
    specialityId: { type: Schema.Types.ObjectId, ref: 'Speciality', required: true },
    fee: { type: Number, required: true, min: 0 },
    mode: { type: String, enum: ['physical', 'online', 'both'], default: 'physical' },
    division: { type: String, default: 'Dhaka' },
    district: { type: String, default: 'Dhaka' },
    area: { type: String, default: '' },
    schedule: { type: [scheduleRowSchema], default: [] },
    experienceYears: { type: Number, default: 0 },
    gender: { type: String, enum: ['male', 'female'], default: 'male' },
    languages: { type: [String], default: ['bn'] },
    bio_en: { type: String, default: '' },
    bio_bn: { type: String, default: '' },
  },
  { timestamps: true },
);

export const Doctor = model<DoctorDoc>('Doctor', doctorSchema);
