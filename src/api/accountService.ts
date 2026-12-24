import { collection, deleteDoc, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firestore';
import { RANKED_GAMES } from '../constants';
import { RANK_PERIODS, SHOWN_PERIODS, boardId, kstDay, kstSeason, seasonOf } from '../utils/ranking';
import { DayStats } from '../utils/dailyStats';

// 회원 탈퇴: everything the account wrote that firestore.rules let the player remove themselves.
// Runs before the sign-in itself is deleted (the rules need it). What can't be removed this way
// (feedback and reports sent to the admins) is listed in the terms.

export interface DeleteReport {
  /** Documents removed */
  removed: number;
  /** Documents that couldn't be removed (already gone counts as removed) */
  failed: number;
}

const DAY = 86_400_000;

/**
 * Board rows to remove: every current board of every game, and the daily and weekly boards of
 * the days this device saw the player play (DayStats keeps the last 60 days).
 */
export function boardsToClear(days: DayStats, now = Date.now()): string[] {
  const out = new Set<string>();
  for (const g of RANKED_GAMES) for (const p of SHOWN_PERIODS) out.add(boardId(g, p, now));
  // Yesterday and last week can still hold rounds that ended at midnight
  for (const g of RANKED_GAMES) for (const p of RANK_PERIODS) if (p !== 'all') out.add(boardId(g, p, now - (p === 'day' ? DAY : 7 * DAY)));
  // ...and last season
  if (kstSeason(now) > 0) for (const g of RANKED_GAMES) out.add(`${g}_s${kstSeason(now) - 1}`);
  for (const [day, games] of Object.entries(days)) {
    for (const g of Object.keys(games ?? {})) {
      if (!RANKED_GAMES.includes(g as never)) continue;
      out.add(`${g}_d${day}`);
      const week = Math.floor((Number(day) + 3) / 7);
      out.add(`${g}_w${week}`);
      if (seasonOf(week) >= 0) out.add(`${g}_s${seasonOf(week)}`);
    }
  }
  return [...out];
}

export async function deleteAccountData(uid: string, days: DayStats): Promise<DeleteReport> {
  let removed = 0;
  let failed = 0;
  const run = async (ops: Promise<unknown>[]) => {
    const done = await Promise.allSettled(ops);
    for (const r of done) r.status === 'fulfilled' ? removed++ : failed++;
  };

  // Leaderboard rows
  await run(boardsToClear(days).map((b) => deleteDoc(doc(db, 'leaderboards', b, 'scores', uid))));

  // The public card goes first: without it the rules let today's gifts and open duels go too
  const card = await getDoc(doc(db, 'players', uid)).catch(() => null);
  const code = card?.exists() ? String(card.data().code ?? '') : '';
  await run([deleteDoc(doc(db, 'players', uid))]);
  await run([
    ...(code ? [deleteDoc(doc(db, 'friendCodes', code))] : []),
    deleteDoc(doc(db, 'presence', uid)),
    // Play counts for the admin stats: today and the days this device saw
    ...[...new Set([kstDay(), kstDay() - 1, ...Object.keys(days).map(Number)])].map((d) => deleteDoc(doc(db, 'activity', `d${d}`, 'players', uid))),
  ]);

  // Friends, gifts and duels
  const [links, giftsOut, giftsIn, duels] = await Promise.all([
    getDocs(query(collection(db, 'friendships'), where('users', 'array-contains', uid))).catch(() => null),
    getDocs(query(collection(db, 'gifts'), where('from', '==', uid))).catch(() => null),
    getDocs(query(collection(db, 'gifts'), where('to', '==', uid))).catch(() => null),
    getDocs(query(collection(db, 'duels'), where('users', 'array-contains', uid))).catch(() => null),
  ]);
  await run([...(links?.docs ?? []), ...(giftsOut?.docs ?? []), ...(giftsIn?.docs ?? []), ...(duels?.docs ?? [])].map((d) => deleteDoc(d.ref)));

  // Last: the private game data
  await run([deleteDoc(doc(db, 'users', uid))]);
  return { removed, failed };
}

