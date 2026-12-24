import React, { useEffect, useState } from 'react';
import { Ban, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { RANKED_GAMES } from '../../constants';
import { SHOWN_PERIODS, boardId, boardLabel } from '../../utils/ranking';
import { OUTLIER_RATIO, Outlier, boardOutliers } from '../../utils/scoreCheck';
import { formatNumber } from '../../utils/format';
import { ConfirmButton } from '../ui/ConfirmButton';

const adminApi = () => import('../../api/adminService');
const rankApi = () => import('../../api/leaderboardService');

interface Props {
  /** Bumped by the refresh button and after every action */
  reload: number;
  adminUid: string | null;
  busy: string | null;
  onOpenUser: (uid: string) => void;
  /** Runs an admin action, then reloads (AdminModal's act) */
  act: (key: string, done: string, fn: () => Promise<unknown>) => void;
}

/** 관리자 → 점검: top scores far above the next one on today's, this week's, this season's and the all-time boards */
export const AdminScoreCheck: React.FC<Props> = ({ reload, adminUid, busy, onOpenUser, act }) => {
  const [list, setList] = useState<Outlier[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [again, setAgain] = useState(0);

  useEffect(() => {
    let alive = true;
    setList(null);
    setFailed(false);
    const boards = RANKED_GAMES.flatMap((g) => SHOWN_PERIODS.map((p) => boardId(g, p)));
    rankApi()
      .then((api) => Promise.all(boards.map((b) => api.topOn(b, 10).then((top) => boardOutliers(b, top)))))
      .then((found) => alive && setList(found.flat().sort((a, b) => b.ratio - a.ratio)))
      .catch((err) => {
        console.warn('Failed to check the boards:', err);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [reload, again]);

  if (failed)
    return (
      <div className="well grid min-h-[160px] place-items-center p-6 text-center">
        <div className="space-y-2">
          <p className="text-sm font-bold text-ink-2">순위표를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>
          <button type="button" className="btn btn-sm" onClick={() => setAgain((n) => n + 1)}>
            <RefreshCw className="h-4 w-4" strokeWidth={2.5} /> 다시 시도
          </button>
        </div>
      </div>
    );
  if (!list)
    return (
      <div className="grid h-[160px] place-items-center text-ink-3">
        <Loader2 className="h-7 w-7 animate-spin" aria-label="불러오는 중" />
      </div>
    );

  return (
    <div className="space-y-2">
      <p className="text-xs text-ink-2">
        오늘 · 이번 주 · 시즌 · 전체 순위표의 3위 안에서, 바로 아래 기록보다 {OUTLIER_RATIO}배 이상 높은 점수예요. 점수 서버가 이미 확인한
        기록이라 대부분은 정말 잘한 판이에요.
      </p>
      {list.length === 0 ? (
        <div className="well grid min-h-[140px] place-items-center p-6 text-center">
          <p className="text-sm font-bold text-ink-2">눈에 띄게 튀는 점수가 없어요.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {list.map((o) => {
            const key = `${o.board}~${o.entry.uid}`;
            return (
              <li key={key} className="rounded-2xl border border-line bg-surface-2 p-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-bold">{o.entry.name}</span>
                  <span className="chip h-6 bg-mango-soft px-2 text-[11px]">{o.ratio}배</span>
                  <span className="ml-auto text-[11px] text-ink-3">{boardLabel(o.board)}</span>
                </div>
                <p className="mt-1 text-xs text-ink-2">
                  {o.place}위 {formatNumber(o.entry.score)}점 · 바로 아래 {formatNumber(o.next)}점
                  <button type="button" className="ml-2 font-bold text-grape-ink underline underline-offset-2" onClick={() => onOpenUser(o.entry.uid)}>
                    유저 보기
                  </button>
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <ConfirmButton
                    className="btn btn-sm w-full"
                    question={`${o.entry.name}님의 이 기록을 지울까요?`}
                    confirmLabel="지우기"
                    disabled={busy === key}
                    onConfirm={() => act(key, `${o.entry.name}님의 기록을 지웠어요.`, async () => (await adminApi()).deleteBoardEntry(o.board, o.entry.uid))}
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={2.5} /> 기록 삭제
                  </ConfirmButton>
                  <ConfirmButton
                    className="btn btn-sm btn-primary w-full"
                    question={`${o.entry.name}님을 랭킹에서 차단할까요? 지금 순위표의 기록도 지워져요.`}
                    confirmLabel="차단하기"
                    disabled={busy === key}
                    onConfirm={() =>
                      act(key, `${o.entry.name}님을 차단했어요.`, async () => {
                        if (!adminUid) throw new Error('not signed in');
                        await (await rankApi()).banPlayer(adminUid, o.entry.uid, o.entry.name);
                      })
                    }
                  >
                    <Ban className="h-4 w-4" strokeWidth={2.5} /> 차단
                  </ConfirmButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
