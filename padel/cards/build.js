// Run with: node padel/cards/build.js <codes.json> [event.json]
// Applies the event's changes and writes index.html, with each card locked by that player's 3-digit code. New names get a
// code, old ones keep theirs. codes.html, the organiser's list, is written beside the codes file, which must stay out of this repository.
// A change is {"out": "Name", "in": "Name"}. Add "from": 4 to start at round 4, or "rounds": [4, 6] for single rounds.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), at = f => path.join(__dirname, f), read = f => fs.readFileSync(at(f));
const uniq = l => [...new Set(l)];

function apply(event) {
  const e = structuredClone(event), last = e.times.length - 1, onCourt = m => [...m[2], ...m[3]];
  const planned = uniq([...e.matches.flatMap(onCourt), ...(e.intro?.players || [])]), took = {}, place = {}; // place: whose spot a newcomer took over
  for (const m of e.matches) m[4] = [];
  for (const c of e.changes) {
    if (!c.out || !c.in) throw Error('A change needs "out" and "in"');
    const hit = r => c.rounds ? c.rounds.includes(r) : r >= (c.from || 1);
    const swap = n => n === c.out ? c.in : n;
    let found = 0;
    for (const m of e.matches) if (hit(m[0]) && onCourt(m).includes(c.out)) {
      found++; m[2] = m[2].map(swap); m[3] = m[3].map(swap);
      // If a stand-in is replaced in turn, keep the name that was first on the card.
      const before = m[4].find(s => s[1] === c.out); before ? before[1] = c.in : m[4].push([c.out, c.in]);
      m[4] = m[4].filter(s => s[0] !== s[1]);
    }
    if (!found) throw Error(`${c.out} has no matches to hand over`);
    (took[c.out] ??= []).push(c.in);
    if (!planned.includes(c.in)) place[c.in] ??= place[c.out] ?? c.out;
    if (e.intro && e.intro.rounds.every(hit)) e.intro.players = uniq(e.intro.players.map(swap));
    if (e.warmUpSwap && hit(1) && e.warmUpSwap.courts[c.out]) { const k = e.warmUpSwap.courts[c.out]; delete e.warmUpSwap.courts[c.out]; if (!e.matches.some(m => m[0] === 1 && onCourt(m).includes(c.in))) e.warmUpSwap.courts[c.in] = k; }
  }
  // Covering a whole warm-up match replaces that player's warm-up swap.
  if (e.warmUpSwap) for (const m of e.matches) if (m[0] === 1) for (const n of onCourt(m)) if (m[4].some(x => x[1] === n)) delete e.warmUpSwap.courts[n];
  for (let r = 1; r <= last; r++) {
    const ms = e.matches.filter(m => m[0] === r), intro = e.intro?.rounds.includes(r);
    // Everyone with somewhere to be this round: matches, the intro session and warm-up swaps. Capitals and spaces are ignored.
    const names = [...ms.flatMap(onCourt), ...(intro ? e.intro.players : []), ...(r === 1 ? Object.keys(e.warmUpSwap?.courts || {}) : [])].map(n => n.trim().toLowerCase());
    const courts = [...ms.map(m => m[1]), ...(intro ? [e.intro.court] : [])];
    const twice = names.find((n, i) => names.indexOf(n) !== i); if (twice) throw Error(`${twice} is in two places in round ${r}, so nothing was changed`);
    if (uniq(courts).length !== courts.length) throw Error(`Two matches share a court in round ${r}`);
  }
  if (e.matches.some(m => m[2].length !== 2 || m[3].length !== 2 || m[0] < 1 || m[0] > last)) throw Error('A match needs two pairs and a real round');
  const playing = uniq(e.matches.flatMap(onCourt));
  e.players = playing.sort((a, b) => a.localeCompare(b));
  e.gone = Object.fromEntries(planned.filter(n => !playing.includes(n)).map(n => [n, uniq(took[n] || [])]));
  if (e.intro) e.intro.players = e.intro.players.filter(n => !e.gone[n]);
  // Someone already in the draw is only covering, so those points are not theirs. A newcomer takes over one
  // player's place and its points; any match they play for someone else is cover too.
  for (const m of e.matches) m[4] = m[4].map(([out, inn]) => [out, inn, planned.includes(inn) || place[inn] !== out]);
  delete e.changes; return e;
}

const TYPES = { svg: 'image/svg+xml', png: 'image/png' }, uri = f => `data:${TYPES[f.split('.').pop()]};base64,` + read('../table/' + f).toString('base64');
const SPONSORS = [['ViboraVault', 'viboravault', 'png'], ['Tenzing', 'tenzing', 'svg'], ['Moonshot Padel', 'moonshot', 'png'], ['Casuarina Tree', 'casuarina', 'png']];
// Everything one player may see: their own matches, and nothing about anyone else's.
function cardFor(e, n) {
  const swap = e.warmUpSwap?.courts[n];
  return {
    matches: e.matches.filter(m => [...m[2], ...m[3]].includes(n) || (swap && m[0] === 1 && m[1] === swap)).map(m => [m[0], m[1], m[2], m[3], m[4].filter(x => x[1] === n)]),
    intro: e.intro?.players.includes(n) ? { ...e.intro, players: [n] } : null,
    warmUpSwap: swap ? { ...e.warmUpSwap, courts: { [n]: swap } } : null,
    token: e.token && !e.gone[n] ? e.token : null, // a treat for people who are playing
    gone: e.gone[n] ? { [n]: e.gone[n] } : {},
  };
}
// Each card is encrypted with its player's own code, so the page does not hold readable fixtures. The slow key step makes
// guessing tedious, but three digits only keep out casual looks: never put anything truly secret on a card.
const SLOW = 1000000;
function lock(cards, codes, slow) {
  const json = Object.entries(cards).map(([n, c]) => [n, Buffer.from(JSON.stringify(c))]), size = Math.max(...json.map(x => x[1].length));
  return Object.fromEntries(json.map(([n, body]) => {
    if (!/^\d{3}$/.test(codes[n])) throw Error(n + ' has no 3-digit code');
    const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', crypto.pbkdf2Sync(codes[n], salt, slow, 32, 'sha256'), iv);
    // Padded to one size, so its length does not hint at how many matches are inside.
    const text = Buffer.concat([c.update(Buffer.concat([body, Buffer.alloc(size - body.length, ' ')])), c.final(), c.getAuthTag()]);
    return [n, Buffer.concat([salt, iv, text]).toString('base64')];
  }));
}
// Keeps every code already given out and adds a different one for each new name.
function addCodes(codes, names) {
  const out = { ...codes }, used = new Set(Object.values(out));
  for (const n of names) if (!out[n]) { let c; do c = String(crypto.randomInt(100, 1000)); while (used.has(c)); used.add(c); out[n] = c; }
  return out;
}
const everyone = e => [...e.players, ...Object.keys(e.gone)];
function page(event, codes, { now = new Date(), slow = SLOW } = {}) {
  const e = apply(event), { matches, intro, warmUpSwap, gone, token, players, ...open } = e;
  const data = { ...open, players, slow, cards: lock(Object.fromEntries(everyone(e).map(n => [n, cardFor(e, n)])), codes, slow), updated: now.toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).replace(' at ', ', ') };
  const put = { LOGO: uri('logo.png'), TREAT: uri('../cards/copper-ceylon.png'), SPONSORS: SPONSORS.map(([n, f, x]) => `<li><img class="lt" src="${uri(`sponsors/${f}-light.${x}`)}" alt="${n}"><img class="dk" src="${uri(`sponsors/${f}-dark.${x}`)}" alt="${n}"></li>`).join(''), DATA: JSON.stringify(data).replace(/</g, '\\u003c'), CODE: read('page.js').toString() };
  return read('page.html').toString().replace(/\{\{(\w+)\}\}/g, (_, k) => put[k]);
}
// The organiser's private list, for check-in.
function codesPage(event, codes) {
  const e = apply(event), row = n => `<li><span>${n}</span><b>${codes[n]}</b></li>`, away = Object.keys(e.gone);
  return read('codes.html').toString().replace(/\{\{(\w+)\}\}/g, (_, k) => ({ LOGO: uri('logo.png'), EVENT: e.name + (e.trial ? ', trial run' : ''), PLAYING: e.players.map(row).join(''), AWAY: away.length ? `<h2>Not playing</h2><p>These cards only say that the player is down as not playing.</p><ul>${away.map(row).join('')}</ul>` : '' })[k]);
}
module.exports = { apply, page, codesPage, addCodes, cardFor };
if (require.main === module) {
  const [, , file, eventFile = at('event.json')] = process.argv;
  if (!file) throw Error('Give the path of the codes file');
  if (!path.relative(path.join(__dirname, '../..'), path.resolve(file)).startsWith('..')) throw Error('Keep the codes file outside this public repository');
  const event = JSON.parse(fs.readFileSync(eventFile)), e = apply(event), codes = addCodes(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {}, everyone(e));
  fs.writeFileSync(file, JSON.stringify(codes, null, 1)); fs.writeFileSync(at('index.html'), page(event, codes));
  fs.writeFileSync(path.join(path.dirname(path.resolve(file)), 'codes.html'), codesPage(event, codes));
  console.log(e.players.length + ' players, ' + e.matches.length + ' matches, ' + event.changes.length + ' changes');
}
