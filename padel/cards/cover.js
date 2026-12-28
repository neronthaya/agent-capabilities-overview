// Suggests who should cover for a missing player.
// Run with: node padel/cards/cover.js <ratings.json> <Name>   Ratings are private: keep that file out of this repository.
// Prints the options with their trade-offs. The organiser picks one before anything goes in event.json.
// The recommended option follows the organiser's rule:
// 1. Fair match first: only players who leave the two teams within CLOSE of the most even option are considered.
// 2. Then game time: share the extra games so nobody plays far more than the rest, then avoid long runs without a break.
const { apply } = require('./build.js');
const CLOSE = 0.5;
const on = m => [...m[2], ...m[3]], sum = l => l.reduce((a, b) => a + b, 0);
const longest = l => { let best = 0, k = 0; for (let r = 1; r <= Math.max(...l); r++) { k = l.includes(r) ? k + 1 : 0; best = Math.max(best, k); } return best; };

// most: the longest run of rounds without a break a cover player may end up with.
function suggest(event, ratings, out, { most = Infinity, close = CLOSE } = {}) {
  const e = apply(event), rate = n => { if (!(n in ratings)) throw Error('No rating for ' + n); return ratings[n]; };
  const people = e.players.filter(n => n !== out), rounds = Object.fromEntries(people.map(n => [n, e.matches.filter(m => on(m).includes(n)).map(m => m[0])]));
  // Court time besides matches: the intro sessions, and half a round for a warm-up swap.
  const extra = n => (e.intro?.players.includes(n) ? e.intro.rounds.length : 0) + (e.warmUpSwap?.courts[n] ? .5 : 0);
  const slots = e.matches.filter(m => on(m).includes(out)).map(m => {
    const mine = m[2].includes(out) ? m[2] : m[3], other = mine === m[2] ? m[3] : m[2], mate = mine.find(n => n !== out);
    const free = people.filter(n => !rounds[n].includes(m[0]) && longest([...rounds[n], m[0]]) <= most).map(n => ({ n, gap: Math.abs(rate(n) + rate(mate) - sum(other.map(rate))) })).sort((a, b) => a.gap - b.gap);
    if (!free.length) return null;
    return { round: m[0], court: m[1], mate, other, options: free.filter(x => x.gap <= free[0].gap + close), free };
  });
  if (slots.includes(null)) return null;
  let best = null;
  (function pick(i, chosen) {
    if (i < slots.length) return slots[i].options.forEach(o => pick(i + 1, [...chosen, o]));
    const add = {}; chosen.forEach((o, k) => (add[o.n] ??= []).push(slots[k].round));
    const names = Object.keys(add), time = names.map(n => rounds[n].length + extra(n) + add[n].length), runs = names.map(n => longest([...rounds[n], ...add[n]]));
    if (Math.max(...runs) > most) return;
    const score = [Math.max(...time), sum(names.map(n => add[n].length ** 2)), sum(time.map(t => t * t)) / names.length, Math.max(...runs), sum(runs), sum(chosen.map(o => o.gap))];
    const d = best ? score.map((x, k) => x - best.score[k]).find(x => Math.abs(x) > 1e-9) ?? 0 : -1;
    if (d < 0) best = { score, chosen, names, time, runs };
  })(0, []);
  return best && slots.map((s, i) => { const { n, gap } = best.chosen[i], k = best.names.indexOf(n); return { round: s.round, court: s.court, cover: n, mate: s.mate, against: s.other, gap: +gap.toFixed(2), games: best.time[k], inARow: best.runs[k], options: s.free.map(x => x.n + ' ' + x.gap.toFixed(1)) }; });
}
// Different ways to cover, fairest first: the organiser's rule, then each shorter limit on rounds in a row that is possible.
function options(event, ratings, out) {
  const list = [{ name: 'Fairest matches (recommended)', plan: suggest(event, ratings, out) }];
  for (let most = Math.max(...list[0].plan.map(x => x.inARow)) - 1; most > 0; most--) {
    const plan = suggest(event, ratings, out, { most }); if (!plan) break;
    list.push({ name: `No more than ${most} rounds in a row`, plan });
  }
  return list;
}
module.exports = { suggest, options };
if (require.main === module) {
  const [, , file, out] = process.argv, fs = require('fs'), ev = JSON.parse(fs.readFileSync(require('path').join(__dirname, 'event.json')));
  ev.changes = ev.changes.filter(c => c.out !== out);
  for (const o of options(ev, JSON.parse(fs.readFileSync(file)), out)) { console.log('\n' + o.name); console.table(o.plan.map(({ options, ...x }) => ({ ...x, against: x.against.join(' and ') }))); }
}
