// Run with: node padel/cards/test.js
const assert = require('assert'), { apply } = require('./build.js'), ev = require('./event.json');
const base = { ...ev, changes: [] }, go = (...changes) => apply({ ...base, changes }), on = (e, n) => e.matches.filter(m => [...m[2], ...m[3]].includes(n)).map(m => m[0]);
const plain = apply(base); assert.equal(plain.players.length, 24); assert.deepEqual(plain.gone, {});
// Straight swap: same rounds, old name gone, nobody else moved.
let e = go({ out: 'Harshini', in: 'Arthie' });
assert.deepEqual(on(e, 'Arthie'), on(plain, 'Harshini')); assert.deepEqual(e.gone, { Harshini: ['Arthie'] }); assert(e.intro.players.includes('Arthie'));
for (const p of plain.players) if (p !== 'Harshini') assert.deepEqual(on(e, p), on(plain, p));
// Leaving part way, and different stand-ins per round.
e = go({ out: 'Luky', in: 'Asha', from: 6 }); assert.deepEqual(on(e, 'Luky'), [4]); assert.deepEqual(on(e, 'Asha'), [6, 8]); assert.deepEqual(e.gone, {});
e = go({ out: 'Venoth', in: 'Uday', rounds: [6] }, { out: 'Venoth', in: 'Saagar', rounds: [4] }, { out: 'Venoth', in: 'Jay Jay', rounds: [8] });
assert.deepEqual(e.gone, { Venoth: ['Uday', 'Saagar', 'Jay Jay'] }); assert.equal(on(e, 'Uday').length, on(plain, 'Uday').length + 1);
// A stand-in replaced in turn, and a player who turns up after all.
e = go({ out: 'Harshini', in: 'Arthie' }, { out: 'Arthie', in: 'Asha' }); assert.deepEqual(e.matches.flatMap(m => m[4])[0], ['Harshini', 'Asha', false]);
e = go({ out: 'Harshini', in: 'Arthie' }, { out: 'Arthie', in: 'Harshini' }); assert.deepEqual(e.matches, plain.matches); assert.deepEqual(e.gone, {});
// Mistakes stop the build.
assert.throws(() => go({ out: 'Jay Jay', in: 'Uday' }), /two places/); assert.throws(() => go({ out: 'Nobody', in: 'Uday' }), /no matches/);
// Someone covered round by round is also taken off the intro list.
assert(!go({ out: 'Venoth', in: 'Nitharsan', rounds: [4] }, { out: 'Venoth', in: 'Praveen', rounds: [6] }, { out: 'Venoth', in: 'Kapilan', rounds: [8] }).intro.players.includes('Venoth'));
// A player already in the draw is covering; a newcomer is not.
e = go({ out: 'Venoth', in: 'Uday', rounds: [6] }, { out: 'Harshini', in: 'Arthie' });
assert.deepEqual(e.matches.flatMap(m => m[4]).map(s => s[1] + s[2]).sort(), ['Arthiefalse', 'Arthiefalse', 'Arthiefalse', 'Udaytrue']);
// Cover: free that round, close to the fairest option, and the extra games are shared out. Made-up ratings.
const { suggest, options } = require('./cover.js'), ratings = Object.fromEntries(plain.players.map((p, i) => [p, 1 + (i * 7 % 24) / 8]));
for (const out of plain.players) {
  const got = suggest(base, ratings, out); assert.deepEqual(got.map(x => x.round), on(plain, out));
  for (const x of got) { assert(!on(plain, x.cover).includes(x.round) && x.cover !== out); assert(x.gap <= +x.options[0].split(' ').at(-1) + .56); }
  go(...got.map(x => ({ out, in: x.cover, rounds: [x.round] })));
}
for (const o of options(base, ratings, 'Venoth')) { const cap = +(o.name.match(/\d+/) || [99])[0]; assert(o.plan.every(x => x.inARow <= cap)); go(...o.plan.map(x => ({ out: 'Venoth', in: x.cover, rounds: [x.round] }))); }
console.log('All checks passed');
