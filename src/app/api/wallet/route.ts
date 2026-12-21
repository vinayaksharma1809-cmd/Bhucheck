import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getServerSessionUser } from '@/lib/auth';

function ensureWallet(userId: string) {
  const db = getDb();
  const existing = db
    .prepare('SELECT balance_inr FROM user_wallets WHERE user_id = ?')
    .get(userId) as { balance_inr: number } | undefined;

  if (!existing) {
    db.prepare('INSERT INTO user_wallets (user_id, balance_inr) VALUES (?, 60)').run(userId);
    return 60;
  }
  return existing.balance_inr;
}

export async function GET() {
  const user = await getServerSessionUser();
  if (!user) {
    return NextResponse.json({ balance_inr: 0 });
  }
  const balance = ensureWallet(String(user.id));
  return NextResponse.json({ balance_inr: balance });
}

export async function POST() {
  const user = await getServerSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const userId = String(user.id);
  ensureWallet(userId);
  const db = getDb();
  db.prepare(
    `UPDATE user_wallets SET balance_inr = balance_inr + 60, updated_at = datetime('now') WHERE user_id = ?`
  ).run(userId);
  const updated = db
    .prepare('SELECT balance_inr FROM user_wallets WHERE user_id = ?')
    .get(userId) as { balance_inr: number };
  return NextResponse.json({ balance_inr: updated.balance_inr });
}
