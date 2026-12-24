import { Difficulty, GameType } from '../types';

// 친구 대결, kept free of Firebase so windows can use it without loading Firestore

/** Games a duel can be played in (메모리 needs its board setup, 그리기 has no score to compare) */
export const DUEL_GAMES = ['suika', 'dash', 'puzzle', 'slice', 'piano', 'jump', 'juice'] as const;
export type DuelGame = (typeof DUEL_GAMES)[number];
export const isDuelGame = (g: unknown): g is DuelGame => typeof g === 'string' && (DUEL_GAMES as readonly string[]).includes(g);

/** Duels a player can start a day (firestore.rules: n = 1..10) */
export const DUELS_PER_DAY = 10;

export const duelId = (uid: string, day: number, n: number) => `${uid}_${day}_${n}`;

export interface Duel {
  id: string;
  from: string;
  to: string;
  users: string[];
  game: DuelGame;
  seed: string;
  /** Difficulty for FRUIT DASH and 과일 자르기 */
  d?: Difficulty;
  status: 'open' | 'declined' | 'done';
  /** uid → score, each written once */
  scores: Record<string, number>;
  /** uid → ghost run (과일 점프) */
  ghosts: Record<string, string>;
  at: number;
}

export type DuelView = 'mine' | 'waiting' | 'won' | 'lost' | 'draw' | 'declined';

/** Where a duel stands for me: my turn, waiting for the friend, or how it ended */
export function duelState(d: Duel, uid: string): DuelView {
  if (d.status === 'declined') return 'declined';
  const other = d.users.find((u) => u !== uid) ?? '';
  const mine = d.scores[uid];
  const theirs = d.scores[other];
  if (mine === undefined) return 'mine';
  if (theirs === undefined) return 'waiting';
  return mine > theirs ? 'won' : mine < theirs ? 'lost' : 'draw';
}

/** Duels where it's my turn (the friends badge counts them) */
export const myTurnCount = (list: Duel[], uid: string) => list.filter((d) => duelState(d, uid) === 'mine' && !isStale(d)).length;

/** Open duels older than this are shown as over (nobody played in time) */
export const DUEL_DAYS = 7;
export const isStale = (d: Duel, now = Date.now()) => d.status === 'open' && now - d.at > DUEL_DAYS * 86_400_000;

