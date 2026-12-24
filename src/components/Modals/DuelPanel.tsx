import React, { useState } from 'react';
import { Loader2, Play, Swords, Trash2, X } from 'lucide-react';
import { GAMES } from '../../constants';
import { DUEL_DAYS, DUEL_GAMES, Duel, DuelGame, duelState, isStale } from '../../utils/duel';
import { formatNumber, relativeTime } from '../../utils/format';
import { Emoji } from '../ui/Emoji';

const duelApi = () => import('../../api/duelService');

/** Pick a game to challenge a friend in */
export const DuelPicker: React.FC<{ name: string; busy: boolean; onPick: (game: DuelGame) => void; onCancel: () => void }> = ({ name, busy, onPick, onCancel }) => (
  <div className="mt-2 space-y-2 border-t-2 border-dashed border-line pt-2">
    <div className="flex items-center justify-between gap-2">
      <p className="text-xs font-bold">{name}님과 어떤 게임으로 겨룰까요?</p>
      <button type="button" className="btn btn-icon btn-sm" onClick={onCancel} aria-label="대결 신청 닫기">
        <X className="h-4 w-4" strokeWidth={2.5} />
      </button>
    </div>
    <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
      {DUEL_GAMES.map((g) => (
        <button
          key={g}
          type="button"
          disabled={busy}
          onClick={() => onPick(g)}
          className="flex flex-col items-center rounded-xl border border-line bg-surface px-1 py-1.5 text-[11px] font-bold hover:bg-surface-3 disabled:opacity-50"
        >
          <span className="text-lg leading-none" aria-hidden="true">
            <Emoji e={GAMES[g].emoji} />
          </span>
          {GAMES[g].short}
        </button>
      ))}
    </div>
    <p className="text-[11px] text-ink-3">
      둘이 똑같은 판을 한 번씩 해요. 먼저 내 판을 하고, 친구는 {DUEL_DAYS}일 안에 아무 때나 하면 돼요. 하루에 10번까지 신청할 수 있어요.
    </p>
  </div>
);

interface Props {
  uid: string;
  duels: Duel[];
  nameOf: (uid: string) => string;
  onPlay: (duel: Duel, name: string) => void;
  onNotify: (icon: string, title: string, sub?: string) => void;
}

/** 친구 대결: my turn first, then waiting ones, then finished ones */
export const DuelPanel: React.FC<Props> = ({ uid, duels, nameOf, onPlay, onNotify }) => {
  const [busy, setBusy] = useState('');
  const order = { mine: 0, waiting: 1, won: 2, lost: 2, draw: 2, declined: 3 } as const;
  const list = [...duels].sort((a, b) => order[duelState(a, uid)] - order[duelState(b, uid)] || b.at - a.at);

  const act = async (id: string, fn: () => Promise<void>, fail: string) => {
    setBusy(id);
    try {
      await fn();
    } catch (err) {
      console.warn(err);
      onNotify('⚠️', fail);
    } finally {
      setBusy('');
    }
  };

  if (list.length === 0)
    return (
      <p className="rounded-2xl bg-surface-2 p-4 text-center text-sm text-ink-3">
        아직 대결이 없어요. 친구 목록에서 ⋯ → 대결 신청으로 친구에게 같은 판 대결을 걸어 보세요.
      </p>
    );

  return (
    <ul className="space-y-2">
      {list.map((d) => {
        const other = d.users.find((u) => u !== uid) ?? '';
        const name = nameOf(other);
        const state = duelState(d, uid);
        const stale = isStale(d);
        const mine = d.scores[uid];
        const theirs = d.scores[other];
        const meta = GAMES[d.game];
        const unit = meta.unit ?? '점';
        const status =
          state === 'mine'
            ? stale
              ? '기간이 지났어요'
              : d.from === uid
                ? '내 판을 아직 안 했어요'
                : `${name}님이 대결을 걸었어요 · 내 차례`
            : state === 'waiting'
              ? stale
                ? `${name}님이 기간 안에 하지 않았어요 · 내 점수 ${formatNumber(mine)}${unit}`
                : `${name}님 차례 · 내 점수 ${formatNumber(mine)}${unit}`
              : state === 'declined'
                ? '거절된 대결이에요'
                : `${state === 'won' ? '이겼어요' : state === 'lost' ? '졌어요' : '비겼어요'} · 나 ${formatNumber(mine)} : ${formatNumber(theirs)} ${name}`;
        const tone = state === 'won' ? 'bg-melon-soft' : state === 'lost' ? 'bg-berry-soft' : state === 'mine' && !stale ? 'bg-mango-soft' : 'bg-surface-2';
        const over = state === 'won' || state === 'lost' || state === 'draw' || state === 'declined' || stale;
        return (
          <li key={d.id} className={`flex items-center gap-2.5 rounded-2xl border border-line p-2.5 ${tone}`}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface text-xl" aria-hidden="true">
              <Emoji e={meta.emoji} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">
                {meta.name} <span className="font-semibold text-ink-3">vs {name}</span>
              </p>
              <p className="truncate text-xs text-ink-2">{status}</p>
              <p className="text-[11px] text-ink-3">{relativeTime(d.at)}</p>
            </div>
            {busy === d.id ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            ) : state === 'mine' && !stale ? (
              <>
                {d.from !== uid && (
                  <button
                    type="button"
                    className="btn btn-sm shrink-0"
                    onClick={() => act(d.id, () => duelApi().then((api) => api.declineDuel(d.id)), '거절하지 못했어요')}
                  >
                    거절
                  </button>
                )}
                <button type="button" className="btn btn-sm btn-mango shrink-0" onClick={() => onPlay(d, name)} aria-label={`${name}님과 ${meta.name} 대결 하기`}>
                  <Play className="h-4 w-4 fill-current" /> 하기
                </button>
              </>
            ) : over ? (
              <button
                type="button"
                className="btn btn-icon btn-sm shrink-0"
                onClick={() => act(d.id, () => duelApi().then((api) => api.deleteDuel(d.id)), '지우지 못했어요')}
                aria-label={`${meta.name} 대결 지우기`}
              >
                <Trash2 className="h-4 w-4" strokeWidth={2.5} />
              </button>
            ) : (
              <Swords className="h-4 w-4 shrink-0 text-ink-3" strokeWidth={2.5} aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ul>
  );
};
