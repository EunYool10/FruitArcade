import { GameResult, GameType } from '../types';
import { GAMES, GAME_ORDER } from '../constants';
import { MASTER_FRAME, masteryTitleId } from './mastery';

// Coins and the cosmetics shop. Items only change looks, so the client keeps the books;
// the inventory is merged across devices (union) like achievements.
// Ids starting with "staff_" are the 운영진 series: every admin has all of them (and unlimited
// coins), nobody else can get them, and firestore.rules keep staff titles and frames off
// everyone else's leaderboard entries.
// Ids starting with "owner_" are gifts only admins give, from 관리자 → 유저 (admins have them too).
// They aren't sold; the list of who has one lives in ownerGifts/{uid}.

export type ItemKind = 'frame' | 'avatar' | 'title' | 'cardBack' | 'blade' | 'runner' | 'suikaSkin';

export interface ShopItem {
  id: string;
  kind: ItemKind;
  name: string;
  price: number;
  /** The emoji of an avatar, or a title's icon */
  icon?: string;
  /** 운영진 전용 */
  staff?: boolean;
  /** Only admins give it (never sold) */
  gift?: boolean;
  /** RGB series: colours that keep running red → violet */
  rgb?: boolean;
  /** Level reward: anyone at this level has it (never sold) */
  level?: number;
  /** 숙련도 reward: owned while that game (any game when omitted) is at this tier or higher (never sold) */
  mastery?: { game?: GameType; tier: number };
  /** Owned once the player has won a weekly tournament (never sold) */
  tournament?: boolean;
}

export const STAFF_PREFIX = 'staff_';
export const isStaffId = (id: string | null | undefined) => !!id && id.startsWith(STAFF_PREFIX);
export const OWNER_PREFIX = 'owner_';
export const isOwnerGiftId = (id: string | null | undefined) => !!id && id.startsWith(OWNER_PREFIX);
/** The admins' gift frame: a ring that runs from red to violet and back */
export const PRISM_FRAME = 'owner_frame_prism';

const staff = (item: Omit<ShopItem, 'price' | 'staff'>): ShopItem => ({ ...item, price: 0, staff: true });
const gift = (item: Omit<ShopItem, 'price' | 'gift'>): ShopItem => ({ ...item, price: 0, gift: true });

/** Sold in the shop (not the 운영진 series, not admins' gifts, not level rewards) */
export const forSale = (item: ShopItem) => !item.staff && !item.gift && !item.level && !item.mastery && !item.tournament;

/** Earned by playing (level, 숙련도, tournament), never bought or stored */
export const isEarned = (item: ShopItem | null | undefined) => !!item && (!!item.level || !!item.mastery || !!item.tournament);

/** 777억: every RGB item you can buy costs this */
export const RGB_PRICE = 77_700_000_000;
/** The RGB avatar: drawn with its colours running (see Emoji) */
export const RGB_AVATAR = '🔮';
/** Every avatar drawn with its colours running */
export const RGB_AVATARS = new Set([RGB_AVATAR, '🧭', '🪂']);
const rgb = (item: Omit<ShopItem, 'price' | 'rgb'>): ShopItem => ({ ...item, price: RGB_PRICE, rgb: true });
const reward = (level: number, item: Omit<ShopItem, 'price' | 'level'>): ShopItem => ({ ...item, price: 0, level });

export const SHOP_ITEMS: ShopItem[] = [
  // Avatar frames
  { id: 'frame_berry', kind: 'frame', name: '딸기 테두리', price: 100 },
  { id: 'frame_melon', kind: 'frame', name: '멜론 테두리', price: 100 },
  { id: 'frame_soda', kind: 'frame', name: '소다 테두리', price: 100 },
  { id: 'frame_mango', kind: 'frame', name: '망고 테두리', price: 100 },
  { id: 'frame_grape', kind: 'frame', name: '포도 테두리', price: 150 },
  { id: 'frame_peach', kind: 'frame', name: '복숭아 테두리', price: 200 },
  { id: 'frame_mint', kind: 'frame', name: '민트초코 테두리', price: 250 },
  { id: 'frame_ocean', kind: 'frame', name: '바다 테두리', price: 250 },
  { id: 'frame_sunset', kind: 'frame', name: '노을 테두리', price: 300 },
  { id: 'frame_night', kind: 'frame', name: '밤하늘 테두리', price: 300 },
  { id: 'frame_candy', kind: 'frame', name: '사탕 줄무늬', price: 350 },
  { id: 'frame_gold', kind: 'frame', name: '황금 테두리', price: 400 },
  { id: 'frame_neon', kind: 'frame', name: '네온 테두리', price: 450 },
  { id: 'frame_fire', kind: 'frame', name: '불꽃 테두리', price: 500 },
  { id: 'frame_rainbow', kind: 'frame', name: '무지개 테두리', price: 600 },
  { id: 'frame_diamond', kind: 'frame', name: '다이아몬드 테두리', price: 900 },
  { id: 'frame_lime', kind: 'frame', name: '라임 테두리', price: 120 },
  { id: 'frame_cocoa', kind: 'frame', name: '코코아 테두리', price: 150 },
  { id: 'frame_sakura', kind: 'frame', name: '벚꽃 테두리', price: 250 },
  { id: 'frame_pastel', kind: 'frame', name: '파스텔 테두리', price: 300 },
  { id: 'frame_ruby', kind: 'frame', name: '루비 테두리', price: 450 },
  { id: 'frame_emerald', kind: 'frame', name: '에메랄드 테두리', price: 450 },
  { id: 'frame_galaxy', kind: 'frame', name: '은하수 테두리', price: 700 },
  { id: 'frame_holo', kind: 'frame', name: '홀로그램 테두리', price: 1000 },

  // Avatars beyond the free fruit
  { id: 'av_chick', kind: 'avatar', name: '병아리', icon: '🐥', price: 100 },
  { id: 'av_cat', kind: 'avatar', name: '고양이', icon: '🐱', price: 100 },
  { id: 'av_dog', kind: 'avatar', name: '강아지', icon: '🐶', price: 100 },
  { id: 'av_rabbit', kind: 'avatar', name: '토끼', icon: '🐰', price: 100 },
  { id: 'av_bear', kind: 'avatar', name: '곰돌이', icon: '🐻', price: 120 },
  { id: 'av_frog', kind: 'avatar', name: '개구리', icon: '🐸', price: 120 },
  { id: 'av_donut', kind: 'avatar', name: '도넛', icon: '🍩', price: 120 },
  { id: 'av_icecream', kind: 'avatar', name: '아이스크림', icon: '🍦', price: 120 },
  { id: 'av_panda', kind: 'avatar', name: '판다', icon: '🐼', price: 150 },
  { id: 'av_fox', kind: 'avatar', name: '여우', icon: '🦊', price: 150 },
  { id: 'av_penguin', kind: 'avatar', name: '펭귄', icon: '🐧', price: 150 },
  { id: 'av_cupcake', kind: 'avatar', name: '컵케이크', icon: '🧁', price: 150 },
  { id: 'av_pizza', kind: 'avatar', name: '피자', icon: '🍕', price: 150 },
  { id: 'av_burger', kind: 'avatar', name: '햄버거', icon: '🍔', price: 150 },
  { id: 'av_octopus', kind: 'avatar', name: '문어', icon: '🐙', price: 180 },
  { id: 'av_tiger', kind: 'avatar', name: '호랑이', icon: '🐯', price: 200 },
  { id: 'av_ghost', kind: 'avatar', name: '유령', icon: '👻', price: 200 },
  { id: 'av_rocket', kind: 'avatar', name: '로켓', icon: '🚀', price: 250 },
  { id: 'av_alien', kind: 'avatar', name: '외계인', icon: '👾', price: 250 },
  { id: 'av_robot', kind: 'avatar', name: '로봇', icon: '🤖', price: 250 },
  { id: 'av_star', kind: 'avatar', name: '반짝별', icon: '🌟', price: 300 },
  { id: 'av_fire', kind: 'avatar', name: '불꽃', icon: '🔥', price: 300 },
  { id: 'av_dino', kind: 'avatar', name: '공룡', icon: '🦖', price: 350 },
  { id: 'av_unicorn', kind: 'avatar', name: '유니콘', icon: '🦄', price: 400 },
  { id: 'av_hamster', kind: 'avatar', name: '햄스터', icon: '🐹', price: 100 },
  { id: 'av_koala', kind: 'avatar', name: '코알라', icon: '🐨', price: 120 },
  { id: 'av_ladybug', kind: 'avatar', name: '무당벌레', icon: '🐞', price: 120 },
  { id: 'av_cake', kind: 'avatar', name: '조각 케이크', icon: '🍰', price: 150 },
  { id: 'av_taco', kind: 'avatar', name: '타코', icon: '🌮', price: 150 },
  { id: 'av_owl', kind: 'avatar', name: '부엉이', icon: '🦉', price: 180 },
  { id: 'av_mushroom', kind: 'avatar', name: '버섯', icon: '🍄', price: 180 },
  { id: 'av_whale', kind: 'avatar', name: '고래', icon: '🐳', price: 200 },
  { id: 'av_butterfly', kind: 'avatar', name: '나비', icon: '🦋', price: 220 },
  { id: 'av_sloth', kind: 'avatar', name: '나무늘보', icon: '🦥', price: 250 },
  { id: 'av_ninja', kind: 'avatar', name: '닌자', icon: '🥷', price: 350 },
  { id: 'av_dragon', kind: 'avatar', name: '용', icon: '🐉', price: 500 },

  // Titles to wear next to the name (achievements give more)
  { id: 'title_juicy', kind: 'title', name: '과즙 팡팡', icon: '🧃', price: 150 },
  { id: 'title_cute', kind: 'title', name: '귀염둥이', icon: '🐣', price: 150 },
  { id: 'title_chill', kind: 'title', name: '여유만만', icon: '😎', price: 150 },
  { id: 'title_sweet', kind: 'title', name: '달콤한 손끝', icon: '🍯', price: 200 },
  { id: 'title_melonlover', kind: 'title', name: '수박 덕후', icon: '🍉', price: 200 },
  { id: 'title_collector', kind: 'title', name: '과일 수집가', icon: '🧺', price: 250 },
  { id: 'title_nightowl', kind: 'title', name: '밤샘 게이머', icon: '🌙', price: 250 },
  { id: 'title_lucky', kind: 'title', name: '행운의 주인공', icon: '🍀', price: 300 },
  { id: 'title_speedy', kind: 'title', name: '번개손', icon: '⚡', price: 350 },
  { id: 'title_swordsman', kind: 'title', name: '과일 검객', icon: '⚔️', price: 400 },
  { id: 'title_brain', kind: 'title', name: '퍼즐 박사', icon: '🧠', price: 400 },
  { id: 'title_rich', kind: 'title', name: '코인 부자', icon: '💰', price: 800 },
  { id: 'title_boss', kind: 'title', name: '과일 대장', icon: '🦁', price: 1000 },
  { id: 'title_legend', kind: 'title', name: '아케이드 전설', icon: '🏆', price: 1500 },
  { id: 'title_sleepy', kind: 'title', name: '졸린 과일', icon: '😪', price: 150 },
  { id: 'title_smoothie', kind: 'title', name: '스무디 장인', icon: '🥤', price: 200 },
  { id: 'title_farmer', kind: 'title', name: '과수원 농부', icon: '🧑‍🌾', price: 250 },
  { id: 'title_combo', kind: 'title', name: '콤보 장인', icon: '💥', price: 350 },
  { id: 'title_sniper', kind: 'title', name: '정조준', icon: '🎯', price: 400 },
  { id: 'title_runner', kind: 'title', name: '질주 본능', icon: '💨', price: 400 },
  { id: 'title_star', kind: 'title', name: '빛나는 별', icon: '🌟', price: 600 },
  { id: 'title_king', kind: 'title', name: '과일 왕', icon: '👑', price: 2000 },

  // Memory card backs
  { id: 'back_stripes', kind: 'cardBack', name: '소다 줄무늬', price: 150 },
  { id: 'back_melon', kind: 'cardBack', name: '수박 물방울', price: 150 },
  { id: 'back_cherry', kind: 'cardBack', name: '체리 물방울', price: 150 },
  { id: 'back_lemon', kind: 'cardBack', name: '레몬 체크', price: 200 },
  { id: 'back_grape', kind: 'cardBack', name: '포도 줄무늬', price: 200 },
  { id: 'back_clover', kind: 'cardBack', name: '네잎클로버', price: 200 },
  { id: 'back_ocean', kind: 'cardBack', name: '바다 물결', price: 250 },
  { id: 'back_candy', kind: 'cardBack', name: '사탕 가게', price: 250 },
  { id: 'back_night', kind: 'cardBack', name: '밤하늘 별', price: 300 },
  { id: 'back_space', kind: 'cardBack', name: '우주 여행', price: 350 },
  { id: 'back_gold', kind: 'cardBack', name: '황금 왕관', price: 500 },
  { id: 'back_rainbow', kind: 'cardBack', name: '무지개', price: 600 },
  { id: 'back_milk', kind: 'cardBack', name: '딸기우유', price: 150 },
  { id: 'back_peach', kind: 'cardBack', name: '복숭아 체크', price: 200 },
  { id: 'back_forest', kind: 'cardBack', name: '숲속 버섯', price: 250 },
  { id: 'back_sunset', kind: 'cardBack', name: '노을 바다', price: 300 },
  { id: 'back_galaxy', kind: 'cardBack', name: '은하수', price: 450 },
  { id: 'back_diamond', kind: 'cardBack', name: '다이아몬드', price: 800 },

  // 과일 자르기 blade trails
  { id: 'blade_berry', kind: 'blade', name: '딸기 칼날', price: 150 },
  { id: 'blade_melon', kind: 'blade', name: '멜론 칼날', price: 150 },
  { id: 'blade_grape', kind: 'blade', name: '포도 칼날', price: 200 },
  { id: 'blade_gold', kind: 'blade', name: '황금 칼날', price: 350 },
  { id: 'blade_fire', kind: 'blade', name: '불꽃 칼날', price: 400 },
  { id: 'blade_rainbow', kind: 'blade', name: '무지개 칼날', price: 700 },
  { id: 'blade_lime', kind: 'blade', name: '라임 칼날', price: 150 },
  { id: 'blade_sakura', kind: 'blade', name: '벚꽃 칼날', price: 250 },
  { id: 'blade_ice', kind: 'blade', name: '얼음 칼날', price: 350 },
  { id: 'blade_shadow', kind: 'blade', name: '그림자 칼날', price: 500 },

  // FRUIT DASH runners
  { id: 'runner_berry', kind: 'runner', name: '딸기 러너', price: 200 },
  { id: 'runner_lemon', kind: 'runner', name: '레몬 러너', price: 200 },
  { id: 'runner_apple', kind: 'runner', name: '풋사과 러너', price: 250 },
  { id: 'runner_grape', kind: 'runner', name: '포도 러너', price: 250 },
  { id: 'runner_peach', kind: 'runner', name: '복숭아 러너', price: 300 },
  { id: 'runner_blueberry', kind: 'runner', name: '블루베리 러너', price: 350 },
  { id: 'runner_kiwi', kind: 'runner', name: '키위 러너', price: 250 },
  { id: 'runner_melon', kind: 'runner', name: '수박 러너', price: 300 },
  { id: 'runner_cherry', kind: 'runner', name: '체리 러너', price: 300 },
  { id: 'runner_gold', kind: 'runner', name: '황금 러너', price: 800 },

  // 수박 게임 skins: the fruit become something else (utils/skins.ts)
  { id: 'skin_veggie', kind: 'suikaSkin', name: '채소밭 스킨', price: 400 },
  { id: 'skin_animal', kind: 'suikaSkin', name: '동물 친구들 스킨', price: 500 },
  { id: 'skin_dessert', kind: 'suikaSkin', name: '달콤 디저트 스킨', price: 600 },
  { id: 'skin_space', kind: 'suikaSkin', name: '우주 여행 스킨', price: 800 },
  { id: 'skin_sea', kind: 'suikaSkin', name: '바다 친구들 스킨', price: 600 },
  { id: 'skin_snack', kind: 'suikaSkin', name: '분식집 스킨', price: 700 },
  { id: 'skin_sports', kind: 'suikaSkin', name: '스포츠 스킨', price: 900 },
  { id: 'skin_weather', kind: 'suikaSkin', name: '날씨 스킨', price: 1000 },

  // v3.21.0
  { id: 'av_turtle', kind: 'avatar', name: '거북이', icon: '🐢', price: 120 },
  { id: 'av_pig', kind: 'avatar', name: '돼지', icon: '🐷', price: 150 },
  { id: 'av_monkey', kind: 'avatar', name: '원숭이', icon: '🐵', price: 150 },
  { id: 'av_lion', kind: 'avatar', name: '사자', icon: '🦁', price: 250 },
  { id: 'av_shark', kind: 'avatar', name: '상어', icon: '🦈', price: 300 },
  { id: 'title_sparkle', kind: 'title', name: '반짝반짝', icon: '✨', price: 200 },
  { id: 'title_watermelon', kind: 'title', name: '수박 제조기', icon: '🍉', price: 300 },
  { id: 'title_space', kind: 'title', name: '우주 여행자', icon: '🚀', price: 350 },
  { id: 'title_unicorn', kind: 'title', name: '유니콘 탐험가', icon: '🦄', price: 400 },
  { id: 'title_dragon', kind: 'title', name: '전설의 용사', icon: '🐉', price: 500 },
  { id: 'frame_ice', kind: 'frame', name: '얼음 테두리', price: 350 },
  { id: 'frame_lava', kind: 'frame', name: '용암 테두리', price: 450 },
  { id: 'frame_aurora', kind: 'frame', name: '오로라 테두리', price: 800 },

  // v3.39.0
  { id: 'av_dolphin', kind: 'avatar', name: '돌고래', icon: '🐬', price: 140 },
  { id: 'av_crab', kind: 'avatar', name: '꽃게', icon: '🦀', price: 160 },
  { id: 'av_seal', kind: 'avatar', name: '물범', icon: '🦭', price: 200 },
  { id: 'av_snowman', kind: 'avatar', name: '눈사람', icon: '⛄', price: 220 },
  { id: 'av_cookie', kind: 'avatar', name: '쿠키', icon: '🍪', price: 130 },
  { id: 'title_detective', kind: 'title', name: '과일 탐정', icon: '🔎', price: 250 },
  { id: 'title_pianist', kind: 'title', name: '건반 위의 과일', icon: '🎹', price: 300 },
  { id: 'title_juicebar', kind: 'title', name: '주스 사장님', icon: '🍹', price: 350 },
  { id: 'title_onemore', kind: 'title', name: '한 판만 더', icon: '🕹️', price: 200 },
  { id: 'frame_tangerine', kind: 'frame', name: '귤 테두리', price: 120 },
  { id: 'frame_watermelon', kind: 'frame', name: '수박 테두리', price: 200 },
  { id: 'frame_wood', kind: 'frame', name: '원목 테두리', price: 300 },
  { id: 'back_crate', kind: 'cardBack', name: '과일 상자', price: 200 },
  { id: 'back_kiwi', kind: 'cardBack', name: '키위 체크', price: 200 },
  { id: 'blade_ocean', kind: 'blade', name: '바다 칼날', price: 300 },
  { id: 'runner_coconut', kind: 'runner', name: '코코넛 러너', price: 300 },

  // 운영진 series
  staff({ id: 'staff_admin', kind: 'title', name: '운영자', icon: '🛡️' }),
  staff({ id: 'staff_gm', kind: 'title', name: '게임 마스터', icon: '🎮' }),
  staff({ id: 'staff_guardian', kind: 'title', name: '랭킹 수호자', icon: '⚖️' }),
  staff({ id: 'staff_dev', kind: 'title', name: '개발자', icon: '🛠️' }),
  staff({ id: 'staff_owner', kind: 'title', name: '아케이드 주인', icon: '🏰' }),
  staff({ id: 'staff_helper', kind: 'title', name: '친절한 도우미', icon: '💬' }),
  staff({ id: 'staff_frame_shield', kind: 'frame', name: '운영진 방패 테두리' }),
  staff({ id: 'staff_frame_aurora', kind: 'frame', name: '운영진 오로라 테두리' }),
  staff({ id: 'staff_back', kind: 'cardBack', name: '운영진 카드' }),
  staff({ id: 'staff_blade', kind: 'blade', name: '운영진 번개 칼날' }),
  staff({ id: 'staff_runner', kind: 'runner', name: '운영진 러너' }),
  staff({ id: 'staff_chief', kind: 'title', name: '운영 총괄', icon: '👑' }),
  staff({ id: 'staff_bughunter', kind: 'title', name: '버그 사냥꾼', icon: '🐛' }),
  staff({ id: 'staff_notice', kind: 'title', name: '공지 요정', icon: '📢' }),
  staff({ id: 'staff_event', kind: 'title', name: '이벤트 담당', icon: '🎉' }),
  staff({ id: 'staff_patrol', kind: 'title', name: '야간 순찰대', icon: '🔦' }),
  staff({ id: 'staff_judge', kind: 'title', name: '과일 감별사', icon: '🔍' }),
  staff({ id: 'staff_av_shield', kind: 'avatar', name: '운영진 방패', icon: '🛡️' }),
  staff({ id: 'staff_av_crown', kind: 'avatar', name: '운영진 왕관', icon: '👑' }),
  staff({ id: 'staff_av_star', kind: 'avatar', name: '운영진 별', icon: '💫' }),
  staff({ id: 'staff_frame_crown', kind: 'frame', name: '운영진 왕관 테두리' }),
  staff({ id: 'staff_frame_galaxy', kind: 'frame', name: '운영진 은하 테두리' }),
  staff({ id: 'staff_back_gold', kind: 'cardBack', name: '운영진 황금 카드' }),
  staff({ id: 'staff_back_galaxy', kind: 'cardBack', name: '운영진 은하 카드' }),
  staff({ id: 'staff_blade_aurora', kind: 'blade', name: '운영진 오로라 칼날' }),
  staff({ id: 'staff_blade_ice', kind: 'blade', name: '운영진 얼음 칼날' }),
  staff({ id: 'staff_runner_gold', kind: 'runner', name: '운영진 황금 러너' }),
  staff({ id: 'staff_runner_night', kind: 'runner', name: '운영진 밤 러너' }),
  staff({ id: 'staff_skin_fantasy', kind: 'suikaSkin', name: '운영진 판타지 스킨' }),
  staff({ id: 'staff_founder', kind: 'title', name: '창립 멤버', icon: '🌟' }),
  staff({ id: 'staff_mentor', kind: 'title', name: '새싹 멘토', icon: '🌱' }),
  staff({ id: 'staff_designer', kind: 'title', name: '디자인 담당', icon: '🎨' }),
  staff({ id: 'staff_tester', kind: 'title', name: '품질 지킴이', icon: '🧪' }),
  staff({ id: 'staff_av_galaxy', kind: 'avatar', name: '운영진 은하수', icon: '🌌' }),
  staff({ id: 'staff_av_sun', kind: 'avatar', name: '운영진 태양', icon: '☀️' }),
  staff({ id: 'staff_frame_royal', kind: 'frame', name: '운영진 로열 테두리' }),
  staff({ id: 'staff_frame_flame', kind: 'frame', name: '운영진 불꽃 테두리' }),
  // 운영진, 2026-10-27
  staff({ id: 'staff_moderator', kind: 'title', name: '질서 지킴이', icon: '🚨' }),
  staff({ id: 'staff_architect', kind: 'title', name: '아케이드 설계자', icon: '🏛️' }),
  staff({ id: 'staff_music', kind: 'title', name: '음악 감독', icon: '🎼' }),
  staff({ id: 'staff_barista', kind: 'title', name: '주스 바리스타', icon: '🧃' }),
  staff({ id: 'staff_critic', kind: 'title', name: '그림 심사위원', icon: '🖼️' }),
  staff({ id: 'staff_coach', kind: 'title', name: '달리기 코치', icon: '🦘' }),
  staff({ id: 'staff_av_diamond', kind: 'avatar', name: '운영진 다이아', icon: '💎' }),
  staff({ id: 'staff_av_bolt', kind: 'avatar', name: '운영진 번개', icon: '⚡' }),
  staff({ id: 'staff_av_planet', kind: 'avatar', name: '운영진 행성', icon: '🪐' }),
  staff({ id: 'staff_av_comet', kind: 'avatar', name: '운영진 혜성', icon: '☄️' }),
  staff({ id: 'staff_frame_neon', kind: 'frame', name: '운영진 네온 테두리' }),
  staff({ id: 'staff_frame_ice', kind: 'frame', name: '운영진 얼음 테두리' }),
  staff({ id: 'staff_back_neon', kind: 'cardBack', name: '운영진 네온 카드' }),
  staff({ id: 'staff_back_crystal', kind: 'cardBack', name: '운영진 크리스탈 카드' }),
  staff({ id: 'staff_blade_gold', kind: 'blade', name: '운영진 황금 칼날' }),
  staff({ id: 'staff_runner_crystal', kind: 'runner', name: '운영진 크리스탈 러너' }),
  staff({ id: 'staff_runner_flame', kind: 'runner', name: '운영진 불꽃 러너' }),
  staff({ id: 'staff_skin_space', kind: 'suikaSkin', name: '운영진 우주 스킨' }),

  // RGB series. Names read "RGB + what makes it different + kind", except the title, whose name is what
  // players wear. The prism frame is an admins' gift; everything else is sold.
  { ...gift({ id: PRISM_FRAME, kind: 'frame', name: 'RGB 프리즘 테두리' }), rgb: true },
  rgb({ id: 'rgb_frame_spin', kind: 'frame', name: 'RGB 회전 테두리' }),
  rgb({ id: 'rgb_frame_wave', kind: 'frame', name: 'RGB 물결 테두리' }),
  rgb({ id: 'rgb_avatar', kind: 'avatar', name: 'RGB 수정구슬', icon: RGB_AVATAR }),
  rgb({ id: 'rgb_avatar_compass', kind: 'avatar', name: 'RGB 나침반', icon: '🧭' }),
  rgb({ id: 'rgb_avatar_chute', kind: 'avatar', name: 'RGB 낙하산', icon: '🪂' }),
  rgb({ id: 'rgb_title', kind: 'title', name: 'RGB', icon: '🌈' }),
  rgb({ id: 'rgb_title_master', kind: 'title', name: 'RGB 마스터', icon: '🌈' }),
  rgb({ id: 'rgb_title_legend', kind: 'title', name: 'RGB 레전드', icon: '💫' }),
  rgb({ id: 'rgb_back', kind: 'cardBack', name: 'RGB 카드 뒷면' }),
  rgb({ id: 'rgb_back_stripes', kind: 'cardBack', name: 'RGB 줄무늬 카드 뒷면' }),
  rgb({ id: 'rgb_blade', kind: 'blade', name: 'RGB 칼날' }),
  rgb({ id: 'rgb_runner', kind: 'runner', name: 'RGB 러너' }),
  rgb({ id: 'rgb_runner_pastel', kind: 'runner', name: 'RGB 파스텔 러너' }),

  // Level rewards
  reward(5, { id: 'lv_title_5', kind: 'title', name: '새싹 졸업', icon: '🌱' }),
  reward(10, { id: 'lv_frame_10', kind: 'frame', name: '브론즈 테두리' }),
  reward(20, { id: 'lv_avatar_20', kind: 'avatar', name: '메달', icon: '🏅' }),
  reward(30, { id: 'lv_frame_30', kind: 'frame', name: '실버 테두리' }),
  reward(40, { id: 'lv_title_40', kind: 'title', name: '열혈 과일러', icon: '🔥' }),
  reward(50, { id: 'lv_frame_50', kind: 'frame', name: '챔피언 테두리' }),
  reward(70, { id: 'lv_avatar_70', kind: 'avatar', name: '트로피', icon: '🏆' }),
  reward(100, { id: 'lv_frame_100', kind: 'frame', name: '레전드 테두리' }),
  reward(100, { id: 'lv_title_100', kind: 'title', name: '전설의 과일러', icon: '🎖️' }),

  // 숙련도 rewards: each game's 고수 and 달인 titles, and one frame for any 달인
  ...GAME_ORDER.flatMap((game): ShopItem[] =>
    ([4, 5] as const).map((tier) => ({
      id: masteryTitleId(game, tier),
      kind: 'title',
      name: `${GAMES[game].short} ${tier === 5 ? '달인' : '고수'}`,
      icon: GAMES[game].emoji,
      price: 0,
      mastery: { game, tier },
    }))
  ),
  { id: MASTER_FRAME, kind: 'frame', name: '달인 테두리', price: 0, mastery: { tier: 5 } },

  // Weekly tournament winners
  { id: 'tour_title_champion', kind: 'title', name: '토너먼트 우승자', icon: '🥇', price: 0, tournament: true },
  { id: 'tour_frame_champion', kind: 'frame', name: '토너먼트 테두리', price: 0, tournament: true },
];

/**
 * Frames whose colours keep changing on a ring of their own: the whole 운영진 series and the RGB
 * frames sold in the shop. The value is the class (index.css) that runs it.
 */
export function runningFrame(id: string): string | null {
  if (id === 'rgb_frame_spin') return 'frame-spin';
  return id.startsWith('staff_frame') || id.startsWith('rgb_frame') ? 'frame-run' : null;
}

export const shopItem = (id: string | null | undefined) => (id ? (SHOP_ITEMS.find((i) => i.id === id) ?? null) : null);

/** Ring colors around the avatar (Tailwind classes kept as literals so they get generated) */
export const FRAME_CLASS: Record<string, string> = {
  frame_berry: 'bg-berry',
  frame_melon: 'bg-melon',
  frame_soda: 'bg-soda',
  frame_mango: 'bg-mango',
  frame_grape: 'bg-grape',
  frame_peach: 'bg-[linear-gradient(135deg,#ffd6a5,#ff8fab)]',
  frame_mint: 'bg-[linear-gradient(135deg,#a8f5e3,#3ddbb2_55%,#6b4226)]',
  frame_ocean: 'bg-[linear-gradient(135deg,#7ae1ff,#2ea9ff_50%,#1d4ed8)]',
  frame_sunset: 'bg-[linear-gradient(135deg,#ffd166,#ff7a59_50%,#8e44ad)]',
  frame_night: 'bg-[linear-gradient(135deg,#7a5cff,#1b1464_60%,#0b0b2b)]',
  frame_candy: 'bg-[repeating-linear-gradient(45deg,#ff4778_0_5px,#ffffff_5px_10px)]',
  frame_gold: 'bg-[linear-gradient(135deg,#fff1a8,#ffb627_45%,#e27d00)]',
  frame_neon: 'bg-[conic-gradient(#39ff14,#00e5ff,#ff2bd6,#39ff14)]',
  frame_fire: 'bg-[conic-gradient(#ff3d00,#ff9100,#ffea00,#ff9100,#ff3d00)]',
  frame_rainbow: 'bg-[conic-gradient(#ff4778,#ffb627,#2ec27e,#2ea9ff,#7a5cff,#ff4778)]',
  frame_diamond: 'bg-[conic-gradient(#e0f7ff,#9be7ff,#ffffff,#b39dff,#e0f7ff)]',
  staff_frame_shield: 'bg-[linear-gradient(135deg,#1e3a8a,#3b82f6_45%,#ffd23f_55%,#b45309)]',
  staff_frame_aurora: 'bg-[conic-gradient(#00ffa3,#00b3ff,#7a5cff,#ff4fd8,#ffd23f,#00ffa3)]',
  frame_lime: 'bg-[linear-gradient(135deg,#e9ff70,#9be15d_55%,#3fa34d)]',
  frame_cocoa: 'bg-[linear-gradient(135deg,#d4a373,#8d5524_55%,#4a2c17)]',
  frame_sakura: 'bg-[linear-gradient(135deg,#fff0f5,#ffb7c5_50%,#ff7aa2)]',
  frame_pastel: 'bg-[conic-gradient(#ffd6e0,#fff1b8,#c9f2d6,#c7e5ff,#e3d4ff,#ffd6e0)]',
  frame_ruby: 'bg-[linear-gradient(135deg,#ffb3c1,#e0115f_50%,#7a0026)]',
  frame_emerald: 'bg-[linear-gradient(135deg,#b7ffd8,#10b981_50%,#065f46)]',
  frame_galaxy: 'bg-[conic-gradient(#1b1464,#7a5cff,#ff4fd8,#1b1464,#2ea9ff,#1b1464)]',
  frame_holo: 'bg-[conic-gradient(#ffd1f7,#c2f0ff,#d6ffd1,#fff6c2,#e6d1ff,#ffd1f7)]',
  staff_frame_crown: 'bg-[repeating-linear-gradient(45deg,#ffd23f_0_6px,#1e3a8a_6px_12px)]',
  staff_frame_galaxy: 'bg-[conic-gradient(#0b0b2b,#3b82f6,#ffd23f,#0b0b2b,#7a5cff,#0b0b2b)]',
  frame_ice: 'bg-[linear-gradient(135deg,#ffffff,#bdeeff_45%,#5bc0eb)]',
  frame_lava: 'bg-[linear-gradient(135deg,#ffd000,#ff5400_45%,#3d0c02)]',
  frame_aurora: 'bg-[conic-gradient(#3ddbb2,#2ea9ff,#7a5cff,#ff4fd8,#3ddbb2)]',
  staff_frame_royal: 'bg-[conic-gradient(#ffd23f,#1e3a8a,#ffffff,#1e3a8a,#ffd23f)]',
  staff_frame_flame: 'bg-[conic-gradient(#1e3a8a,#3b82f6,#ff9100,#ffea00,#3b82f6,#1e3a8a)]',
  staff_frame_neon: 'bg-[conic-gradient(#ff00e5,#00e5ff,#7a5cff,#00e5ff,#ff00e5)]',
  staff_frame_ice: 'bg-[conic-gradient(#e0f7ff,#7dd3fc,#ffffff,#38bdf8,#e0f7ff)]',
  frame_tangerine: 'bg-[linear-gradient(135deg,#ffd9a0,#ff9f1c_55%,#e76f00)]',
  frame_watermelon: 'bg-[linear-gradient(135deg,#ff6b81,#ff4d6d_45%,#2e9e5b_60%,#1b6e3c)]',
  frame_wood: 'bg-[repeating-linear-gradient(90deg,#c58f57_0_5px,#9c6a38_5px_8px)]',
  rgb_frame_spin: 'bg-[conic-gradient(#ff3b30,#ffd60a,#30d158,#0a84ff,#bf5af2,#ff3b30)]',
  rgb_frame_wave: 'bg-[repeating-linear-gradient(45deg,#ff3b30_0_6px,#0a84ff_6px_12px)]',
  // Animated in index.css
  owner_frame_prism: 'frame-prism',
  lv_frame_10: 'bg-[linear-gradient(135deg,#f3c79a,#b8733a_50%,#6e3b17)]',
  lv_frame_30: 'bg-[linear-gradient(135deg,#ffffff,#c0c7d0_45%,#6b7685)]',
  lv_frame_50: 'bg-[conic-gradient(#ffd23f,#ff5a5f,#ffd23f,#ff9f1c,#ffd23f)]',
  lv_frame_100: 'frame-legend',
  [MASTER_FRAME]: 'bg-[repeating-conic-gradient(#1f4d2b_0_15deg,#e9c46a_15deg_30deg)]',
  tour_frame_champion: 'bg-[repeating-conic-gradient(#b8860b_0_20deg,#fff3c4_20deg_40deg)]',
};

/** Memory card backs: background pattern + the mark in the middle */
export const CARD_BACKS: Record<string, { className: string; mark: string }> = {
  back_crate: { className: 'stripes bg-[#b07a3c]', mark: '🍎' },
  back_kiwi: { className: 'checker bg-[#8bb93b]', mark: '🥝' },
  rgb_back_stripes: { className: 'stripes rgb-cycle', mark: '🌈' },
  '': { className: 'dots bg-berry', mark: '?' },
  back_stripes: { className: 'stripes bg-soda', mark: '?' },
  back_melon: { className: 'dots bg-melon', mark: '🍉' },
  back_cherry: { className: 'dots bg-[#e5383b]', mark: '🍒' },
  back_lemon: { className: 'checker bg-mango', mark: '🍋' },
  back_grape: { className: 'stripes bg-grape', mark: '🍇' },
  back_clover: { className: 'checker bg-melon', mark: '🍀' },
  back_ocean: { className: 'waves bg-soda', mark: '🐳' },
  back_candy: { className: 'stripes bg-[#ff8fab]', mark: '🍬' },
  back_night: { className: 'dots bg-grape-deep', mark: '⭐' },
  back_space: { className: 'dots bg-[#1b1464]', mark: '🚀' },
  back_gold: { className: 'stripes bg-mango', mark: '👑' },
  back_rainbow: { className: 'bg-[linear-gradient(135deg,#ff4778,#ffb627,#2ec27e,#2ea9ff,#7a5cff)]', mark: '🌈' },
  staff_back: { className: 'checker bg-[#1e3a8a]', mark: '🛡️' },
  back_milk: { className: 'dots bg-[#ffc2d1]', mark: '🍓' },
  back_peach: { className: 'checker bg-[#ffb4a2]', mark: '🍑' },
  back_forest: { className: 'dots bg-[#3a7d44]', mark: '🍄' },
  back_sunset: { className: 'waves bg-[#ff7a59]', mark: '🌅' },
  back_galaxy: { className: 'dots bg-[#2a1b5e]', mark: '🌌' },
  back_diamond: { className: 'checker bg-[#9be7ff]', mark: '💎' },
  staff_back_gold: { className: 'stripes bg-[#b45309]', mark: '👑' },
  staff_back_galaxy: { className: 'dots bg-[#0b0b2b]', mark: '💫' },
  rgb_back: { className: 'rgb-cycle', mark: '🌈' },
  staff_back_neon: { className: 'stripes bg-[#0f172a]', mark: '⚡' },
  staff_back_crystal: { className: 'checker bg-[#7dd3fc]', mark: '💎' },
};

export const cardBackStyle = (id: string) => CARD_BACKS[id] ?? CARD_BACKS[''];

/** 과일 자르기 blade trail: glow and core as "r, g, b" ('' glow = the board's own color) */
export const BLADES: Record<string, { glow: string; core: string; rainbow?: boolean }> = {
  '': { glow: '', core: '255, 255, 255' },
  blade_berry: { glow: '255, 71, 120', core: '255, 240, 246' },
  blade_melon: { glow: '46, 194, 126', core: '240, 255, 246' },
  blade_grape: { glow: '122, 92, 255', core: '246, 242, 255' },
  blade_gold: { glow: '255, 182, 39', core: '255, 250, 220' },
  blade_fire: { glow: '255, 90, 20', core: '255, 230, 120' },
  blade_rainbow: { glow: '255, 255, 255', core: '255, 255, 255', rainbow: true },
  blade_ocean: { glow: '60, 160, 230', core: '230, 247, 255' },
  rgb_blade: { glow: '255, 255, 255', core: '255, 255, 255', rainbow: true },
  staff_blade: { glow: '59, 130, 246', core: '255, 215, 63' },
  blade_lime: { glow: '155, 225, 93', core: '245, 255, 225' },
  blade_sakura: { glow: '255, 140, 180', core: '255, 240, 245' },
  blade_ice: { glow: '120, 220, 255', core: '235, 250, 255' },
  blade_shadow: { glow: '60, 40, 90', core: '200, 180, 255' },
  staff_blade_aurora: { glow: '0, 255, 163', core: '255, 255, 255', rainbow: true },
  staff_blade_ice: { glow: '59, 130, 246', core: '220, 245, 255' },
  staff_blade_gold: { glow: '255, 196, 0', core: '255, 255, 255' },
};

export const bladeStyle = (id: string) => BLADES[id] ?? BLADES[''];

/** FRUIT DASH and 과일 점프 runner colors (body, feet, leaf, face); `rgb` runs through the colours */
export const RUNNERS: Record<string, { body: string; feet: string; leaf: string; face: string; rgb?: boolean; pastel?: boolean }> = {
  '': { body: '#ffb627', feet: '#e07800', leaf: '#2ec27e', face: '#2b2140' },
  runner_berry: { body: '#ff4d6d', feet: '#c9184a', leaf: '#2ec27e', face: '#2b2140' },
  runner_lemon: { body: '#ffe14d', feet: '#d4a600', leaf: '#2ec27e', face: '#2b2140' },
  runner_apple: { body: '#8fd16a', feet: '#4c8c2b', leaf: '#7a4b2a', face: '#2b2140' },
  runner_grape: { body: '#9b5de5', feet: '#6a3fb5', leaf: '#2ec27e', face: '#ffffff' },
  runner_peach: { body: '#ffb4a2', feet: '#e5737a', leaf: '#2ec27e', face: '#2b2140' },
  runner_blueberry: { body: '#4f6df5', feet: '#2a3eb1', leaf: '#2ec27e', face: '#ffffff' },
  staff_runner: { body: '#1e3a8a', feet: '#ffd23f', leaf: '#ffd23f', face: '#ffffff' },
  runner_kiwi: { body: '#8bb93b', feet: '#6b4226', leaf: '#4c8c2b', face: '#2b2140' },
  runner_melon: { body: '#ff5a6e', feet: '#2e9e5b', leaf: '#2ec27e', face: '#2b2140' },
  runner_cherry: { body: '#d90429', feet: '#8d0801', leaf: '#2ec27e', face: '#ffffff' },
  runner_gold: { body: '#ffd23f', feet: '#e27d00', leaf: '#fff1a8', face: '#2b2140' },
  staff_runner_gold: { body: '#ffd23f', feet: '#1e3a8a', leaf: '#3b82f6', face: '#1e3a8a' },
  staff_runner_night: { body: '#0b0b2b', feet: '#7a5cff', leaf: '#ffd23f', face: '#ffd23f' },
  staff_runner_crystal: { body: '#bde0fe', feet: '#3a86ff', leaf: '#ffffff', face: '#1e3a8a' },
  staff_runner_flame: { body: '#ff5400', feet: '#1e3a8a', leaf: '#ffd23f', face: '#ffffff' },
  rgb_runner: { body: '#ff3b30', feet: '#a4161a', leaf: '#30d158', face: '#ffffff', rgb: true },
  rgb_runner_pastel: { body: '#ffb3c1', feet: '#d9778a', leaf: '#8fd9b6', face: '#2b2140', rgb: true, pastel: true },
  runner_coconut: { body: '#8a5a36', feet: '#5c3a20', leaf: '#2ec27e', face: '#ffffff' },
};

/** A runner's colours at `time` (ms): the RGB runner goes red → violet and round again about every 4 s */
export function runnerStyle(id: string, time = 0) {
  const r = RUNNERS[id] ?? RUNNERS[''];
  if (!r.rgb) return r;
  const h = Math.round((time * 0.09) % 360);
  if (r.pastel) return { ...r, body: `hsl(${h}, 90%, 78%)`, feet: `hsl(${h}, 60%, 55%)`, leaf: `hsl(${(h + 150) % 360}, 70%, 70%)` };
  return { ...r, body: `hsl(${h}, 90%, 58%)`, feet: `hsl(${h}, 85%, 34%)`, leaf: `hsl(${(h + 150) % 360}, 85%, 52%)` };
}

/** How much a finished round pays: 10 for playing, up to 40 for the score, plus bonuses */
export function coinsFor(r: GameResult, bonus: { newBest: boolean; stamp: boolean; firstToday: boolean }): number {
  const perScore = { memory: 10, suika: 150, dash: 15, puzzle: 60, slice: 25, piano: 6, jump: 20, juice: 40, draw: 3 }[r.game] ?? 100;
  let coins = 10 + Math.min(40, Math.floor(Math.max(0, r.score) / perScore));
  if (r.won) coins += 5;
  if (bonus.newBest) coins += 20;
  if (bonus.stamp) coins += 50;
  if (bonus.firstToday) coins += 10;
  return coins;
}

// ───────── inventory (item id → purchase date) ─────────

const INVENTORY_KEY = 'fruit_arcade_inventory';
export type Inventory = Record<string, string>;

export function loadInventory(): Inventory {
  try {
    const raw = JSON.parse(localStorage.getItem(INVENTORY_KEY) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Inventory) : {};
  } catch {
    return {};
  }
}

export function saveInventory(inv: Inventory): void {
  try {
    localStorage.setItem(INVENTORY_KEY, JSON.stringify(inv));
  } catch {
    // storage full or blocked
  }
}

/** Union of both sides; only known, buyable item ids survive (staff items and gifts are never stored) */
export function mergeInventory(a: Inventory, b: Inventory): Inventory {
  const out: Inventory = {};
  for (const src of [a, b])
    for (const [id, at] of Object.entries(src))
      if (shopItem(id) && !isStaffId(id) && !isOwnerGiftId(id) && !isEarned(shopItem(id)) && !(id in out)) out[id] = String(at).slice(0, 40);
  return out;
}

/**
 * What the player can use: what they bought, plus the whole 운영진 series for admins, plus the
 * admins' gifts they were given, the level rewards they reached and what their 숙련도 and
 * tournament wins earned (admins have all of those)
 */
export function usableItems(
  inv: Inventory,
  isAdmin: boolean,
  gifts: string[] = [],
  level = 1,
  earned: { mastery?: Partial<Record<GameType, number>>; tournamentWins?: number } = {}
): Inventory {
  const out: Inventory = {};
  for (const [id, at] of Object.entries(inv)) if (!isStaffId(id) && !isOwnerGiftId(id) && !isEarned(shopItem(id))) out[id] = at;
  if (isAdmin) for (const item of SHOP_ITEMS) if (item.staff) out[item.id] = 'staff';
  for (const item of SHOP_ITEMS) if (item.gift && (isAdmin || gifts.includes(item.id))) out[item.id] = 'gift';
  for (const item of SHOP_ITEMS) if (item.level && (isAdmin || level >= item.level)) out[item.id] = 'level';
  const tiers = earned.mastery ?? {};
  const topTier = Math.max(0, ...Object.values(tiers).map((t) => t ?? 0));
  for (const item of SHOP_ITEMS) {
    const m = item.mastery;
    if (m && (isAdmin || (m.game ? (tiers[m.game] ?? 0) : topTier) >= m.tier)) out[item.id] = 'mastery';
    if (item.tournament && (isAdmin || (earned.tournamentWins ?? 0) > 0)) out[item.id] = 'tournament';
  }
  return out;
}

// ───────── admins' gifts (copied from ownerGifts/{uid} at sign-in) ─────────

const GIFTS_KEY = 'fruit_arcade_owner_gifts';

export function loadOwnerGifts(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(GIFTS_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string' && isOwnerGiftId(id)) : [];
  } catch {
    return [];
  }
}

export function saveOwnerGifts(ids: string[]): void {
  try {
    localStorage.setItem(GIFTS_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

/** The shop avatar item for an emoji, if it is one */
export const avatarItem = (emoji: string) => SHOP_ITEMS.find((i) => i.kind === 'avatar' && i.icon === emoji) ?? null;

export const clearInventory = () => {
  try {
    localStorage.removeItem(INVENTORY_KEY);
    localStorage.removeItem(GIFTS_KEY);
  } catch {
    // ignore
  }
};
