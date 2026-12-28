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
// A newcomer keeps the points of the place they took, but only covers for anyone else.
e = go({ out: 'Arravin', in: 'Nirushan' }, { out: 'Venoth', in: 'Nirushan', rounds: [8] });
assert.deepEqual(e.matches.filter(m => m[4].length).map(m => m[0] + ':' + m[4][0][2]), ['1:false', '2:false', '3:false', '5:false', '6:false', '7:false', '8:true']);
e = go({ out: 'Harshini', in: 'Arthie' }, { out: 'Arthie', in: 'Asha' }); assert(e.matches.flatMap(m => m[4]).every(s => !s[2]));
// Cover: free that round and a suitable level unless nobody is. Made-up ratings.
const { suggest, options } = require('./cover.js'), ratings = Object.fromEntries(plain.players.map((p, i) => [p, 1 + (i * 7 % 24) / 8]));
for (const out of plain.players) {
  const got = suggest(base, ratings, out); assert.deepEqual(got.map(x => x.round), on(plain, out));
  for (const x of got) { assert(!on(plain, x.cover).includes(x.round) && x.cover !== out); assert(x.uneven || x.gap <= 1.5); }
  go(...got.map(x => ({ out, in: x.cover, rounds: [x.round] })));
}
for (const o of options(base, ratings, 'Venoth')) { const cap = +(o.name.match(/\d+/) || [99])[0]; assert(o.plan.every(x => x.inARow <= cap)); go(...o.plan.map(x => ({ out: 'Venoth', in: x.cover, rounds: [x.round] }))); }
// Less game time goes first, but only at a suitable level.
{
  const small = { times: ['1', '2', '3', '4', '5'], warmUp: [], changes: [], matches: [
    [1, 1, ['Gone', 'A'], ['B', 'C']], [2, 1, ['D', 'E'], ['A', 'B']], [3, 1, ['D', 'E'], ['C', 'B']], [4, 1, ['D', 'E'], ['F', 'A']]] };
  const r = { Gone: 2, A: 2, B: 2, C: 2, D: 2, E: 2 };
  assert.equal(suggest(small, { ...r, F: 1.2 }, 'Gone')[0].cover, 'F'); // two rounds less than D and E, and close enough
  assert.notEqual(suggest(small, { ...r, F: .5 }, 'Gone')[0].cover, 'F'); // too far below the match
  const x = suggest(small, { ...r, D: 4, E: 4, F: .9 }, 'Gone')[0]; assert(x.uneven && x.cover !== 'F'); // still not the beginner when nobody fits
}
// Warm-up matches are not game time; the intro session is. Everyone starts level on this event.
for (const out of plain.players) for (const x of suggest(base, ratings, out)) assert.equal(x.before, 75);
console.log('All checks passed');
