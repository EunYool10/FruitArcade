import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { User } from 'firebase/auth';
import { Achievement, Difficulty, GameResult, GameReward, GameSettings, GameType, MemoryConfig, ScreenType } from './types';
import { GAMES, GAME_ORDER, PLAY_SCREENS, RANKED_GAMES, SCREEN_GAME } from './constants';
import { Navbar, NavTarget } from './components/Navbar';
import { MobileTabBar } from './components/MobileTabBar';
import { Lobby, LobbyTarget } from './components/lobby/Lobby';
import { MemorySetup } from './components/MemoryGame/MemorySetup';
import type { SendResult } from './components/Modals/FriendsModal';
import { PauseModal } from './components/Modals/PauseModal';
import { lazyModal } from './components/ui/lazyModal';
import { ToastHost } from './components/ui/Toast';
import { PlayerView } from './components/ui/Avatar';
import { PlayerContext } from './components/PlayerContext';
import { ChallengeContext } from './components/ChallengeContext';
import { ChallengeModal } from './components/Modals/ChallengeModal';
import { RankContext } from './components/RankContext';
import { Tutorial, markSeen, tutorialSeen } from './components/game/Tutorial';
import { mergeStageProgress } from './components/PuzzleGame/stages';
import { ItemKind, SHOP_ITEMS, ShopItem, avatarItem, forSale, usableItems } from './utils/shop';
import { RankPeriod, RankResult, cleanPhoto, googlePhotoOf, kstWeek, publicName } from './utils/ranking';
import { maskBadWords } from './utils/badWords';
import { earnedTitles, wornTitle } from './utils/titles';
import { josa } from './utils/format';
import { recordDay } from './utils/dailyStats';
import { Challenge, challengeLink, takeChallengeFromUrl } from './utils/challenge';
import { randomSeed } from './utils/rng';
import {
  ACHIEVEMENT_DEFINITIONS,
  countUnlocked,
  getUnlockedAchievements,
  resetAchievements,
  unlockAchievement,
  unlockMany,
} from './utils/achievements';
import { EMPTY_STATS, XP, adminLevel, bestKey, clearLocalProgress, coinBalance, computeXp, currentStreak, levelInfo, loadStreak, mergeStats, pushHistory } from './utils/progress';
import { clearDays } from './utils/dailyStats';
import { AVATARS, PlayerProfile } from './utils/profile';
import { loadDaily } from './utils/missions';
import { playSound } from './utils/audio';
import { masteryMap } from './utils/mastery';
import { CODEX_COUNT, foundCodex, newlyFound } from './utils/codex';
import { Duel, DuelGame, duelState } from './utils/duel';
import { takeInviteFromUrl } from './utils/social';
import { SHOWCASE_MAX, ShowcaseItem, cleanShowcase, showcaseItem } from './utils/showcase';
import { CODEX } from './utils/codex';
import { endScoredRound, proveRound, queueClaim, startScoredRound, wakeScoreServer } from './api/scoreServer';
import type { PlayerCard } from './api/friendsService';
import type { Look } from './api/leaderboardService';
import { settleRound } from './game/settle';
import { GameScreen } from './game/GameScreen';
import { GhostTrack, clearBestGhost, decodeGhost, encodeGhost, loadBestGhost, saveBestGhost } from './game/ghost';
import { readJSON, writeJSON, useAppTheme, useCloudQueue, useScreenMusic, useToasts } from './app/hooks';
import { usePlayerData } from './app/usePlayerData';
import { useAuth } from './app/useAuth';
import { cloudApi, useCloudSync } from './app/useCloudSync';
import { useFriends, useReminders, useScoreQueue } from './app/useSocial';
import { useRewards } from './app/useRewards';
import { pauseCloud } from './app/sync';

// The app shell: screens, windows and the flow of a round. The parts live in src/app (data on
// the device, cloud sync, sign-in, friends, rewards), src/game (settling a round, the game
// screens) and src/utils (the rules of each system).

// Windows load their code the first time they open, not with the app
const AchievementsModal = lazyModal(() => import('./components/Modals/AchievementsModal').then((m) => m.AchievementsModal));
const PatchNotesModal = lazyModal(() => import('./components/Modals/PatchNotesModal').then((m) => m.PatchNotesModal));
const TermsModal = lazyModal(() => import('./components/Modals/TermsModal').then((m) => m.TermsModal));
const PlayerModal = lazyModal(() => import('./components/Modals/PlayerModal').then((m) => m.PlayerModal));
const SettingsModal = lazyModal(() => import('./components/Modals/SettingsModal').then((m) => m.SettingsModal));
const CreditsModal = lazyModal(() => import('./components/Modals/CreditsModal').then((m) => m.CreditsModal));
const AppsModal = lazyModal(() => import('./components/Modals/AppsModal').then((m) => m.AppsModal));
const ProfileModal = lazyModal(() => import('./components/Modals/ProfileModal').then((m) => m.ProfileModal));
const RecordsModal = lazyModal(() => import('./components/Modals/RecordsModal').then((m) => m.RecordsModal));
const LeaderboardModal = lazyModal(() => import('./components/Modals/LeaderboardModal').then((m) => m.LeaderboardModal));
const AdminModal = lazyModal(() => import('./components/Modals/AdminModal').then((m) => m.AdminModal));
const FeedbackModal = lazyModal(() => import('./components/Modals/FeedbackModal').then((m) => m.FeedbackModal));
const ShopModal = lazyModal(() => import('./components/Modals/ShopModal').then((m) => m.ShopModal));
const FriendsModal = lazyModal(() => import('./components/Modals/FriendsModal').then((m) => m.FriendsModal));
const CodexModal = lazyModal(() => import('./components/Modals/CodexModal').then((m) => m.CodexModal));

const rankApi = () => import('./api/leaderboardService');
const communityApi = () => import('./api/communityService');
const friendsApi = () => import('./api/friendsService');
const duelApi = () => import('./api/duelService');
const accountApi = () => import('./api/accountService');

const MEMORY_CFG_KEY = 'fruit_arcade_memory';
const DEFAULT_MEMORY: MemoryConfig = { mode: '4', previewTime: 2000, lifeLimit: 'infinite' };
/** Duels whose result was already shown on this device */
const DUELS_SEEN_KEY = 'fruit_arcade_duels_seen';

type ModalId = NavTarget | LobbyTarget | 'player';

/** A duel being played: the duel and the friend's name */
interface ActiveDuel {
  duel: Duel;
  name: string;
}

const Loading = () => (
  <div className="grid flex-1 place-items-center py-24 text-center">
    <div>
      <div className="text-5xl animate-bounce" aria-hidden="true">
        🍓
      </div>
      <p className="mt-2 font-display text-lg text-ink-2">불러오는 중...</p>
    </div>
  </div>
);

const seenDuels = (): string[] => {
  const list = readJSON<{ ids: string[] }>(DUELS_SEEN_KEY, { ids: [] }).ids;
  return Array.isArray(list) ? list : [];
};
const markDuelSeen = (id: string) => writeJSON(DUELS_SEEN_KEY, { ids: [id, ...seenDuels().filter((x) => x !== id)].slice(0, 60) });

export default function App() {
  const [screen, setScreen] = useState<ScreenType>('lobby');
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const [gameKey, setGameKey] = useState(0);
  const [roundActive, setRoundActive] = useState(false);
  const [autoStart, setAutoStart] = useState(false);
  const [memoryCfg, setMemoryCfg] = useState<MemoryConfig>(() => readJSON(MEMORY_CFG_KEY, DEFAULT_MEMORY));

  // Sign-in first: the work done at sign-in needs hooks further down, so it runs through a ref
  const onSignInRef = useRef<(u: User) => void>(() => {});
  const { user, userRef, isAdmin, login, logout, confirmIdentity, deleteSignIn } = useAuth((u) => onSignInRef.current(u));

  const data = usePlayerData();
  const { stats, statsRef, commitStats, settings, settingsRef, profile, inventory, inventoryRef, ownerGifts } = data;
  const { toast, pushToast } = useToasts();
  const cloudWrite = useCloudQueue(cloudApi);

  const [viewUid, setViewUid] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalId | null>(null);
  const [tutorialGame, setTutorialGame] = useState<GameType | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  // Friend challenges: one arriving by link, and the one being played
  const [incomingChallenge, setIncomingChallenge] = useState<Challenge | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<Challenge | null>(null);
  const activeChallengeRef = useRef<Challenge | null>(null);
  activeChallengeRef.current = activeChallenge;
  // 친구 대결 being played
  const [activeDuel, setActiveDuel] = useState<ActiveDuel | null>(null);
  const activeDuelRef = useRef<ActiveDuel | null>(null);
  activeDuelRef.current = activeDuel;
  /** Seed of the last round of each game, for share links */
  const roundSeeds = useRef<Partial<Record<GameType, string>>>({});
  /** 과일 점프: the last run's track (a duel sends it with the score) */
  const lastTrackRef = useRef<GhostTrack | null>(null);

  // Leaderboard: ranks after the last round, and which game the window opens on
  const [rank, setRank] = useState<RankResult | null>(null);
  const [rankGame, setRankGame] = useState<GameType>('suika');
  const [rankPeriod, setRankPeriod] = useState<RankPeriod>('day');
  const rankRequest = useRef(0);

  const isPlayScreen = PLAY_SCREENS.includes(screen);
  const isPlaying = isPlayScreen && roundActive;
  // Games freeze while paused or while any window covers them
  const gamePaused = isPaused || modal !== null || tutorialGame !== null;

  const resolvedTheme = useAppTheme(settings.theme);
  useScreenMusic(screen, settings.bgmEnabled, settings.bgmVolume, gamePaused);

  // ───────── who the player is ─────────

  const achievementCount = countUnlocked();
  const xpLevel = levelInfo(computeXp(stats, achievementCount));
  // Admins skip levels (Lv.999); QA mode shows the real one
  const level = isAdmin && !settings.qaMode ? adminLevel(xpLevel) : xpLevel;
  const streakNow = currentStreak(data.streak);
  // Titles: one per unlocked achievement, plus 주간 챔피언 for anyone who topped a weekly board
  const unlocked = getUnlockedAchievements();
  const wasChampion = stats.lastChampionWeek > 0;
  // QA mode (설정, admins only): the app treats the admin like any player, so they can test what
  // players get. Only the perks and admin tools switch off; the public name and the server's
  // admin rights stay as they are.
  const qaMode = isAdmin && settings.qaMode;
  const asAdmin = isAdmin && !settings.qaMode;
  const asAdminRef = useRef(asAdmin);
  asAdminRef.current = asAdmin;
  const mastery = useMemo(() => masteryMap(stats), [stats]);
  // Items in use: bought ones, the 운영진 series for admins, admins' gifts, and what levels,
  // 숙련도 and tournament wins earned
  const owned = usableItems(inventory, asAdmin, ownerGifts, xpLevel.level, { mastery, tournamentWins: stats.tournamentWins });
  const coins = asAdmin ? Infinity : coinBalance(stats);
  const titles = earnedTitles(unlocked, wasChampion, owned);
  const title = wornTitle(profile.title, unlocked, wasChampion, owned);
  // A bought avatar shows while it's owned; the free fruit always do
  const avatar = !profile.avatar || AVATARS.includes(profile.avatar) || owned[avatarItem(profile.avatar)?.id ?? ''] ? profile.avatar : '';
  const player: PlayerView = {
    name: maskBadWords(profile.nickname) || user?.displayName || '게스트',
    emoji: avatar || level.emoji,
    photo: avatar ? null : googlePhotoOf(user),
    isGuest: !user,
    title,
    frame: owned[profile.frame] ? profile.frame : '',
    // Shared links and images carry the same public name as the boards, not the Google name
    shareName: user ? publicName(profile.nickname, user.uid, isAdmin) : maskBadWords(profile.nickname) || '게스트',
    // The blue check is part of who the player is (like the name), so QA mode keeps it
    verified: isAdmin,
  };
  /** How the player appears on public boards: nickname (never the Google name), and the Google photo unless a fruit avatar is picked */
  const lookRef = useRef<Look>({ name: '', avatar: '' });
  lookRef.current = {
    name: publicName(profile.nickname, user?.uid ?? '', isAdmin),
    avatar: avatar || level.emoji,
    ...(title ? { title: title.id } : {}),
    ...(player.frame ? { frame: player.frame } : {}),
    ...(cleanPhoto(player.photo) ? { photo: player.photo! } : {}),
    ...(isAdmin ? { verified: true } : {}),
  };
  /** What friends see on my card (same public name as the boards) */
  const cardRef = useRef<PlayerCard>({ name: '', avatar: '', level: 1, achievements: 0, best: {} });
  const showcase = cleanShowcase(settings.showcase);
  cardRef.current = {
    ...lookRef.current,
    ...(showcase.length ? { showcase } : {}),
    level: level.level,
    achievements: achievementCount,
    best: Object.fromEntries(RANKED_GAMES.map((g) => [g, stats[bestKey(g)]])) as Partial<Record<GameType, number>>,
  };

  /** My bests as friends see them (the card shows only scores that reached the boards) */
  const [myBoardBest, setMyBoardBest] = useState<Partial<Record<GameType, number>>>({});
  useEffect(() => {
    if (modal !== 'player' || !user) return;
    let alive = true;
    friendsApi()
      .then((api) => api.getPlayer(user.uid))
      .then((me) => alive && setMyBoardBest(me?.best ?? {}))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [modal, user]);

  // ───────── friends, reminders, rewards ─────────

  const { myCode, friendBadge, duels, refreshFriendBadge, schedulePlayerSync, resetFriends } = useFriends({
    user,
    userRef,
    cardRef,
    idleLobby: screen === 'lobby' && modal === null,
    showPresence: settings.showPresence !== false,
  });
  const { remindersOn, remindersBusy, toggleReminders, refreshReminders, disableReminders } = useReminders(userRef, pushToast);
  const flushPending = useScoreQueue(user, lookRef, pushToast);
  const { syncCloud } = useCloudSync({ data, user, userRef, cloudWrite, pushToast });

  // ───────── achievements ─────────

  // Achievements unlocked together (e.g. at the end of a round) share one toast
  const pendingAchRef = useRef<Achievement[]>([]);
  // Achievements unlocked during the current round, listed on the result card
  const roundAchRef = useRef<string[]>([]);

  const flushAchievementToasts = useCallback(() => {
    const list = pendingAchRef.current;
    pendingAchRef.current = [];
    if (list.length === 0) return;
    playSound('victory', settingsRef.current);
    if (list.length === 1) pushToast({ icon: list[0].icon, title: list[0].title, sub: `업적 달성! +${XP.achievement} XP`, tone: 'mango' });
    else pushToast({ icon: '🏆', title: `업적 ${list.length}개 달성!`, sub: `+${XP.achievement * list.length} XP`, tone: 'mango' });
  }, [pushToast, settingsRef]);

  const handleUnlockAchieve = useCallback(
    (id: string) => {
      unlockAchievement(id, (ach) => {
        pendingAchRef.current.push(ach);
        roundAchRef.current.push(`${ach.icon} ${ach.title}`);
        if (pendingAchRef.current.length === 1) setTimeout(flushAchievementToasts, 60);
        const u = userRef.current;
        if (u) cloudWrite((api) => api.saveAchievements(u.uid, getUnlockedAchievements())).catch(() => {});
        data.bumpAchievements();
      });
    },
    [flushAchievementToasts, cloudWrite, userRef, data.bumpAchievements]
  );

  const { settleTournament, checkFriendRewards, redeemInvite } = useRewards({ userRef, statsRef, commitStats, cloudWrite, pushToast, unlock: handleUnlockAchieve });

  // 운영진 have every achievement; new ones get added the next time an admin signs in
  useEffect(() => {
    const u = userRef.current;
    if (!asAdmin || !u) return;
    const added = unlockMany(ACHIEVEMENT_DEFINITIONS.map((a) => a.id));
    if (!added.length) return;
    data.bumpAchievements();
    cloudWrite((api) => api.saveAchievements(u.uid, getUnlockedAchievements())).catch(() => {});
    pushToast({ icon: '🏆', title: `운영진이라 업적 ${added.length}개를 모두 달성했어요`, sub: '업적 칭호도 전부 달 수 있어요', tone: 'mango' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asAdmin]);

  // ───────── settings & look ─────────

  const updateSettings = (next: GameSettings) => {
    data.commitSettings(next);
    const u = userRef.current;
    if (u) cloudWrite((api) => api.saveUserSettings(u.uid, next)).catch(() => {});
  };

  // The top-bar button mutes or unmutes effects and music together
  const handleToggleSound = () => {
    const next = !(settings.sfxEnabled || settings.bgmEnabled);
    updateSettings({ ...settings, sfxEnabled: next, bgmEnabled: next });
    playSound('click', { sfxEnabled: next, volume: settings.volume });
  };

  // A changed nickname / avatar / title / frame shows up on the player's leaderboard entries
  // shortly after (debounced, so flipping through titles makes one update)
  const lookTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleLookSync = () => {
    schedulePlayerSync();
    if (lookTimer.current) clearTimeout(lookTimer.current);
    lookTimer.current = setTimeout(() => {
      const u = userRef.current;
      if (!u) return;
      rankApi()
        .then((api) => api.syncLook(u.uid, lookRef.current))
        .catch((err) => console.warn('Failed to refresh leaderboard look:', err));
    }, 2500);
  };

  const updateProfile = (next: PlayerProfile) => {
    data.commitProfile(next);
    const u = userRef.current;
    if (u) {
      cloudWrite((api) => api.saveProfileCustom(u.uid, next)).catch(() => {});
      scheduleLookSync();
    }
  };

  // The Google photo goes onto the boards and the card after sign-in (or when it changes)
  const boardPhoto = lookRef.current.photo ?? '';
  useEffect(() => {
    if (user && boardPhoto) scheduleLookSync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, boardPhoto]);

  // The admin check comes back after sign-in: then the blue check (and a worn 운영진 title or
  // frame) can go on the boards and the card
  useEffect(() => {
    if (asAdmin) scheduleLookSync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asAdmin]);

  // ───────── friends: coin gifts ─────────

  /** Sync my coins up first, send in one transaction (never tried twice), then take the new totals back */
  const sendCoins = async (to: string, amount: number): Promise<SendResult> => {
    const u = userRef.current;
    if (!u) return 'error';
    try {
      await cloudWrite(async (api) => {
        if (!asAdmin) await api.pushMergedStats(u.uid, data.freshStats());
        const f = await friendsApi();
        await f.sendCoins(u.uid, to, amount, asAdmin);
        if (!asAdmin) commitStats(mergeStats(statsRef.current, await api.pushMergedStats(u.uid, statsRef.current)));
      }, true);
      playSound('star', settings);
      return 'ok';
    } catch (err) {
      const msg = (err as Error)?.message;
      if (msg === 'limit' || msg === 'coins') return msg;
      console.warn('Failed to send coins:', err);
      return 'error';
    }
  };

  const claimGifts = async (ids: string[]): Promise<number> => {
    const u = userRef.current;
    if (!u) return 0;
    const total = await cloudWrite(async (api) => {
      await api.pushMergedStats(u.uid, data.freshStats());
      const f = await friendsApi();
      let sum = 0;
      for (const id of ids) sum += await f.claimGift(u.uid, id);
      commitStats(mergeStats(statsRef.current, await api.pushMergedStats(u.uid, statsRef.current)));
      return sum;
    });
    if (total > 0) playSound('levelup', settings);
    refreshFriendBadge();
    return total;
  };

  // ───────── puzzle stages ─────────

  const handleStageClear = (no: number, stars: number) => {
    const next = mergeStageProgress(data.stagesRef.current, { [no]: stars });
    if (next[no] === data.stagesRef.current[no]) return;
    data.commitStages(next);
    const u = userRef.current;
    if (u) cloudWrite((api) => api.saveStages(u.uid, next)).catch(() => {});
  };

  // ───────── shop ─────────

  const saveBought = (inv: typeof inventory) => {
    data.commitInventory(inv);
    const u = userRef.current;
    if (u) cloudWrite((api) => api.saveInventory(u.uid, inv)).catch(() => {});
  };

  /**
   * Signed in, a purchase goes through the cloud first: the balance is checked there with every
   * device's spending, and the item and the payment are saved together. Admins don't pay.
   */
  const buyItem = async (item: ShopItem) => {
    const s0 = data.freshStats();
    if (!forSale(item) || inventoryRef.current[item.id] || (!asAdmin && coinBalance(s0) < item.price)) return;
    const at = new Date().toISOString();
    const u = userRef.current;
    if (u && !asAdmin) {
      try {
        const cloud = await cloudWrite((api) => api.buyInCloud(u.uid, s0, item.id, item.price, at), true);
        commitStats(mergeStats(statsRef.current, cloud));
        data.commitInventory({ ...inventoryRef.current, [item.id]: at });
      } catch (err) {
        const short = (err as Error)?.message === 'coins';
        pushToast(
          short
            ? { icon: '🪙', title: '코인이 모자라요', sub: '다른 기기에서 쓴 코인까지 합쳐 계산했어요', tone: 'berry' }
            : { icon: '⚠️', title: '사지 못했어요', sub: '인터넷 연결을 확인하고 다시 해 주세요', tone: 'berry' }
        );
        return;
      }
    } else {
      saveBought({ ...inventoryRef.current, [item.id]: at });
      if (!asAdmin) commitStats({ ...s0, coinsSpent: s0.coinsSpent + item.price });
    }
    playSound('levelup', settings);
    pushToast({
      icon: asAdmin ? '🎁' : '🛍️',
      title: `${item.name}${josa(item.name, '을', '를')} ${asAdmin ? '받았어요' : '샀어요'}`,
      sub: '바로 사용해 보세요!',
      tone: 'mango',
    });
  };

  /** Admins: everything in the shop at once */
  const takeAllItems = () => {
    if (!asAdmin) return;
    const now = new Date().toISOString();
    const inv = { ...inventoryRef.current };
    const missing = SHOP_ITEMS.filter((i) => forSale(i) && !inv[i.id]);
    if (!missing.length) return;
    for (const i of missing) inv[i.id] = now;
    saveBought(inv);
    playSound('levelup', settings);
    pushToast({ icon: '🎁', title: `상점 물건 ${missing.length}개를 받았어요`, sub: '운영자는 코인이 무한이에요', tone: 'mango' });
  };

  const equipItem = (kind: ItemKind, item: ShopItem | null) => {
    const id = item?.id ?? '';
    if (kind === 'frame') updateProfile({ ...profile, frame: id });
    else if (kind === 'avatar') updateProfile({ ...profile, avatar: item?.icon ?? '' });
    else if (kind === 'title') updateProfile({ ...profile, title: id });
    else updateSettings({ ...settings, [kind]: id });
  };

  // ───────── 진열장 ─────────

  /** Fruit met in the 도감 and achievements unlocked: what can go on show */
  const showcaseChoices = (): ShowcaseItem[] => {
    const found = new Set(foundCodex({ stats, unlocked, mastery, level: level.level }));
    const ids = [...CODEX.filter((e) => found.has(e.id)).map((e) => e.id), ...ACHIEVEMENT_DEFINITIONS.filter((a) => unlocked[a.id]).map((a) => a.id)];
    return ids.map(showcaseItem).filter((x): x is ShowcaseItem => !!x);
  };

  const changeShowcase = (ids: string[]) => {
    const next = cleanShowcase(ids);
    updateSettings({ ...settings, showcase: next });
    if (next.length >= SHOWCASE_MAX) handleUnlockAchieve('showcase_set');
    // Friends see it on my card a moment later
    schedulePlayerSync();
  };

  // ───────── sign-in, sign-out, leaving ─────────

  /** Last week's #1 on any game earns the 주간 챔피언 title (kept as the latest winning week) */
  const checkChampion = (u: User) => {
    const week = kstWeek() - 1;
    if (statsRef.current.lastChampionWeek >= week) return;
    rankApi()
      .then((api) => api.championsOfWeek(week))
      .then((champs) => {
        const won = GAME_ORDER.filter((g) => champs[g]?.uid === u.uid);
        if (!won.length || statsRef.current.lastChampionWeek >= week) return;
        commitStats({ ...statsRef.current, lastChampionWeek: week });
        cloudWrite((api) => api.pushMergedStats(u.uid, statsRef.current)).catch(() => {});
        pushToast({ icon: '👑', title: `지난주 ${won.map((g) => GAMES[g].short).join(' · ')} 1위!`, sub: "'주간 챔피언' 칭호를 받았어요", tone: 'mango' });
      })
      .catch((err) => console.warn('Failed to check weekly champions:', err));
  };

  onSignInRef.current = (u: User) => {
    wakeScoreServer();
    schedulePlayerSync();
    refreshFriendBadge();
    refreshReminders(u.uid);
    syncCloud(u).then(() => {
      if (userRef.current?.uid !== u.uid) return;
      checkChampion(u);
      settleTournament(u);
      checkFriendRewards(u);
      redeemInvite(u);
    });
  };

  // Links: a friend challenge (#c=...) or a friend's invite (#invite=CODE)
  useEffect(() => {
    const check = () => {
      const c = takeChallengeFromUrl();
      if (c) setIncomingChallenge(c);
      if (takeInviteFromUrl()) {
        const u = userRef.current;
        if (u) redeemInvite(u);
        else pushToast({ icon: '💌', title: '친구의 초대 링크로 오셨어요', sub: '로그인하면 친구 신청이 자동으로 가요', tone: 'melon' });
      }
    };
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async () => {
    const result = await login();
    if (result.success) {
      playSound('victory', settings);
      setModal(null);
      pushToast({ icon: '👋', title: '로그인했어요', sub: '이제 기록이 클라우드에 저장돼요', tone: 'melon' });
    }
    return result;
  };

  /** Forget the account on this device (signed out or left) */
  const forgetAccount = () => {
    data.wipeLocal();
    clearBestGhost();
    resetFriends();
    setActiveDuel(null);
    setModal(null);
  };

  const handleLogout = async () => {
    // Reminders belong to this account; removing them needs the sign-in, so do it first
    const leaving = userRef.current;
    if (leaving) await disableReminders(leaving.uid);
    if (!(await logout())) return;
    // Don't let this account's progress leak into the next one on this device
    forgetAccount();
    pushToast({ icon: '👋', title: '로그아웃했어요' });
  };

  /**
   * 회원 탈퇴: Google confirms it's the player, then their records go (boards, card, friends,
   * gifts, duels, the account's data) and finally the sign-in itself.
   */
  const handleDeleteAccount = async (): Promise<'ok' | 'cancelled' | 'error'> => {
    const u = userRef.current;
    if (!u) return 'error';
    const who = await confirmIdentity();
    if (who !== 'ok') return who;
    await disableReminders(u.uid);
    pauseCloud(true);
    try {
      const api = await accountApi();
      const report = await api.deleteAccountData(u.uid, data.daysRef.current);
      if (report.failed > 0) console.warn(`Leaving: ${report.failed} records could not be removed`);
    } catch (err) {
      console.warn('Deleting the account data failed:', err);
      pauseCloud(false);
      return 'error';
    }
    const gone = await deleteSignIn();
    if (!gone) await logout();
    forgetAccount();
    pauseCloud(false);
    pushToast({ icon: '👋', title: '탈퇴했어요', sub: '그동안 함께해 줘서 고마워요', tone: 'melon' });
    return 'ok';
  };

  // ───────── a round ─────────

  const handleRoundChange = useCallback(
    (active: boolean) => {
      if (active) {
        roundAchRef.current = [];
        lastTrackRef.current = null;
        // Signed in: the score server notes when the round began, and checks it when the score comes in
        const u = userRef.current;
        const game = SCREEN_GAME[screenRef.current];
        if (u && game && GAMES[game].ranked !== false) startScoredRound(game, () => u.getIdToken());
      } else endScoredRound();
      setRoundActive(active);
    },
    [userRef]
  );

  /** Post a round to the boards (the score server checks it first), then look up the places */
  const postScore = (u: User, result: GameResult) => {
    const request = ++rankRequest.current;
    const score = Math.max(0, Math.round(result.score));
    const game = result.game;
    const who = lookRef.current;
    setRank({ game, status: 'pending' });
    rankApi()
      .then(async (api) => {
        const verdict = await proveRound(result, u.uid, () => u.getIdToken());
        if (verdict && 'rejected' in verdict) {
          console.warn('The score server did not accept this round:', verdict.rejected);
          if (request === rankRequest.current) setRank({ game, status: 'rejected' });
          return;
        }
        if (verdict && 'later' in verdict) {
          // The server didn't answer (asleep, offline): the round waits here and goes up shortly
          queueClaim(verdict.later);
          wakeScoreServer();
          setTimeout(() => flushPending.current(), 60_000);
          if (request === rankRequest.current) setRank({ game, status: 'queued' });
          return;
        }
        const proof = verdict && 'proof' in verdict ? verdict.proof : undefined;
        const best = await api.submitScore(u.uid, game, who, score, proof);
        // The season board goes separately: a failure there never holds up the others
        api.submitSeasonScore(u.uid, game, who, score, proof).catch((err) => console.warn('Season board:', err));
        const [day, all] = await Promise.all([api.rankOf(game, 'day', best.day), api.rankOf(game, 'all', best.all)]);
        if (request === rankRequest.current) setRank({ game, status: 'done', day, all });
      })
      .catch((err) => {
        console.warn('Failed to post score to the leaderboard:', err);
        if (request === rankRequest.current) setRank({ game, status: 'error' });
      });
  };

  /** A duel round: my score (and 과일 점프 run) goes in once; the result card shows where it stands */
  const finishDuel = (u: User, result: GameResult): GameReward['duel'] => {
    const active = activeDuelRef.current;
    if (!active || active.duel.game !== result.game || result.stage) return null;
    const { duel, name } = active;
    const other = duel.users.find((x) => x !== u.uid) ?? '';
    if (u.uid in duel.scores) return null;
    const theirs = typeof duel.scores[other] === 'number' ? duel.scores[other] : null;
    const mine = Math.max(0, Math.round(result.score));
    const track = result.game === 'jump' && lastTrackRef.current ? encodeGhost(lastTrackRef.current) : undefined;
    // The duel doc takes ghost runs up to 65536 letters; a longer run goes without one
    const ghost = track && track.length <= 65_536 ? track : undefined;
    markDuelSeen(duel.id);
    duelApi()
      .then((api) => api.submitDuelScore(duel.id, u.uid, mine, ghost))
      .then((saved) => {
        if (saved && activeDuelRef.current?.duel.id === duel.id) setActiveDuel({ duel: saved, name });
      })
      .catch((err) => {
        console.warn('Failed to send the duel score:', err);
        pushToast({ icon: '⚠️', title: '대결 점수를 보내지 못했어요', sub: '인터넷 연결을 확인해 주세요', tone: 'berry' });
      });
    if (theirs !== null && mine > theirs) handleUnlockAchieve('duel_win');
    return { name, theirs };
  };

  /** Called once per finished round. Returns the rewards for the result screen. */
  const handleGameComplete = (result: GameResult): GameReward => {
    // Another tab may have saved progress meanwhile: settle on top of the freshest numbers
    const prev = data.freshStats();
    const achievementsBefore = countUnlocked();
    const codexBefore = foundCodex({
      stats: prev,
      unlocked: getUnlockedAchievements(),
      mastery: masteryMap(prev),
      level: levelInfo(computeXp(prev, achievementsBefore)).level,
    });

    const days = recordDay(data.daysRef.current, result);
    data.setDays(days);
    const s = settleRound(
      {
        stats: prev,
        daily: loadDaily(),
        streak: loadStreak(),
        history: data.historyRef.current,
        achievements: achievementsBefore,
        isAdmin: asAdminRef.current,
        days,
      },
      result
    );
    data.commitDaily(s.daily);
    data.setStreak(s.streak);
    commitStats(s.stats);
    const { replay: _replay, ...played } = result;
    data.setHistory(pushHistory(data.historyRef.current, { ...played, at: Date.now(), best: s.reward.newBest }));

    const u = userRef.current;
    if (u) {
      cloudWrite((api) => api.recordCloudResult(u.uid, result, { stamp: s.reward.stamp, streak: s.streak.count, coins: s.coins, special: s.special, claims: s.claims }))
        .then(({ stats: cloud, voided }) => {
          commitStats(mergeStats(statsRef.current, cloud));
          if (voided > 0)
            pushToast({ icon: '🔁', title: `코인 ${voided.toLocaleString('ko-KR')}개는 빠졌어요`, sub: '오늘 받을 보상을 다른 기기에서 이미 받았어요' });
        })
        .catch((err) => console.warn('Failed to save game result:', err));
      // Counted in the admin stats (rounds and play time per day)
      communityApi()
        .then((api) => api.recordActivity(u.uid, result.seconds))
        .catch((err) => console.warn('Failed to record activity:', err));
      schedulePlayerSync();
      // Played today: no reminder tonight
      refreshReminders(u.uid, s.streak);
    }

    // Leaderboards
    if (u && Math.round(result.score) > 0 && !result.stage && GAMES[result.game].ranked !== false) postScore(u, result);
    else setRank(null);

    // Friend challenge and duel outcomes
    const ch = activeChallengeRef.current;
    const challenge = ch && ch.g === result.game ? { name: ch.n, target: ch.sc, won: result.score > ch.sc } : null;
    if (challenge?.won) handleUnlockAchieve('challenge_win');
    const duel = u ? finishDuel(u, result) : null;

    // Achievements the round's progress earns, then 도감 friends met
    for (const id of s.unlock) handleUnlockAchieve(id);
    const codexAfter = foundCodex({
      stats: s.stats,
      unlocked: getUnlockedAchievements(),
      mastery: masteryMap(s.stats),
      level: levelInfo(computeXp(s.stats, countUnlocked())).level,
    });
    if (codexAfter.length >= Math.ceil(CODEX_COUNT / 2)) handleUnlockAchieve('codex_half');
    if (codexAfter.length >= CODEX_COUNT) handleUnlockAchieve('codex_all');

    return {
      ...s.reward,
      achievements: [...roundAchRef.current],
      challenge,
      codex: newlyFound(codexBefore, codexAfter),
      duel,
    };
  };

  // 과일 점프 ghost: a duel friend's run, or my own best run when the setting is on
  const jumpGhost = useMemo(() => {
    if (screen !== 'jump') return null;
    const d = activeDuel?.duel;
    if (d && d.game === 'jump') {
      const other = d.users.find((x) => x !== user?.uid) ?? '';
      return decodeGhost(d.ghosts[other]);
    }
    return settings.ghost !== false ? (loadBestGhost()?.track ?? null) : null;
    // A new round reads the newest best run
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, gameKey, activeDuel?.duel.id, settings.ghost, user?.uid]);

  const handleGhost = (track: GhostTrack, score: number) => {
    lastTrackRef.current = track;
    if (activeDuelRef.current) return;
    if (score > (loadBestGhost()?.score ?? 0)) saveBestGhost(track, score);
  };

  // Duels finished while I wasn't playing them: the result once, and the achievement for a win
  useEffect(() => {
    const u = user;
    if (!u || !duels.length) return;
    const seen = new Set(seenDuels());
    for (const d of duels) {
      if (d.status !== 'done' || seen.has(d.id) || !(u.uid in d.scores)) continue;
      markDuelSeen(d.id);
      const state = duelState(d, u.uid);
      if (state === 'won') handleUnlockAchieve('duel_win');
      pushToast({
        icon: state === 'won' ? '⚔️' : state === 'draw' ? '🤝' : '🎯',
        title: `${GAMES[d.game].short} 대결 결과: ${state === 'won' ? '이겼어요!' : state === 'draw' ? '비겼어요' : '졌어요'}`,
        sub: '친구 창의 대결에서 볼 수 있어요',
        tone: state === 'won' ? 'mango' : 'soda',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duels, user?.uid]);

  // ───────── navigation ─────────

  const goTo = (next: ScreenType) => {
    if (next === 'lobby' || next === 'memory-setup') {
      setActiveChallenge(null);
      setActiveDuel(null);
    }
    setIsPaused(false);
    setRoundActive(false);
    setScreen(next);
  };

  const restartGame = () => {
    setIsPaused(false);
    setRoundActive(false);
    setAutoStart(true);
    setGameKey((k) => k + 1);
  };

  const startMemory = (cfg: MemoryConfig) => {
    setMemoryCfg(cfg);
    writeJSON(MEMORY_CFG_KEY, cfg);
    setGameKey((k) => k + 1);
    goTo('memory-play');
  };

  /** quick = skip the start card ("한 판 더") */
  const playGame = (g: GameType, quick = false) => {
    setActiveChallenge(null);
    setActiveDuel(null);
    setAutoStart(quick);
    setGameKey((k) => k + 1);
    goTo(GAMES[g].screen);
    if (!tutorialSeen(g)) setTutorialGame(g);
  };

  /** Open a game on a fixed seed (a challenge link or a duel) */
  const openSeeded = (g: GameType) => {
    setModal(null);
    setAutoStart(false);
    setGameKey((k) => k + 1);
    setIsPaused(false);
    setRoundActive(false);
    setScreen(GAMES[g].screen);
    if (!tutorialSeen(g)) setTutorialGame(g);
  };

  const acceptChallenge = () => {
    const c = incomingChallenge;
    if (!c) return;
    setIncomingChallenge(null);
    setActiveDuel(null);
    if (c.g === 'memory' && c.m) setMemoryCfg(c.m);
    openSeeded(c.g);
    setActiveChallenge(c);
  };

  /** Play a duel (my turn in one a friend started, or one I just started) */
  const playDuel = (duel: Duel, name: string) => {
    setActiveChallenge(null);
    openSeeded(duel.game);
    setActiveDuel({ duel, name });
  };

  /** Ask a friend to a duel and play my turn right away */
  const startDuel = async (friendUid: string, name: string, game: DuelGame): Promise<'ok' | 'limit' | 'error'> => {
    const u = userRef.current;
    if (!u) return 'error';
    const seed = randomSeed();
    const d: Difficulty | undefined = game === 'dash' ? settings.dashDifficulty : game === 'slice' ? settings.sliceDifficulty : undefined;
    try {
      const id = await duelApi().then((api) => api.createDuel(u.uid, friendUid, game, seed, d));
      playDuel(
        { id, from: u.uid, to: friendUid, users: [u.uid, friendUid].sort(), game, seed, ...(d ? { d } : {}), status: 'open', scores: {}, ghosts: {}, at: Date.now() },
        name
      );
      return 'ok';
    } catch (err) {
      if ((err as Error)?.message === 'limit') return 'limit';
      console.warn('Failed to start a duel:', err);
      return 'error';
    }
  };

  // A challenge or duel is played on its sender's seed and difficulty (old 과일 자르기 links had none: they were 중간)
  const seedFor = (g: GameType) =>
    activeChallenge?.g === g ? activeChallenge.s : activeDuel?.duel.game === g ? activeDuel.duel.seed : undefined;
  const lockedDifficulty: Difficulty | undefined =
    activeChallenge?.g === 'dash'
      ? activeChallenge.d
      : activeChallenge?.g === 'slice'
        ? (activeChallenge.d ?? 'normal')
        : activeDuel && (activeDuel.duel.game === 'dash' || activeDuel.duel.game === 'slice')
          ? activeDuel.duel.d
          : undefined;

  const challengeApi = {
    active: activeChallenge,
    linkFor: (game: GameType, score: number) =>
      challengeLink({
        g: game,
        s: roundSeeds.current[game] ?? randomSeed(),
        sc: Math.round(score),
        n: player.shareName ?? player.name,
        m: game === 'memory' ? memoryCfg : undefined,
        d:
          game === 'dash'
            ? ((activeChallenge?.g === 'dash' ? lockedDifficulty : undefined) ?? settings.dashDifficulty)
            : game === 'slice'
              ? ((activeChallenge?.g === 'slice' ? lockedDifficulty : undefined) ?? settings.sliceDifficulty)
              : undefined,
      }),
  };

  const rankCtx = {
    result: rank,
    signedIn: !!user,
    feedback: () => setModal('feedback'),
    open: (g: GameType, period: RankPeriod = 'day') => {
      setRankGame(g);
      setRankPeriod(period);
      setModal('leaderboard');
    },
  };

  const openModal = (id: ModalId) => {
    if (id === 'leaderboard') {
      setRankGame(RANKED_GAMES.find((g) => g === data.history[0]?.game) ?? 'suika');
      setRankPeriod('day');
    }
    if (id === 'credits') {
      try {
        const count = parseInt(localStorage.getItem('credit_view_count') || '0') + 1;
        localStorage.setItem('credit_view_count', String(count));
        if (count >= 3) handleUnlockAchieve('veteran_tester');
      } catch {
        // ignore
      }
    }
    setModal(id);
  };

  const viewPlayer = (id: string) => {
    setViewUid(id);
    setModal('player');
  };

  // ESC: close the open window first, otherwise toggle pause mid-round
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (incomingChallenge) setIncomingChallenge(null);
      else if (tutorialGame) {
        markSeen(tutorialGame);
        setTutorialGame(null);
      } else if (modal) setModal(null);
      else if (isPlaying) setIsPaused((p) => !p);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, isPlaying, tutorialGame, incomingChallenge]);

  // Pause when the tab is hidden mid-round
  useEffect(() => {
    if (!isPlaying) return;
    const onVisibility = () => {
      if (document.hidden) setIsPaused(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isPlaying]);

  // ───────── data reset ─────────

  const resetAllAchievements = () => {
    resetAchievements();
    data.bumpAchievements();
    const u = userRef.current;
    if (u) cloudWrite((api) => api.saveAchievements(u.uid, {})).catch(() => {});
  };

  const resetAllRecords = () => {
    clearLocalProgress();
    clearDays();
    data.setDays({});
    commitStats({ ...EMPTY_STATS });
    data.setHistory([]);
    clearBestGhost();
    const u = userRef.current;
    if (u) cloudWrite((api) => api.resetCloudStats(u.uid)).catch(() => {});
  };

  // ───────── render ─────────

  const common = {
    // Card backs, blades, runners and skins only apply while owned (signing out empties the inventory)
    settings: {
      ...settings,
      cardBack: owned[settings.cardBack] ? settings.cardBack : '',
      blade: owned[settings.blade] ? settings.blade : '',
      runner: owned[settings.runner] ? settings.runner : '',
      suikaSkin: owned[settings.suikaSkin] ? settings.suikaSkin : '',
    },
    isPaused: gamePaused,
    onUnlockAchieve: handleUnlockAchieve,
    onGameComplete: handleGameComplete,
    onRoundChange: handleRoundChange,
    onExit: () => goTo('lobby'),
  };

  const closeModal = () => setModal(null);

  return (
    <PlayerContext.Provider value={player}>
    <ChallengeContext.Provider value={challengeApi}>
    <RankContext.Provider value={rankCtx}>
    <div className="flex h-dvh w-full flex-col overflow-hidden pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
      <ToastHost toast={toast} />

      <Navbar
        screen={screen}
        roundActive={isPlaying}
        settings={settings}
        player={player}
        level={level}
        challenge={activeChallenge && SCREEN_GAME[screen] === activeChallenge.g ? activeChallenge : null}
        isAdmin={asAdmin}
        qaMode={qaMode}
        friendBadge={friendBadge}
        onHome={() => goTo(screen === 'memory-play' ? 'memory-setup' : 'lobby')}
        onPause={() => setIsPaused(true)}
        onToggleSound={handleToggleSound}
        onOpen={openModal}
      />

      <main className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="flex min-h-full w-full flex-col px-4 pb-8 pt-1 sm:px-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={screen}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-1 flex-col"
            >
              <Suspense fallback={<Loading />}>
                {screen === 'lobby' && (
                  <Lobby
                    player={player}
                    streak={streakNow}
                    stats={stats}
                    history={data.history}
                    daily={data.daily}
                    level={level}
                    achievementCount={achievementCount}
                    coins={coins}
                    friendBadge={friendBadge}
                    onPlay={playGame}
                    onOpen={openModal}
                    onOpenBoard={rankCtx.open}
                  />
                )}

                {screen === 'memory-setup' && (
                  <MemorySetup initial={memoryCfg} settings={settings} onStart={startMemory} onBack={() => goTo('lobby')} onHelp={() => setTutorialGame('memory')} />
                )}

                <GameScreen
                  screen={screen}
                  gameKey={gameKey}
                  common={common}
                  stats={stats}
                  dark={resolvedTheme === 'dark'}
                  autoStart={autoStart}
                  unlimitedItems={asAdmin}
                  memory={memoryCfg}
                  seedFor={seedFor}
                  onRoundSeed={(g, seed) => (roundSeeds.current[g] = seed)}
                  lockedDifficulty={lockedDifficulty}
                  onChangeDifficulty={(g, d) => updateSettings({ ...settings, [g === 'dash' ? 'dashDifficulty' : 'sliceDifficulty']: d })}
                  onHelp={setTutorialGame}
                  onRetry={restartGame}
                  onChangeMemorySetup={() => goTo('memory-setup')}
                  stageProgress={data.stages}
                  onStageClear={handleStageClear}
                  ghost={jumpGhost}
                  onGhost={handleGhost}
                />
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {screen === 'lobby' && <MobileTabBar friendBadge={friendBadge} onOpen={openModal} />}

      <ProfileModal
        isOpen={modal === 'profile'}
        onClose={closeModal}
        user={user}
        isAdmin={asAdmin}
        player={player}
        profile={profile}
        onUpdateProfile={updateProfile}
        stats={stats}
        level={level}
        achievementCount={achievementCount}
        titles={titles}
        avatarItems={SHOP_ITEMS.filter((i) => i.kind === 'avatar' && owned[i.id])}
        frameItems={SHOP_ITEMS.filter((i) => i.kind === 'frame' && owned[i.id])}
        onLogin={handleLogin}
        onLogout={handleLogout}
        onOpenAdmin={() => setModal('admin')}
        onOpenShop={() => setModal('shop')}
        onOpenTerms={() => setModal('terms')}
        showcase={showcase}
        showcaseChoices={showcaseChoices()}
        onChangeShowcase={changeShowcase}
      />
      <AchievementsModal isOpen={modal === 'achievements'} onClose={closeModal} />
      <CodexModal isOpen={modal === 'codex'} onClose={closeModal} stats={stats} level={level.level} />
      <RecordsModal isOpen={modal === 'records'} onClose={closeModal} stats={stats} history={data.history} days={data.days} />
      <SettingsModal
        isOpen={modal === 'settings'}
        onClose={closeModal}
        settings={settings}
        loggedIn={!!user}
        isAdmin={isAdmin}
        myEmail={user?.email ?? ''}
        onUpdateSettings={updateSettings}
        onResetAchievements={resetAllAchievements}
        onResetRecords={resetAllRecords}
        onNotify={(msg) => pushToast({ icon: '✅', title: msg, tone: 'melon' })}
        onOpenFeedback={() => setModal('feedback')}
        reminders={{ on: remindersOn, busy: remindersBusy }}
        onToggleReminders={toggleReminders}
        onOpenTerms={() => setModal('terms')}
        onDeleteAccount={handleDeleteAccount}
      />
      <LeaderboardModal
        isOpen={modal === 'leaderboard'}
        onClose={closeModal}
        game={rankGame}
        period={rankPeriod}
        uid={user?.uid ?? null}
        isAdmin={asAdmin}
        onLogin={() => setModal('profile')}
        onViewPlayer={viewPlayer}
      />
      <FriendsModal
        isOpen={modal === 'friends'}
        onClose={() => {
          setModal(null);
          refreshFriendBadge();
          const u = userRef.current;
          if (u) checkFriendRewards(u);
        }}
        uid={user?.uid ?? null}
        isAdmin={asAdmin}
        myCode={myCode}
        balance={coins}
        onLogin={() => setModal('profile')}
        onSendCoins={sendCoins}
        onClaimGifts={claimGifts}
        onViewPlayer={viewPlayer}
        onChanged={refreshFriendBadge}
        onNotify={(icon, title, sub) => pushToast({ icon, title, ...(sub ? { sub } : {}), tone: icon === '⚠️' ? 'berry' : 'soda' })}
        duels={duels}
        onStartDuel={startDuel}
        onPlayDuel={playDuel}
        friendTier={stats.friendTier || 0}
      />
      <PlayerModal
        isOpen={modal === 'player'}
        onClose={closeModal}
        viewerUid={user?.uid ?? null}
        targetUid={viewUid}
        onNotify={(icon, title) => pushToast({ icon, title, tone: icon === '⚠️' ? 'berry' : 'soda' })}
        onChanged={refreshFriendBadge}
        onOpenFriends={() => setModal('friends')}
        myBest={myBoardBest}
      />
      <ShopModal
        isOpen={modal === 'shop'}
        onClose={closeModal}
        balance={coins}
        isAdmin={asAdmin}
        owned={owned}
        player={player}
        equipped={{
          frame: player.frame ?? '',
          avatar: avatarItem(avatar)?.id ?? (avatar ? 'fruit' : ''),
          title: title?.id ?? '',
          cardBack: owned[settings.cardBack] ? settings.cardBack : '',
          blade: owned[settings.blade] ? settings.blade : '',
          runner: owned[settings.runner] ? settings.runner : '',
          suikaSkin: owned[settings.suikaSkin] ? settings.suikaSkin : '',
        }}
        onBuy={buyItem}
        onTakeAll={takeAllItems}
        onEquip={equipItem}
      />
      <AdminModal isOpen={modal === 'admin' && asAdmin} onClose={closeModal} adminUid={user?.uid ?? null} />
      <FeedbackModal
        isOpen={modal === 'feedback'}
        onClose={closeModal}
        uid={user?.uid ?? null}
        name={lookRef.current.name}
        onLogin={() => setModal('profile')}
        onSent={() => pushToast({ icon: '💌', title: '의견을 보냈어요', sub: '고마워요! 운영자가 꼭 읽을게요', tone: 'melon' })}
      />
      <PatchNotesModal isOpen={modal === 'patch'} onClose={closeModal} />
      <TermsModal isOpen={modal === 'terms'} onClose={closeModal} />
      <CreditsModal
        isOpen={modal === 'credits'}
        onClose={closeModal}
        me={{ player, level: level.level, plays: stats.totalPlayCount, seconds: stats.totalPlayTime }}
        onFinished={() => handleUnlockAchieve('credits_end')}
      />
      <AppsModal isOpen={modal === 'apps'} onClose={closeModal} />
      <ChallengeModal challenge={incomingChallenge} onAccept={acceptChallenge} onDismiss={() => setIncomingChallenge(null)} />
      <Tutorial game={tutorialGame} onClose={() => setTutorialGame(null)} />
      <PauseModal
        isOpen={isPaused && isPlaying && modal === null && tutorialGame === null}
        onResume={() => setIsPaused(false)}
        onRestart={restartGame}
        onExit={() => goTo('lobby')}
        onFeedback={() => setModal('feedback')}
      />
    </div>
    </RankContext.Provider>
    </ChallengeContext.Provider>
    </PlayerContext.Provider>
  );
}
