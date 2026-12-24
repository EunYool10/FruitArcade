import { MutableRefObject, useCallback, useEffect } from 'react';
import type { User } from 'firebase/auth';
import type { Toast } from '../components/ui/Toast';
import type { PlayerData } from './usePlayerData';
import { mergeStats, sameStats } from '../utils/progress';
import { mergeAchievements } from '../utils/achievements';
import { isOwnerGiftId, loadOwnerGifts, mergeInventory, saveOwnerGifts } from '../utils/shop';
import { mergeStageProgress } from '../components/PuzzleGame/stages';
import { PlayerProfile, loadProfile, loadProfileMod, saveProfileMod } from '../utils/profile';
import { clearDirty, cloudPaused, isDirty } from './sync';

// Keeping this device and the signed-in account's cloud copy together: the full merge at sign-in,
// a quick catch-up when the app comes back to the front (another device may have played or bought
// meanwhile), and the full merge again after a save failed while offline. Every merge keeps the
// most of both sides, so running one again is always safe.

export const cloudApi = () => import('../api/userDataService');
export type CloudApi = Awaited<ReturnType<typeof cloudApi>>;
export type CloudWrite = <T>(op: (api: CloudApi) => Promise<T>, once?: boolean) => Promise<T>;
type PushToast = (t: Omit<Toast, 'id'>) => void;

/** Catch up at most this often when the app comes back to the front */
const CATCH_UP_MS = 60_000;
/** An admin's change to the look is looked for at most this often */
const LOOK_CHECK_MS = 180_000;

export function useCloudSync(opts: {
  data: PlayerData;
  user: User | null;
  userRef: MutableRefObject<User | null>;
  cloudWrite: CloudWrite;
  pushToast: PushToast;
}) {
  const { data, user, userRef, cloudWrite, pushToast } = opts;
  const { statsRef, commitStats, inventoryRef, commitInventory, stagesRef, commitStages, settingsRef, commitSettings, commitProfile, setOwnerGifts, bumpAchievements } = data;

  /** Admins' gifts as ownerGifts/{uid} lists them now; a new one gets a toast */
  const takeGifts = useCallback(
    (ids: string[]) => {
      const next = ids.filter(isOwnerGiftId);
      const before = loadOwnerGifts();
      if (next.some((id) => !before.includes(id)))
        pushToast({ icon: '🌈', title: '프리즘 테두리를 받았어요', sub: '운영진의 선물이에요 · 상점 테두리에 있어요', tone: 'grape' });
      setOwnerGifts(next);
      saveOwnerGifts(next);
    },
    [pushToast, setOwnerGifts]
  );

  /** An admin changed the look (profile.modAt): this device keeps it from now on */
  const takeAdminLook = useCallback(
    (custom: PlayerProfile, modAt: string) => {
      commitProfile(custom);
      saveProfileMod(modAt);
      // Not for an old change seen on a new device
      if (Date.now() - Date.parse(modAt) < 7 * 86_400_000)
        pushToast({ icon: '🛡️', title: '운영진이 프로필을 바꿨어요', sub: '프로필에서 다시 바꿀 수 있어요', tone: 'grape' });
    },
    [commitProfile, pushToast]
  );

  /** Merge this device's data with the signed-in user's cloud data (sign-in, or after a failed save) */
  const syncCloud = useCallback(
    async (u: User) => {
      if (cloudPaused()) return;
      try {
        const cloud = await cloudWrite((api) => api.loadUserData(u));

        // Settings: values saved in the cloud win, local ones fill the gaps
        const nextSettings = { ...settingsRef.current, ...cloud.settings };
        commitSettings(nextSettings);
        if (Object.keys(cloud.settings).length === 0) cloudWrite((api) => api.saveUserSettings(u.uid, nextSettings)).catch(() => {});

        // Nickname / avatar / title / frame: the cloud wins when set, otherwise keep this device's
        // choice. After an admin changed them the cloud look counts as it is, even empty fields
        const local = loadProfile();
        const adminLook = !!cloud.modAt && cloud.modAt !== loadProfileMod();
        const merged: PlayerProfile = adminLook
          ? cloud.custom
          : {
              nickname: cloud.custom.nickname || local.nickname,
              avatar: cloud.custom.avatar || local.avatar,
              title: cloud.custom.title || local.title,
              frame: cloud.custom.frame || local.frame,
            };
        if (adminLook) takeAdminLook(cloud.custom, cloud.modAt);
        commitProfile(merged);
        if (
          merged.nickname !== cloud.custom.nickname ||
          merged.avatar !== cloud.custom.avatar ||
          merged.title !== cloud.custom.title ||
          merged.frame !== cloud.custom.frame
        )
          cloudWrite((api) => api.saveProfileCustom(u.uid, merged)).catch(() => {});

        // Puzzle stages: best stars from both sides
        const stages = mergeStageProgress(stagesRef.current, cloud.stages);
        commitStages(stages);
        if (Object.entries(stages).some(([k, v]) => (cloud.stages[k] || 0) < v)) cloudWrite((api) => api.saveStages(u.uid, stages)).catch(() => {});

        // Shop items: union of both sides
        const inv = mergeInventory(inventoryRef.current, cloud.inventory);
        commitInventory(inv);
        if (Object.keys(inv).some((id) => !(id in cloud.inventory))) cloudWrite((api) => api.saveInventory(u.uid, inv)).catch(() => {});
        cloudApi()
          .then((api) => api.loadOwnerGifts(u.uid))
          .then(takeGifts)
          .catch((err) => console.warn('Failed to load the owner gifts:', err));

        // Achievements: union of both sides
        const { merged: achievements, cloudOutdated } = mergeAchievements(cloud.achievements);
        if (cloudOutdated) cloudWrite((api) => api.saveAchievements(u.uid, achievements)).catch(() => {});
        bumpAchievements();

        // Stats: field-wise max, pushed back up atomically
        commitStats(mergeStats(statsRef.current, cloud.statistics));
        const pushed = await cloudWrite((api) => api.pushMergedStats(u.uid, statsRef.current));
        commitStats(mergeStats(statsRef.current, pushed));
        clearDirty();
      } catch (err) {
        console.warn('Failed to load user cloud data:', err);
        pushToast({ icon: '⚠️', title: '클라우드 동기화에 실패했어요', sub: '인터넷이 다시 연결되면 자동으로 맞춰요', tone: 'berry' });
      }
    },
    [cloudWrite, settingsRef, commitSettings, takeAdminLook, commitProfile, stagesRef, commitStages, inventoryRef, commitInventory, takeGifts, bumpAchievements, commitStats, statsRef, pushToast]
  );

  /** Take in what another device changed (progress, purchases, achievements, stars) */
  const catchUp = useCallback(
    async (u: User) => {
      if (cloudPaused()) return;
      const cloud = await cloudApi().then((api) => api.loadCloudProgress(u.uid));
      if (!cloud || userRef.current?.uid !== u.uid) return;
      const cloudStats = mergeStats(cloud.statistics, {});
      const stats = mergeStats(statsRef.current, cloudStats);
      if (!sameStats(stats, statsRef.current)) commitStats(stats);
      if (!sameStats(stats, cloudStats)) cloudWrite((api) => api.pushMergedStats(u.uid, statsRef.current)).catch(() => {});
      const inv = mergeInventory(inventoryRef.current, cloud.inventory);
      if (Object.keys(inv).length !== Object.keys(inventoryRef.current).length) commitInventory(inv);
      const stages = mergeStageProgress(stagesRef.current, cloud.stages);
      if (Object.entries(stages).some(([k, v]) => (stagesRef.current[k] || 0) !== v)) commitStages(stages);
      const { merged, cloudOutdated } = mergeAchievements(cloud.achievements);
      if (cloudOutdated) cloudWrite((api) => api.saveAchievements(u.uid, merged)).catch(() => {});
      bumpAchievements();
    },
    [userRef, statsRef, commitStats, cloudWrite, inventoryRef, commitInventory, stagesRef, commitStages, bumpAchievements]
  );

  useEffect(() => {
    if (!user) return;
    let lastCatchUp = Date.now();
    let lastLook = Date.now();
    const onFront = () => {
      if (document.visibilityState !== 'visible' || userRef.current?.uid !== user.uid) return;
      // A save that failed offline: the full merge again
      if (isDirty() && navigator.onLine !== false) {
        lastCatchUp = Date.now();
        syncCloud(user);
        return;
      }
      if (Date.now() - lastCatchUp >= CATCH_UP_MS) {
        lastCatchUp = Date.now();
        catchUp(user).catch(() => {});
      }
      // An admin may change the look while the app stays open
      if (Date.now() - lastLook >= LOOK_CHECK_MS) {
        lastLook = Date.now();
        cloudApi()
          .then((api) => Promise.all([api.loadCloudLook(user.uid), api.loadOwnerGifts(user.uid)]))
          .then(([look, gifts]) => {
            if (userRef.current?.uid !== user.uid) return;
            takeGifts(gifts);
            if (look.modAt && look.modAt !== loadProfileMod()) takeAdminLook(look.custom, look.modAt);
          })
          .catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onFront);
    window.addEventListener('focus', onFront);
    window.addEventListener('online', onFront);
    return () => {
      document.removeEventListener('visibilitychange', onFront);
      window.removeEventListener('focus', onFront);
      window.removeEventListener('online', onFront);
    };
  }, [user, userRef, syncCloud, catchUp, takeGifts, takeAdminLook]);

  return { syncCloud, takeGifts };
}
