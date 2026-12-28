// Run with: node padel/cards/build.js   Reads event.json, applies its changes and writes index.html.
// A change is {"out": "Name", "in": "Name"}. Add "from": 4 to start at round 4, or "rounds": [4, 6] for single rounds.
const fs = require('fs'), path = require('path'), at = f => path.join(__dirname, f), read = f => fs.readFileSync(at(f));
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
function page(event, now = new Date()) {
  const data = { ...apply(event), updated: now.toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).replace(' at ', ', ') };
  const put = { LOGO: uri('logo.png'), SPONSORS: SPONSORS.map(([n, f, x]) => `<li><img class="lt" src="${uri(`sponsors/${f}-light.${x}`)}" alt="${n}"><img class="dk" src="${uri(`sponsors/${f}-dark.${x}`)}" alt="${n}"></li>`).join(''), DATA: JSON.stringify(data).replace(/</g, '\\u003c'), CODE: read('page.js').toString() };
  return read('page.html').toString().replace(/\{\{(\w+)\}\}/g, (_, k) => put[k]);
}
module.exports = { apply, page };
if (require.main === module) { const e = JSON.parse(read('event.json')); fs.writeFileSync(at('index.html'), page(e)); console.log(apply(e).players.length + ' players, ' + e.matches.length + ' matches, ' + e.changes.length + ' changes'); }
