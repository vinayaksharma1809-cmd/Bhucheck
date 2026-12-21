import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';
import {
  hashPassword,
  signSessionToken,
  USER_COOKIE_NAME,
} from '@/lib/auth';

const RegisterSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(100),
  email_or_phone: z.string().trim().min(3, 'Email or phone is required').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

export async function POST(request: NextRequest) {
  seedDatabase();
  const body = await request.json().catch(() => null);
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM users WHERE LOWER(email_or_phone) = LOWER(?)')
    .get(parsed.data.email_or_phone);

  if (existing) {
    return NextResponse.json(
      { error: 'An account with this email or phone already exists' },
      { status: 409 }
    );
  }

  const info = db
    .prepare(
      'INSERT INTO users (full_name, email_or_phone, password_hash) VALUES (?, ?, ?)'
    )
    .run(
      parsed.data.full_name,
      parsed.data.email_or_phone,
      hashPassword(parsed.data.password)
    );

  const user = {
    id: Number(info.lastInsertRowid),
    full_name: parsed.data.full_name,
    email_or_phone: parsed.data.email_or_phone,
  };

  const res = NextResponse.json({ user }, { status: 201 });
  res.cookies.set(USER_COOKIE_NAME, signSessionToken(user), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
