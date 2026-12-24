import { GameResult, GameReward, HistoryEntry, UserStatistics } from '../types';
import { GAME_ORDER } from '../constants';
import { DailyState, applyDaily, dayNo } from '../utils/missions';
import {
  StreakState,
  applyResult,
  bestKey,
  bumpStreak,
  capCoins,
  computeXp,
  levelInfo,
  levelUpCoins,
} from '../utils/progress';
import { SHOP_ITEMS, coinsFor } from '../utils/shop';
import { MASTERY_MAX, MASTERY_TIERS, masteryCoins, masteryOf, masteryRewardNames } from '../utils/mastery';
import { RECOMMENDED_COINS, clearsSpecial, recommendedFor, specialFor } from '../utils/special';
import { GAME_RECORD, bestCombo, hasRecord } from '../utils/records';
import { DayStats } from '../utils/dailyStats';
import { kstDay } from '../utils/ranking';

// One finished round → everything it changes: missions, streak, statistics, coins, level and
// 숙련도 rewards, the daily special challenge, and the achievements it earns. Pure apart from
// bumpStreak saving the streak, so the whole reward path can be tested without the app.

export interface SettleInput {
  stats: UserStatistics;
  daily: DailyState;
  streak: StreakState;
  /** Rounds before this one, newest first */
  history: HistoryEntry[];
  /** Unlocked achievements before the round (XP counts them) */
  achievements: number;
  /** Admins have unlimited coins: no coins for levels or 숙련도 */
  isAdmin: boolean;
  /** Per-day totals with this round already in */
  days: DayStats;
  now?: Date;
}

export interface Settlement {
  stats: UserStatistics;
  daily: DailyState;
  streak: StreakState;
  /** This round was the first of the day */
  firstToday: boolean;
  /** Today's special challenge was cleared now */
  special: boolean;
  /** All coins the round pays (bonuses included) */
  coins: number;
  /** For the result card (achievements and the challenge are added by the app) */
  reward: Omit<GameReward, 'achievements' | 'challenge'>;
  /** Achievement ids the round's progress earns */
  unlock: string[];
  /**
   * The day's one-off rewards in these coins: the cloud save pays each only while its marker is
   * behind there too (another device may have taken it already)
   */
  claims: Claim[];
}

/** A one-off reward: pays `coins` once the statistic `key` reaches `value` */
export interface Claim {
  key: 'stampDay' | 'specialDay' | 'recDay' | 'bonusDay' | 'levelPaid';
  value: number;
  coins: number;
  /** levelPaid only: the level the coins start after */
  from?: number;
}

/** Coins a claim gives that the cloud (with `paid` already in the marker) had not paid yet */
export function unpaidCoins(c: Claim, paid: number): number {
  if (c.key !== 'levelPaid') return paid >= c.value ? 0 : c.coins;
  let coins = 0;
  for (let l = Math.max(c.from ?? 0, paid) + 1; l <= c.value; l++) coins += levelUpCoins(l);
  return Math.min(coins, c.coins);
}

const WEEK_MS = 7 * 86_400_000;
/** The parts of coinsFor that are one-off: the mission stamp and the first round of the day */
const STAMP_COINS = 50;
const FIRST_TODAY_COINS = 10;

export function settleRound(input: SettleInput, result: GameResult): Settlement {
  const now = input.now ?? new Date();
  const prev = input.stats;
  const prevBest = prev[bestKey(result.game)];
  const newBest = !result.stage && result.score > 0 && result.score > prevBest;

  // Missions, streak, the special challenge and the recommended game. Each pays once a day: the
  // day markers in the statistics (shared by tabs and, through the cloud, by devices) say whether
  // it already did somewhere else
  const { state: afterMissions, completed, stampEarned: stampDone } = applyDaily(input.daily, result);
  const { state: streak, extended } = bumpStreak(input.streak, now);
  const today = dayNo(afterMissions.date);
  const stampEarned = stampDone && (prev.stampDay || 0) < today;
  const firstToday = extended && (prev.bonusDay || 0) < today;
  const challenge = specialFor(afterMissions.date);
  const special = !afterMissions.special && (prev.specialDay || 0) < today && clearsSpecial(challenge, result);
  const recommended = recommendedFor(afterMissions.date, input.history);
  const recBonus = !afterMissions.rec && (prev.recDay || 0) < today && !result.stage && result.game === recommended;
  const daily: DailyState = { ...afterMissions, special: !!afterMissions.special || special, rec: !!afterMissions.rec || recBonus };

  // Statistics without this round's coins (levels and 숙련도 don't depend on coins)
  let base = applyResult(prev, result, stampEarned, streak.count, 0);
  if (special) base = { ...base, specialClears: (base.specialClears || 0) + 1 };

  const before = levelInfo(computeXp(prev, input.achievements));
  const after = levelInfo(computeXp(base, input.achievements));
  const levelFrom = Math.max(before.level, prev.levelPaid || 0);
  let levelCoins = 0;
  if (!input.isAdmin) for (let l = levelFrom + 1; l <= after.level; l++) levelCoins += levelUpCoins(l);
  const levelItems = SHOP_ITEMS.filter((i) => i.level && i.level > before.level && i.level <= after.level).map((i) => i.name);

  const m0 = masteryOf(prev, result.game).tier;
  const m1 = masteryOf(base, result.game).tier;
  const mCoins = input.isAdmin ? 0 : masteryCoins(m0, m1);
  const mItems: string[] = [];
  for (let t = m0 + 1; t <= m1; t++) mItems.push(...masteryRewardNames(result.game, t));

  const coins =
    coinsFor(result, { newBest, stamp: stampEarned, firstToday }) +
    levelCoins +
    mCoins +
    (special ? challenge.coins : 0) +
    (recBonus ? RECOMMENDED_COINS : 0);

  const claims: Claim[] = [];
  if (stampEarned) claims.push({ key: 'stampDay', value: today, coins: STAMP_COINS });
  if (firstToday) claims.push({ key: 'bonusDay', value: today, coins: FIRST_TODAY_COINS });
  if (special) claims.push({ key: 'specialDay', value: today, coins: challenge.coins });
  if (recBonus) claims.push({ key: 'recDay', value: today, coins: RECOMMENDED_COINS });
  if (after.level > levelFrom) claims.push({ key: 'levelPaid', value: after.level, coins: levelCoins, from: levelFrom });
  const marked = { ...base };
  for (const c of claims) marked[c.key] = Math.max(marked[c.key] || 0, c.value);
  const stats = capCoins({ ...marked, coinsEarned: marked.coinsEarned + coins });

  // A new best combo (from 2 up, and puzzle stages don't count)
  const comboWas = bestCombo(prev, result.game);
  const comboNow = bestCombo(stats, result.game);
  const comboRecord =
    hasRecord(result.game) && comboNow > comboWas && comboNow >= 2
      ? { label: GAME_RECORD[result.game].label, value: `${comboNow}${GAME_RECORD[result.game].unit}` }
      : null;

  // Achievements this round's progress earns
  const unlock: string[] = [];
  const unlockIf = (cond: boolean, id: string) => cond && unlock.push(id);
  unlockIf(after.level >= 5, 'level_5');
  unlockIf(after.level >= 10, 'level_10');
  unlockIf(stats.missionStamps >= 1, 'stamp_1');
  unlockIf(stats.missionStamps >= 10, 'stamp_10');
  unlockIf(streak.count >= 3, 'streak_3');
  unlockIf(streak.count >= 7, 'streak_7');
  unlockIf(streak.count >= 30, 'streak_30');
  unlockIf(result.game === 'suika' && result.score >= 10000, 'suika_10000');
  unlockIf(result.game === 'suika' && result.score >= 100000, 'suika_100000');
  const tiers = GAME_ORDER.map((g) => masteryOf(stats, g).tier);
  unlockIf(tiers.some((t) => t >= MASTERY_MAX), 'master_first');
  unlockIf(tiers.filter((t) => t >= 3).length >= 3, 'mastery_three');
  unlockIf((stats.specialClears || 0) >= 1, 'special_1');
  unlockIf((stats.specialClears || 0) >= 10, 'special_10');
  const hour = now.getHours();
  unlockIf(hour < 5, 'night_owl');
  unlockIf(hour >= 5 && hour < 7, 'early_bird');
  const todayPlays = input.days[kstDay(now.getTime())] ?? {};
  unlockIf(GAME_ORDER.every((g) => (todayPlays[g]?.plays ?? 0) > 0), 'all_rounder');
  unlockIf(Object.values(todayPlays).reduce((n, s) => n + (s?.plays ?? 0), 0) >= 20, 'marathon');
  unlockIf(!result.stage && Math.round(result.score) === 777, 'lucky_777');
  const last = Date.parse(prev.lastPlayedAt || '');
  unlockIf(Number.isFinite(last) && now.getTime() - last > WEEK_MS, 'comeback');

  return {
    stats,
    daily,
    streak,
    firstToday,
    special,
    coins,
    unlock,
    claims,
    reward: {
      xpGained: levelInfo(computeXp(stats, input.achievements)).xp - before.xp,
      newBest,
      prevBest,
      levelUp: after.level > before.level ? after.level : null,
      missions: completed.map((m) => m.text),
      streak: extended && streak.count > 1 ? streak.count : null,
      stamp: stampEarned,
      coins,
      levelReward: levelCoins > 0 || levelItems.length ? { coins: levelCoins, items: levelItems } : null,
      mastery: m1 > m0 ? { tier: m1, name: MASTERY_TIERS[m1].name, coins: mCoins, items: mItems } : null,
      special: special ? { text: challenge.text, coins: challenge.coins } : null,
      recommended: recBonus ? RECOMMENDED_COINS : 0,
      comboRecord,
    },
  };
}
