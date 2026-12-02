const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const ui = {
  overlay: document.getElementById('overlay'),
  eyebrow: document.getElementById('panelEyebrow'),
  title: document.getElementById('panelTitle'),
  text: document.getElementById('panelText'),
  button: document.getElementById('primaryButton'),
  hud: document.getElementById('hud'),
  island: document.getElementById('islandName'),
  sparks: document.getElementById('sparkCount'),
  health: document.getElementById('health'),
  score: document.getElementById('score'),
  dash: document.getElementById('dashFill'),
  clock: document.getElementById('clock'),
  message: document.getElementById('message')
};

const LEVELS = [
  { name: 'DRIFTWOOD BAY', ground: '#8fcaa2', rim: '#eddaa1', water: '#287f9d', dark: '#316c64',
    sparks: [[198,148],[334,430],[418,126],[524,288],[656,456],[757,151]],
    obstacles: [[298,240,28,'palm'],[366,344,25,'rock'],[547,166,29,'palm'],[630,355,30,'palm'],[730,280,24,'rock']],
    enemies: [[524,438],[705,398]] },
  { name: 'EMERALD WILDS', ground: '#6da879', rim: '#a8bc8e', water: '#306c78', dark: '#315d56',
    sparks: [[170,166],[255,424],[350,122],[443,416],[540,235],[620,470],[748,152],[778,365]],
    obstacles: [[247,250,30,'mushroom'],[348,335,30,'tree'],[454,192,32,'tree'],[548,385,29,'mushroom'],[648,245,35,'tree'],[751,451,28,'rock']],
    enemies: [[438,288],[657,410],[743,200]] },
  { name: 'CRYSTAL HOLLOW', ground: '#748fa8', rim: '#a9b9ca', water: '#334d79', dark: '#475873',
    sparks: [[150,182],[240,405],[354,165],[408,453],[522,306],[609,130],[695,413],[774,205],[827,432]],
    obstacles: [[244,255,28,'crystal'],[335,342,33,'rock'],[449,214,29,'crystal'],[546,398,31,'crystal'],[635,285,31,'rock'],[739,328,29,'crystal']],
    enemies: [[400,286],[563,170],[674,440],[788,330]] }
];

const player = { x: 96, y: 300, r: 16, health: 3, invulnerable: 0, dashTime: 0, dashCooldown: 0, dx: 1, dy: 0, trail: [] };
let level = 0, state = 'menu', score = 0, elapsed = 0, lastTime = 0, worldTime = 0;
let sparks = [], enemies = [], particles = [], messageTime = 0, audio = null, bestScore = 0;
const keys = new Set();
try { bestScore = Number(localStorage.getItem('lumi-lantern-best') || 0); } catch {}

function sound(frequency, duration = .12, volume = .12, type = 'sine', delay = 0) {
  if (!audio) return;
  const oscillator = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime + delay;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(80, frequency * .7), now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(.001, now + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now); oscillator.stop(now + duration + .02);
}
function cue(name) {
  if (name === 'spark') { sound(660,.15,.13); sound(990,.22,.1,'sine',.08); }
  if (name === 'dash') sound(280,.22,.12,'triangle');
  if (name === 'hurt') sound(170,.28,.17,'sawtooth');
  if (name === 'enemy') { sound(370,.12,.12,'triangle'); sound(520,.2,.1,'sine',.08); }
  if (name === 'gate') [330,440,550,660,880].forEach((n,i)=>sound(n,.35,.11,'sine',i*.1));
}
function sparkle(x,y,color,count=12) {
  for (let i=0;i<count;i++) {
    const angle = Math.PI*2*i/count + Math.random()*.3, speed = 40 + Math.random()*145;
    particles.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:.5+Math.random()*.35,color,size:2+Math.random()*4});
  }
}
function showMessage(text) {
  ui.message.textContent = text;
  ui.message.classList.add('show');
  messageTime = 2.3;
}
function showPanel(eyebrow,title,text,button,action) {
  state = action === 'start' ? 'menu' : action === 'resume' ? 'paused' : state;
  ui.eyebrow.textContent = eyebrow; ui.title.textContent = title; ui.text.textContent = text;
  ui.button.innerHTML = button + ' <span>→</span>';
  ui.button.onclick = () => {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    if (action === 'resume') { state = 'playing'; ui.overlay.hidden = true; }
    else startGame();
  };
  ui.overlay.hidden = false;
  ui.button.focus();
}
function startGame() {
  score = 0; elapsed = 0; player.health = 3; loadLevel(0);
  state = 'playing'; ui.overlay.hidden = true; ui.hud.hidden = false;
  showMessage('Collect every spark, then enter the gate!');
}
function loadLevel(next) {
  level = next;
  player.x = 96; player.y = 300; player.dx = 1; player.dy = 0;
  player.invulnerable = 1; player.dashTime = 0; player.dashCooldown = 0; player.trail = [];
  sparks = LEVELS[level].sparks.map(([x,y],i)=>({x,y,id:i,found:false}));
  enemies = LEVELS[level].enemies.map(([x,y],i)=>({x,y,id:i,r:18,phase:i*2.1,alive:true}));
  particles = [];
  updateHud();
}
function updateHud() {
  ui.island.textContent = LEVELS[level].name;
  ui.sparks.textContent = sparks.filter(s=>s.found).length + ' / ' + sparks.length;
  ui.health.textContent = player.health;
  ui.score.textContent = score;
}
function dash() {
  if (state !== 'playing' || player.dashCooldown > 0 || player.dashTime > 0) return;
  let x = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  let y = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
  if (x || y) { const length=Math.hypot(x,y); player.dx=x/length; player.dy=y/length; }
  player.dashTime = .24; player.dashCooldown = 2.2; player.invulnerable = Math.max(player.invulnerable,.28);
  sparkle(player.x,player.y,'#b7fff0',9); cue('dash');
}
function distance(a,b) { return Math.hypot(a.x-b.x,a.y-b.y); }
function movePlayer(dt) {
  let x = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  let y = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
  if (x || y) { const length=Math.hypot(x,y); x/=length; y/=length; if(player.dashTime<=0){player.dx=x;player.dy=y;} }
  const speed = player.dashTime>0 ? 660 : 235;
  player.x += (player.dashTime>0?player.dx:x)*speed*dt;
  player.y += (player.dashTime>0?player.dy:y)*speed*dt;
  player.x = Math.max(66,Math.min(W-66,player.x)); player.y = Math.max(66,Math.min(H-66,player.y));
  for(const [ox,oy,r] of LEVELS[level].obstacles) {
    const dx=player.x-ox,dy=player.y-oy,d=Math.hypot(dx,dy),minimum=player.r+r*.7;
    if(d<minimum && d>.001){player.x=ox+dx/d*minimum;player.y=oy+dy/d*minimum;}
  }
  player.dashTime = Math.max(0,player.dashTime-dt);
  player.dashCooldown = Math.max(0,player.dashCooldown-dt);
  player.invulnerable = Math.max(0,player.invulnerable-dt);
  if (player.dashTime>0) { player.trail.push({x:player.x,y:player.y,life:.27}); if(player.trail.length>14)player.trail.shift(); }
  player.trail.forEach(t=>t.life-=dt); player.trail=player.trail.filter(t=>t.life>0);
}
function updateEnemies(dt) {
  for(const enemy of enemies) {
    if(!enemy.alive) continue;
    const dx=player.x-enemy.x,dy=player.y-enemy.y,d=Math.hypot(dx,dy);
    if(d<390 && d>1){ const speed=65+level*16;enemy.x+=dx/d*speed*dt;enemy.y+=dy/d*speed*dt; }
    else { enemy.x+=Math.sin(worldTime+enemy.phase)*12*dt;enemy.y+=Math.cos(worldTime*.7+enemy.phase)*12*dt; }
    if(d<enemy.r+player.r+2) {
      if(player.dashTime>0) {
        enemy.alive=false;score+=100;sparkle(enemy.x,enemy.y,'#c6f6e8',18);cue('enemy');showMessage('Shadow scattered! +100');updateHud();
      } else if(player.invulnerable<=0) {
        player.health--;player.invulnerable=1.3;
        player.x-=dx/(d||1)*30;player.y-=dy/(d||1)*30;
        sparkle(player.x,player.y,'#ffbba4',13);cue('hurt');updateHud();
        if(player.health<=0) endGame(false); else showMessage('Ouch! Dash through shadows to scatter them.');
      }
    }
  }
}
function update(dt) {
  if(state!=='playing') return;
  elapsed+=dt;
  movePlayer(dt);
  updateEnemies(dt);
  for(const spark of sparks) if(!spark.found && distance(player,spark)<29) {
    spark.found=true;score+=50;sparkle(spark.x,spark.y,'#ffe7a0',13);cue('spark');updateHud();
    if(sparks.every(s=>s.found)){showMessage('The gate is awake! Follow its golden glow.');cue('gate');}
  }
  if(sparks.every(s=>s.found) && Math.hypot(player.x-864,player.y-300)<45) {
    sparkle(864,300,'#ffe7a0',28);cue('gate');
    if(level===LEVELS.length-1) endGame(true);
    else {player.health=Math.min(3,player.health+1);loadLevel(level+1);showMessage('A new island glows ahead. ♥ +1');}
  }
  for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.97;p.vy*=.97;p.life-=dt;}
  particles=particles.filter(p=>p.life>0);
  ui.dash.style.width = (100*(1-player.dashCooldown/2.2))+'%';
  const minutes=String(Math.floor(elapsed/60)).padStart(2,'0'),seconds=String(Math.floor(elapsed%60)).padStart(2,'0');
  ui.clock.textContent=minutes+':'+seconds;
  if(messageTime>0){messageTime-=dt;if(messageTime<=0)ui.message.classList.remove('show');}
}
function endGame(won) {
  if(won) {score+=Math.max(0,Math.round(300-elapsed))*3;cue('gate');}
  if(score>bestScore){bestScore=score;try{localStorage.setItem('lumi-lantern-best',String(score));}catch{}}
  updateHud();
  showPanel(won?'THE LIGHT RETURNS':'THE SHADOWS GATHER',won?'The isles remember.':'Try once more, Lumi.',
    (won?'You restored every lantern. ':'The sparks are still waiting. ')+'Score: '+score+' · Best: '+bestScore+' · Time: '+ui.clock.textContent,
    won?'PLAY AGAIN':'RETRY','start');
  state=won?'won':'lost';
}
function pause() {
  if(state==='playing') showPanel('A BREATH BETWEEN ISLANDS','Paused','The sparks will wait for you.','RESUME','resume');
  else if(state==='paused'){state='playing';ui.overlay.hidden=true;}
}

function circle(x,y,r,fill) {ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();}
function star(x,y,r,color,rotation=0) {
  ctx.beginPath();for(let i=0;i<8;i++){const a=rotation+i*Math.PI/4-Math.PI/2,rad=i%2?r*.46:r;ctx.lineTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad);}ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
function drawObstacle(x,y,r,type) {
  circle(x+5,y+9,r*.95,'#102d3b38');
  if(type==='rock'){
    circle(x,y,r,'#667e86');circle(x-r*.24,y-r*.24,r*.6,'#9ab0b0');star(x+r*.13,y-r*.26,4,'#f4ead0');
  } else if(type==='crystal'){
    circle(x,y,r*.72,'#415978');for(let i=0;i<4;i++)star(x+Math.sin(i*2)*r*.45,y+Math.cos(i*2)*r*.4,r*.55,i%2?'#a8acf6':'#8deaf0',Math.PI/4);
  } else if(type==='mushroom'){
    circle(x,y+7,r*.47,'#e4d2af');circle(x,y-r*.12,r,'#ce858b');for(let i=0;i<4;i++)circle(x+Math.sin(i*2)*r*.52,y-r*.12+Math.cos(i*2)*r*.5,4,'#ffe8c9');
  } else {
    circle(x,y,r*.55,'#6e5947');circle(x,y-r*.13,r,'#367f68');circle(x-r*.4,y-r*.45,r*.65,'#509c72');circle(x+r*.4,y-r*.38,r*.63,'#62ad7a');
  }
}
function draw() {
  const L=LEVELS[level],t=worldTime;
  ctx.fillStyle=L.water;ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='#c4f7ee33';ctx.lineWidth=2;
  for(let j=0;j<8;j++)for(let i=0;i<13;i++){const x=i*89+((j%2)*39),y=j*82+14;ctx.beginPath();ctx.arc(x,y,11+Math.sin(t*1.5+i+j)*3,.2,2.3);ctx.stroke();}
  ctx.fillStyle=L.rim;ctx.beginPath();ctx.roundRect(33,32,W-66,H-64,100);ctx.fill();
  ctx.fillStyle=L.ground;ctx.beginPath();ctx.roundRect(47,47,W-94,H-94,86);ctx.fill();
  ctx.fillStyle=L.dark+'33';
  for(let i=0;i<70;i++){const x=75+(i*137%810),y=76+(i*93%447);circle(x,y,2+(i%3),L.dark+'44');}
  ctx.strokeStyle='#fff5c744';ctx.lineWidth=4;ctx.setLineDash([9,10]);ctx.beginPath();ctx.moveTo(93,300);ctx.bezierCurveTo(350,300,570,315,864,300);ctx.stroke();ctx.setLineDash([]);
  for(const [x,y,r,type] of L.obstacles)drawObstacle(x,y,r,type);
  const open=sparks.every(s=>s.found);
  ctx.save();ctx.translate(864,300);
  ctx.shadowBlur=open?35:4;ctx.shadowColor=open?'#ffe99c':'#789b9b';
  circle(0,0,41,open?'#f7d78c':'#5d8589');circle(0,0,31,open?'#467d84':'#436977');
  ctx.strokeStyle=open?'#fff1b7':'#93b6ad';ctx.lineWidth=6;ctx.beginPath();ctx.arc(0,0,26,Math.PI*.2,Math.PI*1.8);ctx.stroke();
  if(open)star(0,0,16,'#fff3bd',t);else circle(0,0,7,'#b5cac4');
  ctx.restore();
  for(const spark of sparks) if(!spark.found){
    const bob=Math.sin(t*3+spark.id)*4;
    ctx.save();ctx.shadowBlur=20;ctx.shadowColor='#ffe49a';circle(spark.x,spark.y+bob,18,'#ffe8a344');star(spark.x,spark.y+bob,13,'#ffe8a0',t*.55);ctx.restore();
  }
  for(const enemy of enemies)if(enemy.alive){
    ctx.save();ctx.translate(enemy.x,enemy.y+Math.sin(t*3+enemy.phase)*3);
    circle(3,8,20,'#10243455');ctx.shadowBlur=14;ctx.shadowColor='#2c385e';circle(0,0,enemy.r,'#29364b');
    ctx.fillStyle='#29364b';ctx.beginPath();ctx.moveTo(-15,-10);ctx.lineTo(-13,-27);ctx.lineTo(-4,-17);ctx.moveTo(15,-10);ctx.lineTo(13,-27);ctx.lineTo(4,-17);ctx.fill();
    circle(-6,-3,3,'#aeece8');circle(6,-3,3,'#aeece8');ctx.restore();
  }
  for(const tr of player.trail)circle(tr.x,tr.y,18*tr.life/.27,'#baf8e888');
  ctx.save();ctx.translate(player.x,player.y);
  if(player.invulnerable>0 && Math.sin(t*18)>0)ctx.globalAlpha=.5;
  circle(4,12,17,'#173b4855');ctx.shadowBlur=26;ctx.shadowColor='#b7fff7';circle(0,0,player.r,'#e5fff4');
  star(-10,11,9,'#b1ece3',t*.6);star(10,11,9,'#b1ece3',-t*.6);
  circle(-5,-3,2.5,'#285569');circle(5,-3,2.5,'#285569');
  ctx.restore();
  for(const p of particles){ctx.globalAlpha=Math.min(1,p.life*1.7);circle(p.x,p.y,p.size,p.color);}ctx.globalAlpha=1;
  if(state==='menu') {ctx.fillStyle='#061d2f33';ctx.fillRect(0,0,W,H);}
}
document.addEventListener('keydown',event=>{
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code))event.preventDefault();
  keys.add(event.code);
  if(event.repeat)return;
  if(event.code==='Space')dash();
  if(event.code==='Escape')pause();
  if(event.code==='Enter' && !ui.overlay.hidden)ui.button.click();
});
document.addEventListener('keyup',event=>keys.delete(event.code));
window.addEventListener('blur',()=>keys.clear());
ui.button.onclick=()=>{audio ||= new AudioContext();startGame();};
function frame(time) {
  const dt=Math.min((time-lastTime)/1000||0,.05);lastTime=time;worldTime+=dt;
  update(dt);draw();requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
