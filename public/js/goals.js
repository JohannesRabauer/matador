// Commissions: small goals that each teach one trick. Three are open at a time,
// and finished ones unlock outfits that change how you play. No DOM in here.
export const GOALS = [
  { id: 'graze', need: 3, now: (s) => s.stats.near },
  { id: 'lure', need: 1, now: (s) => s.stats.lured },
  { id: 'dip', need: 2, now: (s) => s.stats.dips },
  { id: 'chain', need: 3, now: (s) => s.stats.bestChain },
  { id: 'scene2', need: 3, now: (s) => s.scene + 1 },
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
  { id: 'scene5', need: 6, now: (s) => s.scene + 1 },
  { id: 'fiesta2', need: 2, now: (s) => s.stats.fiestas },
  { id: 'chain6', need: 6, now: (s) => s.stats.bestChain },
  { id: 'huge', need: 1000, now: (s) => s.stats.best },
  { id: 'score', need: 8000, now: (s) => s.score },
];
/** Finished commissions needed for each outfit. */
export const UNLOCK = { classic: 0, bigcape: 2, dripper: 5, nerves: 9, nonet: 13 };

const known = new Set(GOALS.map((g) => g.id));
/** Whatever storage hands back, only known ids survive, each once. */
export const cleanDone = (v) => (Array.isArray(v) ? [...new Set(v)].filter((id) => known.has(id)) : []);
export const openGoals = (done) => GOALS.filter((g) => !done.includes(g.id)).slice(0, 3);
export const unlocked = (done) => Object.keys(UNLOCK).filter((k) => done.length >= UNLOCK[k]);
/** Ids from `open` that this run has now fulfilled. */
export const fulfilled = (open, s) => open.filter((g) => g.now(s) >= g.need).map((g) => g.id);

export const WALL = 9;
/** The wall keeps the best pictures; a new one replaces the weakest. */
export function hang(wall, pic) {
  const next = [...(Array.isArray(wall) ? wall : []).filter((p) => p && typeof p.img === 'string'), pic].sort((a, b) => b.score - a.score).slice(0, WALL);
  return { wall: next, hung: next.includes(pic) };
}
