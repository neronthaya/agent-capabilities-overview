// First names, in the order used to split exact ties (the ranking on the Players tab).
const MAIN = ['Uday', 'Saagar', 'Jay Jay', 'Keeran', 'Nitharsan', 'Praveen', 'Dirosan', 'Shiyan', 'Anojan', 'Kapilan', 'Ajeg', 'Cynthujan', 'Shovethan', 'Juvan', 'Arravin', 'Safia', 'Hanu', 'Kathirraj'];
const RALLY = ['Venoth', 'Monisha', 'Harshini', 'Jessica', 'Thushya', 'Luky'];
const TIMES = { 2: '11:15', 3: '11:30', 4: '11:45', 5: '12:00', 6: '12:15', 7: '12:30', 8: '12:45' };
// Scored matches: [round, court, team A, team B]. Round 1 is a warm up, so it is not here.
const MATCHES = /*MATCHES*/;
// Sponsors shown under the Rally leaderboard: name, logo for the light page, logo for dark mode.
const SPONSORS = /*SPONSORS*/;
const key = m => 'r' + m[0] + 'c' + m[1];
const isScore = s => !!s && [s.a, s.b].every(n => Number.isInteger(n) && n >= 0 && n <= 99);

// Same rules as the sheet: points scored, then points difference, then head-to-head against those level with you.
function standings(scores) {
  const all = [...MAIN, ...RALLY], st = Object.fromEntries(all.map((n, i) => [n, { n, i, p: 0, w: 0, pf: 0, pa: 0, h: 0 }]));
  const played = MATCHES.filter(m => isScore(scores[key(m)]));
  const sides = m => { const s = scores[key(m)]; return [[m[2], m[3], s.a, s.b], [m[3], m[2], s.b, s.a]]; };
  for (const m of played) for (const [us, , f, g] of sides(m)) for (const n of us) { const x = st[n]; x.p++; x.pf += f; x.pa += g; if (f > g) x.w++; }
  for (const m of played) for (const [us, them, f, g] of sides(m)) for (const n of us) for (const o of them)
    if (st[n].pf === st[o].pf && st[n].pa === st[o].pa) st[n].h += Math.sign(f - g);
  const rank = g => g.map(n => st[n]).sort((x, y) => y.pf - x.pf || (y.pf - y.pa) - (x.pf - x.pa) || y.h - x.h || x.i - y.i);
  return { main: rank(MAIN), rally: rank(RALLY), played: played.length };
}

// The whole page. build.js writes this to index.html.
const pageHtml = (css, js, logo) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>SAPS Social tables</title>
<meta name="claude:search" content="Live leaderboards for the SAPS padel social on Sunday 27 December, laid out to fill a TV or tablet screen: the Americano leaderboard, the Rally leaderboard and the latest results. Helpers enter scores for each round on a second page and the leaderboards update by themselves. An Americano scoreboard in deep green, gold and cream.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&family=Barlow+Semi+Condensed:wght@600;700&display=swap">
<style>${css}</style></head><body>
<header class="band"><div class="brand"><img src="${logo}" alt="South Asian Padel Society logo"><h1>SAPS Social</h1></div><nav id="nav"></nav></header>
<main class="band" id="root"><p>Loading the scores</p></main>
<script>${js}<\/script></body></html>`;

function start() {
  const $ = i => document.getElementById(i);
  const clean = o => Object.fromEntries(MATCHES.map(key).filter(k => isScore(o[k])).map(k => [k, { a: o[k].a, b: o[k].b }]));
  let scores = {}, db = null, editor = null, loaded = false, busy = false, problem = '', shown = '', missed = null;
  // Typed but unsaved scores, kept if the page reloads.
  let keep = { drafts: {}, msg: '' };
  try { Object.assign(keep, JSON.parse(sessionStorage.getItem('saps-scores') || '{}')); } catch {}
  const stash = () => { try { sessionStorage.setItem('saps-scores', JSON.stringify(keep)); } catch {} };
  const team = t => t.join(' and '), rounds = Object.keys(TIMES).map(Number);

  const table = (title, rows, prizes) => `<h2>${title}</h2><table><thead><tr><th>#</th><th>Player</th><th>Played</th><th>Won</th><th>Points</th><th>Diff</th></tr></thead><tbody>${rows.map((x, i) => `<tr class="${x.p && i < prizes ? 'top p' + (i + 1) : ''}"><td>${x.p ? i + 1 : '-'}</td><td>${x.n}</td><td>${x.p}</td><td>${x.w}</td><td>${x.pf}</td><td>${x.pf > x.pa ? '+' : x.pf < x.pa ? '−' : ''}${Math.abs(x.pf - x.pa)}</td></tr>`).join('')}</tbody></table>`;
  const warn = () => problem ? `<p class="msg bad" role="alert">${problem}</p>` : '';
  function tablesView() {
    if (!loaded) return warn() || '<p>Loading the scores</p>';
    const t = standings(scores), r = rounds.filter(r => MATCHES.some(m => m[0] === r && isScore(scores[key(m)]))).at(-1);
    return `${warn()}<div class="board"><section>${table('Americano leaderboard', t.main, 3)}</section><section>${table('Rally leaderboard', t.rally, 2)}
<div class="latest">${r ? `<h2>Round ${r} results</h2>${MATCHES.filter(m => m[0] === r && isScore(scores[key(m)])).map(m => { const s = scores[key(m)]; return `<div class="res"><span class="${s.a > s.b ? 'win' : ''}">${team(m[2])}</span><b>${s.a} - ${s.b}</b><span class="${s.b > s.a ? 'win' : ''}">${team(m[3])}</span></div>`; }).join('')}` : '<h2>First scores after round 2</h2><p>Round 1 is a warm up, so it is not scored.</p>'}
<p class="s">Coloured places win prizes. Ties go to points difference, then head-to-head.</p></div>
<div class="sponsors"><h3>Thank you to our sponsors</h3><ul>${SPONSORS.map(([n, light, dark]) => `<li><img class="lt" src="${light}" alt="${n}"><img class="dk" src="${dark}" alt="${n}"></li>`).join('')}</ul></div></section></div>`;
  }
  const val = (k, t) => keep.drafts[k]?.[t] ?? (isScore(scores[k]) ? String(scores[k][t]) : '');
  function scoresView() {
    if (editor === null || (editor && !loaded && !problem)) return '<p>Checking your access and loading the scores</p>';
    if (!editor) return '<h2>You cannot add scores yet</h2><p>Sign in to Claude with the email address the organiser invited, then open this link again. If you have not been invited, send the organiser your email address.</p>';
    return `${keep.msg ? `<p class="msg" role="status">${keep.msg}</p>` : ''}${warn()}
<h2>Enter scores</h2><p>Enter the points each team scored, then save the round. You can come back and correct any score. To remove a result, clear both boxes and save.</p>
<div class="cols" style="margin-top:24px">${rounds.map(r => `<section id="round-${r}"><h3>Round ${r}, ${TIMES[r]}</h3>${MATCHES.filter(m => m[0] === r).map(m => `<div class="m"><h3>Court ${m[1]}</h3>${['a', 'b'].map((t, i) => `<div class="t"><label for="${key(m)}-${t}">${team(m[2 + i])}</label><input id="${key(m)}-${t}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" data-k="${key(m)}" data-t="${t}" value="${val(key(m), t).replace(/\D/g, '')}"></div>`).join('')}</div>`).join('')}<p class="err" id="err-${r}" role="alert"></p><button data-save="${r}">Save round ${r}</button></section>`).join('')}</div>`;
  }
  const view = () => location.hash === '#scores' ? 'scores' : 'tables';
  function render(force) {
    const v = view(); document.body.className = v;
    const html = v === 'scores' ? scoresView() : tablesView();
    $('nav').innerHTML = [['tables', 'Leaderboards'], ['scores', 'Enter scores']].map(([h, l]) => `<a href="#${h}" ${h === v ? 'aria-current="page"' : ''}>${l}</a>`).join('') + (v === 'tables' && document.fullscreenEnabled && !document.fullscreenElement ? '<button id="full">Full screen</button>' : '');
    // Never redraw the form under someone who is typing.
    if (!force && v === 'scores' && $('root').contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    if (html !== shown || force) { $('root').innerHTML = html; shown = html; }
  }
  function take(q) { problem = ''; loaded = true; missed = null; scores = clean(Object.fromEntries(q.docs.map(d => [d.id, d.data()]))); render(); }
  async function save(r) {
    const err = $('err-' + r), next = {};
    // Only courts typed in on this device, so two helpers can work on the same round.
    const ms = MATCHES.filter(m => m[0] === r && keep.drafts[key(m)]);
    for (const m of ms) {
      const k = key(m), [a, b] = ['a', 'b'].map(t => $(`${k}-${t}`).value.trim());
      if (!a && !b) { next[k] = null; continue; }
      if (!/^\d{1,2}$/.test(a) || !/^\d{1,2}$/.test(b)) { err.textContent = `Enter both scores for court ${m[1]}, as whole numbers.`; $(`${k}-${/^\d{1,2}$/.test(a) ? 'b' : 'a'}`).focus(); return; }
      next[k] = { a: +a, b: +b };
    }
    if (ms.every(m => !next[key(m)] && !isScore(scores[key(m)]))) { err.textContent = MATCHES.some(m => m[0] === r && isScore(scores[key(m)])) ? 'Nothing has changed in this round.' : 'Enter at least one score first.'; return; }
    const changed = ms.filter(m => { const o = scores[key(m)], n = next[key(m)]; return n ? !isScore(o) || o.a !== n.a || o.b !== n.b : isScore(o); });
    const btn = document.querySelector(`[data-save="${r}"]`);
    busy = true; document.querySelectorAll('button').forEach(b => b.disabled = true); err.textContent = ''; btn.textContent = 'Saving';
    try {
      for (const m of changed) { const k = key(m), n = next[k]; await (n ? db.doc('scores/' + k).set(n) : db.doc('scores/' + k).delete()); if (n) scores[k] = n; else delete scores[k]; }
    } catch (e) {
      busy = false; document.querySelectorAll('button').forEach(b => b.disabled = false); btn.textContent = 'Save round ' + r;
      err.textContent = `Not saved (${e?.code || 'unknown error'}). Your scores are still here, so check the connection and save again.`; return;
    }
    for (const m of ms) delete keep.drafts[key(m)];
    keep.msg = `Round ${r} saved. The leaderboards are up to date.`; stash();
    busy = false; if (missed) take(missed); render(true); scrollTo(0, 0);
  }
  document.oninput = e => { const d = e.target.dataset; if (!d.k) return; e.target.value = e.target.value.replace(/\D/g, ''); (keep.drafts[d.k] ??= {})[d.t] = e.target.value; keep.msg = ''; stash(); };
  document.onclick = async e => {
    const b = e.target.closest('button'); if (!b || busy) return;
    if (b.dataset.save) return save(+b.dataset.save);
    if (b.id === 'full') document.documentElement.requestFullscreen().catch(() => b.remove());
  };
  document.addEventListener('fullscreenchange', () => render(true));
  addEventListener('hashchange', () => { keep.msg = ''; stash(); render(true); scrollTo(0, 0); });

  async function connect(kept) {
    if (kept?.drafts) keep = { drafts: kept.drafts, msg: kept.msg };
    if (kept?.view === 'scores' && !location.hash) location.hash = 'scores';
    render(true);
    const use = n => window.claude?.use?.(n) ?? null;
    const slow = setTimeout(() => { problem = 'The scores are taking a while to load. Check the connection. This page keeps trying.'; render(); }, 10000);
    let user; [user, db] = await Promise.all([use('user'), use('db')]);
    editor = !!(db && user && await user.canEdit());
    if (!db) { clearTimeout(slow); problem = 'Sign in to Claude to see the scores, then reload this page.'; return render(); }
    render();
    db.collection('scores').onSnapshot(q => {
      if (q.metadata.fromCache) return;
      if (busy) { missed = q; return; }
      take(q); clearTimeout(slow);
    }, () => { clearTimeout(slow); problem = 'The connection was lost. Reload this page.'; render(true); });
  }
  const hot = window.claude?.hot; hot?.snapshot(() => ({ ...keep, view: view() }));
  hot?.ready ? hot.ready(connect) : connect(hot?.data);
}
if (typeof module !== 'undefined') module.exports = { standings, MATCHES, MAIN, RALLY, key, pageHtml };
else start();
