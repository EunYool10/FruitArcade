import { MutableRefObject, useCallback } from 'react';
import type { User } from 'firebase/auth';
import type { Toast } from '../components/ui/Toast';
import type { UserStatistics } from '../types';
import { GAMES } from '../constants';
import { mergeStats } from '../utils/progress';
import { kstWeek } from '../utils/ranking';
import { TOURNAMENT_FIRST_WEEK, tournamentGame, tournamentPrize } from '../utils/season';
import { INVITE_COINS, clearInvite, friendTierCoins, friendTierFor, pendingInvite } from '../utils/social';
import type { CloudWrite } from './useCloudSync';

// Rewards paid once and settled with the cloud (claimOnce checks the marker inside a transaction,
// so a second device or a second try never pays them again): the weekly tournament prize, the
// friend-count rewards and the invite link's welcome gift.

const rankApi = () => import('../api/leaderboardService');
const friendsApi = () => import('../api/friendsService');

type PushToast = (t: Omit<Toast, 'id'>) => void;

export function useRewards(opts: {
  userRef: MutableRefObject<User | null>;
  statsRef: MutableRefObject<UserStatistics>;
  commitStats: (s: UserStatistics) => void;
  cloudWrite: CloudWrite;
  pushToast: PushToast;
  unlock: (id: string) => void;
}) {
  const { userRef, statsRef, commitStats, cloudWrite, pushToast, unlock } = opts;

  const take = useCallback(
    (u: User, stats: UserStatistics) => {
      if (userRef.current?.uid === u.uid) commitStats(mergeStats(statsRef.current, stats));
    },
    [userRef, statsRef, commitStats]
  );

  /** Last week's tournament: a prize by place on its board, once */
  const settleTournament = useCallback(
    async (u: User) => {
      const week = kstWeek() - 1;
      if (week < TOURNAMENT_FIRST_WEEK || (statsRef.current.tournamentWeek || 0) >= week) return;
      try {
        const game = tournamentGame(week);
        const api = await rankApi();
        const entry = await api.entryOn(`${game}_w${week}`, u.uid);
        const place = entry && entry.score > 0 ? await api.placeOn(`${game}_w${week}`, entry.score) : 0;
        const prize = place > 0 ? tournamentPrize(place) : null;
        const { stats, paid } = await cloudWrite((c) =>
          c.claimOnce(u.uid, statsRef.current, 'tournamentWeek', week, prize?.coins ?? 0, place === 1 ? { tournamentWins: 1 } : {})
        );
        take(u, stats);
        if (!paid || !prize) return;
        unlock('tournament_join');
        if (place === 1) unlock('tournament_win');
        pushToast({
          icon: place === 1 ? '🥇' : '🏆',
          title: `지난주 ${GAMES[game].short} 토너먼트 ${place}위 · ${prize.label}`,
          sub: `상금 ${prize.coins.toLocaleString('ko-KR')}코인을 받았어요`,
          tone: 'mango',
        });
      } catch (err) {
        console.warn('Failed to settle the tournament:', err);
      }
    },
    [statsRef, cloudWrite, take, unlock, pushToast]
  );

  /** Friend-count rewards reached and not paid yet */
  const checkFriendRewards = useCallback(
    async (u: User) => {
      try {
        const count = await friendsApi().then((api) => api.friendCount(u.uid));
        const tier = friendTierFor(count);
        const had = statsRef.current.friendTier || 0;
        if (tier <= had) return;
        const coins = friendTierCoins(had, tier);
        const { stats, paid } = await cloudWrite((c) => c.claimOnce(u.uid, statsRef.current, 'friendTier', tier, coins));
        take(u, stats);
        if (paid) pushToast({ icon: '🤝', title: `친구 ${count}명 달성!`, sub: `친구 보상 ${coins.toLocaleString('ko-KR')}코인을 받았어요`, tone: 'melon' });
      } catch (err) {
        console.warn('Failed to check the friend rewards:', err);
      }
    },
    [statsRef, cloudWrite, take, pushToast]
  );

  /** An invite link opened on this device: send the friend request, then the welcome gift once */
  const redeemInvite = useCallback(
    async (u: User) => {
      const code = pendingInvite();
      if (!code) return;
      try {
        const api = await friendsApi();
        const other = await api.findByCode(code);
        clearInvite();
        if (!other) {
          pushToast({ icon: '⚠️', title: '초대 링크의 친구 코드를 찾지 못했어요', tone: 'berry' });
          return;
        }
        if (other.uid === u.uid) return;
        const result = await api.requestFriend(u.uid, other.uid);
        if (result === 'exists') {
          pushToast({ icon: '🤝', title: `${other.name}님과는 이미 친구이거나 신청 중이에요` });
          return;
        }
        unlock('friend_invite');
        const { stats, paid } = await cloudWrite((c) => c.claimOnce(u.uid, statsRef.current, 'inviteBonus', 1, INVITE_COINS));
        take(u, stats);
        pushToast({
          icon: '💌',
          title: result === 'accepted' ? `${other.name}님과 친구가 됐어요` : `${other.name}님에게 친구 신청을 보냈어요`,
          sub: paid ? `초대 선물 ${INVITE_COINS}코인을 받았어요` : `${other.name}님이 받으면 친구가 돼요`,
          tone: 'melon',
        });
      } catch (err) {
        console.warn('Failed to use the invite link:', err);
      }
    },
    [cloudWrite, statsRef, take, unlock, pushToast]
  );

  return { settleTournament, checkFriendRewards, redeemInvite };
}
