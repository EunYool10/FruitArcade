// Friend rewards and invite links, kept free of Firebase so windows can use them without loading it

/** Coins for having this many friends, each paid once (statistics.friendTier = tiers paid) */
export const FRIEND_REWARDS: { friends: number; coins: number }[] = [
  { friends: 1, coins: 100 },
  { friends: 3, coins: 200 },
  { friends: 5, coins: 300 },
  { friends: 10, coins: 500 },
];

/** How many friend rewards this many friends has reached */
export const friendTierFor = (friends: number) => FRIEND_REWARDS.filter((r) => friends >= r.friends).length;

/** Coins for the friend rewards after `from` up to `to` */
export const friendTierCoins = (from: number, to: number) =>
  FRIEND_REWARDS.slice(Math.max(0, from), Math.max(0, to)).reduce((sum, r) => sum + r.coins, 0);

/** The next friend reward still to reach, or null when all are paid */
export const nextFriendReward = (tier: number) => FRIEND_REWARDS[tier] ?? null;

/** A welcome gift for joining through a friend's invite link (once per account) */
export const INVITE_COINS = 100;

const INVITE_KEY = 'fruit_arcade_invite';
const CODE_RE = /^[A-Z0-9]{8}$/;

/** The link a player shares to invite friends: opening it sends them a friend request */
export const inviteLink = (code: string) => `${window.location.origin}${window.location.pathname}#invite=${code}`;

/** An invite code arriving in the address (#invite=CODE): kept on the device until it's used */
export function takeInviteFromUrl(): string | null {
  const m = window.location.hash.match(/[#&]invite=([A-Za-z0-9-]+)/);
  if (!m) return null;
  history.replaceState(null, '', window.location.pathname + window.location.search);
  const code = m[1].toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!CODE_RE.test(code)) return null;
  try {
    localStorage.setItem(INVITE_KEY, code);
  } catch {
    // ignore
  }
  return code;
}

export function pendingInvite(): string | null {
  try {
    const code = localStorage.getItem(INVITE_KEY);
    return code && CODE_RE.test(code) ? code : null;
  } catch {
    return null;
  }
}

export function clearInvite(): void {
  try {
    localStorage.removeItem(INVITE_KEY);
  } catch {
    // ignore
  }
}
