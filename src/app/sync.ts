// Cloud writes that fail for a passing reason (offline, a busy server, a lost transaction race)
// are tried again a couple of times. If they still fail, the device notes that its cloud copy is
// behind; the app runs the full merge again once it is back online or in front. Every merge is
// "never lose progress" (max / union), so running it again is always safe.

const TRANSIENT = new Set(['unavailable', 'deadline-exceeded', 'aborted', 'internal', 'cancelled', 'unknown']);
const DIRTY_KEY = 'fruit_arcade_sync_dirty';

export const isTransient = (err: unknown): boolean => {
  const code = String((err as { code?: string } | null)?.code ?? '').replace(/^firestore\//, '');
  if (TRANSIENT.has(code)) return true;
  return typeof navigator !== 'undefined' && navigator.onLine === false;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Run `op`, trying again after 1 s and 3 s when it fails for a passing reason */
export async function withRetry<T>(op: () => Promise<T>, tries = 3, wait: (ms: number) => Promise<unknown> = sleep): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await op();
    } catch (err) {
      if (i >= tries - 1 || !isTransient(err)) throw err;
      await wait(1000 * 3 ** i);
    }
  }
}

// 회원 탈퇴 in progress: nothing may write the account back (card, presence, game data) while it is
// being removed
let paused = false;
export const pauseCloud = (on: boolean) => {
  paused = on;
};
export const cloudPaused = () => paused;

export function markDirty(): void {
  try {
    localStorage.setItem(DIRTY_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

export function isDirty(): boolean {
  try {
    return !!localStorage.getItem(DIRTY_KEY);
  } catch {
    return false;
  }
}

export function clearDirty(): void {
  try {
    localStorage.removeItem(DIRTY_KEY);
  } catch {
    // ignore
  }
}
