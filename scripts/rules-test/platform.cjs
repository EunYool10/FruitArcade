// Rules :test for 4.0 features: season boards, 프로필 진열장 on the card, 친구 대결, more statistics
// keys, and what a player may remove when they leave (회원 탈퇴). Mocked; nothing is deployed.
const { firebaseToolsLib } = require('./_tools.cjs');
const FT = firebaseToolsLib();
const fs = require('fs');
const crypto = require('crypto');
const auth = require(FT + 'auth.js');
const PROJECT = 'ambient-post-1kpr3';
const DB = 'ai-studio-9fb7cc09-52d2-4de4-9866-b3ecaf99c200';
const D = `/databases/${DB}/documents`;
// Season index 1 (shown as 시즌 2), so last season's board can be written too
const T = '2027-01-20T03:00:00Z';
const EARLIER = new Date(Date.parse(T) - 3600e3).toISOString();
const DAY = Math.floor((Date.parse(T) + 9 * 3600e3) / 86400e3);
const WEEK = Math.floor((DAY + 3) / 7);
const SEASON = Math.floor((WEEK - 2973) / 4);
const SECRET = 'x'.repeat(40);
const P = 'aaaaaaaaaaaaaaaaaaaa';
const F = 'ffffffffffffffffffff';
const X = 'xxxxxxxxxxxxxxxxxxxx';
const who = (uid) => ({ uid, token: { email: `${uid[0]}@x`, email_verified: true, firebase: { sign_in_provider: 'google.com' } } });
const pair = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
const proof = (score, game = 'suika') => crypto.createHash('sha256').update(`${SECRET}|${P}|${game}|${score}|${DAY}|${SECRET}`).digest('hex').toUpperCase();

// Mock sets: whether P has a public card, and whether P and F are friends
const base = (opts = {}) => [
  { function: 'get', args: [{ exactValue: `${D}/config/admins` }], result: { value: { data: { emails: [] } } } },
  { function: 'get', args: [{ exactValue: `${D}/config/scoreKey` }], result: { value: { data: { secret: SECRET, enforce: true } } } },
  { function: 'exists', args: [{ exactValue: `${D}/players/${P}` }], result: { value: opts.card !== false } },
  { function: 'exists', args: [{ exactValue: `${D}/players/${F}` }], result: { value: true } },
  { function: 'exists', args: [{ exactValue: `${D}/friendships/${pair(P, F)}` }], result: { value: opts.friends !== false } },
  { function: 'get', args: [{ exactValue: `${D}/friendships/${pair(P, F)}` }], result: { value: { data: { status: 'accepted' } } } },
  { function: 'exists', args: [{ anyValue: {} }], result: { value: false } },
];

const entry = (score, extra = {}) => ({ uid: P, name: '플레이어', avatar: '🍓', score, at: T, ...extra });
const card = (extra = {}) => ({ uid: P, code: 'ABCD2345', name: '플레이어', avatar: '🍓', level: 10, achievements: 20, best: {}, at: T, ...extra });
const stats = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`k${i}`, i]));
const userDoc = (n) => ({ profile: { uid: P, displayName: 'P', createdAt: '2026-01-01' }, statistics: stats(n) });
const duel = (extra = {}) => ({ from: P, to: F, users: [P, F].sort(), game: 'jump', seed: 'abc123', status: 'open', scores: {}, at: T, ...extra });
const oldDuel = (extra = {}) => ({ data: duel({ at: EARLIER, ...extra }) });
const duelPath = (day = DAY, n = 1, from = P) => `${D}/duels/${from}_${day}_${n}`;
const gift = (extra = {}) => ({ data: { from: P, to: F, amount: 100, day: DAY, at: EARLIER, claimed: false, ...extra } });

// [name, want, auth uid, path, method, new data, existing doc, mock options]
const cases = [
  // Season boards
  ['season board: this season', 'ALLOW', P, `${D}/leaderboards/suika_s${SEASON}/scores/${P}`, 'create', entry(5000, { proof: proof(5000) })],
  ['season board: last season', 'ALLOW', P, `${D}/leaderboards/suika_s${SEASON - 1}/scores/${P}`, 'create', entry(5000, { proof: proof(5000) })],
  ['season board: next season', 'DENY', P, `${D}/leaderboards/suika_s${SEASON + 1}/scores/${P}`, 'create', entry(5000, { proof: proof(5000) })],
  ['season board: without proof', 'DENY', P, `${D}/leaderboards/suika_s${SEASON}/scores/${P}`, 'create', entry(5000)],
  ['own board row deleted', 'ALLOW', P, `${D}/leaderboards/suika_all/scores/${P}`, 'delete', null, { data: entry(5000) }],
  ["someone else's board row deleted", 'DENY', P, `${D}/leaderboards/suika_all/scores/${F}`, 'delete', null, { data: entry(5000, { uid: F }) }],

  // Statistics keys
  ['users doc with 44 statistics keys', 'ALLOW', P, `${D}/users/${P}`, 'create', userDoc(44)],
  ['users doc with 60 statistics keys', 'ALLOW', P, `${D}/users/${P}`, 'create', userDoc(60)],
  ['users doc with 61 statistics keys', 'DENY', P, `${D}/users/${P}`, 'create', userDoc(61)],

  // 프로필 진열장 on the card
  ['card with 3 showcase ids', 'ALLOW', P, `${D}/players/${P}`, 'update', card({ showcase: ['cx_cherry', 'first_game', 'cx_melon'] }), { data: card({ at: EARLIER }) }],
  ['card with an empty showcase', 'ALLOW', P, `${D}/players/${P}`, 'update', card({ showcase: [] }), { data: card({ at: EARLIER }) }],
  ['card with 4 showcase ids', 'DENY', P, `${D}/players/${P}`, 'update', card({ showcase: ['a', 'b', 'c', 'd'] }), { data: card({ at: EARLIER }) }],
  ['card with a bad showcase id', 'DENY', P, `${D}/players/${P}`, 'update', card({ showcase: ['<b>hi</b>'] }), { data: card({ at: EARLIER }) }],
  ['card with a showcase string', 'DENY', P, `${D}/players/${P}`, 'update', card({ showcase: 'cx_cherry' }), { data: card({ at: EARLIER }) }],

  // Duels: asking
  ['duel asked', 'ALLOW', P, duelPath(), 'create', duel()],
  ['duel with difficulty', 'ALLOW', P, duelPath(DAY, 10), 'create', duel({ game: 'dash', d: 'hard' })],
  ['11th duel today', 'DENY', P, duelPath(DAY, 11), 'create', duel()],
  ["duel in tomorrow's slot", 'DENY', P, duelPath(DAY + 1, 1), 'create', duel()],
  ["duel in someone else's slot", 'DENY', P, duelPath(DAY, 1, F), 'create', duel()],
  ['duel with a stranger', 'DENY', P, duelPath(), 'create', duel(), null, { friends: false }],
  ['duel without a card', 'DENY', P, duelPath(), 'create', duel(), null, { card: false }],
  ['duel at memory', 'DENY', P, duelPath(), 'create', duel({ game: 'memory' })],
  ['duel with a score already in', 'DENY', P, duelPath(), 'create', duel({ scores: { [P]: 100 } })],
  ['duel already done', 'DENY', P, duelPath(), 'create', duel({ status: 'done' })],
  ['duel with users unsorted', 'DENY', P, duelPath(), 'create', duel({ users: [F, P] })],
  ['duel with a long seed', 'DENY', P, duelPath(), 'create', duel({ seed: 'a'.repeat(17) })],
  ['duel against yourself', 'DENY', P, duelPath(), 'create', duel({ to: P, users: [P, P] })],
  // (A free slot reads as resource == null, as for friendships; the :test API can't send a missing doc)
  ['own duel read', 'ALLOW', F, duelPath(), 'get', null, oldDuel()],
  ["stranger reads a duel", 'DENY', X, duelPath(), 'get', null, oldDuel()],

  // Duels: playing
  ['my score in', 'ALLOW', P, duelPath(), 'update', duel({ at: EARLIER, scores: { [P]: 800 } }), oldDuel()],
  ['my score and jump ghost in', 'ALLOW', P, duelPath(), 'update', duel({ at: EARLIER, scores: { [P]: 800 }, ghosts: { [P]: 'g1.12.AAB' } }), oldDuel()],
  ['ghost on a non-jump duel', 'DENY', P, duelPath(), 'update', duel({ at: EARLIER, game: 'dash', scores: { [P]: 800 }, ghosts: { [P]: 'g1.12.AAB' } }), oldDuel({ game: 'dash' })],
  ['ghost too long', 'DENY', P, duelPath(), 'update', duel({ at: EARLIER, scores: { [P]: 800 }, ghosts: { [P]: 'A'.repeat(65537) } }), oldDuel()],
  ['my score twice', 'DENY', P, duelPath(), 'update', duel({ at: EARLIER, scores: { [P]: 900 } }), oldDuel({ scores: { [P]: 800 } })],
  ["writing the friend's score", 'DENY', P, duelPath(), 'update', duel({ at: EARLIER, scores: { [F]: 10 } }), oldDuel()],
  ['score over the cap', 'DENY', P, duelPath(), 'update', duel({ at: EARLIER, scores: { [P]: 100001 } }), oldDuel()],
  ['score as text', 'DENY', P, duelPath(), 'update', duel({ at: EARLIER, scores: { [P]: '800' } }), oldDuel()],
  ['done with one score', 'DENY', P, duelPath(), 'update', duel({ at: EARLIER, scores: { [P]: 800 }, status: 'done' }), oldDuel()],
  ['second score closes it', 'ALLOW', F, duelPath(), 'update', duel({ at: EARLIER, scores: { [P]: 800, [F]: 700 }, status: 'done' }), oldDuel({ scores: { [P]: 800 } })],
  ['second score left open', 'DENY', F, duelPath(), 'update', duel({ at: EARLIER, scores: { [P]: 800, [F]: 700 } }), oldDuel({ scores: { [P]: 800 } })],
  ['changing the seed', 'DENY', P, duelPath(), 'update', duel({ at: EARLIER, seed: 'zzz', scores: { [P]: 800 } }), oldDuel()],
  ['stranger plays', 'DENY', X, duelPath(), 'update', duel({ at: EARLIER, scores: { [X]: 800 } }), oldDuel()],
  ['score into a declined duel', 'DENY', F, duelPath(), 'update', duel({ at: EARLIER, status: 'declined', scores: { [F]: 800 } }), oldDuel({ status: 'declined' })],
  ['friend declines', 'ALLOW', F, duelPath(), 'update', duel({ at: EARLIER, status: 'declined' }), oldDuel()],
  ['sender declines their own', 'DENY', P, duelPath(), 'update', duel({ at: EARLIER, status: 'declined' }), oldDuel()],

  // Duels: clearing
  ['finished duel cleared', 'ALLOW', P, duelPath(), 'delete', null, oldDuel({ status: 'done', scores: { [P]: 1, [F]: 2 } })],
  ["today's open duel cleared (has a card)", 'DENY', P, duelPath(), 'delete', null, oldDuel()],
  ["today's open duel cleared (card gone)", 'ALLOW', P, duelPath(), 'delete', null, oldDuel(), { card: false }],
  ["yesterday's open duel cleared", 'ALLOW', F, duelPath(DAY - 1), 'delete', null, oldDuel()],
  ['stranger clears a duel', 'DENY', X, duelPath(DAY - 1), 'delete', null, oldDuel({ status: 'done' })],

  // Leaving: gifts, friend code, play counts
  ["yesterday's gift removed by the sender", 'ALLOW', P, `${D}/gifts/${P}_${DAY - 1}_1`, 'delete', null, gift({ day: DAY - 1 })],
  ["yesterday's gift removed by the receiver", 'ALLOW', F, `${D}/gifts/${P}_${DAY - 1}_1`, 'delete', null, gift({ day: DAY - 1 })],
  ["today's gift removed (has a card)", 'DENY', P, `${D}/gifts/${P}_${DAY}_1`, 'delete', null, gift()],
  ["today's gift removed (card gone)", 'ALLOW', P, `${D}/gifts/${P}_${DAY}_1`, 'delete', null, gift(), { card: false }],
  ['stranger removes a gift', 'DENY', X, `${D}/gifts/${P}_${DAY - 1}_1`, 'delete', null, gift({ day: DAY - 1 })],
  ['friend code let go after the card', 'ALLOW', P, `${D}/friendCodes/ABCD2345`, 'delete', null, { data: { uid: P } }, { card: false }],
  ['friend code let go with the card still up', 'DENY', P, `${D}/friendCodes/ABCD2345`, 'delete', null, { data: { uid: P } }],
  ["someone else's friend code", 'DENY', X, `${D}/friendCodes/ABCD2345`, 'delete', null, { data: { uid: P } }],
  ['own play count removed', 'ALLOW', P, `${D}/activity/d${DAY}/players/${P}`, 'delete', null, { data: { plays: 3, seconds: 60, at: EARLIER } }],
  ["someone else's play count", 'DENY', X, `${D}/activity/d${DAY}/players/${P}`, 'delete', null, { data: { plays: 3, seconds: 60, at: EARLIER } }],
  ['own users doc removed', 'ALLOW', P, `${D}/users/${P}`, 'delete', null, { data: userDoc(10) }],
];

(async () => {
  const a = auth.getGlobalDefaultAccount();
  const t = (await auth.getAccessToken(a.tokens.refresh_token, [])).access_token;
  const testCases = cases.map(([, expectation, uid, path, method, data, resource, opts]) => ({
    expectation,
    request: { auth: who(uid), path, method, time: T, ...(data ? { resource: { data } } : {}) },
    ...(resource ? { resource } : {}),
    functionMocks: base(opts),
  }));
  const res = await fetch(`https://firebaserules.googleapis.com/v1/projects/${PROJECT}:test`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: { files: [{ name: 'firestore.rules', content: fs.readFileSync(process.argv[2] || 'firestore.rules', 'utf8') }] }, testSuite: { testCases } }),
  });
  const out = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(out).slice(0, 1500));
  out.testResults.forEach((r, i) =>
    console.log(`${r.state === 'SUCCESS' ? 'PASS' : 'FAIL'} ${cases[i][0]} (want ${cases[i][1]})${r.state === 'SUCCESS' ? '' : ' ' + JSON.stringify(r.debugMessages ?? r).slice(0, 400)}`)
  );
  if (out.testResults.some((r) => r.state !== 'SUCCESS')) process.exitCode = 1;
})().catch((e) => {
  console.error(String(e.message || e));
  process.exit(1);
});
