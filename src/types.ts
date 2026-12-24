export type ScreenType = 'lobby' | 'memory-setup' | 'memory-play' | 'suika' | 'dash' | 'puzzle' | 'slice' | 'piano' | 'jump' | 'juice' | 'draw';

export type GameType = 'memory' | 'suika' | 'dash' | 'puzzle' | 'slice' | 'piano' | 'jump' | 'juice' | 'draw';

export type ThemeMode = 'light' | 'dark' | 'system';

export type Difficulty = 'easy' | 'normal' | 'hard';
/** FRUIT DASH's difficulty (과일 자르기 has the same three) */
export type DashDifficulty = Difficulty;

export type MemoryMode = '4' | '6' | '8' | '8-joker';
export type LifeLimit = 'infinite' | '10' | '5';

export interface MemoryConfig {
  mode: MemoryMode;
  previewTime: number; // ms
  lifeLimit: LifeLimit;
}

export interface GameSettings {
  theme: ThemeMode;
  sfxEnabled: boolean;
  volume: number; // 0 - 100
  animEnabled: boolean;
  comboEffect: boolean;
  shakeEffect: boolean;
  celebrateEffect: boolean;
  highContrast: boolean;
  cardScale: number; // 80 - 120
  haptics: boolean;
  bgmEnabled: boolean;
  bgmVolume: number; // 0 - 100
  dashDifficulty: DashDifficulty;
  /** 과일 자르기: 쉬움 · 중간 · 어려움 */
  sliceDifficulty: Difficulty;
  /** Memory card back from the shop ('' = the classic one) */
  cardBack: string;
  /** 과일 자르기 blade trail from the shop ('' = the default) */
  blade: string;
  /** FRUIT DASH runner from the shop ('' = the orange) */
  runner: string;
  /** 수박 게임 skin from the shop ('' = the fruit) */
  suikaSkin: string;
  /** Friends can see whether I'm online and when I was last here */
  showPresence: boolean;
  /** Admins only: play as an ordinary player (no unlimited coins or items, no 운영진 things) to test what players see */
  qaMode: boolean;
  /** 프로필 진열장: up to 3 achievement or 도감 ids shown on the player's card */
  showcase: string[];
  /** 과일 점프: run beside a see-through copy of my best run on this device */
  ghost: boolean;
}

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  icon: string;
  game?: 'all' | GameType;
  /** Shown as a question mark until it's found */
  hidden?: boolean;
}

export interface UnlockedAchievements {
  [id: string]: string; // id -> formatted date
}

export interface UserStatistics {
  totalPlayCount: number;
  totalPlayTime: number; // seconds
  memoryPlayCount: number;
  suikaPlayCount: number;
  dashPlayCount: number;
  puzzlePlayCount: number;
  slicePlayCount: number;
  pianoPlayCount: number;
  jumpPlayCount: number;
  juicePlayCount: number;
  drawPlayCount: number;
  memoryHighScore: number;
  suikaHighScore: number;
  dashHighScore: number;
  puzzleHighScore: number;
  sliceHighScore: number;
  pianoHighScore: number;
  jumpHighScore: number;
  juiceHighScore: number;
  /** 과일 그리기: the best 싱크율 (%) */
  drawHighScore: number;
  missionStamps: number; // days on which every daily mission was cleared
  bestStreak: number; // longest run of consecutive play days
  lastChampionWeek: number; // latest week (KST index) the player topped a weekly board, 0 = never
  coinsEarned: number; // all coins ever earned (only grows, so devices merge by max)
  coinsSpent: number; // all coins ever spent in the shop (only grows)
  /** Each ranked game's best combo or count in one round (GAME_RECORD in records.ts says what it counts) */
  memoryBestCombo: number;
  suikaBestCombo: number;
  dashBestCombo: number;
  puzzleBestCombo: number;
  sliceBestCombo: number;
  pianoBestCombo: number;
  jumpBestCombo: number;
  juiceBestCombo: number;
  /** Days on which the daily special challenge was cleared */
  specialClears: number;
  /** Latest week (KST index) whose tournament result was settled, 0 = never */
  tournamentWeek: number;
  /** Weekly tournaments won (1st place) */
  tournamentWins: number;
  /** 1 once the welcome gift of a friend's invite link was paid */
  inviteBonus: number;
  /** Friend-count rewards paid so far (0 - 4, see FRIEND_REWARDS) */
  friendTier: number;
  // Day markers (local date as a day number, see dayNo in utils/missions): the day's one-off
  // rewards are paid only while the marker is behind, so two tabs or devices can't both take them
  /** Last day the mission stamp paid */
  stampDay: number;
  /** Last day the special challenge paid */
  specialDay: number;
  /** Last day the recommended-game bonus paid */
  recDay: number;
  /** Last day the first-round-of-the-day bonus paid */
  bonusDay: number;
  /** Highest level whose level-up coins were paid */
  levelPaid: number;
  lastPlayedAt: string;
}

/** What a game reports once a round ends. */
export interface GameResult {
  game: GameType;
  score: number;
  seconds: number;
  won?: boolean;
  /** Puzzle stage number: stage rounds skip best scores and the leaderboard */
  stage?: number;
  /** Classic puzzle: seed and swaps, replayed by the score server */
  replay?: { seed: string; moves: [number, number][] };
  /** The round's best combo or count (GAME_RECORD in records.ts says what it counts) */
  combo?: number;
}

/** What the app hands back so the result screen can celebrate. */
export interface GameReward {
  xpGained: number;
  newBest: boolean;
  prevBest: number;
  levelUp: number | null;
  missions: string[];
  /** Consecutive play days, set when this round extended the streak */
  streak: number | null;
  /** Achievements unlocked during this round, e.g. "🔥 콤보 폭발 폭주족" */
  achievements: string[];
  stamp: boolean;
  /** Outcome when this round was a friend challenge */
  challenge: { name: string; target: number; won: boolean } | null;
  /** Shop coins earned this round (level-up coins included) */
  coins: number;
  /** Reached a new level: its coins and the level reward items that unlocked */
  levelReward?: { coins: number; items: string[] } | null;
  /** The game's 숙련도 went up a tier: its name, coins and any reward items */
  mastery?: { tier: number; name: string; coins: number; items: string[] } | null;
  /** Today's 특별 도전 was cleared with this round */
  special?: { text: string; coins: number } | null;
  /** First round of today's recommended game: its bonus coins */
  recommended?: number;
  /** A new personal best combo: what it counts and the value */
  comboRecord?: { label: string; value: string } | null;
  /** 도감 friends found with this round ("🍌 바나나") */
  codex?: string[];
  /** A friend duel round: the friend's name and score (null while they haven't played) */
  duel?: { name: string; theirs: number | null } | null;
}

export interface HistoryEntry extends GameResult {
  at: number; // epoch ms
  best?: boolean;
}

export interface MemoryCard {
  id: string;
  value: string;
  index: number;
  isFlipped: boolean;
  isMatched: boolean;
  isJokerRevealed?: boolean;
  isSpecial?: 'card-hint' | 'flash';
  specialUsed?: boolean;
  colorClass?: string;
  isFlashing?: boolean;
}

// Suika Types
export interface SuikaFruitDef {
  name: string;
  emoji: string;
  r: number;
  score: number;
  color: string;
}

export interface SuikaParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface SuikaFloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  vx: number;
  vy: number;
}

// Fruit Dash Types
export interface DashFallingFruit {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  emoji: string;
  color: string;
  isHazard: boolean;
  isBonus?: boolean;
  bonusPoints?: number;
  /** Power-up item instead of a fruit */
  power?: 'shield' | 'magnet' | 'slow' | 'double';
  rot: number;
  rotSpeed: number;
}

export interface DashParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}
