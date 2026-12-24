import { GameType } from '../types';
import { RANKED_GAMES } from '../constants';
import { seededRandom } from './rng';
import { SEASON_WEEKS, SEASON_ZERO_WEEK, dayLabel, kstSeason, kstWeek, seasonOf } from './ranking';

export { SEASON_WEEKS, SEASON_ZERO_WEEK, seasonOf };

// 주간 토너먼트: every week one ranked game is the tournament game; its weekly board is the
// tournament board, and when the week is over each player who is on it gets a prize by place.
// 시즌: four weeks in a row share a season board per game (<game>_s<season>), next to the daily,
// weekly and all-time ones. firestore.rules compute the same season index (seasonIndex()).

export const currentSeason = (now = Date.now()) => kstSeason(now);

/** First and last week of a season */
export const seasonWeeks = (season: number): [number, number] => {
  const first = SEASON_ZERO_WEEK + season * SEASON_WEEKS;
  return [first, first + SEASON_WEEKS - 1];
};

/** "12/21 (월) ~ 1/17 (일)" */
export function seasonRangeLabel(season: number): string {
  const [first, last] = seasonWeeks(season);
  return `${dayLabel(first * 7 - 3)} ~ ${dayLabel(last * 7 + 3)}`;
}

/** Whole days left in the season, counting today */
export function seasonDaysLeft(now = Date.now()): number {
  const [, last] = seasonWeeks(currentSeason(now));
  const lastDay = last * 7 + 3;
  const today = Math.floor((now + 9 * 3600_000) / 86_400_000);
  return Math.max(1, lastDay - today + 1);
}

const pick = (week: number) => {
  const rand = seededRandom(`tournament:${week}`);
  return Math.floor(rand() * RANKED_GAMES.length);
};

/**
 * The week's tournament game: picked by the week, never the same game two weeks running. Each
 * week looks at the game the week before really got, back to the first tournament week.
 */
export function tournamentGame(week: number): GameType {
  let game = pick(Math.min(week, SEASON_ZERO_WEEK));
  for (let w = SEASON_ZERO_WEEK + 1; w <= week; w++) {
    const i = pick(w);
    game = i === game ? (i + 1) % RANKED_GAMES.length : i;
  }
  return RANKED_GAMES[game];
}

/** Tournaments began with season 1: earlier weeks have no prizes */
export const TOURNAMENT_FIRST_WEEK = SEASON_ZERO_WEEK;

export interface Prize {
  coins: number;
  label: string;
}

/** Prizes by final place on the tournament board */
export const TOURNAMENT_PRIZES: { upTo: number; coins: number; label: string }[] = [
  { upTo: 1, coins: 1000, label: '우승' },
  { upTo: 3, coins: 500, label: '3위 안' },
  { upTo: 10, coins: 200, label: '10위 안' },
  { upTo: Infinity, coins: 50, label: '참가' },
];

export function tournamentPrize(place: number): Prize {
  const p = TOURNAMENT_PRIZES.find((x) => place <= x.upTo)!;
  return { coins: p.coins, label: p.label };
}

/** Days left in this week's tournament, counting today (it ends Sunday midnight KST) */
export function tournamentDaysLeft(now = Date.now()): number {
  const today = Math.floor((now + 9 * 3600_000) / 86_400_000);
  const sunday = kstWeek(now) * 7 + 3;
  return Math.max(1, sunday - today + 1);
}
