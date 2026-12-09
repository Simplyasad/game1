const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const ui = {
  overlay: document.querySelector('#overlay'), title: document.querySelector('#panelTitle'),
  text: document.querySelector('#panelText'), button: document.querySelector('#primaryButton'),
  hud: document.querySelector('#hud'), time: document.querySelector('#time'),
  scoreboard: document.querySelector('#scoreboard'), boostFill: document.querySelector('#boostFill'),
  boostText: document.querySelector('#boostText'), toast: document.querySelector('#toast'),
  touchControls: document.querySelector('#touchControls'), pad: document.querySelector('#touchPad'),
  knob: document.querySelector('#padKnob'), touchBoost: document.querySelector('#touchBoost'),
};

const W = 960, H = 600, LEFT = 73, RIGHT = 887, TOP = 74, BOTTOM = 526;
const ROUND_TIME = 60;
const C = { ink:'#17172f', cream:'#fff8e8', yellow:'#ffbf36', pink:'#f24981', teal:'#81e3d0', blue:'#54a7e6', purple:'#a777ed' };
const roster = [
  {name:'YOU', color:C.pink, accent:'#ffabc4', x:200, y:300, angle:0},
  {name:'ZIG', color:C.yellow, accent:'#ffe39a', x:760, y:170, angle:Math.PI},
  {name:'NOVA', color:C.teal, accent:'#c0fff1', x:760, y:430, angle:Math.PI},
  {name:'BOOP', color:C.purple, accent:'#d9bcff', x:475, y:300, angle:Math.PI/2},
];
const posts = [{x:343,y:211,r:28},{x:615,y:211,r:28},{x:343,y:389,r:28},{x:615,y:389,r:28}];
const keys = new Set();
const touch = {x:0,y:0,active:false,id:null};
let mode = 'menu', karts = [], sparks = [], pickup = null, pickupDelay = 5;
let timeLeft = ROUND_TIME, frameTime = 0, last = 0, shake = 0, flash = 0, toastTime = 0;
let boostHeld = false, audio = null, finish = null;

const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const rand = (a,b) => a + Math.random()*(b-a);
const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const roundRect = (x,y,w,h,r) => { ctx.beginPath(); ctx.roundRect(x,y,w,h,r); };
function sound(freq=440, duration=.08, type='square', volume=.04) {
  try {
    audio ??= new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended') audio.resume();
    const osc=audio.createOscillator(), gain=audio.createGain();
    osc.type=type; osc.frequency.setValueAtTime(freq,audio.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(70,freq*.55),audio.currentTime+duration);
    gain.gain.setValueAtTime(volume,audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);
    osc.connect(gain).connect(audio.destination); osc.start(); osc.stop(audio.currentTime+duration);
  } catch { /* Audio is optional. */ }
}
function showToast(message, seconds=1.2) { ui.toast.textContent=message; ui.toast.hidden=false; toastTime=seconds; }
function showPanel(title,text,button) {
  ui.title.textContent=title; ui.text.textContent=text; ui.button.firstChild.textContent=button+' ';
  ui.overlay.hidden=false; ui.touchControls.hidden=true; ui.button.focus();
}
function makeKart(data,i) {
  return {...data, id:i, vx:0, vy:0, score:0, radius:28, boost:1, boosting:0,
    stun:0, hitCooldown:0, bump:0, aiTurn:rand(0,7), aiOffset:rand(-1,1), trail:[]};
}
function startGame() {
  karts=roster.map(makeKart); sparks=[]; pickup=null; pickupDelay=3;
  timeLeft=ROUND_TIME; frameTime=0; shake=0; flash=0; boostHeld=false;
  mode='playing'; ui.overlay.hidden=true; ui.hud.hidden=false;
  ui.touchControls.hidden=!matchMedia('(pointer: coarse)').matches;
  showToast('BUMP YOUR WAY TO FIRST!',1.6); updateHud(); sound(520,.12,'sawtooth',.035);
}
function finishGame() {
  mode='finished'; const ranked=[...karts].sort((a,b)=>b.score-a.score);
  const place=ranked.findIndex(k=>k.id===0)+1;
  let best=0; try { best=Number(localStorage.getItem('bump-city-best')||0); if(karts[0].score>best){best=karts[0].score;localStorage.setItem('bump-city-best',String(best));} } catch {best=karts[0].score;}
  const title=place===1?'Arena champion!':place===2?'So close, racer!':'Back to the bumper!';
  const line=`${place===1?'You took first place!':`You finished #${place}.`} ${karts[0].score} points · Best ${best}. Ready for another round?`;
  showPanel(title,line,'PLAY AGAIN'); sound(place===1?850:320,.3,'triangle',.06);
}
function pause() {
  if(mode==='playing'){mode='paused';showPanel('Pit stop!','Catch your breath. The clock is stopped.','RESUME');}
  else if(mode==='paused'){mode='playing';ui.overlay.hidden=true;ui.touchControls.hidden=!matchMedia('(pointer: coarse)').matches;}
}
ui.button.addEventListener('click',()=>{if(mode==='paused') pause(); else startGame();});
window.addEventListener('keydown',e=>{
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Escape'].includes(e.code)) e.preventDefault();
  if(e.code==='Escape'){pause();return;}
  keys.add(e.code);
  if(e.code==='Space'&&!e.repeat) boostHeld=true;
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{keys.clear();if(mode==='playing')pause();});

ui.pad.addEventListener('pointerdown',e=>{touch.active=true;touch.id=e.pointerId;ui.pad.setPointerCapture(e.pointerId);updateTouch(e);});
ui.pad.addEventListener('pointermove',e=>{if(touch.active&&e.pointerId===touch.id)updateTouch(e);});
for(const event of ['pointerup','pointercancel']) ui.pad.addEventListener(event,()=>{touch.active=false;touch.x=touch.y=0;ui.knob.style.transform='translate(0,0)';});
function updateTouch(e){const r=ui.pad.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2, dx=e.clientX-cx,dy=e.clientY-cy,m=Math.max(1,Math.hypot(dx,dy));touch.x=dx/m*Math.min(1,m/35);touch.y=dy/m*Math.min(1,m/35);ui.knob.style.transform=`translate(${touch.x*26}px,${touch.y*26}px)`;}
ui.touchBoost.addEventListener('pointerdown',e=>{e.preventDefault();boostHeld=true;});

function inputVector(){let x=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);let y=(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);if(touch.active){x=touch.x;y=touch.y;}const mag=Math.hypot(x,y);return mag>1?{x:x/mag,y:y/mag}:{x,y};}
function particles(x,y,color,count=12,power=120){for(let i=0;i<count;i++){const a=rand(0,Math.PI*2),v=rand(power*.3,power);sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rand(.25,.65),max:.65,color,r:rand(2,5)});}}
function turbo(k){if(k.boost<.98||k.boosting>0)return;let dx=Math.cos(k.angle),dy=Math.sin(k.angle);if(k.id===0){const v=inputVector();if(Math.hypot(v.x,v.y)>.15){dx=v.x;dy=v.y;}} k.vx=dx*570;k.vy=dy*570;k.boost=0;k.boosting=.42;shake=8;particles(k.x-dx*23,k.y-dy*23,C.yellow,16,190);sound(260,.25,'sawtooth',.06);showToast(k.id===0?'TURBO TIME!':'INCOMING TURBO!',.65);}
function steer(k,x,y,dt,max=255){const mag=Math.hypot(x,y);if(mag>.1){x/=mag;y/=mag;const target=Math.atan2(y,x);let diff=Math.atan2(Math.sin(target-k.angle),Math.cos(target-k.angle));k.angle+=clamp(diff,-dt*9,dt*9);const accel=k.boosting>0?90:720;k.vx+=(x*max-k.vx)*Math.min(1,accel*dt/Math.max(max,Math.hypot(k.vx,k.vy)));k.vy+=(y*max-k.vy)*Math.min(1,accel*dt/Math.max(max,Math.hypot(k.vx,k.vy)));} else {const friction=Math.exp(-3.4*dt);k.vx*=friction;k.vy*=friction;} }
function bounceWall(k){const r=k.radius+3;let hit=false;if(k.x<LEFT+r){k.x=LEFT+r;k.vx=Math.abs(k.vx)*.75;hit=true;}if(k.x>RIGHT-r){k.x=RIGHT-r;k.vx=-Math.abs(k.vx)*.75;hit=true;}if(k.y<TOP+r){k.y=TOP+r;k.vy=Math.abs(k.vy)*.75;hit=true;}if(k.y>BOTTOM-r){k.y=BOTTOM-r;k.vy=-Math.abs(k.vy)*.75;hit=true;}if(hit){k.bump=.14;particles(k.x,k.y,C.cream,5,65);sound(130,.055,'square',.015);}}
function collidePost(k,p){const dx=k.x-p.x,dy=k.y-p.y,d=Math.hypot(dx,dy),min=k.radius+p.r;if(d>=min)return;const nx=d?dx/d:1,ny=d?dy/d:0;k.x=p.x+nx*min;k.y=p.y+ny*min;const toward=k.vx*nx+k.vy*ny;if(toward<0){k.vx-=toward*1.8*nx;k.vy-=toward*1.8*ny;if(toward < -90){particles(k.x-nx*k.radius,k.y-ny*k.radius,C.cream,6,90);sound(175,.075,'triangle',.025);}}}
function collideKarts(a,b){const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),min=a.radius+b.radius;if(d>=min)return;const nx=d?dx/d:1,ny=d?dy/d:0,over=(min-d)/2;a.x-=nx*over;b.x+=nx*over;a.y-=ny*over;b.y+=ny*over;
  const driveA=a.vx*nx+a.vy*ny,driveB=-(b.vx*nx+b.vy*ny);
  const rel=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
  if(rel>0){const impulse=rel*.94;a.vx-=nx*impulse;a.vy-=ny*impulse;b.vx+=nx*impulse;b.vy+=ny*impulse;}
  if(rel>120&&Math.max(driveA,driveB)>100&&a.hitCooldown<=0&&b.hitCooldown<=0){
    const winner=driveA>=driveB?a:b, points=winner.id===0?(winner.boosting>0?25:15):(winner.boosting>0?10:5);
    winner.score+=points;a.hitCooldown=b.hitCooldown=1.15;a.bump=b.bump=.23;
    shake=Math.min(13,3+rel*.023);flash=.12;
    particles((a.x+b.x)/2,(a.y+b.y)/2,winner.color,22,210);
    sound(110+Math.min(200,rel),.15,'square',.06);
    showToast(winner.id===0?`+${points} BIG BUMP!`:`${winner.name} +${points}!`,.8);
    updateHud();
  }
}
function spawnPickup(){for(let attempt=0;attempt<30;attempt++){const x=rand(160,800),y=rand(145,455);if(posts.every(p=>Math.hypot(x-p.x,y-p.y)>p.r+50)&&karts.every(k=>Math.hypot(x-k.x,y-k.y)>60)){pickup={x,y,life:13,phase:0};return;}}}
function update(dt){frameTime+=dt;timeLeft=Math.max(0,timeLeft-dt);if(timeLeft===0){finishGame();return;}
  if(toastTime>0){toastTime-=dt;if(toastTime<=0)ui.toast.hidden=true;}
  shake=Math.max(0,shake-25*dt);flash=Math.max(0,flash-dt);
  if(pickup){pickup.life-=dt;pickup.phase+=dt*5;if(pickup.life<=0){pickup=null;pickupDelay=rand(3,5);}}
  else {pickupDelay-=dt;if(pickupDelay<=0)spawnPickup();}
  const v=inputVector(); const player=karts[0];steer(player,v.x,v.y,dt,270);
  if(boostHeld){turbo(player);boostHeld=false;}
  for(let i=1;i<karts.length;i++){
    const k=karts[i];k.aiTurn-=dt;if(k.aiTurn<=0){k.aiTurn=rand(1.4,3);k.aiOffset=rand(-1,1);}
    let target=player;
    if(pickup&&k.boost<.4&&dist(k,pickup)<260)target=pickup;
    else if(dist(k,player)>350)target=karts[(i%3)+1]===k?karts[0]:karts[(i%3)+1];
    const dx=target.x-k.x+k.aiOffset*65,dy=target.y-k.y+k.aiOffset*40;
    steer(k,dx,dy,dt,150+i*8);
    if(k.boost>=1&&dist(k,target)<220&&Math.random()<dt*.18)turbo(k);
  }
  for(const k of karts){k.boost=clamp(k.boost+dt/6.5,0,1);k.boosting=Math.max(0,k.boosting-dt);k.hitCooldown=Math.max(0,k.hitCooldown-dt);k.bump=Math.max(0,k.bump-dt);k.x+=k.vx*dt;k.y+=k.vy*dt;bounceWall(k);for(const p of posts)collidePost(k,p);if(Math.hypot(k.vx,k.vy)>50){k.trail.push({x:k.x,y:k.y,life:.28});if(k.trail.length>8)k.trail.shift();}for(const t of k.trail)t.life-=dt;k.trail=k.trail.filter(t=>t.life>0);}
  for(let i=0;i<karts.length;i++)for(let j=i+1;j<karts.length;j++)collideKarts(karts[i],karts[j]);
  if(pickup)for(const k of karts)if(dist(k,pickup)<k.radius+23){k.boost=1;k.score+=5;particles(pickup.x,pickup.y,C.yellow,18,150);sound(760,.18,'sine',.05);showToast(k.id===0?'+5 TURBO PICKUP!':`${k.name} GOT TURBO!`,1);pickup=null;pickupDelay=rand(5,8);updateHud();break;}
  for(const p of sparks){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.exp(-3*dt);p.vy*=Math.exp(-3*dt);p.life-=dt;}sparks=sparks.filter(p=>p.life>0);
  updateHud();
}
function updateHud(){const seconds=Math.ceil(timeLeft);ui.time.textContent=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;ui.scoreboard.innerHTML=karts.map(k=>`<div class="score-item ${k.id===0?'you':''}"><span class="score-dot" style="background:${k.color}"></span>${k.id===0?'YOU':k.name} ${k.score}</div>`).join('');const b=karts[0]?.boost??1;ui.boostFill.style.width=`${Math.round(b*100)}%`;ui.boostText.textContent=b>=.98?'READY':`${Math.round(b*100)}%`;}

function drawFloor(){
  ctx.fillStyle='#252447';ctx.fillRect(0,0,W,H);
  for(let x=12;x<W;x+=44)for(let y=15;y<H;y+=44){ctx.fillStyle=(x+y)%3?'#363461':'#423866';ctx.beginPath();ctx.arc(x,y,2.3,0,7);ctx.fill();}
  ctx.fillStyle='#221f3d';roundRect(30,28,900,544,65);ctx.fill();
  ctx.fillStyle=C.pink;roundRect(41,38,878,524,62);ctx.fill();
  ctx.fillStyle=C.cream;roundRect(52,49,856,502,56);ctx.fill();
  ctx.fillStyle='#433a79';roundRect(64,61,832,478,47);ctx.fill();
  ctx.strokeStyle='#7969a4';ctx.lineWidth=3;ctx.setLineDash([9,14]);roundRect(91,88,778,424,28);ctx.stroke();ctx.setLineDash([]);
  ctx.strokeStyle='#6b5c9a';ctx.lineWidth=4;ctx.beginPath();ctx.arc(480,300,98,0,7);ctx.stroke();
  ctx.fillStyle='#514482';ctx.beginPath();ctx.arc(480,300,58,0,7);ctx.fill();
  ctx.fillStyle='#6c58a0';ctx.beginPath();ctx.arc(480,300,42,0,7);ctx.fill();
  ctx.save();ctx.translate(480,300);ctx.rotate(-.18);ctx.fillStyle='#292748';ctx.font='900 36px Barlow Condensed, Impact';ctx.textAlign='center';ctx.fillText('BUMP!',0,12);ctx.restore();
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2,x=480+391*Math.cos(a),y=300+207*Math.sin(a);ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle=i%2?C.yellow:C.teal;roundRect(-12,-4,24,8,3);ctx.fill();ctx.restore();}
  for(const p of posts)drawPost(p);
}
function drawPost(p){ctx.fillStyle='#1e1c35';ctx.beginPath();ctx.ellipse(p.x+5,p.y+8,p.r+6,p.r*.75,0,0,7);ctx.fill();ctx.fillStyle=C.yellow;ctx.beginPath();ctx.arc(p.x,p.y,p.r+4,0,7);ctx.fill();ctx.fillStyle=C.ink;ctx.beginPath();ctx.arc(p.x,p.y,p.r-4,0,7);ctx.fill();ctx.fillStyle=C.cream;ctx.beginPath();ctx.arc(p.x,p.y,p.r-11,0,7);ctx.fill();ctx.fillStyle=C.pink;ctx.beginPath();ctx.arc(p.x,p.y,p.r-17,0,7);ctx.fill();}
function drawKart(k){
  for(const t of k.trail){ctx.globalAlpha=t.life*.75;ctx.fillStyle=k.color;ctx.beginPath();ctx.arc(t.x,t.y,7,0,7);ctx.fill();}ctx.globalAlpha=1;
  ctx.save();ctx.translate(k.x,k.y);ctx.rotate(k.angle);if(k.bump>0)ctx.scale(1.08,.9);
  ctx.fillStyle='#17172f66';ctx.beginPath();ctx.ellipse(6,9,34,24,0,0,7);ctx.fill();
  ctx.fillStyle=C.ink;for(const yy of [-22,22]){roundRect(-17,yy-9,13,18,4);ctx.fill();roundRect(11,yy-9,13,18,4);ctx.fill();}
  ctx.fillStyle=k.color;roundRect(-29,-22,58,44,16);ctx.fill();ctx.lineWidth=4;ctx.strokeStyle=C.ink;ctx.stroke();
  ctx.fillStyle=k.accent;roundRect(1,-17,19,34,8);ctx.fill();
  ctx.fillStyle=C.ink;ctx.beginPath();ctx.arc(-8,0,14,0,7);ctx.fill();ctx.fillStyle=C.cream;ctx.beginPath();ctx.arc(-8,0,9,0,7);ctx.fill();
  ctx.fillStyle=C.ink;roundRect(24,-13,7,26,3);ctx.fill();ctx.fillStyle=C.cream;ctx.beginPath();ctx.arc(25,-11,3,0,7);ctx.arc(25,11,3,0,7);ctx.fill();
  if(k.boosting>0){ctx.fillStyle=C.yellow;ctx.beginPath();ctx.moveTo(-29,-12);ctx.lineTo(-48,0);ctx.lineTo(-29,12);ctx.fill();ctx.fillStyle=C.cream;ctx.beginPath();ctx.moveTo(-29,-6);ctx.lineTo(-39,0);ctx.lineTo(-29,6);ctx.fill();}
  ctx.restore();
  ctx.textAlign='center';ctx.font='800 12px DM Sans, Arial';ctx.lineWidth=3;ctx.strokeStyle=C.ink;ctx.strokeText(k.name,k.x,k.y-39);ctx.fillStyle=k.id===0?C.cream:k.color;ctx.fillText(k.name,k.x,k.y-39);
  if(k.id===0){ctx.fillStyle=C.yellow;ctx.beginPath();ctx.moveTo(k.x,k.y-64);ctx.lineTo(k.x-8,k.y-76);ctx.lineTo(k.x+8,k.y-76);ctx.fill();}
}
function drawPickup(){if(!pickup)return;const pulse=Math.sin(pickup.phase)*3;ctx.fillStyle='#17172f77';ctx.beginPath();ctx.arc(pickup.x+4,pickup.y+7,25+pulse,0,7);ctx.fill();ctx.fillStyle=C.yellow;ctx.beginPath();ctx.arc(pickup.x,pickup.y,24+pulse,0,7);ctx.fill();ctx.strokeStyle=C.ink;ctx.lineWidth=4;ctx.stroke();ctx.fillStyle=C.ink;ctx.beginPath();ctx.moveTo(pickup.x+2,pickup.y-17);ctx.lineTo(pickup.x-10,pickup.y+2);ctx.lineTo(pickup.x-1,pickup.y+2);ctx.lineTo(pickup.x-6,pickup.y+17);ctx.lineTo(pickup.x+12,pickup.y-5);ctx.lineTo(pickup.x+3,pickup.y-5);ctx.closePath();ctx.fill();}
function render(){ctx.save();if(shake>0&&mode==='playing')ctx.translate(rand(-shake,shake),rand(-shake,shake));drawFloor();drawPickup();for(const k of karts.length?karts:roster.map((d,i)=>makeKart(d,i)))drawKart(k);for(const p of sparks){ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill();}ctx.globalAlpha=1;if(flash>0){ctx.fillStyle=`rgba(255,248,232,${flash*.55})`;ctx.fillRect(0,0,W,H);}ctx.restore();}
function loop(now){const dt=Math.min(.033,(now-last)/1000||0);last=now;if(mode==='playing')update(dt);render();requestAnimationFrame(loop);}
requestAnimationFrame(loop);
