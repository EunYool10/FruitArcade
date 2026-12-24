import { GameType, UserStatistics } from '../types';
import { GAMES, GAME_ORDER } from '../constants';
import { bestKey, playsKey } from './progress';

// 숙련도: each game has six tiers, reached by playing it often AND scoring well in it. Derived from
// the statistics (play count + best score), so it needs no storage of its own and follows the
// player to every device. Tier rewards (coins, titles, a frame) are handed out on the round that
// first reaches a tier; the reward items are owned while the tier holds (usableItems in shop.ts).

export interface MasteryTier {
  name: string;
  /** Rounds of this game needed */
  plays: number;
  /** Coins paid on the round that reaches it */
  coins: number;
}

export const MASTERY_TIERS: MasteryTier[] = [
  { name: '처음', plays: 0, coins: 0 },
  { name: '새내기', plays: 3, coins: 30 },
  { name: '익숙함', plays: 10, coins: 60 },
  { name: '숙련', plays: 25, coins: 120 },
  { name: '고수', plays: 50, coins: 250 },
  { name: '달인', plays: 100, coins: 500 },
];

export const MASTERY_MAX = MASTERY_TIERS.length - 1;

/**
 * Best score needed for tiers 1 - 5. Tier 1 only needs the rounds; the rest sit near the score
 * missions and achievements of each game, so 달인 means a really strong player.
 */
export const MASTERY_SCORES: Record<GameType, [number, number, number, number, number]> = {
  memory: [0, 60, 120, 180, 250],
  suika: [0, 2000, 5000, 15000, 40000],
  dash: [0, 100, 250, 500, 900],
  puzzle: [0, 1000, 2000, 3500, 5000],
  slice: [0, 200, 500, 900, 1500],
  piano: [0, 40, 100, 200, 350],
  jump: [0, 200, 500, 1000, 1800],
  juice: [0, 300, 700, 1200, 2000],
  draw: [0, 50, 65, 80, 90],
};

export interface MasteryInfo {
  game: GameType;
  tier: number;
  name: string;
  plays: number;
  best: number;
  /** What the next tier still needs (null at 달인) */
  next: { name: string; plays: number; score: number } | null;
  /** 0 - 1 towards the next tier (1 at 달인) */
  progress: number;
}

export function masteryTier(game: GameType, plays: number, best: number): number {
  let tier = 0;
  for (let t = 1; t <= MASTERY_MAX; t++) {
    if (plays >= MASTERY_TIERS[t].plays && best >= MASTERY_SCORES[game][t - 1]) tier = t;
    else break;
  }
  return tier;
}

export function masteryOf(stats: UserStatistics, game: GameType): MasteryInfo {
  const plays = Number(stats[playsKey(game)]) || 0;
  const best = Number(stats[bestKey(game)]) || 0;
  const tier = masteryTier(game, plays, best);
  if (tier >= MASTERY_MAX) return { game, tier, name: MASTERY_TIERS[tier].name, plays, best, next: null, progress: 1 };
  const needPlays = MASTERY_TIERS[tier + 1].plays;
  const needScore = MASTERY_SCORES[game][tier];
  // Each half of the bar is one of the two conditions; a tier that needs only rounds (새내기) is all rounds
  const p = needPlays > 0 ? Math.min(1, plays / needPlays) : 1;
  const s = needScore > 0 ? Math.min(1, best / needScore) : p;
  return {
    game,
    tier,
    name: MASTERY_TIERS[tier].name,
    plays,
    best,
    next: { name: MASTERY_TIERS[tier + 1].name, plays: Math.max(0, needPlays - plays), score: needScore },
    progress: (p + s) / 2,
  };
}

/** Every game's tier */
export const masteryMap = (stats: UserStatistics): Record<GameType, number> =>
  Object.fromEntries(GAME_ORDER.map((g) => [g, masteryOf(stats, g).tier])) as Record<GameType, number>;

/** The tiers that unlock reward items (titles at 고수 and 달인, the shared frame at 달인) */
export const MASTERY_TITLE_TIERS = [4, 5] as const;

/** Item id of a game's mastery title: ms4_suika = 수박 고수, ms5_suika = 수박 달인 */
export const masteryTitleId = (game: GameType, tier: 4 | 5) => `ms${tier}_${game}`;
/** The frame every 달인 gets (any game) */
export const MASTER_FRAME = 'ms_frame_master';

/** Reward item names for reaching `tier` in `game` (shown on the result card) */
export function masteryRewardNames(game: GameType, tier: number): string[] {
  if (tier === 4) return [`칭호 '${GAMES[game].short} 고수'`];
  if (tier === 5) return [`칭호 '${GAMES[game].short} 달인'`, '달인 테두리'];
  return [];
}

/** Coins for going from tier `from` to tier `to` (every tier crossed pays once) */
export function masteryCoins(from: number, to: number): number {
  let coins = 0;
  for (let t = from + 1; t <= to; t++) coins += MASTERY_TIERS[t]?.coins ?? 0;
  return coins;
}

/** Short line for the next tier: "8판 더 · 최고 2,000점" */
export function masteryNeedText(info: MasteryInfo, unit = '점'): string {
  if (!info.next) return '최고 등급';
  const parts: string[] = [];
  if (info.next.plays > 0) parts.push(`${info.next.plays}판 더`);
  if (info.best < info.next.score) parts.push(`최고 ${info.next.score.toLocaleString('ko-KR')}${unit}`);
  return parts.length ? parts.join(' · ') : '다음 판에 올라가요';
}
