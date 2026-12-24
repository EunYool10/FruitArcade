import { MutableRefObject, useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { Toast } from '../components/ui/Toast';
import type { GameType } from '../types';
import type { PlayerCard } from '../api/friendsService';
import { GAMES } from '../constants';
import { PRESENCE_EVERY_MS } from '../utils/presence';
import { cloudPaused } from './sync';
import { loadReminderState } from '../utils/reminderState';
import { StreakState, loadStreak } from '../utils/progress';
import { Duel, myTurnCount } from '../utils/duel';
import { askProof, dropClaim, pendingClaims } from '../api/scoreServer';
import type { Look } from '../api/leaderboardService';

// Friends, duels, streak reminders and rounds waiting for the score server: the parts of the app
// that talk to other players or to the servers in the background.

const friendsApi = () => import('../api/friendsService');
const remindersApi = () => import('../api/reminders');
const duelApi = () => import('../api/duelService');
const rankApi = () => import('../api/leaderboardService');

type PushToast = (t: Omit<Toast, 'id'>) => void;

/**
 * My friend code, the friends badge (requests + gifts waiting + duels where it's my turn), my
 * public card kept up to date, and online / last seen for friends.
 */
export function useFriends(opts: {
  user: User | null;
  userRef: MutableRefObject<User | null>;
  /** What friends see on my card, read when it's written */
  cardRef: MutableRefObject<PlayerCard>;
  /** The lobby with no window open: a good moment to look for news */
  idleLobby: boolean;
  showPresence: boolean;
}) {
  const { user, userRef, cardRef, idleLobby, showPresence } = opts;
  const [myCode, setMyCode] = useState('');
  const [waiting, setWaiting] = useState(0);
  const [duels, setDuels] = useState<Duel[]>([]);

  const refreshFriendBadge = useCallback(() => {
    const u = userRef.current;
    if (!u) return;
    friendsApi()
      .then((api) => api.pendingCount(u.uid))
      .then((n) => userRef.current?.uid === u.uid && setWaiting(n))
      .catch(() => {});
  }, [userRef]);

  // My public card, a moment after changes (the rules allow one write per 2 s)
  const playerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const schedulePlayerSync = useCallback(() => {
    if (playerTimer.current) clearTimeout(playerTimer.current);
    playerTimer.current = setTimeout(() => {
      const u = userRef.current;
      if (!u || cloudPaused()) return;
      friendsApi()
        .then((api) => api.ensurePlayer(u.uid, cardRef.current))
        .then((code) => userRef.current?.uid === u.uid && setMyCode(code))
        .catch((err) => console.warn('Failed to update the player card:', err));
    }, 3000);
  }, [userRef, cardRef]);
  useEffect(() => () => {
    if (playerTimer.current) clearTimeout(playerTimer.current);
  }, []);

  // News: when a window closes in the lobby, when the app comes back to the front, every minute
  useEffect(() => {
    if (idleLobby) refreshFriendBadge();
  }, [idleLobby, refreshFriendBadge]);
  useEffect(() => {
    if (!user) return;
    const onFront = () => document.visibilityState === 'visible' && refreshFriendBadge();
    const timer = setInterval(onFront, 60_000);
    document.addEventListener('visibilitychange', onFront);
    window.addEventListener('focus', onFront);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onFront);
      window.removeEventListener('focus', onFront);
    };
  }, [user, refreshFriendBadge]);

  // Duels arrive and finish live while signed in
  useEffect(() => {
    if (!user) {
      setDuels([]);
      return;
    }
    let stop: (() => void) | undefined;
    let alive = true;
    duelApi()
      .then((api) => {
        if (!alive) return;
        stop = api.watchDuels(user.uid, setDuels, (err) => console.warn('Duels unavailable:', err));
      })
      .catch(() => {});
    return () => {
      alive = false;
      stop?.();
    };
  }, [user]);

  // "Still here" about once a minute while the app is in front; turned off, the record goes
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;
    if (!showPresence) {
      friendsApi()
        .then((api) => api.clearPresence(uid))
        .catch(() => {});
      return;
    }
    let last = 0;
    const beat = () => {
      if (document.hidden || cloudPaused() || Date.now() - last < PRESENCE_EVERY_MS - 5000) return;
      last = Date.now();
      friendsApi()
        .then((api) => api.touchPresence(uid))
        .catch(() => {});
    };
    beat();
    const timer = setInterval(beat, PRESENCE_EVERY_MS);
    document.addEventListener('visibilitychange', beat);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', beat);
    };
  }, [user?.uid, showPresence]);

  const resetFriends = useCallback(() => {
    setMyCode('');
    setWaiting(0);
    setDuels([]);
  }, []);

  const turns = user ? myTurnCount(duels, user.uid) : 0;
  return { myCode, friendBadge: waiting + turns, duels, refreshFriendBadge, schedulePlayerSync, resetFriends };
}

/** 연속 출석 알림 (web push) on this device */
export function useReminders(userRef: MutableRefObject<User | null>, pushToast: PushToast) {
  const [on, setOn] = useState(() => loadReminderState().on);
  const [busy, setBusy] = useState(false);

  const toggle = async (want: boolean) => {
    const u = userRef.current;
    if (!u || busy) return;
    setBusy(true);
    try {
      const api = await remindersApi();
      if (!want) {
        await api.disableReminders(u.uid);
        setOn(false);
        pushToast({ icon: '🔕', title: '연속 출석 알림을 껐어요' });
        return;
      }
      const result = await api.enableReminders(u.uid, loadStreak());
      if (result === 'on') {
        setOn(true);
        pushToast({ icon: '🔔', title: '연속 출석 알림을 켰어요', sub: '그날 아직 안 했으면 저녁 8시에 알려 드려요', tone: 'melon' });
      } else if (result === 'denied') {
        pushToast({ icon: '🔕', title: '알림이 꺼져 있어요', sub: '브라우저 설정에서 이 사이트의 알림을 허용해 주세요', tone: 'berry' });
      } else {
        pushToast({ icon: '⚠️', title: '알림을 켜지 못했어요', sub: '잠시 뒤에 다시 해 주세요', tone: 'berry' });
      }
    } catch {
      pushToast({ icon: '⚠️', title: '알림을 켜지 못했어요', tone: 'berry' });
    } finally {
      setBusy(false);
    }
  };

  /** Played today (or signed in): no reminder tonight */
  const refresh = useCallback((uid: string, streak: StreakState = loadStreak()) => {
    if (loadReminderState().on) remindersApi().then((api) => api.refreshReminders(uid, streak)).catch(() => {});
  }, []);

  /** Before signing out or leaving: the subscription belongs to this account */
  const disableFor = useCallback(async (uid: string) => {
    if (!loadReminderState().on) return;
    await remindersApi()
      .then((api) => api.disableReminders(uid))
      .catch(() => {});
    setOn(false);
  }, []);

  return { remindersOn: on, remindersBusy: busy, toggleReminders: toggle, refreshReminders: refresh, disableReminders: disableFor };
}

/**
 * Rounds the score server couldn't check yet (asleep, or the device offline) wait on the device
 * and are sent again every couple of minutes until they reach the boards.
 */
export function useScoreQueue(user: User | null, lookRef: MutableRefObject<Look>, pushToast: PushToast) {
  const flushing = useRef(false);
  const flush = useRef(async () => {});
  flush.current = async () => {
    const u = user;
    if (!u || flushing.current) return;
    const mine = pendingClaims().filter((c) => c.uid === u.uid);
    if (!mine.length) return;
    flushing.current = true;
    try {
      const api = await rankApi();
      for (const claim of mine) {
        const verdict = await askProof(claim, () => u.getIdToken());
        if (verdict && 'later' in verdict) break; // still asleep: next time
        dropClaim(claim);
        if (verdict && 'proof' in verdict) {
          await api.submitScore(u.uid, claim.game, lookRef.current, claim.score, verdict.proof);
          api.submitSeasonScore(u.uid, claim.game, lookRef.current, claim.score, verdict.proof).catch(() => {});
          pushToast({ icon: '🏆', title: `${GAMES[claim.game as GameType].name} ${claim.score.toLocaleString('ko-KR')}점이 랭킹에 올라갔어요`, tone: 'mango' });
        }
      }
    } catch (err) {
      console.warn('Failed to send a saved round:', err);
    } finally {
      flushing.current = false;
    }
  };
  useEffect(() => {
    if (!user) return;
    const run = () => {
      if (document.visibilityState === 'visible') flush.current();
    };
    run();
    const timer = setInterval(run, 2 * 60_000);
    document.addEventListener('visibilitychange', run);
    window.addEventListener('online', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
      window.removeEventListener('online', run);
    };
  }, [user]);
  return flush;
}
