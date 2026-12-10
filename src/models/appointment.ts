import { Schema, model, Types } from 'mongoose';

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface AppointmentDoc {
  _id: Types.ObjectId;
  doctorId: Types.ObjectId;
  /** Owner account phone (linked when booked while logged in). */
  patientAccountPhone?: string;
  date: string; // YYYY-MM-DD
  slot: string; // "17:00-21:00"
  serial: number;
  patientName: string;
  phone: string;
  age?: number;
  gender?: 'male' | 'female' | 'other';
  problem: string;
  mode: 'physical' | 'online';
  status: AppointmentStatus;
  createdAt: Date;
}

const appointmentSchema = new Schema<AppointmentDoc>(
  {
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    patientAccountPhone: { type: String, index: true },
    date: { type: String, required: true },
    slot: { type: String, required: true },
    serial: { type: Number, required: true },
    patientName: { type: String, required: true, trim: true },
    phone: { type: String, required: true },
    age: Number,
    gender: { type: String, enum: ['male', 'female', 'other'] },
    problem: { type: String, default: '' },
    mode: { type: String, enum: ['physical', 'online'], default: 'physical' },
    status: { type: String, enum: ['pending', 'confirmed', 'completed', 'cancelled'], default: 'pending' },
  },
  { timestamps: { createdAt: true, updatedAt: true } },
);

appointmentSchema.index({ doctorId: 1, date: 1, slot: 1, status: 1 });

export const Appointment = model<AppointmentDoc>('Appointment', appointmentSchema);
