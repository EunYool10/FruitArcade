import { GameType, UnlockedAchievements, UserStatistics } from '../types';
import { MASTERY_MAX } from './mastery';

// 과일 도감: fruit characters met by playing. Whether one is found is worked out from what the
// player already has (statistics, achievements, 숙련도, level), so the collection follows the
// account to every device without any storage of its own.

export interface CodexContext {
  stats: UserStatistics;
  unlocked: UnlockedAchievements;
  mastery: Record<GameType, number>;
  level: number;
}

export interface CodexEntry {
  /** cx_* (also used in the profile 진열장) */
  id: string;
  emoji: string;
  name: string;
  /** A line about the character, shown once found */
  line: string;
  /** How to meet it, shown while it's still missing (hidden ones only say it's a secret) */
  hint: string;
  hidden?: boolean;
  found: (c: CodexContext) => boolean;
}

const plays = (c: CodexContext, g: GameType) => Number(c.stats[`${g}PlayCount` as const]) || 0;
const has = (c: CodexContext, id: string) => !!c.unlocked[id];

export const CODEX: CodexEntry[] = [
  { id: 'cx_cherry', emoji: '🍒', name: '체리 쌍둥이', line: '둘이 꼭 붙어 다녀요. 한 판 끝날 때마다 하이파이브!', hint: '아무 게임이나 한 판', found: (c) => c.stats.totalPlayCount >= 1 },
  { id: 'cx_strawberry', emoji: '🍓', name: '딸기 기억꾼', line: '한 번 본 카드는 잊지 않는다고 우겨요.', hint: '과일 메모리 한 판', found: (c) => plays(c, 'memory') >= 1 },
  { id: 'cx_melon', emoji: '🍉', name: '수박 대장', line: '병 맨 위에서 모두를 내려다보는 게 꿈이에요.', hint: '수박 게임에서 수박 만들기', found: (c) => has(c, 'suika_watermelon') },
  { id: 'cx_orange', emoji: '🍊', name: '귤 달리기 선수', line: '하루에 십 킬로미터를 달려도 껍질이 멀쩡해요.', hint: 'FRUIT DASH 한 판', found: (c) => plays(c, 'dash') >= 1 },
  { id: 'cx_grape', emoji: '🍇', name: '포도 삼총사', line: '셋이 한 줄로 서면 신이 나서 터져요.', hint: '과일 퍼즐 한 판', found: (c) => plays(c, 'puzzle') >= 1 },
  { id: 'cx_pineapple', emoji: '🍍', name: '파인애플 검객', line: '머리 잎사귀는 칼집이라고 주장해요.', hint: '과일 자르기 한 판', found: (c) => plays(c, 'slice') >= 1 },
  { id: 'cx_peach', emoji: '🍑', name: '복숭아 피아니스트', line: '건반을 누를 때마다 볼이 빨개져요.', hint: '과일 피아노 한 판', found: (c) => plays(c, 'piano') >= 1 },
  { id: 'cx_kiwi', emoji: '🥝', name: '키위 점프왕', line: '털이 바람을 받아서 조금 더 높이 뛴대요.', hint: '과일 점프 한 판', found: (c) => plays(c, 'jump') >= 1 },
  { id: 'cx_lemon', emoji: '🍋', name: '레몬 사장님', line: '주스 가게 계산대를 지켜요. 신맛 주의!', hint: '과일 주스 가게 한 판', found: (c) => plays(c, 'juice') >= 1 },
  { id: 'cx_apple', emoji: '🍎', name: '사과 화가', line: '자기 얼굴만 그리는데 매번 조금씩 달라요.', hint: '과일 그리기 한 판', found: (c) => plays(c, 'draw') >= 1 },
  { id: 'cx_banana', emoji: '🍌', name: '바나나 출석부', line: '사흘 연속 오면 반갑다고 몸을 휘어요.', hint: '3일 연속 플레이', found: (c) => has(c, 'streak_3') },
  { id: 'cx_blueberry', emoji: '🫐', name: '블루베리 도장꾼', line: '미션을 다 깬 날엔 꾹 도장을 찍어 줘요.', hint: '오늘의 미션 도장 받기', found: (c) => c.stats.missionStamps >= 1 },
  { id: 'cx_pear', emoji: '🍐', name: '배 선배', line: '레벨 10을 넘긴 과일에게만 말을 걸어요.', hint: '레벨 10 달성', found: (c) => c.level >= 10 },
  { id: 'cx_mango', emoji: '🥭', name: '망고 코치', line: '숙련 등급을 본 순간부터 따라다녀요.', hint: '아무 게임이나 숙련도 숙련', found: (c) => Object.values(c.mastery).some((t) => t >= 3) },
  { id: 'cx_honeydew', emoji: '🍈', name: '멜론 부자', line: '수박 게임 점수판 앞에서 늘 계산기를 두드려요.', hint: '수박 게임 10,000점', found: (c) => has(c, 'suika_10000') },
  { id: 'cx_coconut', emoji: '🥥', name: '코코넛 버티기', line: '단단해서 1분은 끄떡없대요.', hint: 'FRUIT DASH 60초 버티기', found: (c) => has(c, 'dash_survivor_60') },
  { id: 'cx_green_apple', emoji: '🍏', name: '풋사과 평론가', line: '그림을 보면 싱크율부터 재요.', hint: '과일 그리기 싱크율 70%', found: (c) => has(c, 'draw_70') },
  { id: 'cx_chestnut', emoji: '🌰', name: '밤 할아버지', line: '백 판 넘게 논 과일만 기억해요.', hint: '모든 게임 합쳐 100판', found: (c) => c.stats.totalPlayCount >= 100 },
  { id: 'cx_star', emoji: '🌟', name: '별 과일', line: '특별 도전을 깨는 날에만 반짝 나타나요.', hint: '일일 특별 도전 클리어', found: (c) => (c.stats.specialClears || 0) >= 1 },
  { id: 'cx_crown', emoji: '👑', name: '왕관 수박', line: '어느 게임이든 달인이 되면 머리에 얹어 줘요.', hint: '아무 게임이나 숙련도 달인', found: (c) => Object.values(c.mastery).some((t) => t >= MASTERY_MAX) },
  { id: 'cx_medal', emoji: '🥇', name: '금메달 체리', line: '토너먼트 우승자 목에만 걸려요.', hint: '주간 토너먼트 우승', found: (c) => (c.stats.tournamentWins || 0) >= 1 },
  { id: 'cx_tomato', emoji: '🍅', name: '토마토', line: '과일인지 채소인지 아직도 회의 중이래요.', hint: '비밀', hidden: true, found: (c) => has(c, 'night_owl') },
  { id: 'cx_avocado', emoji: '🥑', name: '아보카도', line: '모든 게임을 하루에 다 해 본 과일만 알아봐요.', hint: '비밀', hidden: true, found: (c) => has(c, 'all_rounder') },
  { id: 'cx_ghost', emoji: '👻', name: '과일 유령', line: '내 최고 기록을 따라 달리는 투명한 친구.', hint: '비밀', hidden: true, found: (c) => has(c, 'ghost_beat') },
];

export const CODEX_COUNT = CODEX.length;

export const codexEntry = (id: string) => CODEX.find((e) => e.id === id) ?? null;

/** Ids of every character found so far */
export function foundCodex(c: CodexContext): string[] {
  return CODEX.filter((e) => e.found(c)).map((e) => e.id);
}

/** Characters newly found between two moments ("🍌 바나나 출석부") */
export function newlyFound(before: string[], after: string[]): string[] {
  const had = new Set(before);
  return after.filter((id) => !had.has(id)).map((id) => {
    const e = codexEntry(id)!;
    return `${e.emoji} ${e.name}`;
  });
}
