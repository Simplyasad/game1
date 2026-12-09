import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {makeLumi,crystalCluster} from '../src/world.ts';
import {STAGES,traceBeam,solveStage} from './rules.js';

const $=id=>document.getElementById(id);
const ui={canvas:$('game'),overlay:$('overlay'),kicker:$('panelKicker'),title:$('panelTitle'),text:$('panelText'),button:$('panelButton'),fieldNote:$('fieldNote'),stageNumber:$('stageNumber'),stageTitle:$('stageTitle'),stageDescription:$('stageDescription'),moves:$('moves'),time:$('time'),mirrorButtons:$('mirrorButtons'),undo:$('undoButton'),reset:$('resetButton'),hintButton:$('hintButton'),hint:$('hint'),lumi:$('lumiText'),beamState:$('beamState'),beamText:$('beamText'),sound:$('soundButton')};
const palette={void:0x0e1729,stone:0x1c2e4b,stoneLight:0x2d456c,trim:0x7f9ac7,blue:0x77a3ff,white:0xe5edff,star:0xdaf8d5,metal:0x6686bd};
const mat=(color,roughness=.7,metalness=.1,emissive=0,emissiveIntensity=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity});
const stoneMat=mat(palette.stone,.84,.16),lightStoneMat=mat(palette.stoneLight,.72,.22),trimMat=mat(palette.trim,.45,.42),silverMat=mat(palette.white,.22,.78,0x19376d,.15);
const glowMat=new THREE.MeshBasicMaterial({color:palette.blue});
const beamCoreMat=new THREE.MeshBasicMaterial({color:0xb8dcff,depthWrite:false,transparent:true,opacity:.94,blending:THREE.AdditiveBlending});
const beamGlowMat=new THREE.MeshBasicMaterial({color:0x5d91ff,depthWrite:false,transparent:true,opacity:.23,blending:THREE.AdditiveBlending});

const renderer=new THREE.WebGLRenderer({canvas:ui.canvas,antialias:true,powerPreference:'high-performance'});
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.32;
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color(palette.void);scene.fog=new THREE.FogExp2(palette.void,.022);
const camera=new THREE.PerspectiveCamera(45,1,.1,100);camera.position.set(9,9.6,12.6);
const controls=new OrbitControls(camera,ui.canvas);controls.target.set(0,.8,0);controls.enableDamping=true;controls.dampingFactor=.075;controls.enablePan=false;controls.minDistance=9;controls.maxDistance=19;controls.minPolarAngle=.32;controls.maxPolarAngle=1.35;
const hemi=new THREE.HemisphereLight(0xd6e5ff,0x0c1c32,2.2);scene.add(hemi);
const key=new THREE.DirectionalLight(0xc9d9ff,2.8);key.position.set(-5,11,7);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-9;key.shadow.camera.right=9;key.shadow.camera.top=9;key.shadow.camera.bottom=-9;key.shadow.camera.near=1;key.shadow.camera.far=30;key.shadow.bias=-.0005;scene.add(key);
const blueLight=new THREE.PointLight(0x638fff,12,11,2);blueLight.position.set(-4,2,0);scene.add(blueLight);
const receiverLight=new THREE.PointLight(0xb4d5ff,0,6,2);scene.add(receiverLight);

function mesh(geometry,material,x=0,y=0,z=0){const o=new THREE.Mesh(geometry,material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;return o;}
function ring(radius,tube,y,material){const r=mesh(new THREE.TorusGeometry(radius,tube,8,96),material,0,y,0);r.rotation.x=Math.PI/2;return r;}
function labelSprite(text,scale=1){const c=document.createElement('canvas');c.width=256;c.height=64;const q=c.getContext('2d');q.font='700 28px Arial';q.textAlign='center';q.fillStyle='#dce9ff';q.fillText(text,128,37);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));s.scale.set(2.3*scale,.58*scale,1);return s;}
function buildObservatory(){
  const plinth=mesh(new THREE.CylinderGeometry(7.25,7.4,.7,64),stoneMat,0,-.42,0);scene.add(plinth);
  const floor=mesh(new THREE.CylinderGeometry(6.93,6.93,.09,64),lightStoneMat,0,-.04,0);floor.receiveShadow=true;scene.add(floor);
  const inset=mesh(new THREE.CylinderGeometry(5.55,5.55,.025,64),stoneMat,0,.014,0);inset.receiveShadow=true;scene.add(inset);
  for(const radius of [2.2,4.55,5.48,6.84])scene.add(ring(radius,radius===6.84?.07:.018,.025,radius===6.84?trimMat:new THREE.MeshBasicMaterial({color:0x42628f,transparent:true,opacity:.7})));
  for(let i=0;i<24;i++){const a=i*Math.PI*2/24,inner=i%3===0?5.7:6.1;const line=mesh(new THREE.BoxGeometry(.018,.012,i%3===0?.78:.3),new THREE.MeshBasicMaterial({color:i%3===0?0x809bc5:0x49658b}),Math.sin(a)*inner,.035,Math.cos(a)*inner);line.rotation.y=a;scene.add(line);}
  for(let i=0;i<12;i++){const a=i*Math.PI*2/12,x=Math.sin(a)*6.5,z=Math.cos(a)*6.5;
    const base=mesh(new THREE.CylinderGeometry(.37,.43,.25,12),stoneMat,x,.14,z);scene.add(base);
    const shaft=mesh(new THREE.CylinderGeometry(.16,.19,2.25,12),lightStoneMat,x,1.34,z);scene.add(shaft);
    const cap=mesh(new THREE.CylinderGeometry(.35,.22,.22,12),trimMat,x,2.54,z);scene.add(cap);
    const lamp=mesh(new THREE.IcosahedronGeometry(.13,0),new THREE.MeshBasicMaterial({color:i%3===0?0xc8e2ff:0x7b9fe8}),x,2.75,z);scene.add(lamp);
  }
  const upper=ring(6.5,.07,2.9,trimMat);scene.add(upper);
  const second=ring(6.5,.025,3.04,new THREE.MeshBasicMaterial({color:0x4f78b7}));scene.add(second);
  for(let i=0;i<6;i++){const a=i*Math.PI/3,x=Math.sin(a)*5.9,z=Math.cos(a)*5.9;const wedge=mesh(new THREE.OctahedronGeometry(.18),new THREE.MeshBasicMaterial({color:0xa9c5ff}),x,.16,z);wedge.scale.y=1.8;scene.add(wedge);}
  const starPositions=[],rng=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};const random=rng(7821);
  for(let i=0;i<420;i++){const a=random()*Math.PI*2,dist=17+random()*18,y=-2+random()*26;starPositions.push(Math.cos(a)*dist,y,Math.sin(a)*dist);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(starPositions,3));scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:0x9ab9f4,size:.09,sizeAttenuation:true,transparent:true,opacity:.75})));
}
buildObservatory();

let stageIndex=0,stage=STAGES[0],orientations=[],history=[],moves=0,totalMoves=0,elapsed=0,mode='menu',charge=0,beamHit=false,hitMirrors=[];
let stageGroup=new THREE.Group(),beamGroup=new THREE.Group(),mirrorGroups=[],clickables=[],receiverCore=null,receiverRing=null,lumi=null,beat=0,lastFrame=0,muted=false,audio=null,master=null;
scene.add(stageGroup,beamGroup);
function initAudio(){if(audio)return;try{audio=new(window.AudioContext||window.webkitAudioContext)();master=audio.createGain();master.gain.value=muted?0:.5;master.connect(audio.destination);for(const f of [110,164.81,220]){const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=f;g.gain.value=.004;o.connect(g).connect(master);o.start();}}catch{audio=null;}}
function tone(freq,duration=.16,volume=.12,type='sine'){if(!audio||muted)return;const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(90,freq*.78),t+duration);g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g).connect(master);o.start(t);o.stop(t+duration+.02);}
ui.sound.addEventListener('click',()=>{muted=!muted;ui.sound.textContent=muted?'SOUND OFF':'SOUND ON';if(audio)master.gain.value=muted?0:.5;});
function clearGroup(group){for(const child of [...group.children])group.remove(child);}
function buildSource(position){const [x,z]=position,g=new THREE.Group();g.position.set(x,0,z);
  g.add(mesh(new THREE.CylinderGeometry(.4,.53,.38,24),stoneMat,0,.18,0));g.add(mesh(new THREE.CylinderGeometry(.28,.33,.13,24),trimMat,0,.43,0));
  g.add(mesh(new THREE.CylinderGeometry(.055,.055,.86,12),silverMat,0,.92,0));
  g.add(mesh(new THREE.IcosahedronGeometry(.25,1),new THREE.MeshBasicMaterial({color:0x9bc2ff}),0,1.52,0));
  const halo=ring(.35,.025,1.52,new THREE.MeshBasicMaterial({color:0x78a2ff}));halo.rotation.z=Math.PI/2;g.add(halo);
  const label=labelSprite('SOURCE',.6);label.position.set(0,2.35,0);g.add(label);stageGroup.add(g);blueLight.position.set(x,1.8,z);
}
function buildReceiver(position){const [x,z]=position,g=new THREE.Group();g.position.set(x,0,z);
  g.add(mesh(new THREE.CylinderGeometry(.68,.79,.32,32),stoneMat,0,.17,0));g.add(mesh(new THREE.CylinderGeometry(.56,.62,.12,32),trimMat,0,.39,0));
  const crystals=crystalCluster();crystals.scale.setScalar(.62);crystals.position.y=.49;crystals.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.setHex(0xc4d4f8);o.material.emissive.setHex(0x3f62c4);o.material.emissiveIntensity=.35;}});g.add(crystals);
  receiverCore=mesh(new THREE.IcosahedronGeometry(.19,1),new THREE.MeshBasicMaterial({color:0xb7d2ff}),0,1.53,0);g.add(receiverCore);
  receiverRing=ring(.78,.036,.5,new THREE.MeshBasicMaterial({color:0x607fc5}));g.add(receiverRing);
  const label=labelSprite('STAR CRYSTAL',.64);label.position.set(0,2.58,0);g.add(label);stageGroup.add(g);receiverLight.position.set(x,1.6,z);
}
function buildMirror(m,index){const g=new THREE.Group();g.position.set(m.x,0,m.z);g.userData.mirrorIndex=index;
  g.add(mesh(new THREE.CylinderGeometry(.54,.62,.25,32),stoneMat,0,.13,0));g.add(mesh(new THREE.CylinderGeometry(.43,.47,.12,32),trimMat,0,.33,0));
  const stem=mesh(new THREE.CylinderGeometry(.075,.1,.72,16),silverMat,0,.75,0);g.add(stem);
  const frame=new THREE.Group();frame.position.y=1.45;
  const bezel=mesh(new THREE.BoxGeometry(1.35,1.2,.11),trimMat);frame.add(bezel);
  const panel=mesh(new THREE.BoxGeometry(1.17,1.02,.13),new THREE.MeshStandardMaterial({color:0xdde9ff,roughness:.13,metalness:.78,emissive:0x26488f,emissiveIntensity:.23}));panel.userData.mirrorIndex=index;frame.add(panel);
  const stripe=mesh(new THREE.BoxGeometry(.95,.07,.16),new THREE.MeshBasicMaterial({color:0x7ca7ff}),0,0,.075);stripe.userData.mirrorIndex=index;frame.add(stripe);
  const boltMat=new THREE.MeshBasicMaterial({color:0xaac8ff});for(const sx of [-.5,.5])for(const sy of [-.42,.42]){const bolt=mesh(new THREE.SphereGeometry(.035,8,8),boltMat,sx,sy,.12);frame.add(bolt);}
  g.add(frame);const label=labelSprite(`LENS ${m.label}`,.57);label.position.set(0,2.4,0);g.add(label);
  const under=ring(.62,.025,.39,new THREE.MeshBasicMaterial({color:0x6c90dc}));g.add(under);stageGroup.add(g);mirrorGroups.push({group:g,frame,under});clickables.push(panel,stripe,bezel);setMirrorVisual(index);}
function setMirrorVisual(i){if(!mirrorGroups[i])return;const a=orientations[i]===0?Math.PI/4:-Math.PI/4;mirrorGroups[i].frame.rotation.y=a;}
function beamCylinder(from,to,radius,material){const a=new THREE.Vector3(from[0],1.53,from[1]),b=new THREE.Vector3(to[0],1.53,to[1]),v=new THREE.Vector3().subVectors(b,a),length=v.length();if(length<.02)return;const m=mesh(new THREE.CylinderGeometry(radius,radius,length,8,1,true),material);m.position.copy(a.add(b).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());m.castShadow=false;beamGroup.add(m);}
function rebuildBeam(){for(const child of [...beamGroup.children]){beamGroup.remove(child);child.geometry?.dispose();}const result=traceBeam(stage,orientations);beamHit=result.hit;hitMirrors=result.hitMirrors;for(const seg of result.segments){const to=seg.kind==='escape'?[THREE.MathUtils.clamp(seg.to[0],-6,6),THREE.MathUtils.clamp(seg.to[1],-5.7,5.7)]:seg.to;beamCylinder(seg.from,to,.145,beamGlowMat);beamCylinder(seg.from,to,.038,beamCoreMat);if(seg.kind==='mirror'){const orb=mesh(new THREE.SphereGeometry(.13,12,8),glowMat,to[0],1.53,to[1]);orb.castShadow=false;beamGroup.add(orb);}}ui.beamState.classList.toggle('active',!beamHit);ui.beamState.classList.toggle('solved',beamHit);ui.beamText.textContent=beamHit?'STAR CRYSTAL CHARGING':hitMirrors.length?`BEAM REACHED ${hitMirrors.length} ${hitMirrors.length===1?'LENS':'LENSES'}`:'BEAM SEEKING A LENS';if(!beamHit)charge=0;updateButtons();}
function formatTime(seconds){return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;}
function updateStats(){ui.moves.textContent=String(moves).padStart(2,'0');ui.time.textContent=formatTime(elapsed);ui.undo.disabled=history.length===0;}
function updateButtons(){ui.mirrorButtons.innerHTML='';for(const [i,m] of stage.mirrors.entries()){const button=document.createElement('button');button.type='button';button.className='mirror-button'+(hitMirrors.includes(i)?' lit':'');button.setAttribute('aria-label',`Rotate lens ${m.label}`);button.innerHTML=`<span class="lens-icon">${orientations[i]===0?'╱':'╲'}</span><span class="lens-info"><b>Lens ${m.label}</b><small>KEY ${i+1} · TURN</small></span>`;button.addEventListener('click',()=>rotateMirror(i));ui.mirrorButtons.append(button);}updateStats();}
function loadStage(index){stageIndex=index;stage=STAGES[index];orientations=stage.mirrors.map(m=>m.initial);history=[];moves=0;charge=0;clearGroup(stageGroup);clearGroup(beamGroup);mirrorGroups=[];clickables=[];receiverCore=null;receiverRing=null;
  buildSource(stage.source);buildReceiver(stage.target);stage.mirrors.forEach(buildMirror);
  lumi=makeLumi();lumi.scale.setScalar(.72);lumi.position.set(stage.source[0]-.55,1.8,stage.source[1]+1.25);stageGroup.add(lumi);
  ui.stageNumber.innerHTML=`0${index+1} <span>/ 03</span>`;ui.fieldNote.textContent=`FIELD NOTES / 00${index+1}`;ui.stageTitle.textContent=stage.title;ui.stageDescription.textContent=stage.description;ui.lumi.textContent=stage.lumi;ui.hint.hidden=true;rebuildBeam();updateStats();}
function rotateMirror(i){if(mode!=='playing'||i<0||i>=orientations.length)return;history.push(orientations.slice());orientations[i]^=1;moves++;totalMoves++;setMirrorVisual(i);rebuildBeam();updateStats();ui.hint.hidden=true;tone(420+i*85,.15,.13,'triangle');}
function undo(){if(mode!=='playing'||!history.length)return;orientations=history.pop();moves=Math.max(0,moves-1);totalMoves=Math.max(0,totalMoves-1);mirrorGroups.forEach((_,i)=>setMirrorVisual(i));rebuildBeam();updateStats();tone(280,.1,.08);}
function reset(){if(mode!=='playing')return;orientations=stage.mirrors.map(m=>m.initial);history=[];totalMoves-=moves;moves=0;mirrorGroups.forEach((_,i)=>setMirrorVisual(i));rebuildBeam();updateStats();ui.hint.hidden=true;tone(200,.12,.09);}
function hint(){if(mode!=='playing')return;const path=solveStage(stage,orientations);ui.hint.hidden=false;ui.hint.textContent=path?.length?`${stage.hint} Try Lens ${stage.mirrors[path[0]].label} next.`:'The light has found the star. Watch it charge.';if(path?.length){const b=ui.mirrorButtons.children[path[0]];b?.classList.add('hinted');b?.focus();}}
ui.undo.addEventListener('click',undo);ui.reset.addEventListener('click',reset);ui.hintButton.addEventListener('click',hint);
function showPanel(kicker,title,text,button){ui.kicker.textContent=kicker;ui.title.textContent=title;ui.text.textContent=text;ui.button.firstChild.textContent=button+' ';ui.overlay.hidden=false;ui.button.focus();}
function completeStage(){mode=stageIndex===STAGES.length-1?'victory':'interlude';receiverLight.intensity=18;ui.beamState.classList.add('solved');ui.beamText.textContent='CONSTELLATION RESTORED';for(let i=0;i<4;i++)setTimeout(()=>tone(440+i*130,.32,.13,'sine'),i*130);
  if(mode==='victory'){let best=totalMoves;try{const old=Number(localStorage.getItem('last-lens-best')||0);best=old?Math.min(old,totalMoves):totalMoves;localStorage.setItem('last-lens-best',String(best));}catch{}showPanel('THE SKY REMEMBERS','All three stars shine again.',`You restored the observatory in ${totalMoves} turns and ${formatTime(elapsed)}. Best run: ${best} turns. Lumi has one more constellation to show you someday.`,'PLAY AGAIN');}
  else showPanel(`${stage.constellation} RESTORED`,'A star returns to the sky.',`The ${stage.constellation.replace(/^THE /,'').toLowerCase()} shines again. ${STAGES[stageIndex+1].intro}`,'NEXT CHAMBER');}
function startGame(){initAudio();if(audio?.state==='suspended')audio.resume();elapsed=0;totalMoves=0;loadStage(0);mode='playing';ui.overlay.hidden=true;tone(410,.24,.13,'sine');}
ui.button.addEventListener('click',()=>{if(mode==='menu'||mode==='victory')startGame();else if(mode==='interlude'){loadStage(stageIndex+1);mode='playing';ui.overlay.hidden=true;tone(520,.2,.12);}else if(mode==='paused'){mode='playing';ui.overlay.hidden=true;}});
function pause(){if(mode==='playing'){mode='paused';showPanel('A BREATH BETWEEN STARS','The observatory can wait.','Your lenses and progress will stay exactly where they are.','RESUME THE LIGHT');}else if(mode==='paused'){mode='playing';ui.overlay.hidden=true;}}
window.addEventListener('keydown',e=>{if(e.code==='Escape'){e.preventDefault();pause();return;}if(mode!=='playing'||e.repeat)return;if(e.code.startsWith('Digit')){const n=Number(e.code.slice(5))-1;if(n>=0&&n<stage.mirrors.length)rotateMirror(n);}else if(e.code==='KeyZ')undo();else if(e.code==='KeyR')reset();else if(e.code==='KeyH')hint();});
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();let pointerStart=null;
ui.canvas.addEventListener('pointerdown',e=>{pointerStart=[e.clientX,e.clientY];});
ui.canvas.addEventListener('pointerup',e=>{if(mode!=='playing'||!pointerStart)return;const travel=Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1]);pointerStart=null;if(travel>7)return;const rect=ui.canvas.getBoundingClientRect();pointer.x=(e.clientX-rect.left)/rect.width*2-1;pointer.y=-(e.clientY-rect.top)/rect.height*2+1;raycaster.setFromCamera(pointer,camera);const picked=raycaster.intersectObjects(clickables,false)[0];if(picked)rotateMirror(picked.object.userData.mirrorIndex??picked.object.parent?.parent?.userData.mirrorIndex);});
function resize(){const box=ui.canvas.parentElement.getBoundingClientRect();const width=Math.max(300,Math.floor(box.width)),height=Math.max(300,Math.floor(box.height));camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height,false);renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));}
new ResizeObserver(resize).observe(ui.canvas.parentElement);window.addEventListener('resize',resize);resize();
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
function animate(now){const dt=Math.min(.05,(now-lastFrame)/1000||0);lastFrame=now;beat+=dt;controls.update();
  if(lumi){lumi.position.y=1.8+(reducedMotion?0:Math.sin(beat*2.3)*.16);lumi.rotation.y=reducedMotion?0:Math.sin(beat*.7)*.25;}
  if(receiverCore){if(!reducedMotion)receiverCore.rotation.y+=dt*.8;receiverCore.scale.setScalar(1+(reducedMotion?0:Math.sin(beat*2.6)*.08)+charge*.45);}
  if(receiverRing&&!reducedMotion)receiverRing.rotation.z+=dt*.2;
  beamGlowMat.opacity=.18+Math.sin(beat*4)*.06;
  if(mode==='playing'){elapsed+=dt;ui.time.textContent=formatTime(elapsed);if(beamHit){charge=Math.min(1.35,charge+dt);receiverLight.intensity=3+charge*11;if(charge>=1.15)completeStage();}else receiverLight.intensity=Math.max(0,receiverLight.intensity-dt*8);}
  renderer.render(scene,camera);
}
loadStage(0);renderer.setAnimationLoop(animate);
