import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { listMessages, sendMessage } from '@/lib/chat/messages';
import { isRoomMember } from '@/lib/chat/rooms';
import { requireApiAccess } from "@/lib/authz/guard";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export async function GET(req: Request) {
  const denied = await requireApiAccess(req, { action: "view", subject: "Message" });
  if (denied) return denied;
  const session = await auth();

  const { searchParams } = new URL(req.url, BASE_URL);
  const roomId = searchParams.get('roomId');
  const cursor = searchParams.get('cursor') || undefined;
  const takeRaw = searchParams.get('take');
  const take = takeRaw ? parseInt(takeRaw, 10) : undefined;
  if(!roomId) return NextResponse.json({ error: 'roomId required' }, { status: 400 });
  // Only the room's members may read it. (HMAC service calls have no session and skip this.)
  if (session?.user?.id && !(await isRoomMember(roomId, session.user.id))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const data = await listMessages(roomId, cursor, take);
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  const denied = await requireApiAccess(req, { action: "create", subject: "Message" });
  if (denied) return denied;
  const session = await auth();
  if(!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  if (!body.roomId || !(await isRoomMember(body.roomId as string, session.user.id))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const message = await sendMessage(body.roomId as string, session.user!.id, { 
    content: body.content as (string | undefined), 
    attachments: body.attachments as any, 
    type: body.type,
    replyToId: body.replyToId as (string | undefined)
  });
  return NextResponse.json({ message });
}