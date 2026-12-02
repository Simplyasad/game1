import * as THREE from 'three';
import './style.css';
import { ISLANDS, STAGES, count, fresh, load, rank, save, type SaveData } from './state';
import { World, makePlayer, makeLumi, terrainHeight, type Entity } from './world';

const $ = <T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
class Sound {
  ctx:AudioContext|null=null; musicTimer=0;
  constructor(private getData:()=>SaveData){}
  init(){if(!this.ctx){this.ctx=new AudioContext();} if(this.ctx.state==='suspended') void this.ctx.resume();}
  tone(freq:number,duration=.16,type:OscillatorType='sine',volume=.2,category:'music'|'sfx'='sfx',delay=0){
    if(!this.ctx)return; const setting=this.getData().settings[category]; if(setting<=0)return;
    const o=this.ctx.createOscillator(),g=this.ctx.createGain(),t=this.ctx.currentTime+delay;
    o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(80,freq*.65),t+duration);
    g.gain.setValueAtTime(Math.max(.0001,setting*volume),t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g).connect(this.ctx.destination);o.start(t);o.stop(t+duration+.02);
  }
  play(name:string){
    if(name==='coin'){this.tone(740,.13,'sine',.13);this.tone(1090,.2,'sine',.11,'sfx',.07);}
    else if(name==='quest'){[440,550,660,880].forEach((f,i)=>this.tone(f,.32,'sine',.13,'sfx',i*.12));}
    else if(name==='beacon'){[220,330,440,660,880].forEach((f,i)=>this.tone(f,1.3,'sine',.12,'sfx',i*.21));}
    else if(name==='jump')this.tone(280,.13,'triangle',.12);
    else if(name==='land')this.tone(110,.12,'triangle',.08);
    else if(name==='step')this.tone(160,.06,'triangle',.027);
    else if(name==='fail')this.tone(180,.22,'triangle',.1);
    else this.tone(520,.09,'sine',.07);
  }
  update(dt:number,island:number){
    if(!this.ctx)return;this.musicTimer-=dt;if(this.musicTimer>0)return;this.musicTimer=.48;
    const notes=[[220,277,330,440],[196,247,294,392],[164,220,247,330],[174,220,261,349],[220,294,370,440]][island];
    const i=Math.floor(this.ctx.currentTime/.48)%16; const n=notes[[0,1,2,1,3,2,1,2,0,2,3,1,2,1,3,2][i]];
    this.tone(n,.7,'sine',.025,'music');if(i%4===0)this.tone(n/2,1.6,'sine',.018,'music');
  }
}
const renderer=new THREE.WebGLRenderer({canvas:$<HTMLCanvasElement>('game'),antialias:true,powerPreference:'high-performance'});
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.4;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.1,180);
const ambient=new THREE.HemisphereLight(0xeaf8ff,0x52717a,2.1),sun=new THREE.DirectionalLight(0xffe5b3,2.4);
scene.add(ambient,sun);sun.position.set(-20,32,16);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-42;sun.shadow.camera.right=42;sun.shadow.camera.top=42;sun.shadow.camera.bottom=-42;
sun.shadow.camera.near=1;sun.shadow.camera.far=110;
let data:SaveData=load()||fresh(), mode:'menu'|'game'|'panel'|'dialogue'|'ending'='menu', panelName='', dialogueAfter:(()=>void)|null=null;
const world=new World(scene),player=makePlayer(),lumi=makeLumi(),audio=new Sound(()=>data);
scene.add(player,lumi);const lumiLight=new THREE.PointLight(0x81eeef,1.4,7);scene.add(lumiLight);
const pos=new THREE.Vector3(0,0,17),velocity=new THREE.Vector3(),keys=new Set<string>();
let yaw=0,pitch=.31,camPos=new THREE.Vector3(0,7,25),grounded=true,coyote=0,jumpBuffer=0,jumpCount=0;
let gameTime=0,stepTime=0,saveTime=0,toastTimer=0,cinematic=0,pulse=0,lastGround=1,weatherTime=0;
let target:Entity|null=null;const ray=new THREE.Raycaster(),tempVec=new THREE.Vector3();
let padMoveX=0,padMoveY=0,padSprint=false,padButtons:boolean[]=[];
function pollGamepad(dt:number){
  const pad=navigator.getGamepads?.()[0];if(!pad){padMoveX=0;padMoveY=0;padSprint=false;return;}
  const dead=(v:number)=>Math.abs(v)>.18?v:0;
  padMoveX=dead(pad.axes[0]||0);padMoveY=-dead(pad.axes[1]||0);padSprint=!!pad.buttons[4]?.pressed;
  yaw-=dead(pad.axes[2]||0)*dt*2.5*data.settings.sensitivity;
  pitch=THREE.MathUtils.clamp(pitch+dead(pad.axes[3]||0)*dt*2*data.settings.sensitivity,-.12,1.1);
  const pressed=(n:number)=>!!pad.buttons[n]?.pressed&&!padButtons[n];
  if(pressed(0))jumpBuffer=.16;
  if(pressed(2))interact();
  if(pressed(3))useAbility();
  if(pressed(9))openPanel('pause');
  padButtons=pad.buttons.map(b=>b.pressed);
}
function resize(){const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);setQuality();}
function setQuality(){const q=data.settings.graphics,ratio=q==='Low'?1:q==='Medium'?1.4:1.8;renderer.setPixelRatio(Math.min(devicePixelRatio,ratio));renderer.shadowMap.enabled=q!=='Low';sun.shadow.mapSize.set(q==='High'?2048:1024,q==='High'?2048:1024);document.body.classList.toggle('reduced-motion',data.settings.reducedMotion);}
window.addEventListener('resize',resize);resize();
function toast(message:string){const el=$('toast');el.textContent=message;el.classList.add('show');toastTimer=3;}
function persist(){data.position=[pos.x,pos.y,pos.z];save(data);}
function hidePanels(){ $('panel').classList.add('hidden');$('dialogue').classList.add('hidden');$('overlay').classList.add('hidden');}
function renderMenu(){
  mode='menu';document.exitPointerLock?.();$('overlay').classList.remove('hidden');$('hud').classList.add('hidden');$('panel').classList.add('hidden');
  $('menu-buttons').innerHTML='<button class="primary" data-menu="new">New game</button>'+(load()?'<button data-menu="continue">Continue</button>':'')+'<button data-menu="settings">Settings</button><button data-menu="controls">Controls</button><button data-menu="credits">Credits</button>';
}
function start(saved=false){
  const settings={...data.settings};data=saved?(load()||fresh()):fresh();if(!saved)data.settings=settings;
  mode='game';hidePanels();$('hud').classList.remove('hidden');
  switchIsland(data.island,false);pos.set(...data.position);pos.y=Math.max(terrainHeight(pos.x,pos.z,data.island),pos.y);setQuality();
  camPos.set(pos.x,pos.y+5,pos.z+9);updateHud();audio.init();toast(saved?'Welcome back, explorer':'A new journey begins on Driftwood Bay');
}
function switchIsland(index:number,announce=true){
  data.island=index;world.build(index,data);const spawn=index===0?[0,17]:[0,17];
  pos.set(spawn[0],terrainHeight(spawn[0],spawn[1],index),spawn[1]);velocity.set(0,0,0);jumpCount=0;grounded=true;
  if(announce){toast('✦ Discovered '+ISLANDS[index]);audio.play('quest');data.discoveries.push(ISLANDS[index]);data.xp+=30;persist();}
  updateHud();
}
function objective():{text:string;detail:string;entity:Entity|null}{
  const i=data.island,s=data.stages[i],text=STAGES[i][Math.min(s,STAGES[i].length-1)]||'Explore the restored islands';
  if(s>=STAGES[i].length)return {text:'Island restored · explore freely',detail:'Search for hidden treasure and journal pages',entity:world.entities.find(e=>e.kind==='portal')||null};
  let detail='';
  if(i===0&&s===1)detail=count(data,'driftwood')+'/10 driftwood gathered';
  if(i===0&&s===2)detail=count(data,'compass')+'/3 compass fragments';
  if(i===1&&s===1)detail=count(data,'tablet')+'/3 ancient tablets';
  if(i===2&&s===1)detail=count(data,'crystal')+'/5 energy crystals';
  if((i===1&&s===2)||(i===2&&(s===2||s===3))||(i===3&&s===1)){
    const prefix=i===1?'statue':i===2?(s===2?'switch':'mirror'):'wind';
    detail=world.entities.filter(e=>e.id.startsWith(prefix)&&data.collected.includes(i+':'+e.id)).length+'/3 mechanisms'+(i===1&&s===2?' · face the temple':i===2&&s===3?' · aim inward':'');
  }
  if(i===4&&s===0)detail='Tide · Emerald · Crystal · Sky';
  if(i===4&&s===1)detail='Double jump near the rune, then interact';
  if(i===4&&s===2)detail='Use Lumi Light near the rune, then interact';
  if(i===4&&s===3)detail='Glide near the rune, then interact';
  let entity:Entity|null=null;
  const by=(id:string)=>world.entities.find(e=>e.id===id&&e.active)||null;
  if(s===0) entity=by(i===4?'altar':'npc');
  else if(i===0)entity=s===1?world.entities.find(e=>e.kind==='driftwood'&&e.active)||null:s===2?world.entities.find(e=>e.kind==='compass'&&e.active)||null:by(({3:'lighthouse',4:'beacon',5:'boat'} as Record<number,string>)[s]);
  else if(i===1)entity=s===1?world.entities.find(e=>e.kind==='tablet'&&e.active)||null:s===2?world.entities.find(e=>e.kind==='statue'&&e.active)||null:by(({3:'temple',4:'relic',5:'beacon'} as Record<number,string>)[s]);
  else if(i===2)entity=s===1?world.entities.find(e=>e.id.startsWith('energy')&&e.active)||null:s===2?world.entities.find(e=>e.kind==='switch'&&e.active)||null:s===3?world.entities.find(e=>e.kind==='mirror'&&e.active)||null:by(s===4?'relic':'beacon');
  else if(i===3)entity=s===1?world.entities.find(e=>e.kind==='mechanism'&&e.active)||null:by(({2:'shrine',3:'relic',4:'beacon'} as Record<number,string>)[s]);
  else entity=by(({1:'leap',2:'light',3:'windtrial',4:'npc',5:'beacon'} as Record<number,string>)[s]);
  return {text,detail,entity};
}
function updateHud(){
  $('island-label').textContent=ISLANDS[data.island];$('coin-label').textContent='◈ '+data.coins;$('rank-label').textContent=rank(data.xp).toUpperCase();
  $('health-fill').style.width=data.health+'%';$('health-text').textContent=String(Math.ceil(data.health));
  $('stamina-fill').style.width=data.stamina+'%';
  const o=objective();$('quest-title').textContent=o.text;$('quest-detail').textContent=o.detail||'Follow the golden marker · Q to view the journal';
  $('ability-name').textContent=data.abilities.includes('glider')?'Lumi Light · Glider':data.abilities.includes('light')?'Lumi Light':data.abilities.includes('doubleJump')?'Double jump':'Spirit pulse';
}
function complete(message:string,reward=45){
  const i=data.island;data.stages[i]++;data.xp+=reward;audio.play('quest');toast('✦ '+message+' · +'+reward+' XP');updateHud();persist();
  queueMicrotask(checkCollection);
}
function claim(e:Entity){
  if(!e.active||!e.item)return;
  world.remove(e);data.collected.push(data.island+':'+e.id);
  if(e.item==='coin'){data.coins++;audio.play('coin');}
  else {data.inventory[e.item]=(data.inventory[e.item]||0)+(e.amount||1);audio.play('coin');toast('Found '+e.label);}
  if(e.item==='journal'||e.item==='gem')data.discoveries.push(ISLANDS[data.island]+': '+e.label);
  checkCollection();updateHud();persist();
}
function checkCollection(){
  const i=data.island,s=data.stages[i];
  if(i===0&&s===1&&count(data,'driftwood')>=10)complete('The boat has enough timber');
  else if(i===0&&s===2&&count(data,'compass')>=3)complete('Compass restored');
  else if(i===1&&s===1&&count(data,'tablet')>=3)complete('Ancient inscriptions recovered');
  else if(i===2&&s===1&&count(data,'crystal')>=5)complete('Crystal energy gathered');
  else if(i===1&&s===4&&count(data,'emeraldRelic')>=1)complete('Emerald Relic recovered');
  else if(i===2&&s===4&&count(data,'crystalRelic')>=1)complete('Crystal Relic recovered');
  else if(i===3&&s===3&&count(data,'skyRelic')>=1)complete('Sky Relic recovered');
}
function mark(e:Entity){world.remove(e);data.collected.push(data.island+':'+e.id);}
function checkMechanisms(kind:string,stage:number,label:string){
  const all=world.entities.filter(e=>e.kind===kind);
  const done=all.filter(e=>!e.active).length;
  if(done===all.length&&data.stages[data.island]===stage)complete(label);
  else {toast(done+'/'+all.length+' '+kind+'s activated');updateHud();persist();}
}
function say(speaker:string,text:string,after?:()=>void,options?:{label:string;run:()=>void}[]){
  mode='dialogue';dialogueAfter=after||null;document.exitPointerLock?.();$('dialogue').classList.remove('hidden');
  $('speaker').textContent=speaker;$('dialogue-text').textContent=text;$('portrait').textContent=speaker==='Lumi'?'✦':speaker==='The Ancient Keeper'?'☼':'◉';
  const actions=$('dialogue-actions');actions.innerHTML='';
  if(options)for(const opt of options){const b=document.createElement('button');b.className='small-btn secondary';b.textContent=opt.label;b.onclick=()=>{closeDialogue();opt.run();};actions.append(b);}
  const b=document.createElement('button');b.className='small-btn';b.textContent='Continue ↵';b.onclick=closeDialogue;actions.append(b);
}
function closeDialogue(){if(mode!=='dialogue')return;$('dialogue').classList.add('hidden');mode='game';const after=dialogueAfter;dialogueAfter=null;if(after)after();}
function interact(){
  if(mode!=='game')return;const e=target;if(!e)return;audio.play('ui');
  const i=data.island,s=data.stages[i];
  if(e.kind==='chest'){mark(e);data.coins+=12;data.discoveries.push(ISLANDS[i]+': hidden chest '+e.id);toast('Treasure chest opened · +12 coins');audio.play('quest');persist();updateHud();return;}
  if(e.id==='pet'){
    if(!data.side.includes('miraStarted')){say('Lumi','This little fox looks lost. Mira in the village may be searching for it.');return;}
    mark(e);data.side.push('miraPetFound');say('Lumi','The little fox bounds toward the village. Let’s tell Mira it is safe.');persist();return;
  }
  if(e.id==='mira'){
    if(data.side.includes('miraPetFound')&&!data.side.includes('miraComplete')){
      say('Mira','You found Pip! The village feels like home again. Please accept these coins for your travels.',()=>{data.side.push('miraComplete');data.coins+=25;data.xp+=40;audio.play('quest');toast('Side quest complete · +25 coins · +40 XP');persist();updateHud();});return;
    }
    if(!data.side.includes('miraStarted')){say('Mira','My little fox Pip wandered beyond the dunes. Could you look for him? I’ll make it worth your while.',()=>{data.side.push('miraStarted');persist();toast('Side quest: Find Pip beyond the dunes');},[{label:'Browse wares',run:shop}]);return;}
    say('Mira',data.side.includes('miraComplete')?'Pip is back, and so are my wares.':'Pip likes the quiet dunes west of the village.',undefined,[{label:'Browse wares',run:shop}]);return;
  }
  if(e.kind==='npc'){
    const names=['Captain Finn','Elder Rowan','Nova','Kael','The Ancient Keeper'];
    const intro=[
      'The storm brought you here for a reason. Gather timber and the lost compass pieces; I can mend our boat once the Tide Beacon shines again.',
      'Our old stones still remember their names. Find the tablets, turn the guardians toward the temple, and the forest will open.',
      'The machinery sleeps without energy. Bring me five crystals, then wake the switches and align the mirrors.',
      'These winds have lost their song. Repair the three vanes, climb to the shrine and recover the Sky Relic.',
      'We did not vanish. We became the light between these islands. Restore the Great Beacon, and our story can be heard again.'
    ];
    say(names[i],s===(i===4?4:0)?intro[i]:'Lumi can guide you. Follow the golden compass marker, and return when the beacon is awake.',
      s===(i===4?4:0)?()=>complete(i===4?'The truth is revealed':'A new quest begins'):undefined);
    return;
  }
  if(e.kind==='portal'){
    if(i===0&&e.id==='boat'&&s===5&&data.beacons[0]){complete('The boat is ready');switchIsland(1);return;}
    if(i===0&&data.beacons[0]){switchIsland(1);return;}
    if(i>0&&i<4&&data.beacons[i]){switchIsland(i+1);return;}
    if(i===4&&data.completed){switchIsland(0);return;}
    say('Lumi','The way ahead is still quiet. Restore this island’s beacon first.');return;
  }
  if(e.stage!==undefined&&s!==e.stage){say('Lumi',s<e.stage?'We should follow our current clue first.':'Its magic has already answered us.');return;}
  if(e.id==='lighthouse'){say('Lumi','A map etched in the lighthouse wall shows five lights linked across the sea. The first beacon waits on the eastern cliffs.',()=>complete('The lighthouse secret uncovered'));return;}
  if(e.id==='temple'||e.id==='shrine'){
    if(e.id==='shrine'&&pos.y<e.baseY-1.1){say('Lumi','The wind shrine stands above us. Climb the stepping stones and jump to its platform.');return;}
    say('Lumi',e.id==='temple'?'The three guardians face the doorway. The temple yields its hidden chamber.':'You reached the shrine above the clouds. The Sky Relic lies just beyond.',()=>complete(e.id==='temple'?'Forest temple opened':'Wind shrine discovered'));return;
  }
  if(e.kind==='statue'||e.kind==='mirror'){
    const index=Number(e.id.replace(/\D/g,'')),key=i+':'+e.id;
    data.puzzles[key]=((data.puzzles[key]||0)+1)%8;e.mesh.rotation.y=data.puzzles[key]*Math.PI/4;audio.play('ui');
    if(data.puzzles[key]===[2,4,6][index]){e.active=false;data.collected.push(key);audio.play('quest');toast(e.kind==='statue'?'Guardian faces the temple':'Mirror catches the light');}
    else toast(e.kind==='statue'?'Turn the guardian toward the temple':'Aim the mirror toward the central crystal');
    checkMechanisms(e.kind,s,e.kind==='statue'?'The forest temple awakens':'The light reaches the chamber');return;
  }
  if(e.kind==='switch'||e.kind==='mechanism'){e.active=false;data.collected.push(i+':'+e.id);e.mesh.rotation.y+=Math.PI/2;audio.play('quest');checkMechanisms(e.kind,s,e.kind==='switch'?'Crystal circuits restored':'The mountain winds return');return;}
  if(e.id==='altar'){
    if(['tideRelic','emeraldRelic','crystalRelic','skyRelic'].every(k=>count(data,k)>0)){say('Lumi','Four relics answer the altar. The temple opens three trials: leap, light, and wind.',()=>complete('Temple entrance opened'));}
    else say('Lumi','Four island relics are needed here. Restore the beacons of the Tide, Forest, Hollow, and Peak.');return;
  }
  if(e.kind==='trial'){
    const needed=e.id==='leap'?'doubleJump':e.id==='light'?'light':'glider';
    if(!data.abilities.includes(needed)){say('Lumi','The island beacons grant the power needed for this trial.');return;}
    if(!data.puzzles['4:'+e.id]){say('Lumi',e.id==='leap'?'Double jump close to the rune.':e.id==='light'?'Use Lumi Light close to the rune.':'Jump and glide close to the rune.');return;}
    mark(e);complete(e.id==='leap'?'Leap Trial complete':e.id==='light'?'Light Trial complete':'Wind Trial complete');return;
  }
  if(e.kind==='beacon'){
    data.beacons[i]=true;cinematic=data.settings.reducedMotion?1:4;audio.play('beacon');
    if(i===0){data.inventory.tideRelic=1;complete('Tide Beacon restored',100);}
    else if(i===1){data.abilities.push('doubleJump');complete('Forest Beacon restored · Double jump unlocked',100);}
    else if(i===2){data.abilities.push('light');complete('Hollow Beacon restored · Lumi Light unlocked',100);}
    else if(i===3){data.abilities.push('glider');complete('Peak Beacon restored · Glider unlocked',100);}
    else {data.completed=true;complete('The Great Beacon shines again',250);showEnding();}
    data.discoveries.push(ISLANDS[i]+': beacon restored');persist();return;
  }
}
function shop(){
  openPanel('shop');
}
function openPanel(name:string){
  if(mode==='menu'&&name!=='settings'&&name!=='controls'&&name!=='credits')return;
  mode='panel';panelName=name;document.exitPointerLock?.();$('panel').classList.remove('hidden');renderPanel();
}
function closePanel(){if(mode!=='panel')return;$('panel').classList.add('hidden');mode=$('overlay').classList.contains('hidden')?'game':'menu';}
function itemCard(name:string,description:string,value:number){return '<div class="card"><strong>'+name+'</strong><small>'+description+'</small><p>× '+value+'</p></div>';}
function renderPanel(){
  const p=$('panel-body'),i=data.island,s=data.stages[i],name=panelName;
  if(name==='journal'){
    p.innerHTML='<div class="eyebrow">FIELD NOTES</div><h2>Quest Journal</h2><p>The path of the five beacons.</p><div class="grid">'+ISLANDS.map((isle,n)=>'<div class="card '+(n===i?'active':'')+'"><strong>'+isle+'</strong><small>'+STAGES[n].map((step,j)=>'<div style="margin:7px 0;opacity:'+(j<data.stages[n]?'.6':'1')+'">'+(j<data.stages[n]?'✓ ':j===data.stages[n]&&n<=i?'◆ ':'○ ')+step+'</div>').join('')+'</small></div>').join('')+'</div><h3>Side quest: Pip the fox</h3><p>'+(data.side.includes('miraComplete')?'Complete · Pip is safely home.':data.side.includes('miraPetFound')?'Return to Mira for a reward.':data.side.includes('miraStarted')?'Find Pip beyond the western dunes.':'Speak with Mira in Driftwood Bay.')+'</p><h3>Discoveries</h3><p>'+(data.discoveries.length?data.discoveries.join(' · '):'Explore beyond the main path to find hidden treasures and journal pages.')+'</p>';
  } else if(name==='inventory'){
    p.innerHTML='<div class="eyebrow">EXPLORER’S SATCHEL</div><h2>Inventory</h2><p>Coins: '+data.coins+' · Rank: '+rank(data.xp)+' · Experience: '+data.xp+'</p><div class="grid">'+[
      ['driftwood','Boat repair timber'],['compass','Lost compass fragments'],['tablet','Stone inscriptions'],['crystal','Ancient energy'],['tideRelic','The first island’s gift'],['emeraldRelic','Forest memory'],['crystalRelic','Hollow memory'],['skyRelic','Mountain memory'],['journal','Pages of forgotten history'],['gem','Rare treasures']
    ].map(([k,d])=>itemCard(k.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase()),d,count(data,k))).join('')+'</div><h3>Abilities</h3><p>'+(['doubleJump','light','glider'].filter(a=>data.abilities.includes(a)).join(' · ')||'The beacons will awaken your gifts.')+'</p>';
  } else if(name==='map'){
    const coords:[[number,number],[number,number],[number,number],[number,number],[number,number]]=[[8,48],[29,15],[51,47],[72,13],[85,63]];
    p.innerHTML='<div class="eyebrow">THE ISLES</div><h2>World Map</h2><p>Restore each beacon to open the way onward. Click a discovered island to travel.</p><div class="map">'+coords.map(([x,y],n)=>'<div class="map-node '+(n===i?'current':n>i&&(!data.beacons[n-1]||n===1&&data.stages[0]<6)?'locked':'')+'" style="left:'+x+'%;top:'+y+'%">'+(data.beacons[n]?'✦ ':'')+ISLANDS[n]+'</div>').join('')+'</div><p>Current island: '+ISLANDS[i]+' · '+data.beacons.filter(Boolean).length+'/5 beacons restored</p><div>'+ISLANDS.map((label,n)=>'<button class="action" data-island="'+n+'" '+(n===i||n>0&&(!data.beacons[n-1]||n===1&&data.stages[0]<6)?'disabled':'')+'>'+label+'</button>').join('')+'</div>';
  } else if(name==='settings'){
    const a=data.settings;
    p.innerHTML='<div class="eyebrow">MAKE THE JOURNEY YOURS</div><h2>Settings</h2>'+
      '<div class="setting"><label>Music volume</label><input data-setting="music" type="range" min="0" max="1" step=".01" value="'+a.music+'"></div>'+
      '<div class="setting"><label>Sound effects volume</label><input data-setting="sfx" type="range" min="0" max="1" step=".01" value="'+a.sfx+'"></div>'+
      '<div class="setting"><label>Mouse sensitivity</label><input data-setting="sensitivity" type="range" min=".2" max="2" step=".05" value="'+a.sensitivity+'"></div>'+
      '<div class="setting"><label>Camera distance</label><input data-setting="distance" type="range" min="5" max="14" step=".5" value="'+a.distance+'"></div>'+
      '<div class="setting"><label>Graphics</label><select data-setting="graphics">'+['Low','Medium','High'].map(q=>'<option '+(a.graphics===q?'selected':'')+'>'+q+'</option>').join('')+'</select></div>'+
      '<div class="setting"><label>Reduced motion</label><input data-setting="reducedMotion" type="checkbox" '+(a.reducedMotion?'checked':'')+'></div><button class="action" data-action="back">Back</button>';
  } else if(name==='pause'){
    p.innerHTML='<div class="eyebrow">A MOMENT OF REST</div><h2>Paused</h2><p>Progress is saved automatically.</p>'+
    '<button class="action" data-action="resume">Resume</button><button class="action" data-action="settings">Settings</button><button class="action" data-action="controls">Controls</button><button class="action" data-action="reset">Return to checkpoint</button><button class="action" data-action="menu">Main menu</button>';
  } else if(name==='controls'){
    p.innerHTML='<div class="eyebrow">HOW TO EXPLORE</div><h2>Controls</h2><div class="grid">'+[
      ['WASD / arrows','Move relative to the camera'],['Mouse / drag','Orbit camera'],['Space','Jump; jump again after unlocking double jump'],['Shift','Sprint'],['E','Talk, open, activate'],['F','Use Lumi Light or glide while airborne'],['Q / M / I','Journal / Map / Inventory'],['Escape','Pause or close'],['Scroll','Camera zoom']
    ].map(([a,b])=>itemCard(a,b,0).replace('<p>× 0</p>','')).join('')+'</div>';
  } else if(name==='credits'){
    p.innerHTML='<div class="eyebrow">MADE WITH WONDER</div><h2>Credits</h2><p>Echoes of the Lost Isles is an original procedural adventure built with Three.js, TypeScript and Web Audio.</p><p>Visuals and sounds are generated in the browser. No external game assets are required.</p>';
  } else if(name==='shop'){
    p.innerHTML='<div class="eyebrow">MIRA’S MARKET</div><h2>Wares & Wonders</h2><p>Coins: '+data.coins+'</p><div class="grid">'+[
      ['teal','Seafoam scarf',15],['gold','Sunrise scarf',25],['violet','Twilight scarf',35]
    ].map(([k,label,cost])=>'<div class="card"><strong>'+label+'</strong><small>A new look for your journey.</small><br><button class="action" data-buy="'+k+'" '+(data.coins<Number(cost)?'disabled':'')+'>'+cost+' coins</button></div>').join('')+'</div>';
  }
}
function showEnding(){
  mode='ending';document.exitPointerLock?.();$('overlay').classList.remove('hidden');$('hud').classList.add('hidden');
  const explored=Math.round((data.collected.length/(5*23))*100);const mins=Math.floor(data.seconds/60),secs=Math.floor(data.seconds%60);
  $('menu-buttons').innerHTML='<div id="ending-stats">The five beacons shine together once more.<br>Explorer rank: '+rank(data.xp)+' · Beacons: 5/5<br>Coins: '+data.coins+' · Secrets: '+data.discoveries.length+'<br>Exploration: '+Math.min(100,explored)+'% · Playtime: '+mins+'m '+secs+'s</div><button class="primary" data-menu="explore">Continue exploring</button><button data-menu="new">New game</button>';
}
function useAbility(){
  const trial=world.entities.find(e=>e.id==='windtrial');
  if(data.abilities.includes('glider')&&!grounded){
    velocity.y=Math.max(velocity.y,-1.2);toast('The wind catches your glider');audio.play('ui');
    if(data.island===4&&data.stages[4]===3&&trial&&pos.distanceTo(trial.pos)<7){data.puzzles['4:windtrial']=1;toast('Wind rune awakened · interact to finish');persist();}
  } else if(data.abilities.includes('light')){
    pulse=4;toast('Lumi Light reveals the hidden path');audio.play('quest');
    const hidden=world.entities.find(e=>e.id==='page'&&e.active);
    if(hidden) hidden.mesh.scale.setScalar(1.5);
    const light=world.entities.find(e=>e.id==='light');
    if(data.island===4&&data.stages[4]===2&&light&&pos.distanceTo(light.pos)<7){data.puzzles['4:light']=1;toast('Light rune awakened · interact to finish');persist();}
  } else {pulse=2;toast('Lumi points toward: '+objective().text);audio.play('ui');}
}
function updatePlayer(dt:number){
  const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+padMoveY;
  const side=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+padMoveX;
  const dir=tempVec.set(Math.sin(yaw)*forward+Math.cos(yaw)*side,0,-Math.cos(yaw)*forward+Math.sin(yaw)*side);
  if(dir.lengthSq()>1)dir.normalize();
  const sprint=(keys.has('ShiftLeft')||padSprint)&&data.stamina>3&&dir.lengthSq()>0;
  const speed=sprint?8.2:5.5,accel=grounded?13:5;
  velocity.x+=(dir.x*speed-velocity.x)*Math.min(1,accel*dt);velocity.z+=(dir.z*speed-velocity.z)*Math.min(1,accel*dt);
  data.stamina=THREE.MathUtils.clamp(data.stamina+(sprint?-22:15)*dt,0,100);
  if(grounded)coyote=.11;else coyote=Math.max(0,coyote-dt);
  jumpBuffer=Math.max(0,jumpBuffer-dt);
  if(jumpBuffer>0&&(grounded||coyote>0||(data.abilities.includes('doubleJump')&&jumpCount<2))){
    velocity.y=8.3;jumpCount++;grounded=false;coyote=0;jumpBuffer=0;audio.play('jump');
    const leap=world.entities.find(e=>e.id==='leap');
    if(jumpCount===2&&data.island===4&&data.stages[4]===1&&leap&&pos.distanceTo(leap.pos)<7){data.puzzles['4:leap']=1;toast('Leap rune awakened · interact to finish');persist();}
  }
  velocity.y-=20*dt;
  if(keys.has('KeyF')&&data.abilities.includes('glider')&&!grounded&&velocity.y<0)velocity.y=Math.max(velocity.y,-2.1);
  const previousY=pos.y;pos.addScaledVector(velocity,dt);
  for(const c of world.colliders){
    const dx=pos.x-c.x,dz=pos.z-c.z,d=Math.hypot(dx,dz),min=c.r+.28;
    if(d<min&&d>.001){pos.x=c.x+dx/d*min;pos.z=c.z+dz/d*min;velocity.x*=.6;velocity.z*=.6;}
  }
  const r=Math.hypot(pos.x,pos.z);if(r>29){const s=29/r;pos.x*=s;pos.z*=s;velocity.x*=.4;velocity.z*=.4;}
  let floor=terrainHeight(pos.x,pos.z,data.island);
  if(velocity.y<=0)for(const platform of world.platforms){
    if(Math.abs(pos.x-platform.x)<platform.w/2&&Math.abs(pos.z-platform.z)<platform.d/2&&previousY>=platform.y-.12&&pos.y<=platform.y)floor=Math.max(floor,platform.y);
  }
  const swimming=r>26&&pos.y<-.55;
  if(swimming){pos.y=-.55;velocity.y=0;grounded=false;jumpCount=0;velocity.x*=.97;velocity.z*=.97;data.stamina=Math.max(0,data.stamina-7*dt);}
  else if(pos.y<=floor){if(!grounded&&velocity.y< -4)audio.play('land');pos.y=floor;velocity.y=0;grounded=true;jumpCount=0;}
  else grounded=false;
  if((swimming&&data.stamina<=0)||r>28.8){data.health=Math.max(0,data.health-14*dt);if(data.health<=0)respawn();}
  else data.health=Math.min(100,data.health+4*dt);
  if(dir.lengthSq()>.05){const angle=Math.atan2(dir.x,dir.z),delta=Math.atan2(Math.sin(angle-player.rotation.y),Math.cos(angle-player.rotation.y));player.rotation.y+=THREE.MathUtils.clamp(delta,-dt*10,dt*10);stepTime+=dt;if(grounded&&stepTime>.36){audio.play('step');stepTime=0;}}
  player.position.copy(pos);const walk=Math.min(1,Math.hypot(velocity.x,velocity.z)/6);const sway=Math.sin(gameTime*(sprint?15:10))*walk;
  (player.children[5] as THREE.Mesh).rotation.x=sway*.5;(player.children[7] as THREE.Mesh).rotation.x=-sway*.5;
  (player.children[0] as THREE.Mesh).scale.y=1+Math.sin(gameTime*2.2)*.015;
  const colors:Record<string,number>={coral:0xe46f60,teal:0x65c3b9,gold:0xe8ba66,violet:0x9a82c7};
  ((player.children[4] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.setHex(colors[data.scarf]||colors.coral);
  lumi.position.set(pos.x+Math.sin(gameTime*1.6)*.9,pos.y+2.7+Math.sin(gameTime*3)*.22,pos.z+Math.cos(gameTime*1.6)*.9);lumi.rotation.y=gameTime*.8;lumiLight.position.copy(lumi.position);
  for(const e of world.collectibleNear(pos))claim(e);
  target=world.near(pos,3.2);$('interact').classList.toggle('hidden',!target);
  if(target)$('interact-label').textContent=target.label;
}
function respawn(){data.health=100;pos.set(0,terrainHeight(0,17,data.island),17);velocity.set(0,0,0);toast('Lumi guides you back to safety');persist();}
function updateCamera(dt:number){
  const distance=data.settings.distance,focus=new THREE.Vector3(pos.x,pos.y+1.5,pos.z);
  const desired=new THREE.Vector3(focus.x+Math.sin(yaw)*Math.cos(pitch)*distance,focus.y+Math.sin(pitch)*distance,focus.z+Math.cos(yaw)*Math.cos(pitch)*distance);
  ray.set(focus,desired.clone().sub(focus).normalize());ray.far=distance;
  const blockers:THREE.Object3D[]=[...(world.terrain?[world.terrain]:[]),...world.entities.filter(e=>e.kind==='landmark').map(e=>e.mesh)];
  const hits=ray.intersectObjects(blockers,true).filter(h=>h.distance>2);
  if(hits.length&&hits[0].distance<distance)desired.copy(focus).addScaledVector(ray.ray.direction,Math.max(4.2,hits[0].distance-.5));
  camPos.lerp(desired,1-Math.exp(-7*dt));
  if(cinematic>0&&!data.settings.reducedMotion){camPos.y+=Math.sin(gameTime*2)*.15;}
  camera.position.copy(camPos);camera.lookAt(focus);
}
function updateCompass(){
  const o=objective();if(!o.entity)return;
  const dx=o.entity.pos.x-pos.x,dz=o.entity.pos.z-pos.z,angle=Math.atan2(dx,-dz)-yaw;
  $('compass-arrow').style.transform='rotate('+angle+'rad)';$('compass-distance').textContent=Math.round(Math.hypot(dx,dz))+' m';
}
const timer=new THREE.Timer();timer.connect(document);
renderer.setAnimationLoop(()=>{
  timer.update();const dt=Math.min(timer.getDelta(),.05);gameTime+=dt;
  if(mode==='game'){
    data.seconds+=dt;saveTime+=dt;weatherTime+=dt;
    pollGamepad(dt);
    const daylight=(Math.sin(data.seconds/95+.7)+1)/2;
    sun.intensity=.38+daylight*2.3;ambient.intensity=.45+daylight*1.75;lumiLight.intensity=1.3+(1-daylight)*1.7;
    $('clock-label').textContent=daylight>.72?'☀ Day':daylight>.33?'◐ Dusk':'☾ Night';
    updatePlayer(dt);world.update(gameTime,data);updateCamera(dt);updateCompass();audio.update(dt,data.island);
    $('stamina-fill').style.width=data.stamina+'%';$('health-fill').style.width=data.health+'%';
    if(saveTime>12){saveTime=0;persist();}
    if(cinematic>0)cinematic=Math.max(0,cinematic-dt);
    if(pulse>0)pulse-=dt;
  } else {world.update(gameTime,data);if(mode==='menu'||mode==='ending'){camera.position.set(Math.sin(gameTime*.08)*28,13,34);camera.lookAt(0,0,0);}}
  if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').classList.remove('show');}
  renderer.render(scene,camera);
});
window.addEventListener('keydown',e=>{
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  keys.add(e.code);
  if(e.repeat)return;
  if(mode==='dialogue'){if(e.code==='Enter'||e.code==='Space'||e.code==='KeyE')closeDialogue();return;}
  if(e.code==='Escape'){if(mode==='panel')closePanel();else if(mode==='game')openPanel('pause');return;}
  if(mode==='panel'||mode==='menu'||mode==='ending')return;
  if(e.code==='Space')jumpBuffer=.16;
  if(e.code==='KeyE')interact();
  if(e.code==='KeyF')useAbility();
  if(e.code==='KeyQ')openPanel('journal');
  if(e.code==='KeyI')openPanel('inventory');
  if(e.code==='KeyM')openPanel('map');
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>keys.clear());
const canvas=$<HTMLCanvasElement>('game');
canvas.addEventListener('click',()=>{if(mode==='game'){audio.init();void canvas.requestPointerLock?.();}});
let dragging=false;canvas.addEventListener('mousedown',()=>dragging=true);window.addEventListener('mouseup',()=>dragging=false);
window.addEventListener('mousemove',e=>{if(mode!=='game'||(document.pointerLockElement!==canvas&&!dragging))return;yaw-=e.movementX*.0025*data.settings.sensitivity;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.002*data.settings.sensitivity,-.12,1.1);});
canvas.addEventListener('wheel',e=>{if(mode==='game'){data.settings.distance=THREE.MathUtils.clamp(data.settings.distance+Math.sign(e.deltaY),5,14);e.preventDefault();}}, {passive:false});
$('panel-close').onclick=closePanel;
$('menu-buttons').addEventListener('click',e=>{
  const button=(e.target as HTMLElement).closest('button');if(!button)return;
  const action=button.dataset.menu;
  if(action==='new')start(false);else if(action==='continue')start(true);
  else if(action==='explore'){mode='game';$('overlay').classList.add('hidden');$('hud').classList.remove('hidden');}
  else if(action)openPanel(action);
});
$('panel').addEventListener('click',e=>{
  const el=(e.target as HTMLElement).closest('[data-action], [data-buy], [data-island]') as HTMLElement|null;if(!el)return;
  const action=el.dataset.action,buy=el.dataset.buy,travel=el.dataset.island;
  if(travel!==undefined){const n=Number(travel);if(n===0||data.beacons[n-1]&&(n!==1||data.stages[0]>=6)){closePanel();switchIsland(n);}return;}
  if(buy){const costs:Record<string,number>={teal:15,gold:25,violet:35};if(data.coins>=costs[buy]){data.coins-=costs[buy];data.scarf=buy;audio.play('quest');toast('New scarf equipped');persist();renderPanel();updateHud();}return;}
  if(action==='resume'||action==='back')closePanel();
  else if(action==='settings'||action==='controls')openPanel(action);
  else if(action==='reset'){respawn();closePanel();}
  else if(action==='menu'){persist();renderMenu();}
});
$('panel').addEventListener('input',e=>{
  const el=e.target as HTMLInputElement|HTMLSelectElement,key=el.dataset.setting;if(!key)return;
  const value=el.type==='checkbox'?(el as HTMLInputElement).checked:el.type==='range'?Number(el.value):el.value;
  (data.settings as unknown as Record<string,unknown>)[key]=value;
  if(key==='graphics'||key==='reducedMotion')setQuality();persist();
});
window.addEventListener('beforeunload',()=>{if(mode!=='menu')persist();});
world.build(0,data);player.position.set(0,terrainHeight(0,17,0),17);renderMenu();
// Read-only diagnostics for automated smoke tests.
Object.assign(window,{echoesDebug:{getState:()=>structuredClone(data),getMode:()=>mode,getEntityCount:()=>world.entities.length}});
