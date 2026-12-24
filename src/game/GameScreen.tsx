import React, { lazy } from 'react';
import type { Difficulty, GameType, MemoryConfig, ScreenType, UserStatistics } from '../types';
import type { GameCommonProps } from './types';
import type { GhostTrack } from './ghost';
import type { StageProgress } from '../components/PuzzleGame/stages';
import { bestKey } from '../utils/progress';

// Every game screen in one place: the app hands over what all games share, and this picks the
// game for the screen and adds the few props only some games take. Games are code-split so the
// lobby loads fast.

const MemoryGameBoard = lazy(() => import('../components/MemoryGame/MemoryGameBoard').then((m) => ({ default: m.MemoryGameBoard })));
const PuzzleGame = lazy(() => import('../components/PuzzleGame/PuzzleGame').then((m) => ({ default: m.PuzzleGame })));
const SuikaGame = lazy(() => import('../components/SuikaGame/SuikaGame').then((m) => ({ default: m.SuikaGame })));
const FruitDashGame = lazy(() => import('../components/FruitDashGame/FruitDashGame').then((m) => ({ default: m.FruitDashGame })));
const PianoGame = lazy(() => import('../components/PianoGame/PianoGame').then((m) => ({ default: m.PianoGame })));
const FruitJumpGame = lazy(() => import('../components/FruitJumpGame/FruitJumpGame').then((m) => ({ default: m.FruitJumpGame })));
const FruitJuiceGame = lazy(() => import('../components/FruitJuiceGame/FruitJuiceGame').then((m) => ({ default: m.FruitJuiceGame })));
const FruitDrawGame = lazy(() => import('../components/FruitDrawGame/FruitDrawGame').then((m) => ({ default: m.FruitDrawGame })));
const FruitSliceGame = lazy(() => import('../components/FruitSliceGame/FruitSliceGame').then((m) => ({ default: m.FruitSliceGame })));

export interface GameScreenProps {
  screen: ScreenType;
  /** Changes for a fresh round (restart, a new game) */
  gameKey: number;
  common: GameCommonProps;
  stats: UserStatistics;
  dark: boolean;
  autoStart: boolean;
  /** 운영진: 수박 게임 items never run out */
  unlimitedItems: boolean;
  memory: MemoryConfig;
  /** A challenge or duel plays this game on a fixed seed */
  seedFor: (g: GameType) => string | undefined;
  onRoundSeed: (g: GameType, seed: string) => void;
  /** A challenge or duel fixes FRUIT DASH / 과일 자르기 difficulty */
  lockedDifficulty?: Difficulty;
  onChangeDifficulty: (g: 'dash' | 'slice', d: Difficulty) => void;
  onHelp: (g: GameType) => void;
  onRetry: () => void;
  onChangeMemorySetup: () => void;
  stageProgress: StageProgress;
  onStageClear: (no: number, stars: number) => void;
  /** 과일 점프: a see-through runner to race */
  ghost: GhostTrack | null;
  onGhost: (track: GhostTrack, score: number) => void;
}

export function GameScreen(p: GameScreenProps): React.ReactElement | null {
  const { screen, gameKey: key, common } = p;
  const arcade = (g: GameType) => ({
    ...common,
    autoStart: p.autoStart,
    dark: p.dark,
    best: p.stats[bestKey(g)],
    onHelp: () => p.onHelp(g),
    seed: p.seedFor(g),
    onRoundSeed: (seed: string) => p.onRoundSeed(g, seed),
  });
  switch (screen) {
    case 'memory-play':
      return (
        <MemoryGameBoard
          key={key}
          {...p.memory}
          {...common}
          onRetry={p.onRetry}
          onChangeSetup={p.onChangeMemorySetup}
          seed={p.seedFor('memory')}
          onRoundSeed={(seed) => p.onRoundSeed('memory', seed)}
        />
      );
    case 'suika':
      return <SuikaGame key={key} {...arcade('suika')} unlimitedItems={p.unlimitedItems} />;
    case 'dash':
      return (
        <FruitDashGame
          key={key}
          {...arcade('dash')}
          lockedDifficulty={p.lockedDifficulty}
          onChangeDifficulty={(d) => p.onChangeDifficulty('dash', d)}
        />
      );
    case 'puzzle': {
      const { dark: _dark, ...rest } = arcade('puzzle');
      return <PuzzleGame key={key} {...rest} stageProgress={p.stageProgress} onStageClear={p.onStageClear} />;
    }
    case 'slice':
      return (
        <FruitSliceGame
          key={key}
          {...arcade('slice')}
          lockedDifficulty={p.lockedDifficulty}
          onChangeDifficulty={(d) => p.onChangeDifficulty('slice', d)}
        />
      );
    case 'piano':
      return <PianoGame key={key} {...arcade('piano')} />;
    case 'jump':
      return <FruitJumpGame key={key} {...arcade('jump')} ghost={p.ghost} onGhost={p.onGhost} />;
    case 'juice':
      return <FruitJuiceGame key={key} {...arcade('juice')} />;
    case 'draw': {
      const { seed: _seed, onRoundSeed: _onRoundSeed, ...rest } = arcade('draw');
      return <FruitDrawGame key={key} {...rest} />;
    }
    default:
      return null;
  }
}
