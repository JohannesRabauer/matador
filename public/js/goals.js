// Goals: small tasks that each teach one trick. Three are open at a time,
// and finished ones unlock outfits that change how you play. No DOM in here.
/** Days with their own herd do not bring the usual bulls, so they do not count here. */
const scenes = (s) => (s.motto === 'plain' ? s.scene + 1 : 0);
export const GOALS = [
  { id: 'graze', need: 3, now: (s) => s.stats.near },
  { id: 'lure', need: 1, now: (s) => s.stats.lured },
  { id: 'dip', need: 2, now: (s) => s.stats.dips },
  { id: 'chain', need: 3, now: (s) => s.stats.bestChain },
  { id: 'scene2', need: 3, now: scenes },
  { id: 'fiesta', need: 1, now: (s) => s.stats.fiestas },
  { id: 'hair', need: 3, now: (s) => s.stats.hairs },
  { id: 'streak', need: 8, now: (s) => s.stats.bestStreak },
  { id: 'lure4', need: 4, now: (s) => s.stats.lured },
  { id: 'big', need: 300, now: (s) => s.stats.best },
  { id: 'rose', need: 1, now: (s) => s.stats.roses },
  { id: 'specs', need: 1, now: (s) => s.stats.kinds.specs || 0 },
  { id: 'clean', need: 45, now: (s) => Math.floor(s.stats.bestClean) },
  { id: 'hairLure', need: 2, now: (s) => s.stats.hairLures },
  { id: 'bank', need: 1, now: (s) => s.stats.banked },
  { id: 'scene5', need: 6, now: scenes },
  { id: 'fiesta2', need: 2, now: (s) => s.stats.fiestas },
  { id: 'chain6', need: 6, now: (s) => s.stats.bestChain },
  { id: 'huge', need: 1000, now: (s) => s.stats.best },
  { id: 'score', need: 8000, now: (s) => s.score },
  { id: 'gift3', need: 3, now: (s) => s.stats.gifts },
  { id: 'bait', need: 2, now: (s) => s.stats.baits },
  { id: 'daily', need: 2500, now: (s) => (s.motto === 'plain' ? 0 : s.score) },
  { id: 'score2', need: 20000, now: (s) => s.score },
];
/** Goals for two on one device. They unlock more day rules to play with. */
export const TWO_GOALS = [
  { id: 'pass3', need: 3, now: (s) => s.stats.brushes },
  { id: 'twoFiesta', need: 1, now: (s) => s.stats.fiestas },
  { id: 'duet3', need: 3, now: (s) => s.stats.duets },
  { id: 'twoGift', need: 3, now: (s) => s.stats.gifts },
  { id: 'both', need: 1500, now: (s) => (s.mode === 'duel' ? Math.min(...s.players.map((p) => p.score)) : 0) },
  { id: 'coop5', need: 5, now: (s) => (s.mode === 'coop' ? scenes(s) : 0) },
  { id: 'twoBig', need: 800, now: (s) => s.stats.best },
  { id: 'coopScore', need: 8000, now: (s) => (s.mode === 'coop' ? s.score : 0) },
];
/** Goals for two needed before a day rule can be picked in a game for two. */
export const MOTTO_UNLOCK = { plain: 0, siesta: 0, rubber: 1, rain: 2, calves: 3, festival: 5, giants: 7 };
export const mottosFor = (done) => Object.keys(MOTTO_UNLOCK).filter((k) => done.length >= MOTTO_UNLOCK[k]);

/** Day rule and seed for a calendar day, by the clock on the wall. */
export function daily(date) {
  const n = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5), list = Object.keys(MOTTO_UNLOCK).slice(1);
  return { day: n, motto: list[n % list.length], seed: Math.imul(n, 0x9e3779b1) >>> 1 };
}
/** Finished goals needed for each outfit. */
export const UNLOCK = { classic: 0, bigcape: 2, dripper: 5, nerves: 9, nonet: 13 };

/** Whatever storage hands back, only known ids survive, each once. */
export const cleanDone = (v, list = GOALS) => (Array.isArray(v) ? [...new Set(v)].filter((id) => list.some((g) => g.id === id)) : []);
export const openGoals = (done, list = GOALS) => list.filter((g) => !done.includes(g.id)).slice(0, 3);
export const unlocked = (done) => Object.keys(UNLOCK).filter((k) => done.length >= UNLOCK[k]);
/** Ids from `open` that this run has now fulfilled. */
export const fulfilled = (open, s) => open.filter((g) => g.now(s) >= g.need).map((g) => g.id);

export const WALL = 9;
/** The wall keeps the best pictures; a new one replaces the weakest. */
export function hang(wall, pic) {
  const next = [...(Array.isArray(wall) ? wall : []).filter((p) => p && typeof p.img === 'string'), pic].sort((a, b) => b.score - a.score).slice(0, WALL);
  return { wall: next, hung: next.includes(pic) };
}
