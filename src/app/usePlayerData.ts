import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameSettings, HistoryEntry, UserStatistics } from '../types';
import { DEFAULT_SETTINGS } from '../constants';
import {
  EMPTY_STATS,
  StreakState,
  clearLocalProgress,
  loadHistory,
  loadLocalStats,
  loadStreak,
  mergeStats,
  saveLocalStats,
  sameStats,
} from '../utils/progress';
import { DailyState, loadDaily, saveDaily } from '../utils/missions';
import { DayStats, clearDays, loadDays } from '../utils/dailyStats';
import { Inventory, clearInventory, loadInventory, loadOwnerGifts, mergeInventory, saveInventory } from '../utils/shop';
import { StageProgress, clearStageProgress, loadStageProgress, mergeStageProgress, saveStageProgress } from '../components/PuzzleGame/stages';
import { PlayerProfile, loadProfile, saveProfile, saveProfileMod } from '../utils/profile';
import { reloadAchievements, resetAchievements } from '../utils/achievements';
import { readJSON, writeJSON } from './hooks';

// The player's progress on this device: statistics, play history, daily missions, streak,
// per-day totals, shop items, puzzle stars, look and settings. Each piece lives in React state
// (for drawing), in a ref (for callbacks that must see the newest value) and in localStorage.
// Another tab of the app writing the same storage is merged in right away, so two tabs never
// overwrite each other's progress or pay the same reward twice.

export const SETTINGS_KEY = 'fruit_arcade_settings';

const BLANK_PROFILE: PlayerProfile = { nickname: '', avatar: '', title: '', frame: '' };

function useStored<T>(load: () => T) {
  const [value, setValue] = useState<T>(load);
  const ref = useRef(value);
  const set = useCallback((next: T) => {
    ref.current = next;
    setValue(next);
  }, []);
  return [value, ref, set] as const;
}

export function usePlayerData() {
  const [stats, statsRef, setStatsState] = useStored<UserStatistics>(loadLocalStats);
  const [history, historyRef, setHistory] = useStored<HistoryEntry[]>(loadHistory);
  const [daily, dailyRef, setDailyState] = useStored<DailyState>(loadDaily);
  const [streak, streakRef, setStreak] = useStored<StreakState>(loadStreak);
  const [days, daysRef, setDays] = useStored<DayStats>(loadDays);
  const [inventory, inventoryRef, setInventoryState] = useStored<Inventory>(loadInventory);
  const [stages, stagesRef, setStagesState] = useStored<StageProgress>(loadStageProgress);
  const [profile, profileRef, setProfileState] = useStored<PlayerProfile>(loadProfile);
  const [settings, settingsRef, setSettingsState] = useStored<GameSettings>(() => readJSON(SETTINGS_KEY, DEFAULT_SETTINGS));
  const [ownerGifts, setOwnerGifts] = useState<string[]>(loadOwnerGifts);
  /** Bumped when the unlocked achievements change (they live in their own module) */
  const [achieveTick, setAchieveTick] = useState(0);
  const bumpAchievements = useCallback(() => setAchieveTick((t) => t + 1), []);

  const commitStats = useCallback(
    (next: UserStatistics) => {
      setStatsState(next);
      saveLocalStats(next);
    },
    [setStatsState]
  );
  const commitDaily = useCallback(
    (next: DailyState) => {
      setDailyState(next);
      saveDaily(next);
    },
    [setDailyState]
  );
  const commitInventory = useCallback(
    (next: Inventory) => {
      setInventoryState(next);
      saveInventory(next);
    },
    [setInventoryState]
  );
  const commitStages = useCallback(
    (next: StageProgress) => {
      setStagesState(next);
      saveStageProgress(next);
    },
    [setStagesState]
  );
  const commitProfile = useCallback(
    (next: PlayerProfile) => {
      setProfileState(next);
      saveProfile(next);
    },
    [setProfileState]
  );
  const commitSettings = useCallback(
    (next: GameSettings) => {
      setSettingsState(next);
      writeJSON(SETTINGS_KEY, next);
    },
    [setSettingsState]
  );

  /** The freshest statistics: this tab's, merged with what another tab may have saved meanwhile */
  const freshStats = useCallback((): UserStatistics => mergeStats(statsRef.current, loadLocalStats()), [statsRef]);

  // Another tab saved: take its progress in (merging, never going back)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.storageArea !== localStorage) return;
      switch (e.key) {
        case 'fruit_arcade_stats': {
          const merged = mergeStats(statsRef.current, loadLocalStats());
          if (!sameStats(merged, statsRef.current)) commitStats(merged);
          break;
        }
        case 'fruit_arcade_history':
          setHistory(loadHistory());
          break;
        case 'fruit_arcade_daily':
          setDailyState(loadDaily());
          break;
        case 'fruit_arcade_streak':
          setStreak(loadStreak());
          break;
        case 'fruit_arcade_days':
          setDays(loadDays());
          break;
        case 'fruit_arcade_inventory':
          setInventoryState(mergeInventory(inventoryRef.current, loadInventory()));
          break;
        case 'fruit_arcade_stages':
          setStagesState(mergeStageProgress(stagesRef.current, loadStageProgress()));
          break;
        case 'fruit_arcade_profile':
          setProfileState(loadProfile());
          break;
        case SETTINGS_KEY:
          setSettingsState(readJSON(SETTINGS_KEY, DEFAULT_SETTINGS));
          break;
        case 'fruit_game_achievements':
          reloadAchievements();
          bumpAchievements();
          break;
        case 'fruit_arcade_owner_gifts':
          setOwnerGifts(loadOwnerGifts());
          break;
        case null: // storage cleared
          break;
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [statsRef, inventoryRef, stagesRef, commitStats, setHistory, setDailyState, setStreak, setDays, setInventoryState, setStagesState, setProfileState, setSettingsState, bumpAchievements]);

  // New day → new missions
  useEffect(() => {
    const refresh = () => {
      const fresh = loadDaily();
      if (fresh.date !== dailyRef.current.date) setDailyState(fresh);
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [dailyRef, setDailyState]);

  /** Forget this account's progress on the device (signing out, leaving) */
  const wipeLocal = useCallback(() => {
    clearLocalProgress();
    clearDays();
    setDays({});
    resetAchievements();
    bumpAchievements();
    commitStats({ ...EMPTY_STATS });
    clearInventory();
    setInventoryState({});
    setOwnerGifts([]);
    saveProfileMod('');
    clearStageProgress();
    setStagesState({});
    commitProfile(BLANK_PROFILE);
    setHistory([]);
    setStreak(loadStreak());
    setDailyState(loadDaily());
  }, [bumpAchievements, commitStats, commitProfile, setDays, setInventoryState, setStagesState, setHistory, setStreak, setDailyState]);

  return {
    stats,
    statsRef,
    commitStats,
    freshStats,
    history,
    historyRef,
    setHistory,
    daily,
    dailyRef,
    commitDaily,
    streak,
    streakRef,
    setStreak,
    days,
    daysRef,
    setDays,
    inventory,
    inventoryRef,
    commitInventory,
    stages,
    stagesRef,
    commitStages,
    profile,
    profileRef,
    commitProfile,
    settings,
    settingsRef,
    commitSettings,
    ownerGifts,
    setOwnerGifts,
    achieveTick,
    bumpAchievements,
    wipeLocal,
  };
}

export type PlayerData = ReturnType<typeof usePlayerData>;
