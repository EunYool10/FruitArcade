import type { GameResult, GameReward, GameSettings } from '../types';

// What every game screen gets from the app, so each game plugs in the same way: it reports a
// round's start and end, unlocks achievements, and hands its result to onGameComplete, which
// settles the round (settle.ts) and returns the rewards for the result card.

/** Given to every game */
export interface GameCommonProps {
  /** Settings with shop looks applied only while owned */
  settings: GameSettings;
  /** Paused, or a window covers the game */
  isPaused: boolean;
  onUnlockAchieve: (id: string) => void;
  /** Call once per finished round; returns what the result card shows */
  onGameComplete: (result: GameResult) => GameReward;
  /** true while a round runs (the score server notes the start; leaving pauses it) */
  onRoundChange: (active: boolean) => void;
  onExit: () => void;
}

/** Games that can replay a round from a seed (friend challenges, duels) */
export interface SeededGameProps {
  /** Same seed → the same round (layout, fruit order, obstacles ...) */
  seed?: string;
  /** The seed the round used, for share links */
  onRoundSeed?: (seed: string) => void;
}

/** Arcade games with a start card, a best score and the help button */
export interface ArcadeGameProps extends GameCommonProps, SeededGameProps {
  dark: boolean;
  best: number;
  /** Start the round right away instead of showing the start card */
  autoStart?: boolean;
  onHelp?: () => void;
}
