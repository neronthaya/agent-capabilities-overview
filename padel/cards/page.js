// E holds the event details and one locked card per player. Opening a card adds that player's own matches to it.
let M=[];
const T=E.times,N=T.length-1,START=Date.parse(E.start),LEN=9e5;
const $=i=>document.getElementById(i),slug=n=>n.toLowerCase().replace(/ /g,'-');
let me=null,ask=null,at=0; // ask: the name waiting for its code. at: the round being previewed in a trial, 0 before the start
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
  $('pick').hidden=!!(me||ask);$('lock').hidden=!!me||!ask;$('next').hidden=$('minebox').hidden=!me;$('info').hidden=!!me;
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
}
// The food token. Used or not is kept on this phone only.
const TK=()=>'saps-token-'+E.start.slice(0,10)+'-'+slug(me),used={};
const usedAt=()=>{try{return localStorage.getItem(TK())||used[TK()]}catch{return used[TK()]}};
function token(){
  const k=me&&E.token;$('treat').hidden=!k;if(!k)return;
  const t=usedAt();
  $('tme').textContent=me;$('titem').textContent='1 '+k.item;$('thow').textContent=t?`Used at ${t}`:`Show this to ${k.from} to collect it.`;
  document.querySelector('.ticket').classList.toggle('used',!!t);$('use').hidden=!!t;$('sure').hidden=true;$('reset').hidden=!t||!E.trial;
}
$('use').onclick=()=>{$('use').hidden=true;$('sure').hidden=false;$('no').focus()};
$('no').onclick=()=>{token();$('use').focus()};
$('yes').onclick=()=>{const t=new Date().toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit'});used[TK()]=t;try{localStorage.setItem(TK(),t)}catch{}token()};
$('reset').onclick=()=>{delete used[TK()];try{localStorage.removeItem(TK())}catch{}token()};
const KEY='saps-card';
const save=v=>{try{localStorage.setItem(KEY,v)}catch{}};
const load=()=>{try{return localStorage.getItem(KEY)}catch{}};
const find=s=>Object.keys(E.cards).find(n=>slug(n)===s)||null;
$('name').textContent=E.name;$('day').textContent=E.when;$('venue').textContent=E.venue;$('address').textContent=E.address;
$('map').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(E.venue+', '+E.address);
$('up').textContent=`Updated ${E.updated}. This card moves on by itself each round. Reload it to check for fixture changes.`;
$('trial').hidden=!E.trial;$('at').innerHTML='<option value="play">automatically, 8 seconds a round</option>'+['before the start',...T.slice(0,N).map((t,i)=>`in round ${i+1}, ${t}`),'after the last match'].map((x,i)=>`<option value="${i}">${x}</option>`).join('');
let playing;
$('at').onchange=e=>{clearInterval(playing);if(e.target.value==='play'){at=0;playing=setInterval(()=>{at>N?clearInterval(playing):at++;tick()},8000)}else at=+e.target.value;draw()};
$('at').value='0';
$('names').innerHTML=E.players.map(n=>`<button id="p-${slug(n)}">${n}</button>`).join('');
// Unlock one card. Gives null when the code is wrong.
async function open(n,code){
  const b=Uint8Array.from(atob(E.cards[n]),c=>c.charCodeAt(0)),k=await crypto.subtle.importKey('raw',new TextEncoder().encode(code),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:b.slice(0,16),iterations:E.slow},k,{name:'AES-GCM',length:256},false,['decrypt']);
  try{return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(16,28)},key,b.slice(28))))}catch{return null}
}
let turn=0; // ignores an answer that arrives after the player has moved to another name
async function unlock(n,code,kept){
  const mine=++turn;$('go').disabled=true;$('bad').textContent='';$('go').textContent='Opening';
  let card,broke;try{card=await open(n,code)}catch{broke=true}
  if(mine!==turn)return;
  $('go').disabled=false;$('go').textContent='Open my card';
  if(!card){$('code').value='';if(!kept||broke)$('bad').textContent=broke?'This browser could not open the card. Try Safari or Chrome.':'That code does not match '+n+'. Check it and try again.';if(!kept)$('code').focus();if(kept&&!broke)save('');return}
  Object.assign(E,card);M=card.matches;me=n;ask=null;save(slug(n)+' '+code);draw();token();
  if(!kept){$('change').focus({preventScroll:true});scrollTo(0,0)}
}
// Show the name list, or ask for one name's code. This phone remembers the last code that worked.
function choose(n){
  turn++;me=null;M=[];ask=n;E.gone={};E.intro=E.warmUpSwap=E.token=null;token();
  $('go').disabled=false;$('go').textContent='Open my card';$('code').value='';$('bad').textContent='';
  if(n){$('hello').textContent='Hi '+n;const [s,c]=(load()||'').split(' ');if(s===slug(n)&&c)unlock(n,c,true)}
  draw();
}
$('names').onclick=e=>{const b=e.target.closest('button');if(b){const n=find(b.id.slice(2));choose(n);location.hash=slug(n);scrollTo(0,0);$('code').focus({preventScroll:true})}};
$('lock').onsubmit=e=>{e.preventDefault();const c=$('code').value;if(/^\d{3}$/.test(c))unlock(ask,c);else{$('bad').textContent='Enter the 3 digits you were given.';$('code').focus()}};
$('code').oninput=()=>{const c=$('code').value=$('code').value.replace(/\D/g,'').slice(0,3);$('bad').textContent='';if(c.length===3)unlock(ask,c)};
const leave=()=>{save('');choose(null);location.hash='everyone';$('names').firstChild.focus()};
$('change').onclick=$('back').onclick=leave;
addEventListener('hashchange',()=>{const f=find(location.hash.slice(1));if(f!==(me||ask))choose(f)});
choose(find(location.hash.slice(1))||(location.hash==='#everyone'?null:find((load()||'').split(' ')[0])));
// Move on as soon as a new round starts, and again when the phone is unlocked or the page is reopened.
const tick=()=>{if(round()!==shown)draw()};
setInterval(tick,1000);document.addEventListener('visibilitychange',tick);addEventListener('pageshow',tick);
