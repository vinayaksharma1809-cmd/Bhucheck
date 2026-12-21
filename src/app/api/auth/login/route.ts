import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';
import {
  signSessionToken,
  USER_COOKIE_NAME,
  verifyPassword,
} from '@/lib/auth';

const LoginSchema = z.object({
  email_or_phone: z.string().trim().min(3, 'Email or phone is required'),
  password: z.string().min(1, 'Password is required'),
});

export async function POST(request: NextRequest) {
  seedDatabase();
  const body = await request.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please enter your email/phone and password' },
      { status: 400 }
    );
  }

  const db = getDb();
  const row = db
    .prepare(
      'SELECT id, full_name, email_or_phone, password_hash FROM users WHERE LOWER(email_or_phone) = LOWER(?)'
    )
    .get(parsed.data.email_or_phone) as
    | { id: number; full_name: string; email_or_phone: string; password_hash: string }
    | undefined;

  if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
    return NextResponse.json(
      { error: 'Invalid credentials' },
      { status: 401 }
    );
  }

  const user = {
    id: row.id,
    full_name: row.full_name,
    email_or_phone: row.email_or_phone,
  };

  const res = NextResponse.json({ user });
  res.cookies.set(USER_COOKIE_NAME, signSessionToken(user), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
