// Run with: node padel/engine.test.js
const assert = require('assert'), E = require('./engine.js'), Q = require('./quiz.js');
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.2832 * rnd());
function run(n, courts, rounds, mix) {
  const truth = {}, s = { courts, mix, players: {}, rounds: [] };
  for (let i = 0; i < n; i++) { const id = 'p' + i; truth[id] = .5 + 4.5 * i / (n - 1); s.players[id] = { start: Math.max(0, truth[id] + gauss() * .7), m0: 0, here: true }; }
  const err = R => Object.keys(truth).reduce((t, i) => t + Math.abs(R[i] - truth[i]), 0) / n;
  const e0 = err(E.replay(s).R); let gap = 0, worst = 0, k = 0, runs2 = 0, ms = 0;
  for (let r = 0; r < rounds; r++) {
    const R = E.replay(s).R, t0 = Date.now(), rd = E.makeRound(s, s.rounds, rnd); ms = Math.max(ms, Date.now() - t0);
    const all = [...rd.matches.flatMap(m => [...m.a, ...m.b]), ...rd.rest];
    assert.equal(new Set(all).size, n); assert.equal(all.length, n);
    if (r && rd.rest.some(x => s.rounds[r - 1].rest.includes(x))) runs2++;
    for (const m of rd.matches) {
      const g = Math.abs(R[m.a[0]] + R[m.a[1]] - R[m.b[0]] - R[m.b[1]]) / 2; gap += g; worst = Math.max(worst, g); k++;
      const p = E.expected((truth[m.a[0]] + truth[m.a[1]]) / 2, (truth[m.b[0]] + truth[m.b[1]]) / 2);
      m.sa = 0; for (let i = 0; i < 24; i++) if (rnd() < p) m.sa++; m.sb = 24 - m.sa;
    }
    s.rounds.push(rd);
    const rests = Object.values(E.replay(s).st).map(x => x.rest);
    assert(Math.max(...rests) - Math.min(...rests) <= 1, 'someone rested twice before everyone rested once');
  }
  const h = E.history(s.rounds);
  console.log(`${n} players, ${courts} courts, ${rounds} rounds, ${mix}: team gap avg ${(gap / k).toFixed(2)} max ${worst.toFixed(2)}; repeat partners ${Object.values(h.mate).filter(x => x > 1).length}; met as opponents 3+ times ${Object.values(h.opp).filter(x => x > 2).length}; back-to-back rests ${runs2}; rating error ${e0.toFixed(2)} to ${err(E.replay(s).R).toFixed(2)}; slowest ${ms}ms`);
  return { s, runs2, rep: Object.values(h.mate).filter(x => x > 1).length };
}
for (const [n, c, r] of [[24, 4, 8], [22, 4, 8], [18, 4, 8], [17, 3, 8], [12, 3, 8], [9, 2, 8], [32, 4, 6], [8, 2, 7]]) for (const mix of ['mixed', 'similar']) {
  const x = run(n, c, r, mix); if (n - Math.min(c, n >> 2) * 4 <= n / 2) assert.equal(x.runs2, 0, 'back-to-back rest');
}
// Zero-sum when nobody is capped and everyone is equally established.
const z = { courts: 1, players: Object.fromEntries('abcd'.split('').map(i => [i, { start: 3, m0: 9, here: true }])), rounds: [{ matches: [{ court: 1, a: ['a', 'b'], b: ['c', 'd'], sa: 16, sb: 8 }], rest: [] }] };
const zr = E.replay(z).R; assert(Math.abs(zr.a + zr.b + zr.c + zr.d - 12) < 1e-9); assert(zr.a > 3 && zr.c < 3);
assert.equal(E.makeRound({ ...z, players: { a: z.players.a } , rounds: [] }), null);
// Codes survive accents, chat text around them, and rubbish.
const p = { name: 'Zoë O’Neil', email: 'z@example.com', answers: [2, 1, 1, 2, 2, 1, 0, 1], diet: 'Nut allergy, “halal”' };
assert.deepEqual(Q.readCodes(Q.packCode(p) + 'Hi, ' + Q.packCode(p)), [p, p]);
assert.deepEqual(Q.readCodes('[10:02] Zoë: hi\n' + Q.packCode(p) + '\nthanks PADEL2.xx ' + Q.packCode(p).replace('PADEL2', 'PADEL1')), [p, null, null]);
// Ratings: a better answer never lowers the rating, and the last three questions do not change it.
const each = (f, a = []) => { if (a.length === 5) return f([...a, 0, 0, 0]); Q.QUIZ[a.length].o.forEach((_, i) => each(f, [...a, i])); };
let lo = 9, hi = 0;
each(a => { const r = Q.quizRating(a); lo = Math.min(lo, r); hi = Math.max(hi, r); assert(r >= 0 && r <= 7); Q.level(r); Q.checks(a);
  assert.equal(r, Q.quizRating([...a.slice(0, 5), 3, 1, 1]));
  for (const i of [1, 2, 3, 4]) if (Q.QUIZ[i].o[a[i] + 1]) { const b = [...a]; b[i]++; if (i !== 2 || a[2] !== 2) assert(Q.quizRating(b) >= r, a + ' ' + b); } });
console.log('starting ratings run from ' + lo + ' to ' + hi);
for (let l = 0; l < 6; l++) console.log(Q.QUIZ[2].o[l][0], Q.quizRating([[0, 1, 2, 2, 3, 4][l], [0, 1, 1, 2, 3, 4][l], l, [0, 1, 2, 3, 4, 4][l], 1, 2, 1, 1]), Q.level(Q.quizRating([[0, 1, 2, 2, 3, 4][l], [0, 1, 1, 2, 3, 4][l], l, [0, 1, 2, 3, 4, 4][l], 1, 2, 1, 1])));
assert.equal(Q.checks([3, 2, 4, 1, 0, 2, 1, 1]).length, 1); assert.equal(Q.checks([3, 2, 3, 3, 0, 2, 1, 1]).length, 0); assert.equal(Q.checks([0, 0, 0, 0, 0, 0, 1, 1]).length, 1);
const saved = [{ name: 'Asha P', email: '' }, { name: 'Ravi', email: '' }, { name: 'Sam Lee', email: 's@x.y' }, { name: 'Tom Ash', email: '' }], who = (name, email = 'n@x.y') => Q.samePlayer(saved, { name, email })?.name;
assert.deepEqual([who('asha  patel'), who('Ravi Kumar'), who('Samuel', 'S@x.y'), who('Tom Birch'), who('Sam L'), who('New Person')], ['Asha P', 'Ravi', 'Sam Lee', undefined, undefined, undefined]);
console.log('All checks passed');
