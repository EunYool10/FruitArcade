import { GameType, UserStatistics } from '../types';
import { comboKey } from './progress';

/** What each ranked game counts as its "combo" record, and how it's written */
export const GAME_RECORD: Record<Exclude<GameType, 'draw'>, { label: string; unit: string }> = {
  memory: { label: '최대 콤보', unit: '연속' },
  suika: { label: '한 판 수박', unit: '개' },
  dash: { label: '황금 별', unit: '개' },
  puzzle: { label: '최대 연쇄', unit: '연쇄' },
  slice: { label: '최대 콤보', unit: '콤보' },
  piano: { label: '완주', unit: '바퀴' },
  jump: { label: '체리', unit: '개' },
  juice: { label: '최고 연속', unit: '연속' },
};

export const hasRecord = (g: GameType): g is Exclude<GameType, 'draw'> => g !== 'draw';

/** The player's best combo in a game (0 for 과일 그리기) */
export const bestCombo = (stats: UserStatistics, g: GameType): number => (hasRecord(g) ? Number(stats[comboKey(g)]) || 0 : 0);

/** "12연속", "3개" */
export const comboText = (g: GameType, value: number): string => (hasRecord(g) ? `${value}${GAME_RECORD[g].unit}` : '');
