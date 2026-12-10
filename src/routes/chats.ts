import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { ChatMessage, ChatSession } from '../models/chat.js';
import { attachAdmin, requireAdmin } from '../middleware/auth.js';
import { serialize, serializeList } from '../lib/serialize.js';

export const chatsRouter = Router();

chatsRouter.use(attachAdmin);

function sessionWithMeta(doc: unknown) {
  const s = serialize<{
    id: string;
    patientName: string;
    phone: string;
    status: 'open' | 'closed';
    specialityId?: string;
    contextProblem: string;
    createdAt: string;
    lastMessageAt: string;
    agentUnread: number;
  }>(doc as never)!;
  return s;
}

/** Start a counselling session (patient side, open). */
chatsRouter.post('/', async (req, res) => {
  const { patientName, phone, specialityId, problem } = req.body ?? {};
  if (!patientName || !phone || !problem) return res.status(400).json({ error: 'invalid_body' });

  const now = new Date();
  const session = await ChatSession.create({
    patientName: String(patientName).trim(),
    phone: String(phone).trim(),
    status: 'open',
    specialityId: specialityId || undefined,
    contextProblem: String(problem).trim(),
    agentUnread: 1,
  });

  const first = await ChatMessage.create({ sessionId: session._id, from: 'patient', text: String(problem).trim(), at: now });
  const messages = [serialize(first)];
  const greetingText = String(req.body?.greetingText ?? '').trim();
  if (greetingText) {
    const greeting = await ChatMessage.create({
      sessionId: session._id,
      from: 'agent',
      text: greetingText,
      at: new Date(now.getTime() + 900),
    });
    messages.push(serialize(greeting));
  }

  res.status(201).json({
    session: sessionWithMeta(session),
    messages,
  });
});

/** Admin: all sessions, newest activity first. */
chatsRouter.get('/', requireAdmin, async (_req, res) => {
  const list = await ChatSession.find().sort({ lastMessageAt: -1 }).lean();
  res.json({ items: list.map(sessionWithMeta) });
});

chatsRouter.get('/:id', async (req, res) => {
  if (!isValidObjectId(req.params.id)) return res.status(404).json({ error: 'not_found' });
  const session = await ChatSession.findById(req.params.id).lean();
  if (!session) return res.status(404).json({ error: 'not_found' });
  res.json(sessionWithMeta(session));
});

chatsRouter.get('/:id/messages', async (req, res) => {
  if (!isValidObjectId(req.params.id)) return res.status(404).json({ error: 'not_found' });
  const list = await ChatMessage.find({ sessionId: req.params.id }).sort({ at: 1 }).lean();
  res.json({ items: serializeList(list) });
});

/** Patient sends a message. Agent replies use POST /:id/reply. */
chatsRouter.post('/:id/messages', async (req, res) => {
  if (!isValidObjectId(req.params.id)) return res.status(404).json({ error: 'not_found' });
  const text = String(req.body?.text ?? '').trim();
  if (!text) return res.status(400).json({ error: 'invalid_body' });

  const session = await ChatSession.findById(req.params.id);
  if (!session) return res.status(404).json({ error: 'not_found' });
  if (session.status === 'closed') return res.status(409).json({ error: 'session_closed' });

  const message = await ChatMessage.create({ sessionId: session._id, from: 'patient', text, at: new Date() });
  session.lastMessageAt = message.at;
  session.agentUnread += 1;
  await session.save();

  res.status(201).json(serialize(message));
});

/** Agent sends a reply (admin cookie required). */
chatsRouter.post('/:id/reply', attachAdmin, requireAdmin, async (req, res) => {
  const text = String(req.body?.text ?? '').trim();
  if (!text) return res.status(400).json({ error: 'invalid_body' });

  const session = await ChatSession.findById(req.params.id);
  if (!session) return res.status(404).json({ error: 'not_found' });

  const message = await ChatMessage.create({ sessionId: session._id, from: 'agent', text, at: new Date() });
  session.lastMessageAt = message.at;
  await session.save();

  res.status(201).json(serialize(message));
});

chatsRouter.patch('/:id/read', attachAdmin, requireAdmin, async (req, res) => {
  await ChatSession.updateOne({ _id: req.params.id }, { agentUnread: 0 });
  res.json({ ok: true });
});

chatsRouter.patch('/:id/close', attachAdmin, requireAdmin, async (req, res) => {
  const session = await ChatSession.findByIdAndUpdate(
    req.params.id,
    { status: 'closed', agentUnread: 0 },
    { new: true },
  );
  if (!session) return res.status(404).json({ error: 'not_found' });
  res.json(sessionWithMeta(session));
});
