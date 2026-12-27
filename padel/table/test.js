// Run with: node padel/table/test.js
const assert = require('assert'), { standings, winner, MATCHES, MAIN, RALLY, ABSENT, PLACED, key } = require('./build.js');
assert.equal(MATCHES.length, 27);
const n = {}; for (const m of MATCHES) for (const p of [...m[2], ...m[3]]) n[p] = (n[p] || 0) + 1;
MAIN.forEach(p => assert.equal(n[p], 5, p)); RALLY.forEach(p => assert.equal(n[p], 3, p)); assert.equal(Object.keys(n).length, 24);
for (let t = 0; t < 300; t++) {
  const s = {}; for (const m of MATCHES) if (Math.random() < .8) { const a = Math.floor(Math.random() * 8); s[key(m)] = { a, b: 7 - a }; }
  // Worked out a second way: the sheet's own ranking key.
  const all = [...MAIN, ...RALLY], pf = {}, df = {}; all.forEach(p => { pf[p] = 0; df[p] = 0; });
  const each = f => MATCHES.forEach(m => { const x = s[key(m)]; if (x) { f(m[2], m[3], x.a, x.b); f(m[3], m[2], x.b, x.a); } });
  each((u, v, a, b) => u.forEach(p => { pf[p] += a; df[p] += a - b; }));
  const k = p => { let h = 0; each((u, v, a, b) => { if (u.includes(p)) v.forEach(o => { if (!ABSENT.includes(o) && pf[o] === pf[p] && df[o] === df[p]) h += Math.sign(a - b); }); }); return pf[p] * 1e8 + df[p] * 1e4 + h * 100 - all.indexOf(p) - 1; };
  const r = standings(s); for (const [g, l] of [[r.main, MAIN], [r.rally, RALLY]]) {
    for (const p in PLACED) if (l.includes(p)) assert.equal(g[PLACED[p] - 1].n, p);
    const free = p => !ABSENT.includes(p) && !PLACED[p]; assert.deepEqual(g.map(x => x.n).filter(free), l.filter(free).sort((x, y) => k(y) - k(x)));
  }
}
// Winners: in order, and exact ties share a place, even when the tie runs past the last prize.
const row = (n, pf, pa, h) => ({ n, pf, pa, h, p: 5, w: 3 }), say = (rows, prizes) => Array.from({ length: prizes }, (_, i) => { const w = winner(rows, i, prizes); return w.label + ' ' + w.names.join('+'); });
assert.deepEqual(say([row('A', 60, 50, 0), row('B', 58, 50, 1), row('C', 58, 50, -1), row('D', 40, 60, 0)], 3), ['1st A', '2nd B', '3rd C']);
assert.deepEqual(say([row('A', 60, 50, 0), row('B', 60, 50, 0), row('C', 50, 50, 0), row('D', 50, 50, 0)], 3), ['Joint 1st A', 'Joint 1st B', 'Joint 3rd C+D']);
console.log('All checks passed');
