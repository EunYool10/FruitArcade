import { collection, deleteDoc, doc, onSnapshot, query, runTransaction, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '../firestore';
import { Difficulty } from '../types';
import { kstDay } from '../utils/ranking';
import { DUELS_PER_DAY, Duel, DuelGame, duelId, isDuelGame } from '../utils/duel';

// 친구 대결: duels/{from}_{KST day}_{n}. Both friends play the same seeded round whenever they
// like; each writes their own score once (and 과일 점프 its ghost run), and both see the other's
// result the moment it lands (onSnapshot). firestore.rules let only the two players see or touch it.

const duels = collection(db, 'duels');

const toDuel = (id: string, d: Record<string, unknown>): Duel | null => {
  const users = Array.isArray(d.users) ? (d.users as string[]) : [];
  if (users.length !== 2 || !isDuelGame(d.game)) return null;
  const scores: Record<string, number> = {};
  for (const [k, v] of Object.entries((d.scores as Record<string, unknown>) ?? {})) if (typeof v === 'number') scores[k] = v;
  const ghosts: Record<string, string> = {};
  for (const [k, v] of Object.entries((d.ghosts as Record<string, unknown>) ?? {})) if (typeof v === 'string') ghosts[k] = v;
  return {
    id,
    from: String(d.from),
    to: String(d.to),
    users,
    game: d.game,
    seed: String(d.seed ?? ''),
    ...(d.d === 'easy' || d.d === 'normal' || d.d === 'hard' ? { d: d.d as Difficulty } : {}),
    status: d.status === 'declined' ? 'declined' : d.status === 'done' ? 'done' : 'open',
    scores,
    ghosts,
    at: (d.at as { toMillis?: () => number } | undefined)?.toMillis?.() ?? Date.now(),
  };
};

/** Ask a friend to a duel; throws 'limit' after DUELS_PER_DAY today */
export async function createDuel(uid: string, to: string, game: DuelGame, seed: string, d?: Difficulty): Promise<string> {
  const day = kstDay();
  for (let n = 1; n <= DUELS_PER_DAY; n++) {
    const id = duelId(uid, day, n);
    const made = await runTransaction(db, async (tx) => {
      const ref = doc(duels, id);
      if ((await tx.get(ref)).exists()) return false;
      tx.set(ref, {
        from: uid,
        to,
        users: [uid, to].sort(),
        game,
        seed,
        ...(d ? { d } : {}),
        status: 'open',
        scores: {},
        at: serverTimestamp(),
      });
      return true;
    }).catch((err) => {
      // Someone else's id slot can't be read (it's theirs): try the next one
      if ((err as { code?: string })?.code === 'permission-denied') return false;
      throw err;
    });
    if (made) return id;
  }
  throw new Error('limit');
}

/** My duels, newest first, kept up to date while the listener lives */
export function watchDuels(uid: string, onChange: (list: Duel[]) => void, onError?: (err: unknown) => void): () => void {
  return onSnapshot(
    query(duels, where('users', 'array-contains', uid)),
    (snap) => {
      const list = snap.docs.map((d) => toDuel(d.id, d.data())).filter((x): x is Duel => !!x);
      onChange(list.sort((a, b) => b.at - a.at).slice(0, 30));
    },
    (err) => onError?.(err)
  );
}

/** My score (once) and, for 과일 점프, my ghost run; the duel is done when both are in */
export async function submitDuelScore(id: string, uid: string, score: number, ghost?: string): Promise<Duel | null> {
  const ref = doc(duels, id);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return null;
    const duel = toDuel(snap.id, snap.data());
    if (!duel || duel.status !== 'open' || uid in duel.scores) return duel;
    const scores = { ...duel.scores, [uid]: Math.max(0, Math.round(score)) };
    const both = Object.keys(scores).length === 2;
    tx.update(ref, {
      [`scores.${uid}`]: scores[uid],
      ...(ghost ? { [`ghosts.${uid}`]: ghost } : {}),
      ...(both ? { status: 'done' } : {}),
    });
    return { ...duel, scores, status: both ? 'done' : 'open' };
  });
}

export const declineDuel = (id: string) => updateDoc(doc(duels, id), { status: 'declined' });
export const deleteDuel = (id: string) => deleteDoc(doc(duels, id));

export type { Duel };
