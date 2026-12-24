// Ghost runs for 과일 점프: how high the runner was at each point of the track, sampled every
// GHOST_STEP px of distance. Everyone runs at the same speed at the same moment, so a ghost
// replayed by distance stays exactly beside the player until one of them falls. The track packs
// into a short string (runs on the ground shrink to a few letters), small enough for a duel doc.

export interface GhostTrack {
  /** px of distance between samples */
  step: number;
  /** Height above the ground at each sample, in GHOST_UNIT px (0 - 63) */
  ys: number[];
}

export const GHOST_STEP = 12;
export const GHOST_UNIT = 3;
const MAX_LEVEL = 63;
/** About 20 minutes of running at top speed */
const MAX_SAMPLES = 60_000;
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Collects samples while a round runs */
export class GhostRecorder {
  private next = 0;
  readonly ys: number[] = [];

  /** `height` px above the ground at `distance` px */
  sample(distance: number, height: number): void {
    const level = Math.max(0, Math.min(MAX_LEVEL, Math.round(height / GHOST_UNIT)));
    while (distance >= this.next && this.ys.length < MAX_SAMPLES) {
      this.ys.push(level);
      this.next += GHOST_STEP;
    }
  }

  track(): GhostTrack {
    return { step: GHOST_STEP, ys: [...this.ys] };
  }
}

/** Height in px above the ground at `distance`, or null past the ghost's end (where it fell) */
export function ghostHeightAt(t: GhostTrack, distance: number): number | null {
  const i = distance / t.step;
  if (i < 0 || i > t.ys.length - 1) return null;
  const a = Math.floor(i);
  const b = Math.min(t.ys.length - 1, a + 1);
  const f = i - a;
  return (t.ys[a] * (1 - f) + t.ys[b] * f) * GHOST_UNIT;
}

/** Distance where the ghost's run ended */
export const ghostEnd = (t: GhostTrack) => Math.max(0, t.ys.length - 1) * t.step;

export function encodeGhost(t: GhostTrack): string {
  let out = `g1.${t.step}.`;
  for (let i = 0; i < t.ys.length; ) {
    if (t.ys[i] === 0) {
      let n = 0;
      while (i + n < t.ys.length && t.ys[i + n] === 0) n++;
      out += n >= 3 ? `~${n.toString(36)}.` : 'A'.repeat(n);
      i += n;
    } else {
      out += ALPHA[Math.max(0, Math.min(MAX_LEVEL, t.ys[i] | 0))];
      i++;
    }
  }
  return out;
}

export function decodeGhost(s: unknown): GhostTrack | null {
  if (typeof s !== 'string' || !s.startsWith('g1.') || s.length > 200_000) return null;
  const dot = s.indexOf('.', 3);
  const step = Number(s.slice(3, dot));
  if (!(step >= 4 && step <= 64)) return null;
  const ys: number[] = [];
  for (let i = dot + 1; i < s.length; ) {
    const c = s[i];
    if (c === '~') {
      const end = s.indexOf('.', i);
      const n = parseInt(s.slice(i + 1, end), 36);
      if (end < 0 || !(n > 0) || ys.length + n > MAX_SAMPLES) return null;
      for (let k = 0; k < n; k++) ys.push(0);
      i = end + 1;
    } else {
      const v = ALPHA.indexOf(c);
      if (v < 0 || ys.length >= MAX_SAMPLES) return null;
      ys.push(v);
      i++;
    }
  }
  return ys.length ? { step, ys } : null;
}

// ───────── my best run on this device ─────────

const BEST_KEY = 'fruit_arcade_jump_ghost';

export function loadBestGhost(): { track: GhostTrack; score: number } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
    const track = decodeGhost(raw?.g);
    return track && typeof raw.s === 'number' ? { track, score: raw.s } : null;
  } catch {
    return null;
  }
}

export function saveBestGhost(track: GhostTrack, score: number): void {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify({ g: encodeGhost(track), s: score }));
  } catch {
    // storage full or blocked: no ghost next time
  }
}

export function clearBestGhost(): void {
  try {
    localStorage.removeItem(BEST_KEY);
  } catch {
    // ignore
  }
}
