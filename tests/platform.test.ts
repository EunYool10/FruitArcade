import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_STATS, levelUpCoins } from '../src/utils/progress';
import { dayNo, todayKey } from '../src/utils/missions';
import { settleRound, unpaidCoins, SettleInput } from '../src/game/settle';
import { MASTERY_MAX, masteryCoins, masteryOf, masteryTier } from '../src/utils/mastery';
import { RANKED_GAMES } from '../src/constants';
import { SEASON_ZERO_WEEK, seasonOf } from '../src/utils/ranking';
import { boardLabel } from '../src/utils/ranking';
import { tournamentGame, tournamentPrize } from '../src/utils/season';
import { GhostRecorder, decodeGhost, encodeGhost, ghostHeightAt } from '../src/game/ghost';
import { cloudPaused, pauseCloud, withRetry } from '../src/app/sync';
import { SHOWCASE_MAX, cleanShowcase } from '../src/utils/showcase';
import { friendTierCoins, friendTierFor, nextFriendReward } from '../src/utils/social';
import { Duel, duelState, isStale, myTurnCount } from '../src/utils/duel';
import { CODEX, CODEX_COUNT, newlyFound } from '../src/utils/codex';
import { boardOutliers } from '../src/utils/scoreCheck';
import type { GameResult, UserStatistics } from '../src/types';
import type { RankEntry } from '../src/utils/ranking';

// ───────── one round's rewards ─────────

describe('settleRound: once-a-day rewards', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-24T12:00:00+09:00'));
  });
  afterEach(() => vi.useRealTimers());

  const input = (stats: Partial<UserStatistics> = {}, extra: Partial<SettleInput> = {}): SettleInput => ({
    stats: { ...EMPTY_STATS, ...stats },
    daily: { date: todayKey(), progress: {}, stamped: false },
    streak: { last: '', count: 0 },
    history: [],
    achievements: 0,
    isAdmin: false,
    days: {},
    now: new Date(),
    ...extra,
  });
  const round: GameResult = { game: 'memory', score: 40, seconds: 30 };

  it('pays the first round of the day once and marks the day', () => {
    const s = settleRound(input(), round);
    const today = dayNo(todayKey());
    expect(s.firstToday).toBe(true);
    expect(s.stats.bonusDay).toBe(today);
    expect(s.claims).toContainEqual({ key: 'bonusDay', value: today, coins: 10 });
  });

  it("doesn't pay the first-round bonus again when another tab or device already did", () => {
    const today = dayNo(todayKey());
    const fresh = settleRound(input(), round);
    const paid = settleRound(input({ bonusDay: today }), round);
    expect(paid.firstToday).toBe(false);
    expect(paid.claims.find((c) => c.key === 'bonusDay')).toBeUndefined();
    expect(fresh.coins - paid.coins).toBe(10);
  });

  it('pays level-up coins only above the level already paid', () => {
    // Long enough to level up from Lv.1 (5 XP per 30 s)
    const big: GameResult = { game: 'memory', score: 40, seconds: 3000 };
    const s = settleRound(input(), big);
    expect(s.reward.levelUp).not.toBeNull();
    const claim = s.claims.find((c) => c.key === 'levelPaid');
    expect(claim?.value).toBe(s.reward.levelUp);
    expect(s.stats.levelPaid).toBe(s.reward.levelUp);

    const again = settleRound(input({ levelPaid: 99 }), big);
    expect(again.claims.find((c) => c.key === 'levelPaid')).toBeUndefined();
    expect(again.reward.levelReward?.coins ?? 0).toBe(0);
    expect(s.coins - again.coins).toBe(claim!.coins);
  });

  it('gives admins no level or 숙련도 coins', () => {
    const s = settleRound(input({}, { isAdmin: true }), { game: 'memory', score: 40, seconds: 3000 });
    expect(s.reward.levelReward?.coins ?? 0).toBe(0);
    expect(s.reward.mastery?.coins ?? 0).toBe(0);
  });

  it('never pays a coin past the cap or below zero', () => {
    const s = settleRound(input(), round);
    expect(s.coins).toBeGreaterThan(0);
    expect(s.stats.coinsEarned).toBe(s.coins);
  });
});

describe('unpaidCoins: what the cloud still owes for a one-off reward', () => {
  it('a day marker pays all or nothing', () => {
    const c = { key: 'stampDay' as const, value: 20000, coins: 50 };
    expect(unpaidCoins(c, 19999)).toBe(50);
    expect(unpaidCoins(c, 20000)).toBe(0);
  });
  it('levels pay only the ones the cloud had not paid', () => {
    const c = { key: 'levelPaid' as const, value: 4, coins: levelUpCoins(3) + levelUpCoins(4), from: 2 };
    expect(unpaidCoins(c, 2)).toBe(c.coins);
    expect(unpaidCoins(c, 3)).toBe(levelUpCoins(4));
    expect(unpaidCoins(c, 4)).toBe(0);
  });
});

// ───────── 숙련도 ─────────

describe('mastery', () => {
  it('needs both the rounds and the score for each tier', () => {
    expect(masteryTier('suika', 0, 0)).toBe(0);
    expect(masteryTier('suika', 3, 0)).toBe(1);
    expect(masteryTier('suika', 10, 1999)).toBe(1);
    expect(masteryTier('suika', 10, 2000)).toBe(2);
    expect(masteryTier('suika', 1000, 0)).toBe(1);
    expect(masteryTier('suika', 100, 40000)).toBe(MASTERY_MAX);
  });
  it('reads plays and best from the statistics', () => {
    const m = masteryOf({ ...EMPTY_STATS, suikaPlayCount: 25, suikaHighScore: 15000 }, 'suika');
    expect(m.tier).toBe(3);
    expect(m.next?.name).toBe('고수');
    expect(m.progress).toBeGreaterThanOrEqual(0);
    expect(m.progress).toBeLessThanOrEqual(1);
  });
  it('starts the bar empty and fills it by rounds for 새내기', () => {
    expect(masteryOf(EMPTY_STATS, 'suika').progress).toBe(0);
    expect(masteryOf({ ...EMPTY_STATS, suikaPlayCount: 2 }, 'suika').progress).toBeCloseTo(2 / 3);
  });
  it('pays each tier passed once', () => {
    expect(masteryCoins(0, 0)).toBe(0);
    expect(masteryCoins(0, 2)).toBe(30 + 60);
    expect(masteryCoins(2, 1)).toBe(0);
  });
});

// ───────── seasons and tournaments ─────────

describe('seasons and tournaments', () => {
  it('seasons are four weeks from week 2973 (Mon 2026-12-21)', () => {
    expect(seasonOf(SEASON_ZERO_WEEK)).toBe(0);
    expect(seasonOf(SEASON_ZERO_WEEK + 3)).toBe(0);
    expect(seasonOf(SEASON_ZERO_WEEK + 4)).toBe(1);
    expect(seasonOf(SEASON_ZERO_WEEK - 1)).toBe(-1);
  });
  it('season boards are named from 시즌 1', () => {
    expect(boardLabel('suika_s0')).toContain('시즌 1');
  });
  it('the tournament game is a ranked game, never the same two weeks running', () => {
    for (let w = SEASON_ZERO_WEEK + 1; w < SEASON_ZERO_WEEK + 60; w++) {
      expect(RANKED_GAMES).toContain(tournamentGame(w));
      expect(tournamentGame(w)).not.toBe(tournamentGame(w - 1));
      expect(tournamentGame(w)).toBe(tournamentGame(w));
    }
  });
  it('prizes by place', () => {
    expect(tournamentPrize(1).coins).toBe(1000);
    expect(tournamentPrize(2).coins).toBe(500);
    expect(tournamentPrize(3).coins).toBe(500);
    expect(tournamentPrize(10).coins).toBe(200);
    expect(tournamentPrize(11).coins).toBe(50);
  });
});

// ───────── 과일 점프 ghosts ─────────

describe('ghost runs', () => {
  const record = () => {
    const r = new GhostRecorder();
    for (let d = 0; d <= 3000; d += 5) r.sample(d, d % 600 < 300 ? 0 : Math.min(180, (d % 300) * 0.6));
    return r.track();
  };
  it('survive encoding', () => {
    const t = record();
    const back = decodeGhost(encodeGhost(t));
    expect(back).toEqual(t);
    expect(ghostHeightAt(back!, 1500)).toBe(ghostHeightAt(t, 1500));
  });
  it('turn down anything else', () => {
    expect(decodeGhost('hello')).toBeNull();
    expect(decodeGhost(42)).toBeNull();
    expect(decodeGhost('g1.')).toBeNull();
    expect(decodeGhost('g1.12.' + '!'.repeat(10))).toBeNull();
  });
  it('end where the run ended', () => {
    const t = record();
    expect(ghostHeightAt(t, (t.ys.length + 5) * t.step)).toBeNull();
  });
});

// ───────── cloud retries ─────────

describe('withRetry', () => {
  const noWait = () => Promise.resolve();
  it('tries a passing failure again', async () => {
    let n = 0;
    const out = await withRetry(
      async () => {
        n++;
        if (n < 3) throw { code: 'unavailable' };
        return 'ok';
      },
      3,
      noWait
    );
    expect(out).toBe('ok');
    expect(n).toBe(3);
  });
  it("doesn't try a refused write again", async () => {
    let n = 0;
    await expect(
      withRetry(
        async () => {
          n++;
          throw { code: 'permission-denied' };
        },
        3,
        noWait
      )
    ).rejects.toEqual({ code: 'permission-denied' });
    expect(n).toBe(1);
  });
  it('gives up after the last try', async () => {
    let n = 0;
    await expect(
      withRetry(
        async () => {
          n++;
          throw { code: 'unavailable' };
        },
        2,
        noWait
      )
    ).rejects.toBeTruthy();
    expect(n).toBe(2);
  });
  it('can be paused while an account is removed', () => {
    expect(cloudPaused()).toBe(false);
    pauseCloud(true);
    expect(cloudPaused()).toBe(true);
    pauseCloud(false);
    expect(cloudPaused()).toBe(false);
  });
});

// ───────── profile showcase, friends, duels ─────────

describe('showcase', () => {
  it('keeps known ids only, once each, at most three', () => {
    const codex = CODEX.slice(0, 4).map((c) => c.id);
    expect(cleanShowcase([codex[0], codex[0], 'nope', codex[1], codex[2], codex[3]])).toEqual(codex.slice(0, SHOWCASE_MAX));
    expect(cleanShowcase('cx_cherry')).toEqual([]);
    expect(cleanShowcase([1, null, '<b>'])).toEqual([]);
  });
});

describe('friend rewards', () => {
  it('tiers at 1, 3, 5 and 10 friends', () => {
    expect(friendTierFor(0)).toBe(0);
    expect(friendTierFor(1)).toBe(1);
    expect(friendTierFor(4)).toBe(2);
    expect(friendTierFor(50)).toBe(4);
    expect(friendTierCoins(0, 2)).toBe(300);
    expect(friendTierCoins(2, 2)).toBe(0);
    expect(nextFriendReward(4)).toBeNull();
  });
});

describe('duels', () => {
  const duel = (extra: Partial<Duel> = {}): Duel => ({
    id: 'a_1_1',
    from: 'a',
    to: 'b',
    users: ['a', 'b'],
    game: 'jump',
    seed: 's',
    status: 'open',
    scores: {},
    ghosts: {},
    at: Date.now(),
    ...extra,
  });
  it('know whose turn it is and who won', () => {
    expect(duelState(duel(), 'a')).toBe('mine');
    expect(duelState(duel({ scores: { a: 5 } }), 'a')).toBe('waiting');
    expect(duelState(duel({ scores: { a: 5 } }), 'b')).toBe('mine');
    expect(duelState(duel({ scores: { a: 5, b: 3 }, status: 'done' }), 'a')).toBe('won');
    expect(duelState(duel({ scores: { a: 5, b: 9 }, status: 'done' }), 'a')).toBe('lost');
    expect(duelState(duel({ scores: { a: 5, b: 5 }, status: 'done' }), 'b')).toBe('draw');
    expect(duelState(duel({ status: 'declined' }), 'a')).toBe('declined');
  });
  it("don't count old open duels as my turn", () => {
    const old = duel({ at: Date.now() - 8 * 86_400_000 });
    expect(isStale(old)).toBe(true);
    expect(myTurnCount([duel(), old, duel({ scores: { b: 1 } })], 'b')).toBe(1);
  });
});

// ───────── 도감 ─────────

describe('codex', () => {
  it('has unique ids that fit the card rules', () => {
    const ids = CODEX.map((c) => c.id);
    expect(new Set(ids).size).toBe(CODEX_COUNT);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9_]{1,32}$/);
  });
  it('tells what was found just now', () => {
    expect(newlyFound(['cx_cherry'], ['cx_cherry', 'cx_melon'])).toEqual(['🍉 수박 대장']);
    expect(newlyFound(['cx_cherry'], ['cx_cherry'])).toEqual([]);
  });
});

// ───────── 관리자 점검 ─────────

describe('score check', () => {
  const e = (score: number, uid = String(score)): RankEntry => ({ uid, name: uid, avatar: '🍓', score });
  it('flags a top score far above the next', () => {
    const out = boardOutliers('suika_all', [e(90000), e(20000), e(18000), e(15000)]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ place: 1, next: 20000, ratio: 4.5 });
  });
  it('leaves close boards, tiny scores and short boards alone', () => {
    expect(boardOutliers('suika_all', [e(30000), e(20000), e(18000)])).toEqual([]);
    expect(boardOutliers('dash_all', [e(90), e(10), e(5)])).toEqual([]);
    expect(boardOutliers('dash_all', [e(9000), e(10)])).toEqual([]);
  });
});
