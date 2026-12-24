import type { RankEntry } from './ranking';

// 관리자 → 점검: scores that stand far above the rest of their board. The score server already
// checks every round; this is for a person to look at what got through anyway.

export interface Outlier {
  board: string;
  entry: RankEntry;
  /** 1-based place on the board */
  place: number;
  /** The score right below it */
  next: number;
  /** entry.score / next, one decimal */
  ratio: number;
}

/** At least this many times the score right below */
export const OUTLIER_RATIO = 2;
/** Small scores (a board with 3 and 1) aren't worth a look */
export const OUTLIER_MIN = 100;

/**
 * Entries in the top `places` of a board (sorted best first) that are at least OUTLIER_RATIO
 * times the next score. A board needs three entries for "the rest" to mean anything.
 */
export function boardOutliers(board: string, top: RankEntry[], places = 3): Outlier[] {
  if (top.length < 3) return [];
  const out: Outlier[] = [];
  for (let i = 0; i < Math.min(places, top.length - 1); i++) {
    const entry = top[i];
    const next = top[i + 1].score;
    if (entry.score < OUTLIER_MIN || next <= 0) continue;
    const ratio = entry.score / next;
    if (ratio >= OUTLIER_RATIO) out.push({ board, entry, place: i + 1, next, ratio: Math.round(ratio * 10) / 10 });
  }
  return out;
}
