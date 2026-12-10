import { Schema, model, Types } from 'mongoose';

export type AdminRole = 'admin' | 'staff';

export interface StaffDoc {
  _id: Types.ObjectId;
  name: string;
  role: AdminRole;
  phone: string;
  active: boolean;
  /** Admin-panel login name (unique). */
  username: string;
  passwordHash: string;
}

const staffSchema = new Schema<StaffDoc>(
  {
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ['admin', 'staff'], default: 'staff' },
    phone: { type: String, default: '' },
    active: { type: Boolean, default: true },
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true },
);

export const Staff = model<StaffDoc>('Staff', staffSchema);
