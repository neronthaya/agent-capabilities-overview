// Questions and starting rating. Shared by rating.html (players) and host.html (organiser).
// Each option is [label, points]. The points add up to a rating between 0 and 7.
const QUIZ = [
  { q: 'How long have you been playing padel?', o: [['Never played', 0], ['Under 3 months', .6], ['3 to 12 months', 1.2], ['1 to 2 years', 1.8], ['Over 2 years', 2.3]] },
  { q: 'What other racket sports have you played?', o: [['None', 0], ['Badminton, table tennis or similar, for fun', .3], ['Tennis or squash, for fun', .5], ['Any racket sport at club or competitive level', .8]] },
  { q: 'How often do you play padel?', skip: true, o: [['A few times a year', .1], ['About once a month', .3], ['About once a week', .6], ['Twice a week or more', .9]] },
  { q: 'How long are your rallies, usually?', skip: true, o: [['I am working on getting it over the net', 0], ['A few shots, then someone misses', .2], ['Steady rallies at a medium pace', .5], ['Long rallies, and I choose where the ball goes', .8]] },
  { q: 'What happens when the ball comes off the back glass?', skip: true, o: [['I have not tried playing it', 0], ['I usually miss it', .2], ['I get about half of them back', .5], ['I return most of them with control', .9], ['I use the glass to set up an attack', 1.2]] },
  { q: 'How do you feel at the net?', skip: true, o: [['I stay at the back', 0], ['I can block easy volleys', .3], ['I volley with direction', .6], ['I win points with volleys and overheads', 1]] },
];
// Answers are option positions, or null for a question that was skipped.
const quizRating = a => Math.round(QUIZ.reduce((s, q, i) => s + (q.o[a[i]]?.[1] ?? 0), 0) * 10) / 10;
const LEVELS = [[1, 'New to padel'], [2.2, 'Beginner'], [3.5, 'Improver'], [4.8, 'Intermediate'], [6, 'Advanced'], [8, 'Expert']];
const level = r => LEVELS.find(l => r < l[0])[1];
// The code inside a player's message: name, email and answers.
const packCode = p => 'PADEL1.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify([p.name, p.email, p.answers])))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
function readCodes(text) {
  const out = [];
  for (const [, c] of text.matchAll(/PADEL1\.([A-Za-z0-9_-]+)/g)) {
    try {
      const [name, email, answers] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(c.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0))));
      const ok = Array.isArray(answers) && answers.length === QUIZ.length && answers.every((x, i) => x === null || (Number.isInteger(x) && QUIZ[i].o[x]));
      if (typeof name === 'string' && name.trim() && typeof email === 'string' && ok) out.push({ name: name.trim().slice(0, 60), email: email.trim().slice(0, 120), answers });
      else out.push(null);
    } catch { out.push(null); }
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = { QUIZ, quizRating, level, packCode, readCodes };
