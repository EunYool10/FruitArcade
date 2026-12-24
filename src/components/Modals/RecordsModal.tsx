import React, { useState } from 'react';
import { GameType, HistoryEntry, UserStatistics } from '../../types';
import { GAMES, GAME_ORDER, TONE } from '../../constants';
import { bestKey, playsKey } from '../../utils/progress';
import { formatNumber, formatTime } from '../../utils/format';
import { DayStats, lastDays } from '../../utils/dailyStats';
import { Modal } from '../ui/Modal';
import { BarChart } from '../ui/BarChart';
import { HistoryRow } from '../HistoryRow';
import { Emoji } from '../ui/Emoji';
import { Meter } from '../ui/Meter';
import { MASTERY_MAX, MASTERY_TIERS, masteryNeedText, masteryOf } from '../../utils/mastery';
import { GAME_RECORD, bestCombo, hasRecord } from '../../utils/records';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  stats: UserStatistics;
  history: HistoryEntry[];
  /** Per-day totals on this device */
  days: DayStats;
}

type Filter = 'all' | GameType;

/** Short numbers for narrow bars: 13,769 → 13.8k */
const compact = (v: number) => (v >= 10_000 ? `${(v / 1000).toFixed(v >= 100_000 ? 0 : 1)}k` : formatNumber(v));

export const RecordsModal: React.FC<Props> = ({ isOpen, onClose, stats, history, days }) => {
  const [filter, setFilter] = useState<Filter>('all');
  const points = lastDays(days, 7);
  const played = points.some((p) => p.plays > 0);
  const FILTERS: [Filter, string][] = [['all', '전체'], ...GAME_ORDER.map((g): [Filter, string] => [g, `${GAMES[g].emoji} ${GAMES[g].short}`])];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="내 기록" subtitle="최고 기록 · 숙련도 · 최근 플레이" icon="📊" tone="soda" size="lg">
      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="well px-3 py-2.5">
          <p className="text-[11px] font-bold text-ink-3">총 플레이</p>
          <p className="font-display text-2xl tabular-nums">{stats.totalPlayCount}판</p>
        </div>
        <div className="well px-3 py-2.5">
          <p className="text-[11px] font-bold text-ink-3">총 플레이 시간</p>
          <p className="font-display text-2xl tabular-nums">{formatTime(stats.totalPlayTime)}</p>
        </div>
      </div>

      {/* Per game: best, rounds, the personal record and 숙련도 with what the next tier needs */}
      <p className="mb-1.5 text-xs text-ink-3">
        숙련도는 판 수와 최고 기록으로 올라가요 ({MASTERY_TIERS.slice(1)
          .map((t) => t.name)
          .join(' → ')}). 오를 때마다 코인을 받고, 고수와 달인은 게임 칭호를 받아요.
      </p>
      <ul className="divide-y divide-line rounded-2xl border border-line">
        {GAME_ORDER.map((g) => {
          const meta = GAMES[g];
          const m = masteryOf(stats, g);
          const unit = meta.unit ?? '점';
          const record = hasRecord(g) ? bestCombo(stats, g) : 0;
          return (
            <li key={g} className="flex items-center gap-3 px-3 py-2.5">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xl ${TONE[meta.tone].soft}`} aria-hidden="true">
                <Emoji e={meta.emoji} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <span className="font-bold">{meta.name}</span>
                  <span className="text-xs text-ink-3">{formatNumber(stats[playsKey(g)])}판</span>
                </p>
                <p className="flex flex-wrap gap-x-3 text-xs text-ink-2">
                  <span>
                    최고 <b className="tabular-nums text-ink">{stats[bestKey(g)] > 0 ? `${formatNumber(stats[bestKey(g)])}${unit}` : '-'}</b>
                  </span>
                  {hasRecord(g) && (
                    <span>
                      {GAME_RECORD[g].label} <b className="tabular-nums text-ink">{record > 0 ? `${formatNumber(record)}${GAME_RECORD[g].unit}` : '-'}</b>
                    </span>
                  )}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <Meter className="h-1.5 flex-1" value={Math.round(m.progress * 100)} max={100} label={`${meta.name} 숙련도`} tone={m.tier >= MASTERY_MAX ? 'mango' : meta.tone} />
                  <span className="shrink-0 text-[11px] text-ink-3">{m.next ? masteryNeedText(m, unit) : '최고 등급'}</span>
                </div>
              </div>
              <span className={`shrink-0 text-right text-xs font-bold ${m.tier > 0 ? TONE[meta.tone].ink : 'text-ink-3'}`}>{m.name}</span>
            </li>
          );
        })}
      </ul>

      <h3 className="mb-2 mt-5 font-display text-lg">📈 최근 7일</h3>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="그래프 게임 선택">
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className={`chip h-8 px-3 text-xs transition-colors ${filter === id ? 'bg-soda text-on-bright shadow-hard-sm' : 'bg-surface-2 hover:bg-surface-3'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {played ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="well p-3.5">
            <p className="mb-2 text-sm font-bold">판 수</p>
            <BarChart
              data={points.map((p) => ({ label: p.label, value: filter === 'all' ? p.plays : p.playsBy[filter] ?? 0 }))}
              ariaLabel="최근 7일 판 수"
              tone="soda"
            />
          </div>
          <div className="well p-3.5">
            <p className="mb-2 text-sm font-bold">{filter === 'all' ? '플레이 시간 (분)' : '그날 최고 점수'}</p>
            <BarChart
              data={points.map((p) => ({
                label: p.label,
                value: filter === 'all' ? Math.round(p.seconds / 60) : p.best[filter] ?? 0,
              }))}
              ariaLabel={filter === 'all' ? '최근 7일 플레이 시간(분)' : `최근 7일 ${GAMES[filter].short} 최고 점수`}
              tone={filter === 'all' ? 'grape' : GAMES[filter].tone}
              format={compact}
            />
          </div>
        </div>
      ) : (
        <p className="well py-6 text-center text-sm text-ink-3">최근 7일 동안 플레이한 기록이 없어요.</p>
      )}

      <h3 className="mb-2 mt-5 font-display text-lg">최근 플레이</h3>
      {history.length === 0 ? (
        <p className="well py-8 text-center text-sm text-ink-3">아직 기록이 없어요. 한 판 해 볼까요? 🍓</p>
      ) : (
        <ul className="space-y-2">
          {history.map((h, i) => (
            <HistoryRow key={`${h.at}-${i}`} entry={h} />
          ))}
        </ul>
      )}
      <p className="mt-3 text-center text-[11px] text-ink-3">그래프와 최근 플레이 목록은 이 기기에만 저장돼요.</p>
    </Modal>
  );
};
