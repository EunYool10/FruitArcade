import { GameResult, GameType, HistoryEntry } from '../types';
import { GAMES, GAME_ORDER, RANKED_GAMES } from '../constants';
import { seededRandom } from './rng';
import { GAME_RECORD } from './records';

// 일일 특별 도전 (one harder goal a day, worth more than a mission) and 오늘의 추천 게임 (a game the
// player hasn't touched lately; its first round today pays a bonus). Both stay the same for the
// whole day: they depend only on the date and on the rounds this device saw before today.

export interface SpecialChallenge {
  id: string;
  game: GameType;
  kind: 'score' | 'survive' | 'combo' | 'win';
  target: number;
  text: string;
  coins: number;
}

/** Coins for clearing the day's special challenge (XP comes from statistics.specialClears) */
export const SPECIAL_COINS = 80;
/** First round of the recommended game each day */
export const RECOMMENDED_COINS = 15;

type Template = Omit<SpecialChallenge, 'id' | 'game' | 'text' | 'coins'> & { text: string };

// Between the 익숙함 and 숙련 score lines of each game: a stretch, but a day's worth of tries
const TEMPLATES: Partial<Record<GameType, Template[]>> = {
  memory: [
    { kind: 'score', target: 120, text: '과일 메모리 120점 넘기' },
    { kind: 'combo', target: 6, text: '과일 메모리 6연속 맞히기' },
  ],
  suika: [
    { kind: 'score', target: 6000, text: '수박 게임 6,000점 넘기' },
    { kind: 'combo', target: 1, text: '수박 게임에서 수박 만들기' },
  ],
  dash: [
    { kind: 'survive', target: 40, text: 'FRUIT DASH 40초 버티기' },
    { kind: 'combo', target: 4, text: 'FRUIT DASH 한 판에 황금 별 4개' },
  ],
  puzzle: [
    { kind: 'score', target: 2200, text: '과일 퍼즐 2,200점 넘기' },
    { kind: 'combo', target: 4, text: '과일 퍼즐 4연쇄 터뜨리기' },
  ],
  slice: [
    { kind: 'score', target: 600, text: '과일 자르기 600점 넘기' },
    { kind: 'combo', target: 4, text: '과일 자르기 한 번에 4개 자르기' },
  ],
  piano: [
    { kind: 'score', target: 120, text: '과일 피아노 120점 넘기' },
    { kind: 'win', target: 1, text: '과일 피아노 한 곡 완주하기' },
  ],
  jump: [
    { kind: 'score', target: 700, text: '과일 점프 700점 넘기' },
    { kind: 'combo', target: 8, text: '과일 점프 한 판에 체리 8개' },
  ],
  juice: [
    { kind: 'score', target: 800, text: '과일 주스 가게 800점 넘기' },
    { kind: 'combo', target: 6, text: '과일 주스 가게 6연속 맞게 주기' },
  ],
};

/** The day's special challenge (date = YYYY-MM-DD, local) */
export function specialFor(date: string): SpecialChallenge {
  const rand = seededRandom(`special:${date}`);
  const games = RANKED_GAMES.filter((g) => TEMPLATES[g]?.length);
  const game = games[Math.floor(rand() * games.length)];
  const list = TEMPLATES[game]!;
  const t = list[Math.floor(rand() * list.length)];
  return { id: `${game}-${t.kind}-${t.target}`, game, kind: t.kind, target: t.target, text: t.text, coins: SPECIAL_COINS };
}

/** Did this round clear the challenge? (puzzle stages don't count: they aren't the classic game) */
export function clearsSpecial(ch: SpecialChallenge, r: GameResult): boolean {
  if (r.game !== ch.game || r.stage) return false;
  switch (ch.kind) {
    case 'score':
      return r.score >= ch.target;
    case 'survive':
      return r.seconds >= ch.target;
    case 'combo':
      return (r.combo ?? 0) >= ch.target;
    case 'win':
      return !!r.won;
  }
}

/** "8개 / 4개 목표" style hint of what counts, for the lobby */
export function specialGoalLabel(ch: SpecialChallenge): string {
  if (ch.kind === 'combo' && ch.game !== 'draw') return `${GAME_RECORD[ch.game].label} ${ch.target}${GAME_RECORD[ch.game].unit}`;
  if (ch.kind === 'survive') return `${ch.target}초`;
  if (ch.kind === 'win') return '완주';
  return `${ch.target.toLocaleString('ko-KR')}${GAMES[ch.game].unit ?? '점'}`;
}

const dayStart = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};

/**
 * Today's recommended game: one the player hasn't played in the last three days before today
 * (any game for a new player), picked with the date as the seed. Party games are left out: they
 * need people around.
 */
export function recommendedFor(date: string, history: HistoryEntry[]): GameType {
  const start = dayStart(date);
  const recent = new Set(history.filter((h) => h.at < start && h.at >= start - 3 * 86_400_000).map((h) => h.game));
  const pool = GAME_ORDER.filter((g) => GAMES[g].ranked !== false);
  const fresh = pool.filter((g) => !recent.has(g));
  const list = fresh.length ? fresh : pool;
  const rand = seededRandom(`recommend:${date}`);
  return list[Math.floor(rand() * list.length)];
}
