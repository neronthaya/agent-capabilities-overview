// Run with: node padel/table/test.js
const assert = require('assert'), { standings, MATCHES, MAIN, BEGINNERS, key } = require('./build.js');
assert.equal(MATCHES.length, 27);
const n = {}; for (const m of MATCHES) for (const p of [...m[2], ...m[3]]) n[p] = (n[p] || 0) + 1;
MAIN.forEach(p => assert.equal(n[p], 5, p)); BEGINNERS.forEach(p => assert.equal(n[p], 3, p)); assert.equal(Object.keys(n).length, 24);
for (let t = 0; t < 300; t++) {
  const s = {}; for (const m of MATCHES) if (Math.random() < .8) { const a = Math.floor(Math.random() * 8); s[key(m)] = { a, b: 7 - a }; }
  // Worked out a second way: the sheet's own ranking key.
  const all = [...MAIN, ...BEGINNERS], pf = {}, df = {}; all.forEach(p => { pf[p] = 0; df[p] = 0; });
  const each = f => MATCHES.forEach(m => { const x = s[key(m)]; if (x) { f(m[2], m[3], x.a, x.b); f(m[3], m[2], x.b, x.a); } });
  each((u, v, a, b) => u.forEach(p => { pf[p] += a; df[p] += a - b; }));
  const k = p => { let h = 0; each((u, v, a, b) => { if (u.includes(p)) v.forEach(o => { if (pf[o] === pf[p] && df[o] === df[p]) h += Math.sign(a - b); }); }); return pf[p] * 1e8 + df[p] * 1e4 + h * 100 - all.indexOf(p) - 1; };
  const r = standings(s); for (const [g, l] of [[r.main, MAIN], [r.beginners, BEGINNERS]]) assert.deepEqual(g.map(x => x.n), [...l].sort((x, y) => k(y) - k(x)));
}
console.log('All checks passed');
