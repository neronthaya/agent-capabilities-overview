// Run with: node padel-life/table/test.js
const assert = require('assert'), { standings, MATCHES, PLAYERS, key, all } = require('./build.js');
assert.equal(all.length, 24); assert.equal(MATCHES.length, 21); assert.equal(PLAYERS.length, 12);
const pairs = {}, opp = {}, id = (a, b) => [a, b].sort().join('+');
for (let r = 1; r <= 8; r++) {
  const ms = all.filter(m => m[0] === r);
  assert.deepEqual(ms.map(m => m[1]), [1, 2, 3]);
  assert.deepEqual(ms.flatMap(m => [...m[2], ...m[3]]).sort(), [...PLAYERS].sort(), 'everyone plays once in round ' + r);
}
for (const m of all) { for (const t of [m[2], m[3]]) pairs[id(...t)] = (pairs[id(...t)] || 0) + 1; for (const a of m[2]) for (const b of m[3]) opp[id(a, b)] = (opp[id(a, b)] || 0) + 1; }
assert.equal(Object.keys(pairs).length, 48, 'no partners repeat'); assert(Math.max(...Object.values(opp)) <= 3);
for (let t = 0; t < 300; t++) {
  const s = {}; for (const m of MATCHES) if (Math.random() < .8) { const a = Math.floor(Math.random() * 8); s[key(m)] = { a, b: 7 - a }; }
  const pf = {}, df = {}; PLAYERS.forEach(p => { pf[p] = 0; df[p] = 0; });
  const each = f => MATCHES.forEach(m => { const x = s[key(m)]; if (x) { f(m[2], m[3], x.a, x.b); f(m[3], m[2], x.b, x.a); } });
  each((u, v, a, b) => u.forEach(p => { pf[p] += a; df[p] += a - b; }));
  const k = p => { let h = 0; each((u, v, a, b) => { if (u.includes(p)) v.forEach(o => { if (pf[o] === pf[p] && df[o] === df[p]) h += Math.sign(a - b); }); }); return pf[p] * 1e8 + df[p] * 1e4 + h * 100 - PLAYERS.indexOf(p) - 1; };
  assert.deepEqual(standings(s).map(x => x.n), [...PLAYERS].sort((x, y) => k(y) - k(x)));
}
console.log('All checks passed');
