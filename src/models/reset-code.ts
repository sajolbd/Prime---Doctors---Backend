import { Schema, model } from 'mongoose';

export interface ResetCodeDoc {
  _id: unknown;
  phone: string;
  codeHash: string;
  expiresAt: Date;
}

const resetCodeSchema = new Schema<ResetCodeDoc>({
  phone: { type: String, required: true, index: true },
  codeHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
});

export const ResetCode = model<ResetCodeDoc>('ResetCode', resetCodeSchema);
