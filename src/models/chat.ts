import { Schema, model, Types } from 'mongoose';

export interface ChatMessageDoc {
  _id: Types.ObjectId;
  sessionId: Types.ObjectId;
  from: 'patient' | 'agent';
  text: string;
  at: Date;
}

export interface ChatSessionDoc {
  _id: Types.ObjectId;
  patientName: string;
  phone: string;
  status: 'open' | 'closed';
  specialityId?: Types.ObjectId;
  contextProblem: string;
  createdAt: Date;
  lastMessageAt: Date;
  /** Unread agent-side patient messages; cleared when an admin opens the session. */
  agentUnread: number;
}

const chatMessageSchema = new Schema<ChatMessageDoc>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'ChatSession', required: true, index: true },
    from: { type: String, enum: ['patient', 'agent'], required: true },
    text: { type: String, required: true },
    at: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

const chatSessionSchema = new Schema<ChatSessionDoc>(
  {
    patientName: { type: String, required: true, trim: true },
    phone: { type: String, required: true },
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    specialityId: { type: Schema.Types.ObjectId, ref: 'Speciality' },
    contextProblem: { type: String, default: '' },
    lastMessageAt: { type: Date, default: Date.now },
    agentUnread: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const ChatSession = model<ChatSessionDoc>('ChatSession', chatSessionSchema);
export const ChatMessage = model<ChatMessageDoc>('ChatMessage', chatMessageSchema);
