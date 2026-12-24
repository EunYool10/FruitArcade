import React from 'react';
import { Check, Play, Trophy } from 'lucide-react';
import { GameType, HistoryEntry, UserStatistics } from '../../types';
import { GAMES, TONE } from '../../constants';
import { DailyState, dayNo } from '../../utils/missions';
import { RECOMMENDED_COINS, recommendedFor, specialFor, specialGoalLabel } from '../../utils/special';
import { TOURNAMENT_PRIZES, currentSeason, seasonDaysLeft, tournamentDaysLeft, tournamentGame } from '../../utils/season';
import { kstWeek } from '../../utils/ranking';
import { Emoji } from '../ui/Emoji';

interface Props {
  daily: DailyState;
  stats: UserStatistics;
  history: HistoryEntry[];
  onPlay: (game: GameType) => void;
  /** The leaderboard, on the tournament game */
  onOpenTournament: (game: GameType, period: 'week') => void;
}

/**
 * The day's extra goals next to the missions: 특별 도전 (one harder goal), 추천 게임 (a game not
 * played lately, first round pays a bonus) and the week's tournament with the season it's in.
 */
export const TodayCard: React.FC<Props> = ({ daily, stats, history, onPlay, onOpenTournament }) => {
  const today = dayNo(daily.date);
  const special = specialFor(daily.date);
  const specialDone = !!daily.special || (stats.specialDay || 0) >= today;
  const rec = recommendedFor(daily.date, history);
  const recDone = !!daily.rec || (stats.recDay || 0) >= today;
  const week = kstWeek();
  const tour = tournamentGame(week);
  const season = currentSeason();

  const rows: {
    key: string;
    game: GameType;
    label: string;
    text: string;
    note: string;
    done: boolean;
    action: () => void;
    actionLabel: string;
  }[] = [
    {
      key: 'special',
      game: special.game,
      label: '특별 도전',
      text: special.text,
      note: specialDone ? '오늘 깼어요' : `목표 ${specialGoalLabel(special)} · +${special.coins}코인`,
      done: specialDone,
      action: () => onPlay(special.game),
      actionLabel: `${GAMES[special.game].name}에서 특별 도전 하기`,
    },
    {
      key: 'rec',
      game: rec,
      label: '추천 게임',
      text: GAMES[rec].name,
      note: recDone ? '오늘 보너스를 받았어요' : `오늘 첫 판 +${RECOMMENDED_COINS}코인`,
      done: recDone,
      action: () => onPlay(rec),
      actionLabel: `추천 게임 ${GAMES[rec].name} 하기`,
    },
  ];

  return (
    <section className="panel flex flex-col p-5 sm:p-6" aria-labelledby="today-title">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line pb-3">
        <h2 id="today-title" className="font-display text-xl">
          오늘의 도전
        </h2>
        <p className="text-xs text-ink-3">매일 자정에 바뀌어요</p>
      </header>

      <ul className="divide-y divide-line">
        {rows.map((r) => {
          const tone = TONE[GAMES[r.game].tone];
          return (
            <li key={r.key} className="flex items-center gap-3 py-3">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-lg ${r.done ? 'bg-melon-soft' : tone.soft}`} aria-hidden="true">
                {r.done ? <Check className="h-5 w-5 text-melon-ink" strokeWidth={3} /> : <Emoji e={GAMES[r.game].emoji} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-ink-3">{r.label}</p>
                <p className={`truncate text-sm font-bold ${r.done ? 'text-ink-3' : ''}`}>{r.text}</p>
                <p className={`truncate text-xs ${r.done ? 'text-melon-ink' : 'text-ink-2'}`}>{r.note}</p>
              </div>
              <button type="button" className="btn btn-sm btn-icon shrink-0" onClick={r.action} aria-label={r.actionLabel}>
                <Play className="h-4 w-4 fill-current" />
              </button>
            </li>
          );
        })}
        {/* The week's tournament: its weekly board, prizes paid when the week ends */}
        <li className="flex items-center gap-3 py-3">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-lg ${TONE[GAMES[tour].tone].soft}`} aria-hidden="true">
            <Emoji e={GAMES[tour].emoji} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold text-ink-3">
              주간 토너먼트 · {tournamentDaysLeft()}일 남음
            </p>
            <p className="truncate text-sm font-bold">{GAMES[tour].name}</p>
            <p className="truncate text-xs text-ink-2">
              주간 순위로 상금 · 1위 {TOURNAMENT_PRIZES[0].coins.toLocaleString('ko-KR')}코인 · 기록만 남겨도 {TOURNAMENT_PRIZES[TOURNAMENT_PRIZES.length - 1].coins}코인
            </p>
          </div>
          <button type="button" className="btn btn-sm btn-icon shrink-0" onClick={() => onOpenTournament(tour, 'week')} aria-label={`${GAMES[tour].name} 토너먼트 순위 보기`}>
            <Trophy className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </li>
      </ul>

      <p className="mt-auto border-t border-line pt-3 text-xs text-ink-3">
        시즌 {season + 1} · {seasonDaysLeft()}일 남음 · 랭킹의 시즌 탭에서 4주 동안의 순위를 볼 수 있어요
      </p>
    </section>
  );
};
