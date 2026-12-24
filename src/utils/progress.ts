import { GameResult, GameType, HistoryEntry, UserStatistics } from '../types';
import { COIN_MAX } from './coins';

export const GAME_TYPES: GameType[] = ['memory', 'suika', 'dash', 'puzzle', 'slice', 'piano', 'jump', 'juice', 'draw'];

const STATS_KEY = 'fruit_arcade_stats';
const HISTORY_KEY = 'fruit_arcade_history';
const HISTORY_LIMIT = 30;
// v2 kept per-game best scores under these keys
const LEGACY_BEST_KEYS: Partial<Record<GameType, string>> = { memory: 'memory_hs', suika: 'suika_hs', dash: 'dash_hs', puzzle: 'puzzle_hs' };

export const EMPTY_STATS: UserStatistics = {
  totalPlayCount: 0,
  totalPlayTime: 0,
  memoryPlayCount: 0,
  suikaPlayCount: 0,
  dashPlayCount: 0,
  puzzlePlayCount: 0,
  slicePlayCount: 0,
  pianoPlayCount: 0,
  jumpPlayCount: 0,
  juicePlayCount: 0,
  drawPlayCount: 0,
  memoryHighScore: 0,
  suikaHighScore: 0,
  dashHighScore: 0,
  puzzleHighScore: 0,
  sliceHighScore: 0,
  pianoHighScore: 0,
  jumpHighScore: 0,
  juiceHighScore: 0,
  drawHighScore: 0,
  missionStamps: 0,
  bestStreak: 0,
  lastChampionWeek: 0,
  coinsEarned: 0,
  coinsSpent: 0,
  memoryBestCombo: 0,
  suikaBestCombo: 0,
  dashBestCombo: 0,
  puzzleBestCombo: 0,
  sliceBestCombo: 0,
  pianoBestCombo: 0,
  jumpBestCombo: 0,
  juiceBestCombo: 0,
  specialClears: 0,
  tournamentWeek: 0,
  tournamentWins: 0,
  inviteBonus: 0,
  friendTier: 0,
  stampDay: 0,
  specialDay: 0,
  recDay: 0,
  bonusDay: 0,
  levelPaid: 0,
  lastPlayedAt: '',
};

type NumericStat = Exclude<keyof UserStatistics, 'lastPlayedAt'>;
const NUMERIC_KEYS = (Object.keys(EMPTY_STATS) as (keyof UserStatistics)[]).filter(
  (k): k is NumericStat => k !== 'lastPlayedAt'
);

export const playsKey = (g: GameType) => `${g}PlayCount` as const;
export const bestKey = (g: GameType) => `${g}HighScore` as const;
/** Best combo of a ranked game (과일 그리기 has none) */
export const comboKey = (g: Exclude<GameType, 'draw'>) => `${g}BestCombo` as const;
/** Every statistic the app knows; the cloud copy is kept to these (firestore.rules allow 40) */
export const STAT_KEYS = Object.keys(EMPTY_STATS) as (keyof UserStatistics)[];

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore (private mode, quota)
  }
}

// ───────── Statistics ─────────

export function loadLocalStats(): UserStatistics {
  const saved = read<Partial<UserStatistics> | null>(STATS_KEY, null);
  const stats: UserStatistics = { ...EMPTY_STATS, ...(saved || {}) };
  if (!saved) {
    for (const g of GAME_TYPES) {
      const key = LEGACY_BEST_KEYS[g];
      if (!key) continue;
      const legacy = read<number>(key, 0);
      stats[bestKey(g)] = Math.max(stats[bestKey(g)], Number(legacy) || 0);
    }
  }
  return stats;
}

export const saveLocalStats = (stats: UserStatistics) => write(STATS_KEY, stats);

/** Coins past COIN_MAX are dropped by counting them as spent (both counters only grow, so devices still merge) */
export function capCoins(s: UserStatistics): UserStatistics {
  const over = (s.coinsEarned || 0) - (s.coinsSpent || 0) - COIN_MAX;
  return over > 0 ? { ...s, coinsSpent: (s.coinsSpent || 0) + over } : s;
}

/** Fold one finished round into the statistics. Shared by local and cloud saves. */
export function applyResult(stats: UserStatistics, r: GameResult, stamp = false, streak = 0, coins = 0): UserStatistics {
  const next = { ...stats };
  next.totalPlayCount += 1;
  next.totalPlayTime += Math.max(0, Math.round(r.seconds));
  next[playsKey(r.game)] += 1;
  if (!r.stage) next[bestKey(r.game)] = Math.max(next[bestKey(r.game)], Math.round(r.score));
  if (!r.stage && r.game !== 'draw' && r.combo && r.combo > 0) {
    const k = comboKey(r.game);
    next[k] = Math.max(Number(next[k]) || 0, Math.min(COMBO_MAX, Math.round(r.combo)));
  }
  if (stamp) next.missionStamps += 1;
  next.bestStreak = Math.max(next.bestStreak, streak);
  next.coinsEarned += Math.max(0, Math.round(coins));
  next.lastPlayedAt = new Date().toISOString();
  return capCoins(next);
}

/** Coins left to spend in the shop */
export const coinBalance = (s: UserStatistics) => Math.min(COIN_MAX, Math.max(0, (s.coinsEarned || 0) - (s.coinsSpent || 0)));

/** Field-wise maximum, so merging never loses progress from either side. */
export function mergeStats(a: Partial<UserStatistics>, b: Partial<UserStatistics>): UserStatistics {
  const out: UserStatistics = { ...EMPTY_STATS };
  for (const key of NUMERIC_KEYS) {
    out[key] = Math.max(Number(a[key]) || 0, Number(b[key]) || 0);
  }
  out.lastPlayedAt = [a.lastPlayedAt || '', b.lastPlayedAt || ''].sort().pop() || '';
  return capCoins(out);
}

export const sameStats = (a: UserStatistics, b: UserStatistics) =>
  NUMERIC_KEYS.every((k) => a[k] === b[k]) && a.lastPlayedAt === b.lastPlayedAt;

// ───────── XP & levels ─────────

export const XP = { play: 20, per30s: 5, achievement: 50, stamp: 100, special: 60 };

/** A combo past this is a broken counter, not a record */
export const COMBO_MAX = 9999;

/** XP is derived from progress, so it never needs its own storage. */
export function computeXp(stats: UserStatistics, achievements: number): number {
  return (
    stats.totalPlayCount * XP.play +
    Math.floor(stats.totalPlayTime / 30) * XP.per30s +
    achievements * XP.achievement +
    stats.missionStamps * XP.stamp +
    (stats.specialClears || 0) * XP.special
  );
}

/** Players stop at this level (XP keeps counting); admins show as ADMIN_LEVEL */
export const LEVEL_MAX = 100;
export const ADMIN_LEVEL = 999;

const LEVEL_TITLES = [
  { min: 100, emoji: '🌈', title: '무지개 전설' },
  { min: 70, emoji: '💫', title: '은하 과일러' },
  { min: 50, emoji: '🌟', title: '별빛 과일러' },
  { min: 30, emoji: '🔥', title: '불꽃 과일러' },
  { min: 20, emoji: '👑', title: '과일 왕' },
  { min: 15, emoji: '🍉', title: '수박 마스터' },
  { min: 12, emoji: '🍍', title: '파인애플' },
  { min: 9, emoji: '🍑', title: '복숭아' },
  { min: 7, emoji: '🍊', title: '한라봉' },
  { min: 5, emoji: '🍓', title: '딸기' },
  { min: 3, emoji: '🍒', title: '체리' },
  { min: 1, emoji: '🌱', title: '새싹' },
];

export interface LevelInfo {
  level: number;
  title: string;
  emoji: string;
  xp: number;
  /** XP at which the current level started */
  floor: number;
  /** XP needed for the next level (the same as floor at the top) */
  next: number;
  /** At the top: Lv.100 for players, Lv.999 for admins */
  max: boolean;
}

/** Cumulative XP needed to reach a level: 0, 100, 300, 600, 1000, … */
export const xpForLevel = (level: number) => 50 * level * (level - 1);

export function levelInfo(xp: number): LevelInfo {
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + 0.08 * xp)) / 2));
  while (xpForLevel(level + 1) <= xp) level++;
  while (level > 1 && xpForLevel(level) > xp) level--;
  level = Math.min(LEVEL_MAX, level);
  const t = LEVEL_TITLES.find((x) => level >= x.min)!;
  const max = level >= LEVEL_MAX;
  return { level, title: t.title, emoji: t.emoji, xp, floor: xpForLevel(level), next: max ? xpForLevel(level) : xpForLevel(level + 1), max };
}

/** Admins skip levels: always Lv.999 (the emoji stays the one their XP earned: it's also the default avatar) */
export const adminLevel = (info: LevelInfo): LevelInfo => ({ ...info, level: ADMIN_LEVEL, title: '운영진', max: true, floor: info.xp, next: info.xp });

/** Where a level is shown, 운영진 get the shield as its icon */
export const ADMIN_LEVEL_EMOJI = '🛡️';

/** 운영진 (Lv.999 on their cards) */
export const isAdminLevel = (level: number) => level >= ADMIN_LEVEL;
/** How a level is written: "Lv.12", and "🛡️ Lv.999" for 운영진 */
export const levelLabel = (level: number) => `${isAdminLevel(level) ? `${ADMIN_LEVEL_EMOJI} ` : ''}Lv.${level}`;
/** The icon in front of a level: the tier's fruit, or 🛡️ for 운영진 */
export const levelIcon = (info: LevelInfo) => (isAdminLevel(info.level) ? ADMIN_LEVEL_EMOJI : info.emoji);

/**
 * Coins for reaching a level: 100 each time, more at the milestones, where a level reward item
 * (lv_* in the shop) unlocks as well
 */
export const LEVEL_MILESTONES = [5, 10, 20, 30, 40, 50, 70, 100];
export const levelUpCoins = (level: number) => 100 + (LEVEL_MILESTONES.includes(level) ? level * 100 : 0);

// ───────── History ─────────

export function loadHistory(): HistoryEntry[] {
  const list = read<HistoryEntry[]>(HISTORY_KEY, []);
  return Array.isArray(list) ? list.filter((h) => h && GAME_TYPES.includes(h.game)) : [];
}

export function pushHistory(list: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  const next = [entry, ...list].slice(0, HISTORY_LIMIT);
  write(HISTORY_KEY, next);
  return next;
}

/** Wipe this device's play records (stats, history, legacy best scores). */
export function clearLocalProgress(): void {
  try {
    localStorage.removeItem(STATS_KEY);
    localStorage.removeItem(HISTORY_KEY);
    Object.values(LEGACY_BEST_KEYS).forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

// ───────── Daily streak ─────────

const STREAK_KEY = 'fruit_arcade_streak';

export interface StreakState {
  /** Last day (YYYY-MM-DD) a round was finished */
  last: string;
  count: number;
}

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const loadStreak = (): StreakState => read<StreakState>(STREAK_KEY, { last: '', count: 0 });

/** Streak as it stands today (0 once a whole day was missed). */
export function currentStreak(s: StreakState, now = new Date()): number {
  const yesterday = dayKey(new Date(now.getTime() - 86400000));
  return s.last === dayKey(now) || s.last === yesterday ? s.count : 0;
}

/** Record a finished round; returns the new state and whether today extended the streak. */
export function bumpStreak(s: StreakState, now = new Date()): { state: StreakState; extended: boolean } {
  const today = dayKey(now);
  if (s.last === today) return { state: s, extended: false };
  const state = { last: today, count: currentStreak(s, now) + 1 };
  write(STREAK_KEY, state);
  return { state, extended: true };
}
