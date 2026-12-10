import { Schema, model } from 'mongoose';

export interface CommissionDoc {
  _id: unknown;
  /** Doctor code (e.g. "d-01") so commissions survive doctor re-creation. */
  doctorCode: string;
  percent: number;
}

const commissionSchema = new Schema<CommissionDoc>({
  doctorCode: { type: String, required: true, unique: true },
  percent: { type: Number, required: true, min: 0, max: 100 },
});

export const Commission = model<CommissionDoc>('Commission', commissionSchema);
