// The player on the single-file audiobook pages. The page sets, before this script:
//   CH     chapters: t = title, s = start in seconds from the beginning of the book
//   PARTS  the audio files that make up the book: f = file name, s = where it starts in the book
//   DIR, TOTAL, KEY, ALBUM, COVER  audio folder, length in seconds, name of the saved place, book title, cover picture
// The slider covers only the chapter that is playing, so a slip of the finger cannot leave it.
document.getElementById('player').innerHTML=`
  <p id="now" role="status"></p>
  <audio id="a" preload="none"></audio>
  <input id="seek" type="range" min="0" step="1" value="0" aria-label="Place in this chapter">
  <div class="times"><span id="cur"></span><span id="whole"></span><span id="tot"></span></div>
  <button class="btn" id="pp">Pause</button>
  <div class="skips"><button id="back">Back 15 seconds</button><button id="fwd">Forward 30 seconds</button></div>
  <button id="undo" hidden><b>Undo jump</b><span id="undoTo"></span></button>
  <button id="rate"></button>`;
const $=(id)=>document.getElementById(id), a=$('a');
let place=0, part=-1, pending=null, wanted=false, lastSave=0, now=-1, speed=1;
let drag=-1;                                  // chapter whose slider is under the finger, -1 if none
let trail=[], heard=0, lastT=0, settled=true; // places to undo to; seconds listened since the last jump; true if that place is one to come back to
try{place=parseFloat(localStorage.getItem(KEY))||0}catch(e){}
try{trail=(JSON.parse(localStorage.getItem(KEY+'-undo'))||[]).filter(Number.isFinite)}catch(e){}

const two=(n)=>String(n).padStart(2,'0');
const fmt=(s)=>Math.floor(s/3600)+':'+two(Math.floor(s%3600/60))+':'+two(Math.floor(s%60));
const short=(s)=>s<3600?Math.floor(s/60)+':'+two(Math.floor(s%60)):fmt(s);
const last=(list,t)=>{let k=0;list.forEach((c,i)=>{if(t>=c.s)k=i});return k};
const chapter=(t)=>last(CH,t+0.3);
const len=(k)=>(k+1<CH.length?CH[k+1].s:TOTAL)-CH[k].s;
const time=()=>part<0?place:PARTS[part].s+(pending!=null?pending:a.currentTime);

CH.forEach((c)=>{
  const li=document.createElement('li'), b=document.createElement('button'), t=document.createElement('span');
  b.textContent=c.t; t.textContent=fmt(c.s); b.append(t);
  b.onclick=()=>{jump(c.s);start(c.s)};
  li.append(b); $('list').append(li); c.b=b;
});

// Go to a time in the whole book, opening the part it is in
function go(t){
  t=Math.min(Math.max(0,t),TOTAL-1);
  const p=last(PARTS,t+0.05), x=Math.max(0,t-PARTS[p].s);
  if(p!==part){part=p;pending=x;a.src=DIR+PARTS[p].f;a.load()}
  else if(a.readyState>0)a.currentTime=x; else pending=x;
  if(wanted)play();
  mark();
}
function play(){wanted=true;a.play().catch((e)=>{if(e.name==='NotAllowedError'){wanted=false;$('pp').textContent='Play'}})}
function start(t){
  $('player').hidden=false; $('play').hidden=true;
  wanted=true; go(t);
}

// Remember where the listener was before a jump to time t. Jumps made one after the other,
// with hardly any listening between them, are undone together.
function jump(t){
  const from=time();
  if(from<=10&&!trail.length||Math.abs(t-from)<3)return;
  if(settled||heard>=10||!trail.length)trail=[...trail,from].slice(-10);
  heard=0; settled=false; showUndo();
}
function undo(){
  const from=time(), t=trail.pop();
  if(heard>=120)trail.push(from); // pressed by mistake after a long listen: the same button leads back
  heard=0; settled=true;
  go(t); save(true); showUndo();
}
function showUndo(){
  $('undo').hidden=!trail.length;
  if(trail.length){const t=trail[trail.length-1],k=chapter(t);$('undoTo').textContent='Back to '+short(Math.max(0,t-CH[k].s))+' in '+CH[k].t}
  try{localStorage.setItem(KEY+'-undo',JSON.stringify(trail))}catch(e){}
}

function mark(){
  const t=time(), k=chapter(t), x=Math.max(0,t-CH[k].s);
  if(drag<0){
    $('seek').max=Math.max(1,Math.floor(len(k))); $('seek').value=x;
    $('cur').textContent=short(x); $('tot').textContent=short(len(k));
    $('whole').textContent='Whole book '+fmt(t);
  }
  if('mediaSession' in navigator)try{navigator.mediaSession.setPositionState({duration:len(k),position:Math.min(x,len(k)),playbackRate:speed})}catch(e){}
  if(k===now)return;
  now=k; $('now').textContent=CH[k].t;
  CH.forEach((c,i)=>c.b.classList.toggle('on',i===k));
  if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:CH[k].t,artist:'Brian Faul',album:ALBUM,artwork:[{src:new URL(COVER,location.href).href,type:'image/jpeg'}]});
}
function save(force){
  if(part<0||pending!=null)return;
  const n=Date.now(); if(!force&&n-lastSave<4000)return;
  lastSave=n; try{localStorage.setItem(KEY,a.ended&&part===PARTS.length-1?0:time())}catch(e){}
}
// Go to x seconds into chapter k, never past its end
function within(k,x){const t=CH[k].s+Math.min(Math.max(0,x),Math.max(0,len(k)-1));jump(t);go(t)}

if(place>10)$('play').textContent='Carry on listening';
showUndo();
const SPEEDS=[1,1.25,1.5,1.75,2,0.75];
const showSpeed=()=>{$('rate').textContent='Speed: '+(speed===1?'normal':speed+' times')};
showSpeed();
$('rate').onclick=()=>{speed=SPEEDS[(SPEEDS.indexOf(speed)+1)%SPEEDS.length];a.playbackRate=speed;showSpeed();mark()};
$('play').onclick=()=>start(place>10?place-3:0);
$('pp').onclick=()=>{if(wanted){wanted=false;a.pause()}else if(a.ended)start(0);else play()};
$('back').onclick=()=>go(time()-15);
$('fwd').onclick=()=>go(time()+30);
$('undo').onclick=undo;
$('seek').addEventListener('input',()=>{if(drag<0)drag=now;const x=+$('seek').value;$('cur').textContent=short(x);$('whole').textContent='Whole book '+fmt(CH[drag].s+x)});
$('seek').addEventListener('change',()=>{const k=drag<0?now:drag;drag=-1;within(k,+$('seek').value)});
// A slide that ends where it began sends no change event
for(const e of ['pointerup','pointercancel','touchend','touchcancel'])$('seek').addEventListener(e,()=>setTimeout(()=>{if(drag>=0){drag=-1;mark()}},50));
a.addEventListener('loadedmetadata',()=>{a.playbackRate=speed;if(pending!=null){const t=pending;pending=null;if(t>0)a.currentTime=t}});
a.addEventListener('play',()=>{wanted=true;$('pp').textContent='Pause';mark()});
a.addEventListener('pause',()=>{if(a.ended)return;if(pending==null)wanted=false;if(!wanted)$('pp').textContent='Play';save(true)});
a.addEventListener('timeupdate',()=>{const t=time(),d=t-lastT;lastT=t;if(d>0&&d<3)heard+=d;mark();save(false)});
a.addEventListener('ended',()=>{if(part<PARTS.length-1){wanted=true;go(PARTS[part+1].s)}else{wanted=false;$('pp').textContent='Play';save(true)}});
a.addEventListener('error',()=>{$('now').textContent='The audio did not load. Check your internet, then open this page again.'});
document.addEventListener('visibilitychange',()=>{if(document.hidden)save(true)});
// The slider in the phone's notification and on its lock screen follows the same chapter
if('mediaSession' in navigator)for(const [k,f] of [['play',play],['pause',()=>{wanted=false;a.pause()}],['seekbackward',()=>$('back').onclick()],['seekforward',()=>$('fwd').onclick()],['seekto',(d)=>within(now,d.seekTime)]])try{navigator.mediaSession.setActionHandler(k,f)}catch(e){}
