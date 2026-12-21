import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getServerSessionUser } from '@/lib/auth';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getServerSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const parcelId = Number(id);
  if (!Number.isInteger(parcelId) || parcelId <= 0) {
    return NextResponse.json({ error: 'Invalid parcel id' }, { status: 400 });
  }

  const db = getDb();
  const userId = String(user.id);

  let wallet = db
    .prepare('SELECT balance_inr FROM user_wallets WHERE user_id = ?')
    .get(userId) as { balance_inr: number } | undefined;
  if (!wallet) {
    db.prepare('INSERT INTO user_wallets (user_id, balance_inr) VALUES (?, 60)').run(userId);
    wallet = { balance_inr: 60 };
  }

  const parcelKey = `parcel_${parcelId}`;
  const unlock = db
    .prepare('SELECT id, unlocked_at FROM parcel_unlocks WHERE user_id = ? AND parcel_key = ?')
    .get(userId, parcelKey) as { id: number; unlocked_at: string } | undefined;

  return NextResponse.json({
    unlocked: Boolean(unlock),
    unlocked_at: unlock?.unlocked_at ?? null,
    balance_inr: wallet.balance_inr,
    unlock_price_inr: 15,
  });
}
