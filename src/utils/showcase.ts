import { ACHIEVEMENT_DEFINITIONS } from './achievements';
import { codexEntry } from './codex';

// 프로필 진열장: up to three things the player is proud of (fruit met in the 도감, achievements),
// shown on their profile and on the public card friends see. Stored as ids in the settings.

export const SHOWCASE_MAX = 3;
const ID_RE = /^[a-z0-9_]{1,32}$/;

export interface ShowcaseItem {
  id: string;
  emoji: string;
  name: string;
  /** 도감 or 업적 */
  kind: 'codex' | 'achievement';
}

export function showcaseItem(id: string): ShowcaseItem | null {
  const c = codexEntry(id);
  if (c) return { id, emoji: c.emoji, name: c.name, kind: 'codex' };
  const a = ACHIEVEMENT_DEFINITIONS.find((x) => x.id === id);
  return a ? { id, emoji: a.icon, name: a.title, kind: 'achievement' } : null;
}

/** Known ids only, no repeats, at most three (what the rules accept on the card) */
export function cleanShowcase(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const out: string[] = [];
  for (const id of ids) if (typeof id === 'string' && ID_RE.test(id) && !out.includes(id) && showcaseItem(id)) out.push(id);
  return out.slice(0, SHOWCASE_MAX);
}
