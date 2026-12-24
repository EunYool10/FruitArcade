import React from 'react';
import { UserStatistics } from '../../types';
import { CODEX, CODEX_COUNT, foundCodex } from '../../utils/codex';
import { getUnlockedAchievements } from '../../utils/achievements';
import { masteryMap } from '../../utils/mastery';
import { Modal } from '../ui/Modal';
import { Emoji } from '../ui/Emoji';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  stats: UserStatistics;
  level: number;
}

/** 과일 도감: the fruit characters met so far, with how to meet the rest */
export const CodexModal: React.FC<Props> = ({ isOpen, onClose, stats, level }) => {
  const found = new Set(foundCodex({ stats, unlocked: getUnlockedAchievements(), mastery: masteryMap(stats), level }));
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="과일 도감" subtitle={`${CODEX_COUNT}명 중 ${found.size}명을 만났어요 · 프로필 진열장에 올릴 수 있어요`} icon="📖" tone="melon" size="lg">
      <ul className="grid gap-2 sm:grid-cols-2">
        {CODEX.map((e, i) => {
          const met = found.has(e.id);
          const secret = e.hidden && !met;
          return (
            <li key={e.id} className={`flex items-start gap-3 rounded-2xl border border-line p-3 ${met ? 'bg-surface' : 'bg-surface-2'}`}>
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-2xl ${met ? 'bg-melon-soft' : 'bg-surface-3'}`} aria-hidden="true">
                <span className={met ? '' : 'opacity-25 grayscale'}>
                  <Emoji e={secret ? '❔' : e.emoji} />
                </span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold leading-tight">
                  <span className="mr-1 text-xs tabular-nums text-ink-3">{String(i + 1).padStart(2, '0')}</span>
                  {secret ? '숨은 과일' : e.name}
                </p>
                <p className="mt-0.5 text-xs leading-snug text-ink-2">{met ? e.line : secret ? '어디선가 만날 수 있어요.' : `만나는 법: ${e.hint}`}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
};
