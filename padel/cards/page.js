// E is event.json with every change already applied by build.js.
const M=E.matches,T=E.times,N=T.length-1,START=Date.parse(E.start),LEN=9e5;
const $=i=>document.getElementById(i),slug=n=>n.toLowerCase().replace(/ /g,'-');
let me=null,at=0; // at: the round being previewed in a trial, 0 before the start
const and=l=>l.length>2?l.slice(0,-1).join(', ')+' and '+l.at(-1):l.join(' and '),isWarm=r=>E.warmUp.includes(r);
const day=n=>T.slice(0,N).map((t,i)=>{
  const r=i+1,m=M.find(m=>m[0]===r&&[...m[2],...m[3]].includes(n));
  if(m){const mine=m[2].includes(n)?m[2]:m[3],opp=mine===m[2]?m[3]:m[2];
    return{r,t,c:m[1],with:mine.find(x=>x!==n),opp,warm:isWarm(r),cover:m[4]?.find(s=>s[1]===n&&s[2])?.[0]}}
  if(E.intro?.rounds.includes(r)&&E.intro.players.includes(n))return{r,t,c:E.intro.court,intro:1};
  if(r===1&&E.warmUpSwap?.courts[n])return{r,t,c:E.warmUpSwap.courts[n],swap:1};
  return{r,t}});
const court=(a,b)=>`<svg viewBox="0 0 400 206" role="img" aria-label="${a.join(' and ')} against ${b.join(' and ')}">
<rect width="400" height="206" rx="5" fill="#bb9250"/><rect x="6" y="6" width="388" height="194" fill="#1d6b58"/>
<g stroke="#fff" stroke-width="2.5"><path d="M61 6V200M339 6V200M61 103H339"/></g>
<path d="M203 6H208V200H203Z" fill="#083a30" opacity=".5"/><path d="M200 2V204" stroke="#fff" stroke-width="5"/>
${[...a,...b].map((n,i)=>{const x=i<2?103:297,y=i%2?152:55;return(n===me?`<rect x="${x-60}" y="${y-19}" width="120" height="38" rx="19" fill="#e3bd7a"/>`:`<rect x="${x-60}" y="${y-19}" width="120" height="38" rx="19" fill="#083a30"/>`)+`<text x="${x}" y="${y+8}"${n===me?' style="fill:#0f332b"':''}>${n}</text>`}).join('')}
</svg>`;
const intro='<svg viewBox="0 0 400 206" role="img" aria-label="Intro to Padel"><rect width="400" height="206" rx="5" fill="#bb9250"/><rect x="6" y="6" width="388" height="194" fill="#1d6b58"/><path d="M61 6V200M339 6V200" stroke="#fff" stroke-width="2.5"/><rect x="98" y="78" width="204" height="50" rx="25" fill="#e3bd7a"/><text x="200" y="111" style="fill:#0f332b">Intro to Padel</text></svg>';
const rounds=l=>'round'+(l.length>1?'s ':' ')+and(l);
// The only note on a card is for matches this player is covering. Other changes just show as the current fixtures.
function notes(d){
  const by={};
  for(const x of d)if(x.cover)(by[x.cover]??=[]).push(x.r);
  return Object.entries(by).map(([out,r])=>`<b>You are covering for ${out}</b> in ${rounds(r)}.${r.every(isWarm)?'':' Those points do not count towards your total.'}`);
}
// The round being played: 0 before the start, more than N once finished. Works on any phone, whatever its time zone.
const round=()=>E.trial?at:Date.now()<START?0:Math.min(N+1,Math.floor((Date.now()-START)/LEN)+1);
let shown=-1;
function draw(){
  const cur=shown=round();
  $('pick').hidden=!!me;$('next').hidden=$('minebox').hidden=!me;$('info').hidden=!!me;
  if(me){
    const gone=E.gone[me],d=day(me),n=d.find(x=>x.c&&x.r>=cur),msg=gone?[`<b>You are down as not playing.</b> ${gone.length?and(gone)+(gone.length>1?' have':' has')+' taken your matches. ':''}If that is wrong, tell the organiser.`]:notes(d);
    $('who').textContent=me;$('note').hidden=!msg.length;$('note').innerHTML=msg.map(x=>`<p>${x}</p>`).join('');
    $('minebox').hidden=!!gone;
    const play=n&&n.r===cur,rest=n&&cur&&!play,then=n&&d.find(x=>x.c&&x.r>n.r),where=x=>`court ${x.c} at ${x.swap?E.warmUpSwap.time:x.t}`;
    $('when').textContent=gone?'':!n?'That was your last match. Thanks for playing!':play?(n.swap?`Now: go to court ${n.c}`:`Now: you are on court ${n.c}`):rest?'Now: you are resting':`First up: ${where(n)}`;
    $('then').textContent=gone||!n?'':play?(n.intro?'Intro to Padel':n.swap?'Come on '+E.warmUpSwap.time:`With ${n.with}, against ${and(n.opp)}`)+`, until ${T[n.r]}.`+(then?then.r===n.r+1?then.c===n.c?` Then stay on court ${n.c} for the next round.`:` Then go straight to ${where(then)}.`:` Then you rest until ${then.t}.`:' This is your last match.'):rest?`Next: ${where(n)}${n.with?', with '+n.with:''}.`:n.with?`With ${n.with}, against ${and(n.opp)}.`:'';
    $('court').style.opacity=rest?.45:1; // resting: the court shown is the next one, not where to be now
    const sw=n&&n.swap&&M.find(m=>m[0]===1&&m[1]===n.c);
    $('court').innerHTML=!n||gone?'':n.intro?intro:sw?court(sw[2],sw[3])+'<p>Warm-up swap: come on for one of these players halfway through.</p>':court([me,n.with],n.opp)+(n.cover?`<p><b>Cover match for ${n.cover}.</b>${n.warm?'':' These points do not count towards your total.'}</p>`:'');
    $('mine').innerHTML=d.map(x=>{const back=d.find(y=>y.r>x.r&&y.c);return`<li class="${x.c?'':'off'} ${x.r<cur?'past':''}"><span class="time">${x.t}</span><div><b>${x.intro?'Intro to Padel':x.swap?'Warm-up swap, '+E.warmUpSwap.time:x.c?'With '+x.with:'Break'}</b>${x.r===cur?' <span class="now">Now</span>':''}${x.cover?' <span class="cov">Cover</span>':''}<div class="s">${x.intro?'Learn the basics before your matches':x.swap?'Swap in for one player halfway through. Not scored.':x.c?`Against ${and(x.opp)}${x.warm?'. Warm up, not scored.':''}${x.cover?`<br><b>Covering for ${x.cover}.${x.warm?'':' Points do not count for you.'}</b>`:''}`:back?'Back on at '+back.t:'No more matches'}</div></div>${x.c?`<span class="ct">Court ${x.c}</span>`:''}</li>`}).join('');
  }
  const nm=n=>n===me?`<mark>${n}</mark>`:n;
  $('all').innerHTML=T.slice(0,N).map((t,i)=>`<section class="${i+1<cur?'past':''}"><h3>${t} Round ${i+1}${isWarm(i+1)?', warm up':''}${i+1===cur?' <span class="now">Now</span>':''}</h3><ol>${M.filter(m=>m[0]===i+1).map(m=>`<li><span class="ct">Court ${m[1]}</span><span>${and(m[2].map(nm))} <span class="s">v</span> ${and(m[3].map(nm))}</span></li>`).join('')}${E.intro?.rounds.includes(i+1)?`<li><span class="ct">Court ${E.intro.court}</span><span>Intro to Padel: ${E.intro.players.map(nm).join(', ')}</span></li>`:''}</ol></section>`).join('');
}
const KEY='saps-card';
const save=v=>{try{localStorage.setItem(KEY,v)}catch{}};
const load=()=>{try{return localStorage.getItem(KEY)}catch{}};
const find=s=>[...E.players,...Object.keys(E.gone)].find(n=>slug(n)===s)||null;
$('name').textContent=E.name;$('day').textContent=E.when;$('venue').textContent=E.venue;$('address').textContent=E.address;
$('map').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(E.venue+', '+E.address);
$('up').textContent=`Updated ${E.updated}. This card moves on by itself each round. Reload it to check for fixture changes.`;
$('trial').hidden=!E.trial;$('at').innerHTML='<option value="play">automatically, 8 seconds a round</option>'+['before the start',...T.slice(0,N).map((t,i)=>`in round ${i+1}, ${t}`),'after the last match'].map((x,i)=>`<option value="${i}">${x}</option>`).join('');
let playing;
$('at').onchange=e=>{clearInterval(playing);if(e.target.value==='play'){at=0;playing=setInterval(()=>{at>N?clearInterval(playing):at++;tick()},8000)}else at=+e.target.value;draw()};
$('at').value='0';
$('names').innerHTML=E.players.map(n=>`<button id="p-${slug(n)}">${n}</button>`).join('');
$('names').onclick=e=>{const b=e.target.closest('button');if(b){me=find(b.id.slice(2));save(slug(me));location.hash=slug(me);draw();$('change').focus({preventScroll:true});scrollTo(0,0)}};
$('change').onclick=()=>{me=null;save('');location.hash='everyone';draw();$('names').firstChild.focus()};
addEventListener('hashchange',()=>{const f=find(location.hash.slice(1));if(f!==me){me=f;draw()}});
me=find(location.hash.slice(1))||(location.hash==='#everyone'?null:find(load()));
draw();
// Move on as soon as a new round starts, and again when the phone is unlocked or the page is reopened.
const tick=()=>{if(round()!==shown)draw()};
setInterval(tick,1000);document.addEventListener('visibilitychange',tick);addEventListener('pageshow',tick);
