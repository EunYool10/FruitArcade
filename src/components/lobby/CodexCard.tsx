import React from 'react';
import { UserStatistics } from '../../types';
import { CODEX, CODEX_COUNT, foundCodex } from '../../utils/codex';
import { getUnlockedAchievements } from '../../utils/achievements';
import { masteryMap, masteryOf } from '../../utils/mastery';
import { GAMES, GAME_ORDER, TONE } from '../../constants';
import { Meter } from '../ui/Meter';
import { Emoji } from '../ui/Emoji';

interface Props {
  stats: UserStatistics;
  level: number;
  onOpenCodex: () => void;
  onOpenRecords: () => void;
}

/** 과일 도감 so far and the game closest to its next 숙련도 tier */
export const CodexCard: React.FC<Props> = ({ stats, level, onOpenCodex, onOpenRecords }) => {
  const found = new Set(foundCodex({ stats, unlocked: getUnlockedAchievements(), mastery: masteryMap(stats), level }));
  const met = CODEX.filter((e) => found.has(e.id));
  // The played game nearest its next tier (most progress), so there's always a next step to show
  const next = GAME_ORDER.map((g) => masteryOf(stats, g))
    .filter((m) => m.plays > 0 && m.next)
    .sort((a, b) => b.progress - a.progress)[0];

  return (
    <section className="panel flex flex-col p-5 sm:p-6" aria-labelledby="codex-title">
      <header className="flex items-center justify-between gap-2 border-b border-line pb-2">
        <h2 id="codex-title" className="font-display text-xl">
          과일 도감{' '}
          <span className="tabular-nums text-ink-3" aria-label={`${CODEX_COUNT}명 중 ${met.length}명`}>
            {met.length}/{CODEX_COUNT}
          </span>
        </h2>
        <button type="button" className="btn btn-ghost btn-sm -mr-2 text-ink-2" onClick={onOpenCodex}>
          도감 보기
        </button>
      </header>
      <p className="flex flex-wrap gap-1 pt-3 text-2xl leading-none" aria-label={met.length ? `만난 과일: ${met.map((e) => e.name).join(', ')}` : '아직 만난 과일이 없어요'}>
        {met.length ? (
          met.slice(0, 14).map((e) => (
            <span key={e.id} aria-hidden="true">
              <Emoji e={e.emoji} />
            </span>
          ))
        ) : (
          <span className="text-sm text-ink-3">게임을 하면 과일 친구들을 만나요.</span>
        )}
        {met.length > 14 && <span className="self-center text-xs font-bold text-ink-3">+{met.length - 14}</span>}
      </p>

      <div className="mt-auto border-t border-line pt-3">
        {next ? (
          <button type="button" className="block w-full text-left" onClick={onOpenRecords}>
            <p className="flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate font-bold">
                {GAMES[next.game].name} 숙련도 <span className={TONE[GAMES[next.game].tone].ink}>{next.name}</span>
              </span>
              <span className="shrink-0 text-xs text-ink-3">다음: {next.next!.name}</span>
            </p>
            <Meter className="mt-1.5 h-1.5" value={Math.round(next.progress * 100)} max={100} label={`${GAMES[next.game].name} 숙련도`} tone={GAMES[next.game].tone} />
          </button>
        ) : (
          <p className="text-xs text-ink-3">게임마다 숙련도가 올라가면 코인과 칭호를 받아요.</p>
        )}
      </div>
    </section>
  );
};
