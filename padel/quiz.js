// Questions and starting rating. Shared by rating.html (players) and host.html (organiser).
// "known" is the answer used when someone has never played, so those questions are not shown to them.
const QUIZ = [
  { id: 'time', q: 'How long have you been playing padel?', o: ['Never played', 'Under 3 months', '3 to 12 months', '1 to 2 years', '2+ years'] },
  { id: 'matches', known: 0, q: 'How many padel matches have you played in the last 3 months?', o: ['None', '1 to 3', '4 to 10', '11 to 20', 'More than 20'] },
  { id: 'level', known: 0, q: 'Which best describes your padel level?', hint: 'If you’re between two, pick the lower one.', o: [
    ['Beginner', 'I’ve played 0 to 2 times, or never.'],
    ['Improver', 'I’ve played a few times and am still getting to grips with the basics.'],
    ['Lower intermediate', 'I can hold a rally for a few shots, but make regular unforced errors and don’t use the glass enough.'],
    ['Intermediate', 'I’m comfortable using the glass, but still make some unforced errors.'],
    ['Intermediate+', 'I make few unforced errors and use the glass to my advantage.'],
    ['Advanced', 'I control the pace of a match, have reliable overheads (bandeja, víbora, smash) and compete in leagues or tournaments.']] },
  { id: 'glass', known: 0, q: 'The ball goes past you and bounces off the back glass. What usually happens?', o: ['I haven’t played yet, or I’m not sure what to do', 'I try to hit it before it reaches the glass', 'I get it back sometimes', 'I get it back most of the time', 'I use it to set up a good lob or attacking shot'] },
  { id: 'racket', q: 'Have you played another racket sport?', o: ['No', 'Yes, casually', 'Yes, regularly', 'Yes, at club or competition level'] },
  { id: 'hope', q: 'What are you hoping for from the event?', o: ['Learn the basics and have fun', 'Relaxed, social games', 'A mix of social and competitive', 'Competitive games', 'Happy to play with anyone'] },
  { id: 'intro', q: 'Would you like to join our Intro to Padel session to learn some of the basics?', hint: 'It takes place on court at the start of the social. Did it last time? You’re welcome to join again, and we’d recommend it!', o: ['Yes', 'No'] },
  { id: 'veg', q: 'Are you vegetarian?', hint: 'We may have food at the social, so this helps us get the right amount.', o: ['Yes', 'No'] },
];
const DIET_MAX = 200;
const answer = (a, id) => a[QUIZ.findIndex(q => q.id === id)];
// Starting rating from 0 to 7. The level someone picks and what they do off the glass set it. Time, recent matches and other
// racket sports move it a little. The last three questions never change it.
const BY_LEVEL = [.4, 1, 1.8, 2.6, 3.5, 4.7], BY_GLASS = [.4, .9, 1.6, 2.7, 4];
function quizRating(a) {
  const time = answer(a, 'time'), level = answer(a, 'level'), racket = [0, .1, .25, .5][answer(a, 'racket')];
  const r = BY_LEVEL[level] * .65 + BY_GLASS[answer(a, 'glass')] * .35
    + [0, 0, .1, .2, .3][time] + (time && !answer(a, 'matches') ? -.2 : [0, 0, .1, .2, .3][answer(a, 'matches')])
    + racket * (level < 3 ? 1 : .5); // another sport helps newer players most
  return Math.round(Math.min(7, Math.max(0, r)) * 10) / 10;
}
// Answers that do not fit together, for the organiser to look at before making fixtures.
function checks(a) {
  const out = [], time = answer(a, 'time'), level = answer(a, 'level'), glass = answer(a, 'glass'), name = QUIZ.find(q => q.id === 'level').o[level][0];
  if (level >= 3 && glass <= 1) out.push(`picked ${name}, but does not play the ball off the glass`);
  else if (level >= 4 && glass === 2) out.push(`picked ${name}, but only gets the ball off the glass sometimes`);
  if (level <= 1 && glass >= 3) out.push(`picked ${name}, but plays well off the glass, so may be better than that`);
  if (level >= 4 && time === 1) out.push(`picked ${name} after under 3 months`);
  if (time === 0 && answer(a, 'intro') === 1) out.push('has never played and does not want the intro');
  if (time && level >= 3 && answer(a, 'matches') === 0) out.push('no matches in the last 3 months, so may be rusty');
  return out;
}
const LEVELS = [[.8, 'Beginner'], [1.5, 'Improver'], [2.3, 'Lower intermediate'], [3.3, 'Intermediate'], [4.4, 'Intermediate+'], [8, 'Advanced']];
const level = r => LEVELS.find(l => r < l[0])[1];
// The code inside a player's message: name, email, answers and dietary note.
const packCode = p => 'PADEL2.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify([p.name, p.email, p.answers, p.diet || ''])))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '') + '.'; // the last dot marks the end, so text pasted straight after it does no harm
// Gives null for a code that is damaged or from the older set of questions.
function readCodes(text) {
  const out = [];
  for (const [, v, c] of text.matchAll(/PADEL(\d)\.([A-Za-z0-9_-]+)/g)) {
    try {
      const [name, email, answers, diet] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(c.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0))));
      const ok = v === '2' && Array.isArray(answers) && answers.length === QUIZ.length && answers.every((x, i) => Number.isInteger(x) && QUIZ[i].o[x]) && typeof diet === 'string';
      if (typeof name === 'string' && name.trim() && typeof email === 'string' && ok) out.push({ name: name.trim().slice(0, 60), email: email.trim().slice(0, 120), answers, diet: diet.trim().slice(0, DIET_MAX) });
      else out.push(null);
    } catch { out.push(null); }
  }
  return out;
}
// The saved player a reply belongs to: same email or name, or the same first name where one surname is short or missing ("Asha P").
function samePlayer(list, g) {
  const low = s => (s || '').trim().toLowerCase().replace(/\s+/g, ' '), hit = list.find(p => (p.email && low(p.email) === low(g.email)) || low(p.name) === low(g.name));
  if (hit) return hit;
  const cut = s => { const [f, ...r] = low(s).split(' '); return [f, r.join(' ')]; }, [f, r] = cut(g.name);
  const near = list.filter(p => { const [pf, pr] = cut(p.name); return pf === f && (pr.startsWith(r) || r.startsWith(pr)) && !(p.email && g.email); });
  return near.length === 1 ? near[0] : undefined;
}
if (typeof module !== 'undefined') module.exports = { QUIZ, DIET_MAX, answer, quizRating, checks, level, packCode, readCodes, samePlayer };
