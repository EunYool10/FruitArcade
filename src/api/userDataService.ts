import { User } from 'firebase/auth';
import { DocumentData, doc, getDoc, runTransaction, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firestore';
import { GameResult, GameSettings, UnlockedAchievements, UserStatistics } from '../types';
import { EMPTY_STATS, applyResult, capCoins, coinBalance, mergeStats, sameStats } from '../utils/progress';
import type { Claim } from '../game/settle';
import { unpaidCoins } from '../game/settle';
import { PlayerProfile } from '../utils/profile';
import { googlePhotoOf } from '../utils/ranking';

/** Raw cloud values; the app merges them with what this device already has. */
export interface CloudData {
  statistics: Partial<UserStatistics>;
  achievements: UnlockedAchievements;
  settings: Partial<GameSettings>;
  /** Nickname / fruit avatar chosen in the app (empty strings when never set) */
  custom: PlayerProfile;
  /** When an admin last changed the look ('' = never) */
  modAt: string;
  /** Shop items bought (item id → purchase date) */
  inventory: Record<string, string>;
  /** Puzzle stage → best stars */
  stages: Record<string, number>;
}

const userRef = (uid: string) => doc(db, 'users', uid);

const customOf = (p: DocumentData | undefined): PlayerProfile => ({
  nickname: p?.nickname || '',
  avatar: p?.avatar || '',
  title: p?.title || '',
  frame: p?.frame || '',
});

/** Load the user's document, creating it on first login. */
export async function loadUserData(user: User): Promise<CloudData> {
  const ref = userRef(user.uid);
  const snap = await getDoc(ref);
  const now = new Date().toISOString();
  const displayName = user.displayName || '게이머';

  if (snap.exists()) {
    const data = snap.data();
    // Awaited so it can't collide with the stats transaction that runs right after
    await updateDoc(ref, {
      'profile.lastLoginAt': now,
      'profile.displayName': displayName,
      'profile.photoURL': googlePhotoOf(user),
    }).catch(() => {});
    return {
      statistics: data.statistics || {},
      achievements: data.achievements || {},
      settings: data.settings || {},
      custom: customOf(data.profile),
      modAt: typeof data.profile?.modAt === 'string' ? data.profile.modAt : '',
      inventory: data.inventory && typeof data.inventory === 'object' ? data.inventory : {},
      stages: data.stages && typeof data.stages === 'object' ? data.stages : {},
    };
  }

  await setDoc(ref, {
    profile: { uid: user.uid, displayName, email: user.email, photoURL: googlePhotoOf(user), createdAt: now, lastLoginAt: now },
    statistics: EMPTY_STATS,
    achievements: {},
    settings: {},
  });
  return { statistics: {}, achievements: {}, settings: {}, custom: customOf(undefined), modAt: '', inventory: {}, stages: {} };
}

export interface RoundSave {
  stamp: boolean;
  streak: number;
  /** Every coin the round paid on the device, one-off rewards included */
  coins: number;
  /** The daily special challenge was cleared */
  special: boolean;
  /** One-off rewards in `coins` (see settleRound) */
  claims: Claim[];
}

/**
 * Atomically add one finished round to the cloud stats (safe with several devices). A one-off
 * reward that another device already took today is cancelled here: its coins count as spent, so
 * the balance comes out right on every device once they merge (both counters only grow).
 * Returns the new cloud stats and how many coins were cancelled.
 */
export function recordCloudResult(uid: string, result: GameResult, save: RoundSave): Promise<{ stats: UserStatistics; voided: number }> {
  const ref = userRef(uid);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const current: UserStatistics = { ...EMPTY_STATS, ...(snap.data()?.statistics || {}) };
    let voided = 0;
    let stamp = save.stamp;
    let special = save.special;
    for (const c of save.claims) {
      const unpaid = unpaidCoins(c, Number(current[c.key]) || 0);
      voided += Math.max(0, c.coins - unpaid);
      if (unpaid === 0 && c.key === 'stampDay') stamp = false;
      if (unpaid === 0 && c.key === 'specialDay') special = false;
    }
    const next = applyResult(current, result, stamp, save.streak, save.coins);
    if (special) next.specialClears = (next.specialClears || 0) + 1;
    for (const c of save.claims) next[c.key] = Math.max(Number(next[c.key]) || 0, c.value);
    next.coinsSpent += voided;
    const stats = capCoins(next);
    tx.update(ref, { statistics: stats });
    return { stats, voided };
  });
}

/**
 * Buy a shop item in one transaction: the balance is checked against the cloud (so two devices
 * can't spend the same coins) and the item lands in the inventory together with the payment.
 * Throws 'coins' when the coins aren't there.
 */
export function buyInCloud(uid: string, local: UserStatistics, itemId: string, price: number, at: string): Promise<UserStatistics> {
  const ref = userRef(uid);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() ?? {};
    const merged = mergeStats({ ...EMPTY_STATS, ...(data.statistics || {}) }, local);
    if (data.inventory?.[itemId]) {
      if (!sameStats(merged, { ...EMPTY_STATS, ...(data.statistics || {}) })) tx.update(ref, { statistics: merged });
      return merged;
    }
    if (coinBalance(merged) < price) throw new Error('coins');
    const next = { ...merged, coinsSpent: merged.coinsSpent + Math.max(0, Math.round(price)) };
    tx.update(ref, { statistics: next, [`inventory.${itemId}`]: at });
    return next;
  });
}

/**
 * A reward paid at most once (a tournament week, a friend-count tier, an invite gift): pays when
 * the cloud's `key` is still below `value`, and moves it up. `add` raises other counters with it.
 */
export function claimOnce(
  uid: string,
  local: UserStatistics,
  key: keyof Omit<UserStatistics, 'lastPlayedAt'>,
  value: number,
  coins: number,
  add: Partial<Record<keyof Omit<UserStatistics, 'lastPlayedAt'>, number>> = {}
): Promise<{ stats: UserStatistics; paid: boolean }> {
  const ref = userRef(uid);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cloud = { ...EMPTY_STATS, ...(snap.data()?.statistics || {}) };
    const merged = mergeStats(cloud, local);
    if ((Number(cloud[key]) || 0) >= value) {
      if (!sameStats(merged, cloud)) tx.update(ref, { statistics: merged });
      return { stats: merged, paid: false };
    }
    const next: UserStatistics = { ...merged, [key]: value, coinsEarned: merged.coinsEarned + Math.max(0, Math.round(coins)) };
    for (const [k, n] of Object.entries(add)) {
      const field = k as keyof typeof add;
      next[field] = Math.max(Number(merged[field]) || 0, (Number(cloud[field]) || 0) + (n ?? 0));
    }
    const stats = capCoins(next);
    tx.update(ref, { statistics: stats });
    return { stats, paid: true };
  });
}

/** The parts of the cloud copy that other devices change, for a quick catch-up */
export async function loadCloudProgress(uid: string): Promise<Pick<CloudData, 'statistics' | 'achievements' | 'inventory' | 'stages'> | null> {
  const snap = await getDoc(userRef(uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    statistics: data.statistics || {},
    achievements: data.achievements || {},
    inventory: data.inventory && typeof data.inventory === 'object' ? data.inventory : {},
    stages: data.stages && typeof data.stages === 'object' ? data.stages : {},
  };
}

/** Push this device's stats up without ever lowering what the cloud already has. */
export function pushMergedStats(uid: string, local: UserStatistics): Promise<UserStatistics> {
  const ref = userRef(uid);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cloud = { ...EMPTY_STATS, ...(snap.data()?.statistics || {}) };
    const merged = mergeStats(cloud, local);
    if (!sameStats(merged, cloud)) tx.update(ref, { statistics: merged });
    return merged;
  });
}

export async function resetCloudStats(uid: string): Promise<void> {
  await updateDoc(userRef(uid), { statistics: EMPTY_STATS });
}

export async function saveAchievements(uid: string, achievements: UnlockedAchievements): Promise<void> {
  await updateDoc(userRef(uid), { achievements });
}

export async function saveUserSettings(uid: string, settings: GameSettings): Promise<void> {
  await updateDoc(userRef(uid), { settings });
}

export async function saveProfileCustom(uid: string, p: PlayerProfile): Promise<void> {
  await updateDoc(userRef(uid), { 'profile.nickname': p.nickname, 'profile.avatar': p.avatar, 'profile.title': p.title, 'profile.frame': p.frame });
}

export async function saveStages(uid: string, stages: Record<string, number>): Promise<void> {
  await updateDoc(userRef(uid), { stages });
}

/** The look as it is in the cloud, to catch an admin's change while the app stays open */
export async function loadCloudLook(uid: string): Promise<{ custom: PlayerProfile; modAt: string }> {
  const p = (await getDoc(userRef(uid))).data()?.profile;
  return { custom: customOf(p), modAt: typeof p?.modAt === 'string' ? p.modAt : '' };
}

/** Items an admin gave this player (ownerGifts/{uid}); [] when none */
export async function loadOwnerGifts(uid: string): Promise<string[]> {
  const snap = await getDoc(doc(db, 'ownerGifts', uid));
  const items = snap.exists() ? snap.data().items : [];
  return Array.isArray(items) ? items.filter((id): id is string => typeof id === 'string') : [];
}

export async function saveInventory(uid: string, inventory: Record<string, string>): Promise<void> {
  await updateDoc(userRef(uid), { inventory });
}
