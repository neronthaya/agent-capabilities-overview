// First names, in the order used to split exact ties (the ranking on the Players tab).
const MAIN = ['Uday', 'Saagar', 'Jay Jay', 'Keeran', 'Nitharsan', 'Praveen', 'Dirosan', 'Shiyan', 'Anojan', 'Kapilan', 'Ajeg', 'Cynthujan', 'Shovethan', 'Juvan', 'Arravin', 'Safia', 'Hanu', 'Kathirraj'];
const BEGINNERS = ['Venoth', 'Monisha', 'Harshini', 'Jessica', 'Thushya', 'Luky'];
const TIMES = { 2: '11:15', 3: '11:30', 4: '11:45', 5: '12:00', 6: '12:15', 7: '12:30', 8: '12:45' };
// Scored matches: [round, court, team A, team B]. Round 1 is a warm up, so it is not here.
const MATCHES = /*MATCHES*/;
const key = m => 'r' + m[0] + 'c' + m[1];
const isScore = s => !!s && [s.a, s.b].every(n => Number.isInteger(n) && n >= 0 && n <= 99);

// Same rules as the sheet: points scored, then points difference, then head-to-head against those level with you.
function standings(scores) {
  const all = [...MAIN, ...BEGINNERS], st = Object.fromEntries(all.map((n, i) => [n, { n, i, p: 0, w: 0, pf: 0, pa: 0, h: 0 }]));
  const played = MATCHES.filter(m => isScore(scores[key(m)]));
  const sides = m => { const s = scores[key(m)]; return [[m[2], m[3], s.a, s.b], [m[3], m[2], s.b, s.a]]; };
  for (const m of played) for (const [us, , f, g] of sides(m)) for (const n of us) { const x = st[n]; x.p++; x.pf += f; x.pa += g; if (f > g) x.w++; }
  for (const m of played) for (const [us, them, f, g] of sides(m)) for (const n of us) for (const o of them)
    if (st[n].pf === st[o].pf && st[n].pa === st[o].pa) st[n].h += Math.sign(f - g);
  const rank = g => g.map(n => st[n]).sort((x, y) => y.pf - x.pf || (y.pf - y.pa) - (x.pf - x.pa) || y.h - x.h || x.i - y.i);
  return { main: rank(MAIN), beginners: rank(BEGINNERS), played: played.length };
}

// The whole page, built from the scores. Saving a round publishes this, so people without an account see the tables too.
function pageHtml(scores, css, js) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>SAPS Social tables</title>
<meta name="claude:search" content="Live ranking tables for the SAPS padel social on Sunday 27 December, with one table for the main group and one for beginners, plus every result by round. The organiser and helpers enter scores for each round on a second page and the tables update. An Americano leaderboard or scoreboard in court blue.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&family=Barlow+Semi+Condensed:wght@600;700&display=swap">
<style id="css">${css}</style></head><body>
<header class="band"><h1>SAPS Social tables</h1><p id="sub">Sunday 27 December</p><nav id="nav"></nav></header>
<main class="band" id="root"></main>
<script type="application/json" id="data">${JSON.stringify(scores)}<\/script>
<script id="app">${js}<\/script></body></html>`;
}

function start() {
  const $ = i => document.getElementById(i), copy = x => JSON.parse(JSON.stringify(x));
  const same = (x, y) => MATCHES.every(m => { const a = x[key(m)], b = y[key(m)]; return isScore(a) === isScore(b) && (!isScore(a) || (a.a === b.a && a.b === b.b)); });
  const clean = o => Object.fromEntries(MATCHES.map(key).filter(k => isScore(o[k])).map(k => [k, { a: o[k].a, b: o[k].b }]));
  const embedded = clean(JSON.parse($('data').textContent));
  let scores = copy(embedded), db = null, artifact = null, editor = null, loaded = false, busy = false, shown = '';
  // Typed but unsaved scores, kept through the reload that follows any save.
  let keep = { drafts: {}, msg: '', back: 0 };
  try { Object.assign(keep, JSON.parse(sessionStorage.getItem('saps-scores') || '{}')); } catch {}
  const stash = () => { try { sessionStorage.setItem('saps-scores', JSON.stringify(keep)); } catch {} };
  const team = t => t.join(' and '), rounds = Object.keys(TIMES).map(Number);

  const table = (title, note, rows) => `<section><h2>${title}</h2><p class="s">${note}</p><table><thead><tr><th>#</th><th>Player</th><th>Played</th><th>Won</th><th>Points</th><th>Diff</th></tr></thead><tbody>${rows.map((x, i) => `<tr class="${x.p && !i ? 'top' : ''}"><td>${x.p ? i + 1 : '-'}</td><td>${x.n}</td><td>${x.p}</td><td>${x.w}</td><td>${x.pf}</td><td>${x.pf > x.pa ? '+' : x.pf < x.pa ? '−' : ''}${Math.abs(x.pf - x.pa)}</td></tr>`).join('')}</tbody></table></section>`;
  function tablesView() {
    const t = standings(scores), done = rounds.filter(r => MATCHES.some(m => m[0] === r && isScore(scores[key(m)]))).reverse();
    return `<p style="margin:0 0 22px">${t.played ? `${t.played} of ${MATCHES.length} results in.` : 'Scoring starts with round 2 at 11:15. Round 1 is a warm up.'} Ranked by points scored, then points difference, then head-to-head.</p>
<div class="cols">${table('Main group', '18 players, 5 scored matches each', t.main)}${table('Beginners', '6 players, 3 scored matches each', t.beginners)}</div>
${done.length ? `<h2 style="margin:40px 0 14px">Results</h2><div class="cols">${done.map(r => `<section><h3>Round ${r}, ${TIMES[r]}</h3>${MATCHES.filter(m => m[0] === r && isScore(scores[key(m)])).map(m => { const s = scores[key(m)]; return `<div class="res"><span class="${s.a > s.b ? 'win' : ''}">${team(m[2])}</span><b>${s.a} - ${s.b}</b><span class="${s.b > s.a ? 'win' : ''}">${team(m[3])}</span></div>`; }).join('')}</section>`).join('')}</div>` : ''}`;
  }
  const val = (k, t) => keep.drafts[k]?.[t] ?? (isScore(scores[k]) ? String(scores[k][t]) : '');
  function scoresView() {
    if (editor === null || (editor && !loaded)) return '<p>Checking your access and loading the scores</p>';
    if (!editor) return '<h2>Scores are entered by the organisers</h2><p>If you are helping with scores, sign in to Claude and ask the organiser to add you as an editor of this page.</p><p><a href="#tables">See the tables</a></p>';
    const behind = !same(scores, embedded);
    return `${keep.msg ? `<p class="msg" role="status">${keep.msg}</p>` : ''}${behind ? `<div class="msg bad"><p style="margin:0 0 10px">The scores are saved, but the public tables are not up to date yet.</p><button data-pub="1">Update public tables</button></div>` : ''}
<h2>Enter scores</h2><p>Enter the points each team scored, then save the round. You can come back and correct any score. To remove a result, clear both boxes and save.</p>
<div class="cols" style="margin-top:24px">${rounds.map(r => `<section id="round-${r}"><h3>Round ${r}, ${TIMES[r]}</h3>${MATCHES.filter(m => m[0] === r).map(m => `<div class="m"><h3>Court ${m[1]}</h3>${['a', 'b'].map((t, i) => `<div class="t"><label for="${key(m)}-${t}">${team(m[2 + i])}</label><input id="${key(m)}-${t}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" data-k="${key(m)}" data-t="${t}" value="${val(key(m), t).replace(/\D/g, '')}"></div>`).join('')}</div>`).join('')}<p class="err" id="err-${r}" role="alert"></p><button data-save="${r}">Save round ${r}</button></section>`).join('')}</div>`;
  }
  const view = () => location.hash === '#scores' ? 'scores' : 'tables';
  function render(force) {
    const v = view(), html = v === 'scores' ? scoresView() : tablesView();
    $('nav').innerHTML = [['tables', 'Tables'], ...(editor || v === 'scores' ? [['scores', 'Enter scores']] : [])].map(([h, l]) => `<a href="#${h}" ${h === v ? 'aria-current="page"' : ''}>${l}</a>`).join('');
    // Never redraw the form under someone who is typing.
    if (!force && v === 'scores' && $('root').contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    if (html !== shown || force) { $('root').innerHTML = html; shown = html; }
  }
  async function pub() {
    if (!artifact) throw { code: 'not_granted' };
    await artifact.publish(pageHtml(clean(scores), $('css').textContent, $('app').textContent));
  }
  const pubFailed = e => e?.code === 'conflict' ? 'Saved. Someone else saved at the same moment, so check the tables are up to date.' : `Saved, but the public tables could not be updated (${e?.code || 'unknown error'}). Try again below.`;
  async function save(r) {
    const err = $('err-' + r), ms = MATCHES.filter(m => m[0] === r), next = {};
    for (const m of ms) {
      const k = key(m), [a, b] = ['a', 'b'].map(t => $(`${k}-${t}`).value.trim());
      if (!a && !b) { next[k] = null; continue; }
      if (!/^\d{1,2}$/.test(a) || !/^\d{1,2}$/.test(b)) { err.textContent = `Enter both scores for court ${m[1]}, as whole numbers.`; $(`${k}-${/^\d{1,2}$/.test(a) ? 'b' : 'a'}`).focus(); return; }
      next[k] = { a: +a, b: +b };
    }
    if (ms.every(m => !next[key(m)] && !isScore(scores[key(m)]))) { err.textContent = 'Enter at least one score first.'; return; }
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
    keep.msg = `Round ${r} saved. The tables are up to date.`; keep.back = Date.now(); stash();
    if (!same(scores, embedded)) try { await pub(); } catch (e) { keep.msg = pubFailed(e); stash(); }
    busy = false; render(true); scrollTo(0, 0);
  }
  document.oninput = e => { const d = e.target.dataset; if (!d.k) return; e.target.value = e.target.value.replace(/\D/g, ''); (keep.drafts[d.k] ??= {})[d.t] = e.target.value; keep.msg = ''; stash(); };
  document.onclick = async e => {
    const b = e.target.closest('button'); if (!b || busy) return;
    if (b.dataset.save) return save(+b.dataset.save);
    if (b.dataset.pub) { busy = true; b.disabled = true; keep.msg = 'The public tables are up to date.'; keep.back = Date.now(); stash(); try { await pub(); } catch (x) { keep.msg = pubFailed(x); stash(); } busy = false; render(true); }
  };
  addEventListener('hashchange', () => { keep.msg = ''; stash(); render(true); scrollTo(0, 0); });

  async function connect(kept) {
    if (kept?.drafts) keep = { drafts: kept.drafts, msg: kept.msg, back: kept.back };
    // Return to the scores page after a save reloads this one.
    if ((kept?.view === 'scores' || Date.now() - keep.back < 20000) && !location.hash) location.hash = 'scores';
    render(true);
    const use = n => window.claude?.use?.(n) ?? null;
    let user; [user, db, artifact] = await Promise.all([use('user'), use('db'), use('artifact')]);
    editor = !!(db && user && await user.canEdit()); render();
    if (!db) return;
    db.collection('scores').onSnapshot(q => {
      if (q.metadata.fromCache || busy) return;
      loaded = true; scores = clean(Object.fromEntries(q.docs.map(d => [d.id, d.data()]))); render();
    }, () => { if (view() === 'scores') { $('root').insertAdjacentHTML('afterbegin', '<p class="msg bad" role="alert">The connection was lost. Reload the page before entering more scores.</p>'); } });
  }
  const hot = window.claude?.hot; hot?.snapshot(() => ({ ...keep, view: view() }));
  hot?.ready ? hot.ready(connect) : connect(hot?.data);
}
if (typeof module !== 'undefined') module.exports = { standings, MATCHES, MAIN, BEGINNERS, key, pageHtml };
else start();
