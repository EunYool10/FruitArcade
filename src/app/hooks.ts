import { useCallback, useEffect, useRef, useState } from 'react';
import type { Toast } from '../components/ui/Toast';
import type { GameSettings, ScreenType } from '../types';
import { TrackName, music } from '../utils/music';
import { cloudPaused, isTransient, markDirty, withRetry } from './sync';

// Small app-wide hooks pulled out of App.tsx: toasts, theme, music and the cloud write queue

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

/** One toast at a time; the rest wait their turn (shorter while others wait) */
export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const pushToast = useCallback((t: Omit<Toast, 'id'>) => {
    setToasts((q) => [...q, { ...t, id: Date.now() + Math.random() }]);
  }, []);
  const first = toasts[0]?.id;
  useEffect(() => {
    if (first === undefined) return;
    const timer = setTimeout(() => setToasts((q) => q.slice(1)), toasts.length > 1 ? 1800 : 2800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first]);
  return { toast: toasts[0], pushToast };
}

const prefersDark = () => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;

/** The theme in use ('system' follows the device) and the browser bar colour that goes with it */
export function useAppTheme(theme: GameSettings['theme']): 'light' | 'dark' {
  const [systemDark, setSystemDark] = useState(prefersDark);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const resolved = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#17130f' : '#f3eadb');
  }, [resolved]);
  return resolved;
}

/** Each screen's music, quieter while the game is paused or covered */
export function useScreenMusic(screen: ScreenType, enabled: boolean, volume: number, ducked: boolean): void {
  useEffect(() => {
    music.configure(enabled, volume);
  }, [enabled, volume]);
  useEffect(() => {
    // 과일 피아노 plays its own notes, so no music under it; drawing gets the calm music box
    const track: TrackName | null =
      screen === 'piano' ? null : screen === 'memory-play' || screen === 'draw' ? 'memory' : screen === 'lobby' || screen === 'memory-setup' ? 'lobby' : screen;
    music.play(track);
  }, [screen]);
  useEffect(() => {
    music.duck(ducked);
  }, [ducked]);
}

/**
 * Writes to the signed-in user's cloud doc run one after another (so the stats transaction never
 * collides with them), each tried again on passing failures; one that still fails that way marks
 * the device's cloud copy as behind, for the next full merge. `once` = never try again (a write
 * that must not happen twice, like sending coins).
 */
export function useCloudQueue<Api>(load: () => Promise<Api>) {
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  return useCallback(
    <T,>(op: (api: Api) => Promise<T>, once = false): Promise<T> => {
      const run = queue.current.then(() =>
        cloudPaused() ? Promise.reject(new Error('paused')) : load().then((api) =>
          withRetry(() => op(api), once ? 1 : 3).catch((err) => {
            if (isTransient(err)) markDirty();
            throw err;
          })
        )
      );
      queue.current = run.catch(() => {});
      return run;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
}
