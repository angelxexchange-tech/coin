import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import User from '@/lib/models/User';
import UserNote from '@/lib/models/UserNote';
import { actorRef } from '@/lib/models/Actor';
import { logAudit } from '@/lib/audit';
import { guardUserRoute } from '../guard';

const MAX_LENGTH = 2000;
const excerpt = (text) => (text.length > 80 ? `${text.slice(0, 80)}…` : text);

// Internal notes about a user, never shown to the user. Moderators who can view users can read them.
//   GET                     newest first
//   POST { text }           add a note
//   DELETE ?noteId=         remove a note
export async function GET(req, { params }) {
  const guard = await guardUserRoute(req, params, { read: true });
  if (guard.error) return guard.error;
  try {
    const notes = await UserNote.find({ userId: guard.userId }).sort({ createdAt: -1, _id: -1 }).limit(200).lean();
    return NextResponse.json({ notes });
  } catch (err) {
    console.error('Error loading notes:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function POST(req, { params }) {
  const guard = await guardUserRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, id, userId } = guard;

  const body = await req.json().catch(() => ({}));
  const text = String(body.text ?? '').trim();
  if (!text) return NextResponse.json({ error: 'Write a note first' }, { status: 400 });
  if (text.length > MAX_LENGTH) return NextResponse.json({ error: `Notes can be at most ${MAX_LENGTH} characters` }, { status: 400 });

  try {
    if (!(await User.exists({ _id: userId }))) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const note = await UserNote.create({ userId, text, author: actorRef(admin) });
    await logAudit(req, admin, { action: 'USER_NOTE_ADDED', targetType: 'user', targetId: id, summary: `Added a note: "${excerpt(text)}"` });
    return NextResponse.json({ note: note.toObject() }, { status: 201 });
  } catch (err) {
    console.error('Error adding note:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  const guard = await guardUserRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, id, userId } = guard;

  const noteId = new URL(req.url).searchParams.get('noteId');
  if (!mongoose.isValidObjectId(noteId)) return NextResponse.json({ error: 'Note not found' }, { status: 404 });

  try {
    const note = await UserNote.findOneAndDelete({ _id: noteId, userId }).lean();
    if (!note) return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    await logAudit(req, admin, {
      action: 'USER_NOTE_DELETED', targetType: 'user', targetId: id,
      summary: `Deleted a note by ${note.author?.email || 'unknown'}: "${excerpt(note.text)}"`,
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Error deleting note:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
