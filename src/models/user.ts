import { Schema, model } from 'mongoose';

export interface UserDoc {
  _id: unknown;
  phone: string; // unique BD phone
  name: string;
  passwordHash: string;
}

const userSchema = new Schema<UserDoc>(
  {
    phone: { type: String, required: true, unique: true, match: /^01\d{9}$/ },
    name: { type: String, default: '' },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true },
);

export const User = model<UserDoc>('User', userSchema);
