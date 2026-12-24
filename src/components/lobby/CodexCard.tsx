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

/** How many not-yet-met fruit to list under the board */
const NEXT_SHOWN = 2;

/** 과일 도감 so far (every slot, met or not), who to meet next, and the game closest to its next 숙련도 tier */
export const CodexCard: React.FC<Props> = ({ stats, level, onOpenCodex, onOpenRecords }) => {
  const found = new Set(foundCodex({ stats, unlocked: getUnlockedAchievements(), mastery: masteryMap(stats), level }));
  const missing = CODEX.filter((e) => !found.has(e.id));
  const nextUp = missing.filter((e) => !e.hidden).slice(0, NEXT_SHOWN);
  const secretsLeft = missing.filter((e) => e.hidden).length;
  // The played game nearest its next tier (most progress), so there's always a next step to show
  const next = GAME_ORDER.map((g) => masteryOf(stats, g))
    .filter((m) => m.plays > 0 && m.next)
    .sort((a, b) => b.progress - a.progress)[0];

  return (
    <section className="panel flex flex-col p-5 sm:p-6" aria-labelledby="codex-title">
      <header className="flex items-center justify-between gap-2 border-b border-line pb-2">
        <h2 id="codex-title" className="font-display text-xl">
          과일 도감{' '}
          <span className="tabular-nums text-ink-3" aria-label={`${CODEX_COUNT}명 중 ${found.size}명`}>
            {found.size}/{CODEX_COUNT}
          </span>
        </h2>
        <button type="button" className="btn btn-ghost btn-sm -mr-2 text-ink-2" onClick={onOpenCodex}>
          도감 보기
        </button>
      </header>

      {/* Every slot in 도감 order: met fruit in colour, the rest as faded empty slots */}
      <button
        type="button"
        onClick={onOpenCodex}
        className="mt-3 grid grid-cols-6 gap-1.5 rounded-xl text-left sm:grid-cols-12 lg:grid-cols-8"
        aria-label={`과일 도감 열기 · ${CODEX_COUNT}명 중 ${found.size}명을 만났어요`}
      >
        {CODEX.map((e) => {
          const met = found.has(e.id);
          const secret = e.hidden && !met;
          return (
            <span
              key={e.id}
              title={met ? e.name : secret ? '숨은 과일' : `${e.name} · ${e.hint}`}
              aria-hidden="true"
              className={`grid h-11 place-items-center rounded-lg text-xl ${met ? 'bg-melon-soft' : 'border border-dashed border-line bg-surface-2'}`}
            >
              <span className={met ? '' : 'opacity-25 grayscale'}>
                <Emoji e={secret ? '❔' : e.emoji} />
              </span>
            </span>
          );
        })}
      </button>

      <div className="mt-4">
        <p className="text-xs font-bold text-ink-3">{missing.length ? '다음에 만날 과일' : '도감 완성'}</p>
        <ul className="mt-1 divide-y divide-line">
          {nextUp.map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-dashed border-line bg-surface-2 text-base" aria-hidden="true">
                <span className="opacity-40 grayscale">
                  <Emoji e={e.emoji} />
                </span>
              </span>
              <p className="min-w-0 flex-1 truncate text-sm">
                <b>{e.name}</b> <span className="text-ink-3">· {e.hint}</span>
              </p>
            </li>
          ))}
          {nextUp.length < NEXT_SHOWN && secretsLeft > 0 && (
            <li className="flex items-center gap-3 py-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-dashed border-line bg-surface-2 text-base" aria-hidden="true">
                <span className="opacity-40 grayscale">
                  <Emoji e="❔" />
                </span>
              </span>
              <p className="min-w-0 flex-1 truncate text-sm">
                <b>숨은 과일 {secretsLeft}명</b> <span className="text-ink-3">· 어디선가 만날 수 있어요</span>
              </p>
            </li>
          )}
          {missing.length === 0 && (
            <li className="py-2 text-sm text-ink-2">과일 친구 {CODEX_COUNT}명을 모두 만났어요.</li>
          )}
        </ul>
      </div>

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
