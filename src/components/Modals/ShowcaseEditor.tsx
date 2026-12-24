import React, { useState } from 'react';
import { X } from 'lucide-react';
import { SHOWCASE_MAX, ShowcaseItem, showcaseItem } from '../../utils/showcase';
import { Emoji } from '../ui/Emoji';

interface Props {
  /** What's on show now (ids) */
  value: string[];
  /** What the player may put on show: fruit met and achievements unlocked */
  choices: ShowcaseItem[];
  onChange: (ids: string[]) => void;
}

/** 진열장: three slots, and below them everything that can go in one */
export const ShowcaseEditor: React.FC<Props> = ({ value, choices, onChange }) => {
  const [picking, setPicking] = useState(false);
  const shown = value.map(showcaseItem).filter((x): x is ShowcaseItem => !!x);
  const toggle = (id: string) => {
    if (value.includes(id)) onChange(value.filter((x) => x !== id));
    else if (value.length < SHOWCASE_MAX) onChange([...value, id]);
  };
  const full = value.length >= SHOWCASE_MAX;

  return (
    <section className="well mb-3 p-3.5" aria-labelledby="showcase-title">
      <div className="flex items-center justify-between gap-2">
        <h3 id="showcase-title" className="text-sm font-bold">
          진열장 <span className="text-xs font-semibold text-ink-3">친구가 내 프로필에서 봐요</span>
        </h3>
        <button type="button" className="btn btn-ghost btn-sm -mr-2 text-ink-2" onClick={() => setPicking((p) => !p)} aria-expanded={picking}>
          {picking ? '다 골랐어요' : '바꾸기'}
        </button>
      </div>
      <ul className="mt-2 grid grid-cols-3 gap-2">
        {Array.from({ length: SHOWCASE_MAX }, (_, i) => {
          const item = shown[i];
          return (
            <li
              key={i}
              className={`relative flex min-h-[4.5rem] flex-col items-center justify-center rounded-xl border px-1 py-2 text-center ${item ? 'border-line bg-surface' : 'border-dashed border-line'}`}
            >
              {item ? (
                <>
                  <span className="text-2xl leading-none" aria-hidden="true">
                    <Emoji e={item.emoji} />
                  </span>
                  <span className="mt-1 text-[11px] font-bold leading-tight">{item.name}</span>
                  {picking && (
                    <button
                      type="button"
                      className="absolute right-0.5 top-0.5 grid h-7 w-7 place-items-center rounded-full text-ink-3 hover:bg-surface-2"
                      onClick={() => toggle(item.id)}
                      aria-label={`${item.name} 빼기`}
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={3} />
                    </button>
                  )}
                </>
              ) : (
                <span className="text-[11px] text-ink-3">빈 칸</span>
              )}
            </li>
          );
        })}
      </ul>
      {picking && (
        <div className="mt-3">
          <p className="mb-1.5 text-[11px] text-ink-3">
            {choices.length === 0
              ? '도감에서 과일을 만나거나 업적을 깨면 올릴 수 있어요.'
              : full
                ? '세 칸이 다 찼어요. 하나를 빼면 다른 것을 올릴 수 있어요.'
                : '올릴 것을 골라요 (최대 3개)'}
          </p>
          <ul className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
            {choices.map((c) => {
              const on = value.includes(c.id);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    disabled={!on && full}
                    onClick={() => toggle(c.id)}
                    className={`chip h-8 px-2.5 text-xs disabled:opacity-40 ${on ? 'bg-melon text-on-bright' : 'bg-surface hover:bg-surface-3'}`}
                  >
                    <Emoji e={c.emoji} /> {c.name}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
};
