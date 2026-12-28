// Suggests who should cover for a missing player.
// Run with: node padel/cards/cover.js <ratings.json> <Name>   Ratings are private: keep that file out of this repository.
// Prints the options with their trade-offs. The organiser picks one before anything goes in event.json.
// The recommended option follows the organiser's rule:
// 1. Suitable level: the two teams stay within GAP of each other, and the cover player is no more than LEVEL below the
//    average of the other three, so a beginner is not put in an advanced match.
// 2. Game time: if a suitable player has noticeably less game time (a full round or more), they go first.
// 3. Then the fairest match, sharing cover around, and the shortest run without a break.
// If nobody is suitable, a wider gap is accepted before a player out of their depth, and the match is marked as uneven.
const { apply } = require('./build.js');
const GAP = 1.5, LEVEL = 1, CLOSE = 0.5, ROUND = 15;
const on = m => [...m[2], ...m[3]], sum = l => l.reduce((a, b) => a + b, 0);
const longest = l => { let best = 0, k = 0; for (let r = 1; r <= Math.max(...l); r++) { k = l.includes(r) ? k + 1 : 0; best = Math.max(best, k); } return best; };

// most: the longest run of rounds without a break a cover player may end up with.
function suggest(event, ratings, out, { most = Infinity } = {}) {
  const e = apply(event), rate = n => { if (!(n in ratings)) throw Error('No rating for ' + n); return ratings[n]; };
  const people = e.players.filter(n => n !== out), rounds = Object.fromEntries(people.map(n => [n, e.matches.filter(m => on(m).includes(n)).map(m => m[0])]));
  // Game time is scored matches plus the intro session. Warm-up matches and warm-up swaps do not count.
  const scored = r => !e.warmUp.includes(r);
  const minutes = Object.fromEntries(people.map(n => [n, (rounds[n].filter(scored).length + (e.intro?.players.includes(n) ? e.intro.rounds.length : 0)) * ROUND]));
  // Rounds each player is already busy, the intro session included.
  const busy = Object.fromEntries(people.map(n => [n, [...rounds[n], ...(e.intro?.players.includes(n) ? e.intro.rounds : [])]]));
  const choose = free => {
    let ok = free.filter(x => x.gap <= GAP + 1e-9 && x.below <= LEVEL + 1e-9); const uneven = !ok.length;
    if (uneven) {
      // Accept a wider gap before putting someone out of their depth; if everyone would be, take those nearest the level.
      const lowest = Math.max(LEVEL, Math.min(...free.map(x => x.below))) + 1e-9, able = free.filter(x => x.below <= lowest); // free is sorted by gap
      ok = able.filter(x => x.gap <= able[0].gap + CLOSE);
    }
    const least = Math.min(...ok.map(x => minutes[x.n])); ok = ok.filter(x => minutes[x.n] < least + ROUND);
    const best = Math.min(...ok.map(x => x.gap)); return { options: ok.filter(x => x.gap <= best + CLOSE + 1e-9), uneven };
  };
  const slots = e.matches.filter(m => on(m).includes(out)).map(m => {
    const mine = m[2].includes(out) ? m[2] : m[3], other = mine === m[2] ? m[3] : m[2], mate = mine.find(n => n !== out);
    const free = people.filter(n => !busy[n].includes(m[0]) && longest([...busy[n], m[0]]) <= most).map(n => ({ n, gap: Math.abs(rate(n) + rate(mate) - sum(other.map(rate))), below: sum([mate, ...other].map(rate)) / 3 - rate(n) })).sort((a, b) => a.gap - b.gap);
    if (!free.length) return null;
    return { round: m[0], court: m[1], mate, other, ...choose(free), free };
  });
  if (slots.includes(null)) return null;
  let best = null;
  (function pick(i, chosen) {
    if (i < slots.length) return slots[i].options.forEach(o => pick(i + 1, [...chosen, o]));
    const add = {}; chosen.forEach((o, k) => (add[o.n] ??= []).push(slots[k].round));
    const names = Object.keys(add), time = names.map(n => minutes[n] + add[n].filter(scored).length * ROUND), runs = names.map(n => longest([...busy[n], ...add[n]]));
    if (Math.max(...runs) > most) return;
    const score = [sum(names.map(n => add[n].length ** 2)), Math.max(...time), sum(time.map(t => t * t)) / names.length, Math.max(...runs), sum(runs), sum(chosen.map(o => o.gap))];
    const d = best ? score.map((x, k) => x - best.score[k]).find(x => Math.abs(x) > 1e-9) ?? 0 : -1;
    if (d < 0) best = { score, chosen, names, time, runs };
  })(0, []);
  return best && slots.map((s, i) => { const { n, gap } = best.chosen[i], k = best.names.indexOf(n); return { round: s.round, court: s.court, cover: n, mate: s.mate, against: s.other, gap: +gap.toFixed(2), minutes: best.time[k], before: minutes[n], uneven: s.uneven, inARow: best.runs[k], options: s.free.map(x => x.n + ' ' + x.gap.toFixed(1)) }; });
}
// Different ways to cover: the organiser's rule, then each shorter limit on rounds in a row that is possible.
function options(event, ratings, out) {
  const list = [{ name: 'Recommended', plan: suggest(event, ratings, out) }];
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
