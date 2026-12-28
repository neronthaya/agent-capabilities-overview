// First names, in the order used to split exact ties (the ranking on the Players tab).
const MAIN = ['Uday', 'Saagar', 'Jay Jay', 'Keeran', 'Nitharsan', 'Praveen', 'Dirosan', 'Shiyan', 'Anojan', 'Kapilan', 'Eshokh', 'Cynthujan', 'Shovethan', 'Juvan', 'Nirushan', 'Safia', 'Hanu', 'Kathirraj'];
const RALLY = ['Venoth', 'Monisha', 'Arthie', 'Jessica', 'Thushya', 'Luky'];
// Not on the day. Stand-ins played their matches, so they stay in the fixtures but not on the leaderboards or podium.
const ABSENT = ['Venoth', 'Anojan'];
// Points added or taken off by the organiser. Match scores are not changed, and the table marks these players.
const ADJUST = { Arthie: -16 };
const TIMES = { 2: '11:15', 3: '11:30', 4: '11:45', 5: '12:00', 6: '12:15', 7: '12:30', 8: '12:45' };
// Scored matches: [round, court, team A, team B]. Round 1 is a warm up, so it is not here.
const MATCHES = /*MATCHES*/;
// Sponsors shown under the Rally leaderboard: name, logo for the light page, logo for dark mode.
const SPONSORS = /*SPONSORS*/;
// Made-up scores for a practice run of the winners screen. They are never saved.
const PRACTICE = '13 11 14 10 9 15|10 14 15 9 12 12 16 8|13 11 10 14 9 15 11 13|14 10 13 11 17 7 12 12|11 13 16 8 10 14 13 11|15 9 12 12 8 16 14 10|11 13 13 11 15 9 10 14';
const key = m => 'r' + m[0] + 'c' + m[1];
const isScore = s => !!s && [s.a, s.b].every(n => Number.isInteger(n) && n >= 0 && n <= 99);

// Same rules as the sheet: points scored, then points difference, then head-to-head against those level with you.
function standings(scores) {
  const all = [...MAIN, ...RALLY], st = Object.fromEntries(all.map((n, i) => [n, { n, i, p: 0, w: 0, pf: 0, pa: 0, h: 0 }]));
  const played = MATCHES.filter(m => isScore(scores[key(m)]));
  const sides = m => { const s = scores[key(m)]; return [[m[2], m[3], s.a, s.b], [m[3], m[2], s.b, s.a]]; };
  for (const m of played) for (const [us, , f, g] of sides(m)) for (const n of us) { const x = st[n]; x.p++; x.pf += f; x.pa += g; if (f > g) x.w++; }
  for (const n in ADJUST) if (st[n].p) st[n].pf += ADJUST[n];
  for (const m of played) for (const [us, them, f, g] of sides(m)) for (const n of us) for (const o of them)
    if (!ABSENT.includes(o) && st[n].pf === st[o].pf && st[n].pa === st[o].pa) st[n].h += Math.sign(f - g);
  const rank = g => g.filter(n => !ABSENT.includes(n)).map(n => st[n]).sort((x, y) => y.pf - x.pf || (y.pf - y.pa) - (x.pf - x.pa) || y.h - x.h || x.i - y.i);
  return { main: rank(MAIN), rally: rank(RALLY), played: played.length };
}

// Who takes prize place i. Players level on everything, head-to-head included, share it.
function winner(rows, i, prizes) {
  const me = rows[i], level = x => x.pf === me.pf && x.pa === me.pa && x.h === me.h, tied = rows.filter(level);
  const names = i === prizes - 1 ? [me, ...rows.slice(prizes).filter(level)] : [me];
  return { names: names.map(x => x.n), label: (tied.length > 1 ? 'Joint ' : '') + ['1st', '2nd', '3rd'][rows.findIndex(level)], me };
}

// The whole page. build.js writes this to index.html.
const pageHtml = (css, js, logo) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>SAPS Social tables</title>
<meta name="claude:search" content="Live leaderboards for the SAPS padel social on Sunday 27 December, laid out to fill a TV or tablet screen: the Americano leaderboard, the Rally leaderboard and the latest results. Helpers check players in as they arrive and enter scores for each round on their own pages, and the leaderboards update by themselves. A winners screen reveals the prize places one at a time on a podium for the presentation. An Americano scoreboard in deep green, gold and cream.">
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

  const table = (title, rows, prizes) => `<h2>${title}</h2><table><thead><tr><th>#</th><th>Player</th><th>Played</th><th>Won</th><th>Points</th><th>Diff</th></tr></thead><tbody>${rows.map((x, i) => `<tr class="${x.p && i < prizes ? 'top p' + (i + 1) : ''}"><td>${x.p ? i + 1 : '-'}</td><td>${x.n}${x.p && ADJUST[x.n] ? '*' : ''}</td><td>${x.p}</td><td>${x.w}</td><td>${x.pf}</td><td>${x.pf > x.pa ? '+' : x.pf < x.pa ? '−' : ''}${Math.abs(x.pf - x.pa)}</td></tr>`).join('')}</tbody></table>`;
  const warn = () => problem ? `<p class="msg bad" role="alert">${problem}</p>` : '';
  function tablesView() {
    if (!loaded) return warn() || '<p>Loading the scores</p>';
    const t = standings(scores), r = rounds.filter(r => MATCHES.some(m => m[0] === r && isScore(scores[key(m)]))).at(-1);
    return `${warn()}<div class="board"><section>${table('Americano leaderboard', t.main, 3)}</section><section>${table('Rally leaderboard', t.rally, 2)}
<div class="latest">${r ? `<h2>Round ${r} results</h2>${MATCHES.filter(m => m[0] === r && isScore(scores[key(m)])).map(m => { const s = scores[key(m)]; return `<div class="res"><span class="${s.a > s.b ? 'win' : ''}">${team(m[2])}</span><b>${s.a} - ${s.b}</b><span class="${s.b > s.a ? 'win' : ''}">${team(m[3])}</span></div>`; }).join('')}` : '<h2>First scores after round 2</h2><p>Round 1 is a warm up, so it is not scored.</p>'}
<p class="s">Coloured places win prizes. Ties go to points difference, then head-to-head.${t.rally.concat(t.main).some(x => x.p && ADJUST[x.n]) ? ' * Points adjusted by the organiser.' : ''}</p></div>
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
  // Check in: one saved record per player who has arrived, so helpers never overwrite each other.
  let here = {}, hereLoaded = false, hereNote = '', saving = new Set();
  const pid = n => n.toLowerCase().replace(' ', '-'), clock = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  function checkinView() {
    if (editor === null || (editor && !hereLoaded && !problem)) return '<p>Checking your access and loading the list</p>';
    if (!editor) return '<h2>You cannot check people in yet</h2><p>Sign in to Claude with the email address the organiser invited, then open this link again. If you have not been invited, send the organiser your email address.</p>';
    const all = [...MAIN, ...RALLY], away = all.filter(n => !here[pid(n)]).sort(), n = all.length - away.length;
    return `${warn()}<h2>Check in</h2><p class="count"><b>${n} of ${all.length}</b> here</p>
<p>${away.length ? 'Tap a name when they arrive. Tap again to undo.' : 'Everyone is here. Tap a name to undo.'}</p>
<p class="err" role="alert">${hereNote}</p>
<div class="cols">${[['Americano group', MAIN], ['Rally group', RALLY]].map(([title, g]) => `<section><h3>${title}, ${g.filter(x => here[pid(x)]).length} of ${g.length}</h3><div class="people">${[...g].sort().map(x => { const at = here[pid(x)]; return `<button id="in-${pid(x)}" data-in="${pid(x)}" aria-pressed="${!!at}" ${saving.has(pid(x)) ? 'disabled' : ''}><b>${x}</b><span>${saving.has(pid(x)) ? 'Saving' : at ? '✓ ' + clock(at) : 'Not here yet'}</span></button>`; }).join('')}</div></section>`).join('')}</div>
${away.length && n ? `<h3 style="margin-top:32px">Still to arrive</h3><p>${away.join(', ')}</p>` : ''}`;
  }
  async function toggleHere(id) {
    if (saving.has(id)) return;
    const was = here[id], at = Date.now(), name = [...MAIN, ...RALLY].find(n => pid(n) === id);
    saving.add(id); hereNote = ''; render(true);
    try { const d = db.doc('checkins/' + id); await (was ? d.delete() : d.set({ at })); if (was) delete here[id]; else here[id] = at; }
    catch (e) { hereNote = `${name} was not saved (${e?.code || 'unknown error'}). Check the connection and tap again.`; }
    saving.delete(id); render(true); $('in-' + id)?.focus({ preventScroll: true });
  }

  // Winners screen: one tap per step. 0 is the title, then an empty podium and one place at a time for each group, then everyone together.
  let step = 0, practice = false, tapped = 0;
  const SHOWS = [['Rally leaderboard', 'rally', 2, 1], ['Americano leaderboard', 'main', 3, 4]], END = 8;
  const fake = Object.fromEntries(PRACTICE.split('|').flatMap((r, i) => { const n = r.split(' ').map(Number); return n.filter((_, c) => c % 2 === 0).map((a, c) => [`r${i + 2}c${c + 1}`, { a, b: n[2 * c + 1] }]); }));
  const sponsors = c => `<div class="sponsors"><h3>Thank you to our sponsors</h3><ul>${SPONSORS.map(([n, , dark]) => `<li><img class="${c}" src="${dark}" alt="${n}"></li>`).join('')}</ul></div>`;
  function winnersView() {
    if (!loaded && !practice) return warn() || '<p>Loading the scores</p>';
    const t = standings(practice ? fake : scores), left = MATCHES.length - t.played;
    const bar = `<div class="bar">${step ? '<button id="back">Back</button>' : '<a href="#tables">Leaderboards</a>'}${practice ? '<span class="tag">Practice run, made-up scores</span>' : ''}${document.fullscreenEnabled && !document.fullscreenElement ? '<button id="full">Full screen</button>' : ''}${step === END ? '<button id="again">Start again</button>' : ''}</div>`;
    const crest = `<img class="crest" src="${document.querySelector('.brand img').src}" alt="South Asian Padel Society logo">`;
    if (!step) return `<div class="stage title">${problem ? warn() : ''}${crest}<h2>And the winners are</h2>
${t.played ? `<button id="next" class="go">Start</button><p>${left ? `${t.played} of ${MATCHES.length} results are in. Wait for the rest before you start.` : 'All the results are in.'}</p>` : '<p>The winners will be ready here once the scores are in.</p>'}
${practice ? '' : '<button id="practice">Try a practice run</button>'}${bar}</div>`;
    if (step === END) return `<div class="stage end">${crest}<h2>Congratulations</h2><div class="both">${SHOWS.map(([title, g, prizes]) => `<section><h3>${title}</h3><ol>${Array.from({ length: prizes }, (_, i) => { const w = winner(t[g], i, prizes); return `<li class="p${i + 1}"><b>${w.label}</b><span>${w.names.join(' and ')}</span></li>`; }).join('')}</ol></section>`).join('')}</div>${sponsors('on')}${bar}</div>`;
    const [title, g, prizes, from] = SHOWS.findLast(x => step >= x[3]), shown = step - from;
    const order = prizes === 3 ? [1, 0, 2] : [1, 0], first = shown === prizes;
    return `<div class="stage show">${crest}<h2>${title}</h2><div class="podium n${prizes}">${order.map(i => {
      const open = i >= prizes - shown, now = i === prizes - shown, w = winner(t[g], i, prizes);
      return `<div class="spot p${i + 1} ${now ? 'new' : ''}"><div class="who">${open ? `<strong>${w.names.join('<br>')}</strong><span>${w.me.pf} points, won ${w.me.w} of ${w.me.p}</span>` : ''}</div><div class="block">${open ? w.label : ['1st', '2nd', '3rd'][i]}</div></div>`; }).join('')}</div>
<p class="sr" aria-live="polite">${shown ? (w => `${w.label}: ${w.names.join(' and ')}`)(winner(t[g], prizes - shown, prizes)) : ''}</p>
${first ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 44 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i * 13 % 20) / 14}s;--t:${(i * 97) % 360}deg;--k:${i % 4}"></i>`).join('')}</div>` : ''}
<button id="next" class="sr-focus">Next</button>${bar}</div>`;
  }
  const go = d => { const n = Math.min(END, Math.max(0, step + d)); if (n === step || (d > 0 && Date.now() - tapped < 600)) return; tapped = Date.now(); step = n; if (!step) practice = false; render(true); };
  const view = () => location.hash === '#scores' ? 'scores' : location.hash === '#winners' ? 'winners' : location.hash === '#checkin' ? 'checkin' : 'tables';
  function render(force) {
    const v = view(); document.body.className = v;
    const html = v === 'scores' ? scoresView() : v === 'winners' ? winnersView() : v === 'checkin' ? checkinView() : tablesView();
    $('nav').innerHTML = [['tables', 'Leaderboards'], ['checkin', 'Check in'], ['scores', 'Enter scores'], ['winners', 'Winners']].map(([h, l]) => `<a href="#${h}" ${h === v ? 'aria-current="page"' : ''}>${l}</a>`).join('') + (v === 'tables' && document.fullscreenEnabled && !document.fullscreenElement ? '<button id="full">Full screen</button>' : '');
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
    const b = e.target.closest('button'); if (busy) return;
    if (view() === 'winners' && !e.target.closest('a')) {
      if (b?.id === 'back') return go(-1);
      if (b?.id === 'again') { step = 0; practice = false; return render(true); }
      if (b?.id === 'practice') { practice = true; step = 1; tapped = Date.now(); return render(true); }
      if (b?.id !== 'full' && (step || b?.id === 'next')) return go(1);
    }
    if (!b) return;
    if (b.dataset.in) return toggleHere(b.dataset.in);
    if (b.dataset.save) return save(+b.dataset.save);
    if (b.id === 'full') document.documentElement.requestFullscreen().catch(() => b.remove());
  };
  addEventListener('keydown', e => {
    if (view() !== 'winners' || e.target.closest?.('button,a') && [' ', 'Enter'].includes(e.key)) return;
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key) && (step || Object.keys(scores).length)) { e.preventDefault(); go(1); }
    if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
  });
  document.addEventListener('fullscreenchange', () => render(true));
  addEventListener('hashchange', () => { step = 0; practice = false; keep.msg = ''; stash(); render(true); scrollTo(0, 0); });

  async function connect(kept) {
    if (kept?.drafts) keep = { drafts: kept.drafts, msg: kept.msg };
    if (['scores', 'winners', 'checkin'].includes(kept?.view) && !location.hash) history.replaceState(null, '', '#' + kept.view);
    if (kept?.view === 'winners') { step = kept.step || 0; practice = !!kept.practice; }
    render(true);
    const use = n => window.claude?.use?.(n) ?? null;
    const slow = setTimeout(() => { problem = 'The scores are taking a while to load. Check the connection. This page keeps trying.'; render(); }, 10000);
    let user; [user, db] = await Promise.all([use('user'), use('db')]);
    editor = !!(db && user && await user.canEdit());
    if (!db) { clearTimeout(slow); problem = 'Sign in to Claude to see the scores, then reload this page.'; return render(); }
    render();
    if (editor) db.collection('checkins').onSnapshot(q => {
      if (q.metadata.fromCache) return;
      const ids = [...MAIN, ...RALLY].map(pid);
      here = Object.fromEntries(q.docs.filter(d => ids.includes(d.id) && Number.isFinite(d.data().at)).map(d => [d.id, d.data().at])); hereLoaded = true; render();
    }, () => { problem = 'The connection was lost. Reload this page.'; render(true); });
    db.collection('scores').onSnapshot(q => {
      if (q.metadata.fromCache) return;
      if (busy) { missed = q; return; }
      take(q); clearTimeout(slow);
    }, () => { clearTimeout(slow); problem = 'The connection was lost. Reload this page.'; render(true); });
  }
  const hot = window.claude?.hot; hot?.snapshot(() => ({ ...keep, view: view(), step, practice }));
  hot?.ready ? hot.ready(connect) : connect(hot?.data);
}
if (typeof module !== 'undefined') module.exports = { standings, winner, MATCHES, MAIN, RALLY, ABSENT, ADJUST, key, pageHtml };
else start();
