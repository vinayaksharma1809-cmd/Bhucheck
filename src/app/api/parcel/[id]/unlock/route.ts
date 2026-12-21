import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getServerSessionUser } from '@/lib/auth';
import { fetchPlotReport, isIprConfigured } from '@/lib/iprClient';

const UNLOCK_PRICE_INR = 15;

export async function POST(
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
  const parcelKey = `parcel_${parcelId}`;

  const parcel = db
    .prepare('SELECT id, register_id FROM parcels WHERE id = ?')
    .get(parcelId) as { id: number; register_id: string | null } | undefined;
  if (!parcel) {
    return NextResponse.json({ error: 'Parcel not found' }, { status: 404 });
  }

  const already = db
    .prepare('SELECT id FROM parcel_unlocks WHERE user_id = ? AND parcel_key = ?')
    .get(userId, parcelKey);

  if (already) {
    const wallet = db
      .prepare('SELECT balance_inr FROM user_wallets WHERE user_id = ?')
      .get(userId) as { balance_inr: number } | undefined;
    return NextResponse.json({
      unlocked: true,
      already_unlocked: true,
      balance_inr: wallet?.balance_inr ?? 0,
    });
  }

  const tx = db.transaction(() => {
    let wallet = db
      .prepare('SELECT balance_inr FROM user_wallets WHERE user_id = ?')
      .get(userId) as { balance_inr: number } | undefined;

    if (!wallet) {
      db.prepare('INSERT INTO user_wallets (user_id, balance_inr) VALUES (?, 60)').run(userId);
      wallet = { balance_inr: 60 };
    }

    if (wallet.balance_inr < UNLOCK_PRICE_INR) {
      return { ok: false as const, balance_inr: wallet.balance_inr };
    }

    db.prepare(
      `UPDATE user_wallets SET balance_inr = balance_inr - ?, updated_at = datetime('now') WHERE user_id = ?`
    ).run(UNLOCK_PRICE_INR, userId);

    db.prepare(
      `INSERT INTO parcel_unlocks (user_id, parcel_key, amount_paid_inr) VALUES (?, ?, ?)`
    ).run(userId, parcelKey, UNLOCK_PRICE_INR);

    return { ok: true as const, balance_inr: wallet.balance_inr - UNLOCK_PRICE_INR };
  });

  const result = tx();
  if (!result.ok) {
    return NextResponse.json(
      { error: 'Insufficient wallet balance. Add test credits to unlock.', balance_inr: result.balance_inr },
      { status: 402 }
    );
  }

  if (isIprConfigured() && parcel.register_id) {
    await fetchPlotReport(parcel.register_id);
  }

  return NextResponse.json({
    unlocked: true,
    balance_inr: result.balance_inr,
    amount_paid_inr: UNLOCK_PRICE_INR,
  });
}
