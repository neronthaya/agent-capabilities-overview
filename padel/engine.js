// Ratings, who rests, and match-making. No page code here, so it can be tested on its own.
// social = { courts, mix, players: { id: { start, m0, here, bonus } }, rounds: [{ matches: [{ court, a, b, sa, sb }], rest: [] }] }
const pairKey = (x, y) => x < y ? x + '|' + y : y + '|' + x;
const scored = m => Number.isFinite(m.sa) && Number.isFinite(m.sb) && m.sa + m.sb > 0;
// Share of the points team A should win, given the two average ratings.
const expected = (ra, rb) => 1 / (1 + 10 ** ((rb - ra) / 3.5));

// Replays every scored match in order, so correcting an old score corrects everything after it.
function replay(s) {
  const R = {}, st = {}, deltas = [];
  for (const [id, p] of Object.entries(s.players)) { R[id] = p.start; st[id] = { p: 0, w: 0, pf: 0, pa: 0, rest: 0 }; }
  for (const rd of s.rounds) {
    const d = {};
    for (const m of rd.matches) {
      if (!scored(m)) continue;
      const avg = t => (R[t[0]] + R[t[1]]) / 2;
      const diff = m.sa / (m.sa + m.sb) - expected(avg(m.a), avg(m.b));
      for (const [t, sign, f, g] of [[m.a, 1, m.sa, m.sb], [m.b, -1, m.sb, m.sa]]) for (const id of t) {
        const x = st[id], k = s.players[id].m0 + x.p < 5 ? 1 : .5; // new players move faster
        d[id] = sign * diff * k;
        x.p++; x.pf += f; x.pa += g; if (f > g) x.w++;
      }
    }
    for (const id in d) { const n = Math.min(7, Math.max(0, R[id] + d[id])); d[id] = n - R[id]; R[id] = n; }
    for (const id of rd.rest) if (st[id]) st[id].rest++;
    deltas.push(d);
  }
  return { R, st, deltas };
}

function history(rounds) {
  const mate = {}, opp = {}, add = (o, x, y) => { const k = pairKey(x, y); o[k] = (o[k] || 0) + 1; };
  for (const { matches } of rounds) for (const { a, b } of matches) {
    add(mate, ...a); add(mate, ...b);
    for (const x of a) for (const y of b) add(opp, x, y);
  }
  return { mate, opp };
}

const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Makes the round that follows `rounds`. Returns { matches, rest }, or null with fewer than 4 players.
function makeRound(s, rounds = s.rounds, rnd = Math.random) {
  const { R, st } = replay({ ...s, rounds }), { mate, opp } = history(rounds);
  const ids = Object.keys(s.players).filter(id => s.players[id].here);
  const courts = Math.min(s.courts, Math.floor(ids.length / 4));
  if (!courts) return null;
  const nRest = ids.length - courts * 4, last = new Set(rounds.at(-1)?.rest);
  // Nobody rests again until everyone has rested; after that, not twice running if it can be avoided.
  const prio = id => (st[id].rest + (s.players[id].bonus || 0)) * 10 + (last.has(id) ? 5 : 0);
  const spreadW = s.mix === 'similar' ? 1.5 : .15;
  const cost = (g, o) => {
    const [a, b, c, d] = [g[o], g[o + 1], g[o + 2], g[o + 3]], r = [R[a], R[b], R[c], R[d]];
    const gap = Math.abs(r[0] + r[1] - r[2] - r[3]) / 2, spread = Math.max(...r) - Math.min(...r);
    const M = (x, y) => (mate[pairKey(x, y)] || 0) ** 2, O = (x, y) => (opp[pairKey(x, y)] || 0) ** 2;
    return 14 * gap * gap + 2 * gap + spreadW * spread * spread + 9 * (M(a, b) + M(c, d)) + 1.2 * (O(a, c) + O(a, d) + O(b, c) + O(b, d))
      + .5 * ((opp[pairKey(a, b)] || 0) + (opp[pairKey(c, d)] || 0) + (mate[pairKey(a, c)] || 0) + (mate[pairKey(a, d)] || 0) + (mate[pairKey(b, c)] || 0) + (mate[pairKey(b, d)] || 0));
  };
  let best = null;
  for (let t = 0; t < 40; t++) {
    const order = shuffle([...ids], rnd).sort((x, y) => prio(x) - prio(y));
    const rest = order.slice(0, nRest), g = shuffle(order.slice(nRest), rnd);
    const cs = Array.from({ length: courts }, (_, i) => cost(g, i * 4));
    for (let moved = true; moved;) {
      moved = false;
      for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
        const x = i >> 2, y = j >> 2;
        [g[i], g[j]] = [g[j], g[i]];
        const nx = cost(g, x * 4), ny = x === y ? 0 : cost(g, y * 4);
        if (nx + ny < cs[x] + (x === y ? 0 : cs[y]) - 1e-9) { cs[x] = nx; if (x !== y) cs[y] = ny; moved = true; }
        else [g[i], g[j]] = [g[j], g[i]];
      }
    }
    const total = cs.reduce((p, c) => p + c, 0);
    if (!best || total < best.total) best = { total, g: [...g], rest };
  }
  // Strongest match on court 1.
  const matches = Array.from({ length: courts }, (_, i) => best.g.slice(i * 4, i * 4 + 4))
    .sort((p, q) => q.reduce((t, x) => t + R[x], 0) - p.reduce((t, x) => t + R[x], 0))
    .map((p, i) => ({ court: i + 1, a: p.slice(0, 2), b: p.slice(2), sa: null, sb: null }));
  return { matches, rest: best.rest };
}
if (typeof module !== 'undefined') module.exports = { replay, history, makeRound, expected, scored, pairKey };
