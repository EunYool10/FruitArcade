import { Achievement, UnlockedAchievements } from '../types';

export const ACHIEVEMENT_DEFINITIONS: Achievement[] = [
  { id: 'first_clear', title: '상큼한 첫걸음', desc: '메모리 게임 난이도 상관없이 첫 세트 클리어', icon: '🌱', game: 'memory' },
  { id: 'high_score', title: '메모리 마스터', desc: '메모리 게임에서 최종 점수 150점 이상 기록', icon: '👑', game: 'memory' },
  { id: 'combo_king', title: '콤보 폭발 폭주족', desc: '메모리 게임 연속 콤보 5회 이상 달성', icon: '🔥', game: 'memory' },
  { id: 'hardcore_clear', title: '강철의 심장', desc: '5번 기회(하드코어) 조건에서 클리어', icon: '🛡️', game: 'memory' },
  { id: 'joker_fever', title: '조커 마술사', desc: '스페셜 조커 모드 완전 클리어', icon: '🃏', game: 'memory' },
  { id: 'time_attack_master', title: '빛보다 빠른 손', desc: '8x8 타임어택 모드 클리어', icon: '⚡', game: 'memory' },
  { id: 'perfect_100', title: 'Perfect 100', desc: '오답 감점 없이 깔끔하게 100점 돌파', icon: '💯', game: 'memory' },
  { id: 'no_hint_clear', title: '미니멀리스트', desc: '수동 힌트를 한 번도 쓰지 않고 클리어', icon: '🚫', game: 'memory' },
  { id: 'speed_racer', title: '스피드 레이서', desc: '게임 클리어 타임 20초 이하 기록 (4x4/6x6)', icon: '⏱️', game: 'memory' },
  { id: 'minus_score', title: '마이너스의 손', desc: '오답 연발로 최종 점수가 0점 미만 도달', icon: '📉', game: 'memory' },
  { id: 'joker_streak', title: '조커 대폭발', desc: '조커 모드에서 연속으로 조커를 3번 오픈', icon: '🎆', game: 'memory' },
  { id: 'fail_is_mother', title: '실패는 성공의 어머니', desc: '라이프 제한 모드에서 게임 오버 1회 경험', icon: '☠️', game: 'memory' },
  { id: 'lucky_seven', title: '행운의 세븐', desc: '정확히 최고 콤보 7회 달성', icon: '🍀', game: 'memory' },
  { id: 'veteran_tester', title: '크레딧 정독가', desc: '크레딧(Credit) 창을 통산 3번 이상 열어 정독', icon: '🔎', game: 'all' },
  { id: 'score_rich', title: '자산가 스코어', desc: '최종 점수 250점 이상 초고득점 달성', icon: '💵', game: 'memory' },
  { id: 'speedy_fail', title: '초고속 광탈', desc: '하드코어 모드에서 15초 안에 광속 게임오버', icon: '💥', game: 'memory' },
  
  // Fruit Dash New Achievements
  { id: 'dash_survivor_30', title: '질주의 생존자', desc: 'FRUIT DASH에서 30초 이상 생존 달성', icon: '🏃', game: 'dash' },
  { id: 'dash_survivor_60', title: '빛의 회피 장인', desc: 'FRUIT DASH에서 60초 이상 생존 달성', icon: '🌪️', game: 'dash' },
  { id: 'dash_dodge_master', title: '회피의 신', desc: 'FRUIT DASH에서 500점 이상 득점 돌파', icon: '🎯', game: 'dash' },
  { id: 'dash_shield_save', title: '위기 탈출', desc: 'FRUIT DASH에서 방패로 과일을 막아내기', icon: '🛡️', game: 'dash' },
  { id: 'dash_star_collector', title: '별빛 과일 채집가', desc: 'FRUIT DASH에서 황금 보너스 스타 5회 획득', icon: '⭐', game: 'dash' },

  // Suika Achievements
  { id: 'suika_watermelon', title: '전설의 수박 탄생', desc: '수박 게임에서 거대 수박(🍉) 합성 성공', icon: '🍉', game: 'suika' },
  { id: 'suika_10000', title: '수박 부자', desc: '수박 게임에서 10,000점 이상 기록', icon: '🤑', game: 'suika' },
  { id: 'suika_twin_melons', title: '쌍둥이 수박', desc: '수박 게임 한 판에서 수박 2개 만들기', icon: '🍉', game: 'suika' },
  { id: 'suika_melon_farm', title: '수박 농장', desc: '수박 게임 한 판에서 수박 3개 만들기', icon: '🧺', game: 'suika' },
  { id: 'suika_100000', title: '수박 재벌', desc: '수박 게임에서 100,000점 이상 기록', icon: '💎', game: 'suika' },
  { id: 'suika_skin', title: '새 옷 입은 과일', desc: '과일 스킨을 끼고 수박 게임에서 가장 큰 과일 만들기', icon: '🎨', game: 'suika' },
  { id: 'puzzle_combo_5', title: '연쇄 반응', desc: '과일 퍼즐에서 한 번에 5연쇄 터뜨리기', icon: '⛓️', game: 'puzzle' },
  { id: 'puzzle_bomb', title: '과일 폭탄', desc: '과일 퍼즐에서 큰 폭탄 만들기', icon: '💣', game: 'puzzle' },
  { id: 'puzzle_stage_10', title: '스테이지 탐험가', desc: '과일 퍼즐 스테이지 10 클리어', icon: '🗺️', game: 'puzzle' },
  { id: 'puzzle_stage_all', title: '퍼즐 정복자', desc: '과일 퍼즐 스테이지 30개 모두 클리어', icon: '🏁', game: 'puzzle' },
  { id: 'puzzle_3000', title: '퍼즐 고수', desc: '과일 퍼즐에서 3,000점 이상 기록', icon: '🧩', game: 'puzzle' },
  { id: 'dash_hard_30', title: '매운맛 생존자', desc: 'FRUIT DASH 어려움 난이도에서 30초 이상 생존', icon: '🌶️', game: 'dash' },

  // Fruit Slice
  { id: 'slice_combo_5', title: '과일 회오리', desc: '과일 자르기에서 한 번에 과일 5개 자르기', icon: '🌀', game: 'slice' },
  { id: 'slice_500', title: '날쌘 칼솜씨', desc: '과일 자르기에서 500점 이상 기록', icon: '🔪', game: 'slice' },
  { id: 'slice_perfect_60', title: '하나도 안 놓쳐', desc: '과일 자르기에서 과일을 놓치지 않고 60초 버티기', icon: '🎯', game: 'slice' },

  // Fruit Piano
  { id: 'piano_song', title: '첫 연주회', desc: '과일 피아노에서 한 곡을 끝까지 치기', icon: '🎹', game: 'piano' },
  { id: 'piano_200', title: '건반 위의 과일', desc: '과일 피아노에서 200점 이상 기록', icon: '🎵', game: 'piano' },
  { id: 'piano_lap_3', title: '앙코르 앙코르', desc: '과일 피아노에서 같은 곡을 3바퀴 완주', icon: '🎶', game: 'piano' },

  // Fruit Jump
  { id: 'jump_500', title: '폴짝폴짝', desc: '과일 점프에서 500점 이상 기록', icon: '🦘', game: 'jump' },
  { id: 'jump_1500', title: '밤새 달리는 과일', desc: '과일 점프에서 1,500점 이상 기록', icon: '🌙', game: 'jump' },
  { id: 'jump_cherry_15', title: '체리 수집가', desc: '과일 점프 한 판에서 체리 15개 먹기', icon: '🍒', game: 'jump' },

  // Fruit Juice
  { id: 'juice_20', title: '단골 많은 가게', desc: '과일 주스 가게 한 판에서 주스 20잔 팔기', icon: '🧃', game: 'juice' },
  { id: 'juice_1000', title: '주스 장인', desc: '과일 주스 가게에서 1,000점 이상 기록', icon: '🥤', game: 'juice' },
  { id: 'juice_combo_10', title: '쉴 틈 없는 믹서', desc: '과일 주스 가게에서 10잔 연속 맞게 주기', icon: '🔥', game: 'juice' },

  // Fruit Drawing
  { id: 'draw_70', title: '그림 좀 그리는데?', desc: '과일 그리기에서 싱크율 70% 이상', icon: '🎨', game: 'draw' },
  { id: 'draw_90', title: '사진 같은 그림', desc: '과일 그리기에서 싱크율 90% 이상', icon: '🖼️', game: 'draw' },
  { id: 'draw_party', title: '그림 대회', desc: '과일 그리기를 3명 이상이 함께 끝까지 하기', icon: '🎉', game: 'draw' },

  // Progress
  { id: 'challenge_win', title: '도전 성공', desc: '친구의 도전장에서 이기기', icon: '🥊', game: 'all' },
  { id: 'level_5', title: '어엿한 딸기', desc: '레벨 5 달성', icon: '🍓', game: 'all' },
  { id: 'level_10', title: '과일 장인', desc: '레벨 10 달성', icon: '🍑', game: 'all' },
  { id: 'stamp_1', title: '첫 도장', desc: '오늘의 미션 3개를 모두 깨고 도장 받기', icon: '🏅', game: 'all' },
  { id: 'stamp_10', title: '도장 수집가', desc: '미션 도장 10개 모으기', icon: '📮', game: 'all' },
  { id: 'streak_3', title: '사흘 연속', desc: '3일 연속으로 플레이', icon: '🔥', game: 'all' },
  { id: 'streak_7', title: '일주일 개근', desc: '7일 연속으로 플레이', icon: '📅', game: 'all' },
  { id: 'streak_30', title: '한 달 개근', desc: '30일 연속으로 플레이', icon: '🗓️', game: 'all' },
  { id: 'credits_end', title: '끝까지 본 사람', desc: '엔딩 크레딧을 끝까지 보기', icon: '🎬', game: 'all', hidden: true },

  // 숙련도 · 특별 도전 · 토너먼트 · 도감 · 친구
  { id: 'master_first', title: '첫 달인', desc: '아무 게임이나 숙련도 달인 달성', icon: '🏅', game: 'all' },
  { id: 'mastery_three', title: '팔색조', desc: '세 게임에서 숙련도 숙련 이상', icon: '🎨', game: 'all' },
  { id: 'special_1', title: '특별한 하루', desc: '일일 특별 도전 처음 깨기', icon: '🌟', game: 'all' },
  { id: 'special_10', title: '도전 중독', desc: '일일 특별 도전 10번 깨기', icon: '🎯', game: 'all' },
  { id: 'tournament_join', title: '토너먼트 입상', desc: '주간 토너먼트에 기록을 남기고 상 받기', icon: '🏆', game: 'all' },
  { id: 'tournament_win', title: '토너먼트 우승', desc: '주간 토너먼트 1위', icon: '🥇', game: 'all' },
  { id: 'codex_half', title: '도감 반쪽', desc: '과일 도감 절반 채우기', icon: '🗂️', game: 'all' },
  { id: 'codex_all', title: '도감 완성', desc: '과일 도감 모두 채우기', icon: '🧺', game: 'all' },
  { id: 'showcase_set', title: '진열장 주인', desc: '프로필 진열장 세 칸 모두 채우기', icon: '🖼️', game: 'all' },
  { id: 'friend_invite', title: '초대받은 친구', desc: '친구의 초대 링크로 들어와 친구 신청하기', icon: '🤝', game: 'all' },
  { id: 'duel_win', title: '정면 승부', desc: '친구 대결에서 이기기', icon: '⚔️', game: 'all' },

  // Hidden: shown as ❔ until found
  { id: 'night_owl', title: '올빼미 과일러', desc: '밤 12시부터 새벽 5시 사이에 한 판 끝내기', icon: '🦉', game: 'all', hidden: true },
  { id: 'early_bird', title: '아침형 과일러', desc: '새벽 5시부터 7시 사이에 한 판 끝내기', icon: '🌅', game: 'all', hidden: true },
  { id: 'all_rounder', title: '팔방미인', desc: '하루에 모든 게임을 한 판씩 해 보기', icon: '🌈', game: 'all', hidden: true },
  { id: 'marathon', title: '오늘은 과일 데이', desc: '하루에 20판 하기', icon: '🔥', game: 'all', hidden: true },
  { id: 'lucky_777', title: '럭키 세븐', desc: '아무 게임에서나 정확히 777점', icon: '🍀', game: 'all', hidden: true },
  { id: 'comeback', title: '다시 왔어요', desc: '일주일 넘게 쉬었다가 다시 한 판', icon: '👋', game: 'all', hidden: true },
  { id: 'ghost_beat', title: '유령 추월', desc: '과일 점프에서 고스트를 앞지르기', icon: '👻', game: 'jump', hidden: true },

  { id: 'all_achieved', title: '진정한 과일 마스터', desc: '모든 업적을 전부 해금 완료', icon: '🎖️', game: 'all' },
];

export const ACHIEVEMENT_COUNT = ACHIEVEMENT_DEFINITIONS.length;

const ACHIEVEMENTS_KEY = 'fruit_game_achievements';
let cache: UnlockedAchievements | null = null;

function persist(achievements: UnlockedAchievements): void {
  try {
    localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(achievements));
  } catch {
    // ignore
  }
}

/** Read them again from storage (another tab changed them) */
export function reloadAchievements(): void {
  cache = null;
}

export function getUnlockedAchievements(): UnlockedAchievements {
  if (cache) return cache;
  try {
    const data = localStorage.getItem(ACHIEVEMENTS_KEY);
    cache = data ? JSON.parse(data) : {};
  } catch {
    cache = {};
  }
  return cache!;
}

/** Number of unlocked achievements that still exist in the current definitions. */
export function countUnlocked(unlocked: UnlockedAchievements = getUnlockedAchievements()): number {
  return ACHIEVEMENT_DEFINITIONS.filter((a) => unlocked[a.id]).length;
}

/**
 * Merge cloud achievements into the local ones (union, earliest date wins).
 * Returns the merged map and whether the cloud copy is missing anything.
 */
export function mergeAchievements(cloud: UnlockedAchievements): {
  merged: UnlockedAchievements;
  cloudOutdated: boolean;
} {
  const local = getUnlockedAchievements();
  const merged: UnlockedAchievements = { ...cloud };
  let cloudOutdated = false;
  for (const [id, date] of Object.entries(local)) {
    if (!merged[id] || date < merged[id]) {
      merged[id] = date;
      cloudOutdated = true;
    }
  }
  cache = merged;
  persist(merged);
  return { merged, cloudOutdated };
}

export function unlockAchievement(
  id: string,
  onUnlocked?: (ach: Achievement) => void
): boolean {
  const current = getUnlockedAchievements();
  if (current[id]) return false;

  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  current[id] = dateStr;
  persist(current);

  const def = ACHIEVEMENT_DEFINITIONS.find((a) => a.id === id);
  if (def && onUnlocked) {
    onUnlocked(def);
  }

  // Check if all other achievements are unlocked
  if (id !== 'all_achieved') {
    const regularAchievements = ACHIEVEMENT_DEFINITIONS.filter((a) => a.id !== 'all_achieved');
    const allDone = regularAchievements.every((a) => current[a.id]);
    if (allDone && !current['all_achieved']) {
      unlockAchievement('all_achieved', onUnlocked);
    }
  }

  return true;
}

/** Unlock several at once without the per-achievement callbacks; returns the ids that were new */
export function unlockMany(ids: string[]): string[] {
  const current = getUnlockedAchievements();
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const added = ids.filter((id) => !current[id] && ACHIEVEMENT_DEFINITIONS.some((a) => a.id === id));
  if (!added.length) return [];
  for (const id of added) current[id] = dateStr;
  persist(current);
  return added;
}

export function resetAchievements(): void {
  cache = {};
  try {
    localStorage.removeItem(ACHIEVEMENTS_KEY);
  } catch {
    // ignore
  }
}

