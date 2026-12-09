import * as THREE from 'three';
import { ISLANDS, type SaveData } from './state';

export type Entity = { id: string; kind: string; label: string; item?: string; amount?: number; pos: THREE.Vector3; baseY:number; mesh: THREE.Group; active: boolean; stage?: number };
const mat = (c: number, emissive = 0) => new THREE.MeshStandardMaterial({ color:c, roughness:.82, flatShading:true, emissive, emissiveIntensity: emissive ? .42 : 0 });
const palette = [
  { ground: 0xe8c887, grass:0x74b88d, deep:0x277c89, accent:0xffb66e, leaf:0x4baa78 },
  { ground:0x7eaa70, grass:0x3e916b, deep:0x396b70, accent:0xcee78a, leaf:0x398359 },
  { ground:0x596c80, grass:0x627b9b, deep:0x34385c, accent:0x83ecf4, leaf:0x668ba5 },
  { ground:0xd5d8d4, grass:0xa9c4d1, deep:0x7b9bad, accent:0xe8faff, leaf:0x91afb9 },
  { ground:0xbcae91, grass:0xc8b78a, deep:0x8a719d, accent:0xffd786, leaf:0xc5ac81 }
];
const geometry = {
  cone: new THREE.ConeGeometry(1,1,6), cyl: new THREE.CylinderGeometry(1,1,1,8),
  ball: new THREE.IcosahedronGeometry(1,1), box:new THREE.BoxGeometry(1,1,1),
  oct:new THREE.OctahedronGeometry(1), torus:new THREE.TorusGeometry(1,.1,5,12)
};
function mesh(g: THREE.BufferGeometry, m: THREE.Material, x=0,y=0,z=0, sx=1,sy=1,sz=1): THREE.Mesh {
  const o=new THREE.Mesh(g,m); o.position.set(x,y,z); o.scale.set(sx,sy,sz); o.castShadow=true; o.receiveShadow=true; return o;
}
function rng(seed: number): ()=>number { let n=seed; return ()=>{ n=(n*1664525+1013904223)>>>0; return n/4294967296; }; }
export function terrainHeight(x:number,z:number,island:number):number {
  const r=Math.hypot(x,z), shore=27+1.6*Math.sin(Math.atan2(z,x)*5+island);
  const slope=THREE.MathUtils.smoothstep(r, shore-7, shore);
  const base=island===3 ? 3.5 : island===2 ? 1.45 : island===4 ? 2.3 : 1.35;
  const variation=(Math.sin(x*.39+island)*Math.cos(z*.32)*.28 + Math.sin(x*.14-z*.19)*.35)*(1-slope);
  return r>shore ? -3 : base + variation - slope*(base+1.65);
}
function makeTerrain(island:number):THREE.Mesh {
  const N=48, R=30, vertices:number[]=[], colors:number[]=[], indices:number[]=[];
  const p=palette[island], c1=new THREE.Color(p.ground), c2=new THREE.Color(p.grass);
  for(let j=0;j<=N;j++) for(let i=0;i<=N;i++) {
    const x=(i/N*2-1)*R,z=(j/N*2-1)*R;
    const y=terrainHeight(x,z,island);
    vertices.push(x,y,z);
    const t=THREE.MathUtils.smoothstep(Math.hypot(x,z),19,27);
    const c=c2.clone().lerp(c1,t);
    if(island===2) c.lerp(new THREE.Color(0x55657b),.55);
    colors.push(c.r,c.g,c.b);
  }
  for(let j=0;j<N;j++) for(let i=0;i<N;i++) {const a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1; indices.push(a,c,b,b,c,d);}
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3)); geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3)); geo.setIndex(indices); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide,roughness:1}));
  m.receiveShadow=true; return m;
}
function rock(color:number,scale=1):THREE.Group {const g=new THREE.Group(); g.add(mesh(geometry.ball,mat(color),0,.55*scale,0,scale,.65*scale,.85*scale)); return g;}
function tree(island:number,scale=1):THREE.Group {
  const g=new THREE.Group(), p=palette[island];
  g.add(mesh(geometry.cyl,mat(0x80644a),0,1.35*scale,0,.17*scale,2.7*scale,.17*scale));
  if(island===0) { for(let i=0;i<5;i++){const leaf=mesh(geometry.cone,mat(p.leaf),0,3*scale,0,.85*scale,2*scale,.3*scale); leaf.rotation.z=Math.PI/2.8; leaf.rotation.y=i*Math.PI*2/5; leaf.position.x=Math.sin(leaf.rotation.y)*.4*scale; leaf.position.z=Math.cos(leaf.rotation.y)*.4*scale; g.add(leaf);} }
  else if(island===1){for(let i=0;i<3;i++) g.add(mesh(geometry.cone,mat(i===1?0x82bb78:p.leaf),0,(2.2+i*.65)*scale,0,(1.4-i*.23)*scale,1.8*scale,(1.4-i*.23)*scale));}
  else g.add(mesh(geometry.cone,mat(p.leaf),0,2.7*scale,0,1.15*scale,2.6*scale,1.15*scale));
  return g;
}
function structure(island:number):THREE.Group {
  const g=new THREE.Group(), stone=mat(island===4?0xd9c89d:0xc8b6a0), trim=mat(0x8a6e66);
  if(island===0) {
    g.add(mesh(geometry.cyl,stone,0,3,0,1.8,6,1.8));
    g.add(mesh(geometry.cone,mat(0x547386),0,6.6,0,2.4,2.2,2.4));
    g.add(mesh(geometry.box,mat(0xf5e2a2),0,4.6,1.8,.65,1.1,.2));
  } else if(island===1) {
    for(const x of [-2.8,2.8]) g.add(mesh(geometry.cyl,stone,x,2,0,.7,4,.7));
    g.add(mesh(geometry.box,trim,0,4.3,0,7,.8,2));
    g.add(mesh(geometry.box,stone,0,.6,-.2,5,1.2,3));
  } else if(island===2) {
    for(let i=0;i<5;i++){const a=i*Math.PI*2/5; g.add(mesh(geometry.oct,mat(0x78e8f1,0x35bfc9),Math.sin(a)*3,2,Math.cos(a)*3,.7,2.7,.7));}
    g.add(mesh(geometry.cyl,trim,0,.5,0,4,1,4));
  } else {
    for(let i=0;i<6;i++){const a=i*Math.PI*2/6; g.add(mesh(geometry.cyl,stone,Math.sin(a)*4,2,Math.cos(a)*4,.48,4,.48));}
    g.add(mesh(geometry.cone,mat(island===4?0xe8c273:0xbfd8e3),0,5,0,5,2,5));
  }
  return g;
}
function house():THREE.Group {
  const g=new THREE.Group(),walls=mat(0xe8d6ad),roof=mat(0x8e665d),wood=mat(0x6f5048);
  g.add(mesh(geometry.box,walls,0,1.35,0,3,2.7,2.6));
  g.add(mesh(geometry.cone,roof,0,3.2,0,2.45,1.8,2.3));
  g.add(mesh(geometry.box,wood,0,.85,1.33,.7,1.55,.14));
  for(const x of [-1,1])g.add(mesh(geometry.box,mat(0xbde8de),x,1.65,1.34,.45,.5,.12));
  return g;
}
function mushroom(scale=1):THREE.Group {
  const g=new THREE.Group();g.add(mesh(geometry.cyl,mat(0xf3e2ba),0,1.05,0,.24,2.1,.24));
  g.add(mesh(geometry.cone,mat(0xd99089),0,2.32,0,1.05,.95,1.05));
  for(let i=0;i<5;i++){const a=i*6.28/5;g.add(mesh(geometry.ball,mat(0xffe6c3),Math.sin(a)*.65,2.18,Math.cos(a)*.65,.13,.08,.13));}
  g.scale.setScalar(scale);return g;
}
export function crystalCluster():THREE.Group {
  const g=new THREE.Group(),blue=mat(0x79e8f0,0x48c1dc),violet=mat(0xa99fe8,0x7668c6);
  for(let i=0;i<5;i++){const a=i*6.28/5,r=i%2?.45:.8;const c=mesh(geometry.oct,i%2?violet:blue,Math.sin(a)*r,.8,Math.cos(a)*r,.38,1.5+(i%3)*.48,.38);c.rotation.z=Math.sin(a)*.2;g.add(c);}
  return g;
}
function bridge():THREE.Group {
  const g=new THREE.Group(),wood=mat(0x806a5c),rail=mat(0x695d53);
  for(let j=0;j<10;j++)g.add(mesh(geometry.box,wood,0,.1,j*.7-3.15,3,.2,.58));
  for(const x of [-1.6,1.6]){g.add(mesh(geometry.box,rail,x,1,0,.1,.12,7.2));for(let j=0;j<5;j++)g.add(mesh(geometry.cyl,rail,x,.52,j*1.4-2.8,.08,1,.08));}
  return g;
}
function visual(kind:string,island:number):THREE.Group {
  const g=new THREE.Group(), p=palette[island], gold=mat(0xffcf66,0x9e6200), blue=mat(0x6fe8f1,0x228eaa), stone=mat(0xbeb7a3), wood=mat(0x795640);
  if(kind==='coin') {g.add(mesh(geometry.cyl,gold,0,.8,0,.45,.12,.45)); g.children[0].rotation.z=Math.PI/2;}
  else if(kind==='driftwood') {g.add(mesh(geometry.cyl,wood,0,.28,0,.18,1.2,.18)); g.rotation.z=Math.PI/2;}
  else if(['compass','tablet','crystal','relic','journal','gem'].includes(kind)) {
    const c=kind==='tablet'?stone:kind==='journal'?mat(0xc79c68):kind==='compass'?gold:blue;
    g.add(mesh(kind==='tablet'||kind==='journal'?geometry.box:geometry.oct,c,0,.85,0,kind==='tablet'?.55:.45,kind==='tablet'?.8:.7,.28));
    if(kind==='compass') g.add(mesh(geometry.torus,gold,0,.85,.05,.35,.35,.35));
  } else if(kind==='chest') {g.add(mesh(geometry.box,wood,0,.45,0,1.35,.8,.8)); g.add(mesh(geometry.box,gold,0,.87,0,1.4,.13,.85));}
  else if(kind==='npc') {
    g.add(mesh(geometry.cyl,mat(island===0?0x587f86:0x7d6e93),0,1.1,0,.46,1.3,.4));
    g.add(mesh(geometry.ball,mat(0xf2bc91),0,2.08,0,.43,.48,.4));
    g.add(mesh(geometry.cone,mat(0x534957),0,2.5,0,.55,.45,.55));
    g.add(mesh(geometry.oct,gold,0,3.16,0,.16,.23,.16));
  } else if(kind==='pet') {
    g.add(mesh(geometry.ball,mat(0xeecb9c),0,.5,0,.55,.42,.68));
    g.add(mesh(geometry.ball,mat(0xeecb9c),0,.85,.4,.4,.36,.4));
    for(const s of [-1,1])g.add(mesh(geometry.cone,mat(0xb88770),s*.26,1.2,.4,.15,.43,.15));
    g.add(mesh(geometry.ball,mat(0x533f3a),0,.85,.78,.1,.1,.1));
  } else if(kind==='beacon') {
    g.add(mesh(geometry.cyl,stone,0,1.1,0,1.25,2.2,1.25));
    for(let i=0;i<4;i++){const a=i*Math.PI/2; g.add(mesh(geometry.cyl,stone,Math.sin(a)*1.8,1.3,Math.cos(a)*1.8,.23,2.6,.23));}
    g.add(mesh(geometry.oct,mat(p.accent,p.accent),0,3.3,0,.8,1.35,.8));
  } else if(kind==='portal') {
    g.add(mesh(geometry.torus,mat(p.accent,p.accent),0,2.15,0,1.65,2.1,1.65));
    g.add(mesh(geometry.box,stone,0,.2,0,3.6,.45,1.4));
  } else if(kind==='statue') {
    g.add(mesh(geometry.cyl,stone,0,.35,0,.8,.7,.8));
    g.add(mesh(geometry.cyl,stone,0,1.45,0,.42,1.55,.42));
    g.add(mesh(geometry.ball,stone,0,2.4,0,.55,.55,.55));
    g.add(mesh(geometry.cone,gold,0,2.95,0,.5,.6,.5));
    g.add(mesh(geometry.box,gold,0,2.4,.51,.21,.18,.26));
  } else if(kind==='switch'||kind==='mirror'||kind==='mechanism'||kind==='trial') {
    g.add(mesh(geometry.cyl,stone,0,.6,0,.7,1.2,.7));
    g.add(mesh(kind==='mechanism'?geometry.torus:geometry.oct,kind==='mirror'?blue:gold,0,1.5,0,.6,.65,.6));
    if(kind==='mirror')g.add(mesh(geometry.box,blue,0,1.5,.58,.22,.25,.53));
  } else if(kind==='landmark') g.add(structure(island));
  else g.add(mesh(geometry.oct,mat(p.accent,p.accent),0,.8,0,.5,.7,.5));
  return g;
}
export class World {
  group=new THREE.Group(); entities:Entity[]=[]; colliders:{x:number;z:number;r:number}[]=[]; platforms:{x:number;z:number;w:number;d:number;y:number}[]=[]; island=0;
  ocean:THREE.Mesh; terrain:THREE.Mesh|null=null; particles:THREE.Points; portalLight:THREE.PointLight; clouds:THREE.Group[]=[];
  skyDay=new THREE.Color(0x9ed7dc);skyNight=new THREE.Color(0x162b43);
  constructor(private scene:THREE.Scene) {
    this.scene.add(this.group);
    const waterMaterial=new THREE.ShaderMaterial({
      uniforms:{uTime:{value:0},uShallow:{value:new THREE.Color(0x62c8c5)},uDeep:{value:new THREE.Color(0x176987)}},
      vertexShader:`uniform float uTime; varying vec2 vPosition; varying float vWave;
        void main(){vec3 p=position;float w=sin(p.x*.42+uTime*1.2)*.11+cos(p.y*.33-uTime*.9)*.09;
        p.z+=w;vWave=w;vPosition=p.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}`,
      fragmentShader:`uniform vec3 uShallow;uniform vec3 uDeep;uniform float uTime;
        varying vec2 vPosition;varying float vWave;
        void main(){float r=length(vPosition);float shore=1.0-smoothstep(25.0,39.0,r);
        float foam=(1.0-smoothstep(.0,2.2,abs(r-27.2+sin(atan(vPosition.y,vPosition.x)*5.0)*1.3)))*(.35+.25*sin(uTime*2.2+r*2.0));
        vec3 color=mix(uDeep,uShallow,shore*.78)+vec3(foam*.55)+vec3(vWave*.28);
        gl_FragColor=vec4(color,.96);}`,
      side:THREE.DoubleSide,transparent:true
    });
    const water=new THREE.Mesh(new THREE.PlaneGeometry(130,130,64,64),waterMaterial);
    water.rotation.x=-Math.PI/2; water.position.y=-.58; this.ocean=water; this.group.add(water);
    this.particles=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({color:0xe2fff4,size:.18,transparent:true,opacity:.65}));
    this.group.add(this.particles);
    this.portalLight=new THREE.PointLight(0xffd495,2,12); this.group.add(this.portalLight);
  }
  add(id:string,kind:string,label:string,x:number,z:number,item?:string,amount?:number,stage?:number):void {
    const v=visual(kind,this.island), y=terrainHeight(x,z,this.island);
    v.position.set(x,Math.max(y,-.4),z); this.group.add(v);
    this.entities.push({id,kind,label,item,amount,pos:v.position,baseY:v.position.y,mesh:v,active:true,stage});
  }
  addPlatform(x:number,z:number,w:number,d:number,lift:number):void {
    const top=terrainHeight(x,z,this.island)+lift;
    this.platforms.push({x,z,w,d,y:top});
    const slab=mesh(geometry.box,mat(this.island===3?0xb4c9d3:0x748f78),x,top-.22,z,w,.44,d);
    this.group.add(slab);
    for(const dx of [-w*.36,w*.36])this.group.add(mesh(geometry.cyl,mat(0x7e8e8c),x+dx,top/2-.25,z,.18,top-.5,.18));
  }
  dress(island:number,rand:()=>number):void {
    const place=(object:THREE.Group,x:number,z:number,y=0)=>{object.position.set(x,terrainHeight(x,z,island)+y,z);this.group.add(object);};
    if(island===0){
      place(house(),-10,6);place(house(),11,6);place(house(),-7,3);
      const dock=new THREE.Group(),wood=mat(0x80644d);
      for(let j=0;j<8;j++)dock.add(mesh(geometry.box,wood,0,.22,j*.9,3.2,.25,.74));
      for(const x of [-1.5,1.5])for(const z of [0,5.5])dock.add(mesh(geometry.cyl,wood,x,-.1,z,.12,1.5,.12));
      place(dock,-15,6);
      const boat=new THREE.Group();boat.add(mesh(geometry.ball,mat(0x765945),0,.15,0,2,.45,3));boat.add(mesh(geometry.cyl,wood,0,1.7,0,.08,3,.08));
      boat.add(mesh(geometry.cone,mat(0xf4ead5),.6,1.9,0,.85,2.2,.12));place(boat,-18,5);
    } else if(island===1){
      for(let n=0;n<13;n++){const a=n*2.4,r=13+rand()*10;place(mushroom(.65+rand()*1.2),Math.sin(a)*r,Math.cos(a)*r);}
      const falls=mesh(geometry.box,new THREE.MeshStandardMaterial({color:0x8edcce,emissive:0x2a8f9f,emissiveIntensity:.25,transparent:true,opacity:.78}),-21,2.2,-7,1.3,5,.35);
      this.group.add(falls);
      this.addPlatform(-18,-14,3.4,3.4,1.1);this.addPlatform(-14,-14,3.4,3.4,2);this.addPlatform(-10,-14,3.4,3.4,2.9);
    } else if(island===2){
      for(let n=0;n<17;n++){const a=n*2.3,r=12+rand()*12;place(crystalCluster(),Math.sin(a)*r,Math.cos(a)*r);}
      for(const x of [-21,21]){const wall=rock(0x344b66,5);place(wall,x,-3,-1);}
    } else if(island===3){
      for(let n=0;n<9;n++){const a=n*2.8,r=20+rand()*6;const peak=mesh(geometry.cone,mat(n%2?0xe4ece8:0x9aafba),Math.sin(a)*r,4,Math.cos(a)*r,2.6,8+rand()*6,2.6);this.group.add(peak);}
      place(bridge(),0,-6);
      this.addPlatform(0,2,3.5,3.5,1.1);this.addPlatform(0,-3,3.5,3.5,2.1);this.addPlatform(0,-9.5,4.5,5.5,3);
      for(const x of [-13,0,13]){const vane=new THREE.Group(),white=mat(0xf1ead3);vane.add(mesh(geometry.cyl,mat(0x8d847f),0,2,0,.17,4,.17));for(let k=0;k<4;k++){const blade=mesh(geometry.box,white,0,4.2,1,.18,.35,2);blade.rotation.y=k*Math.PI/2;vane.add(blade);}place(vane,x,3);}
    } else {
      for(let n=0;n<8;n++){const a=n*Math.PI/4,r=17+rand()*10;const floating=rock(0x9b8d8a,1.5+rand());floating.position.set(Math.sin(a)*r,6+rand()*6,Math.cos(a)*r);this.group.add(floating);}
      for(const x of [-8,8]){const column=mesh(geometry.cyl,mat(0xd4bb86),x,3,-11,.55,6,.55);this.group.add(column);}
    }
  }
  build(island:number,data:SaveData):void {
    this.island=island;
    for(const child of [...this.group.children]) if(child!==this.ocean&&child!==this.particles&&child!==this.portalLight) this.group.remove(child);
    this.entities=[];this.colliders=[];this.platforms=[];
    const p=palette[island], rand=rng(24681+island*193);
    this.skyDay.setHex(island===2?0x7188a4:island===3?0xb6d5e4:island===4?0xf2cda8:0x9ed7dc);
    this.scene.background=this.skyDay.clone();
    this.scene.fog=new THREE.FogExp2(this.scene.background, island===2?.016:.009);
    const waterMat=this.ocean.material as THREE.ShaderMaterial;
    (waterMat.uniforms.uShallow.value as THREE.Color).setHex(island===2?0x406a8c:island===3?0x8fbdcf:island===4?0xa69ab4:0x62c8c5);
    (waterMat.uniforms.uDeep.value as THREE.Color).setHex(p.deep);
    if(this.terrain)this.terrain.geometry.dispose();
    this.terrain=makeTerrain(island);this.group.add(this.terrain);
    for(let i=0;i<42;i++) {
      const a=rand()*Math.PI*2,r=11+rand()*15,x=Math.sin(a)*r,z=Math.cos(a)*r;
      if(Math.abs(x)<4&&Math.abs(z)<19) continue;
      const deco=rand()<.68?tree(island,.65+rand()*.8):rock(island===3?0xa4b9c6:island===2?0x516c81:0x9c9b8b,.5+rand()*.9);
      deco.position.set(x,terrainHeight(x,z,island),z); this.group.add(deco);
      if(deco.children.length>1)this.colliders.push({x,z,r:.58});
    }
    this.dress(island,rand);
    this.clouds=[];
    for(let i=0;i<7;i++){
      const cloud=new THREE.Group(),white=mat(island===2?0x91adc2:0xf0f6e9);
      for(let k=0;k<4;k++)cloud.add(mesh(geometry.ball,white,(k-1.5)*1.2,Math.sin(k*2)*.2,0,1.15,.44,.63));
      cloud.position.set((rand()-.5)*54,12+rand()*4,(rand()-.5)*46);
      cloud.userData.startX=cloud.position.x;
      cloud.scale.setScalar(.65+rand()*.7);this.group.add(cloud);this.clouds.push(cloud);
    }
    const landmark=structure(island); landmark.position.set(0,terrainHeight(0,-12,island),-12); this.group.add(landmark);
    this.colliders.push({x:0,z:-12,r:island===0?1.65:1.3});
    const stagePositions:[number,number][]=island===0?[[-3,12],[0,0],[0,0],[0,-12],[9,-16],[-14,8]]:
      island===1?[[-3,12],[0,0],[0,0],[0,-12],[3,-13],[9,-16]]:
      island===2?[[-3,12],[0,0],[0,0],[0,0],[3,-13],[9,-16]]:
      island===3?[[-3,12],[0,0],[0,-12],[3,-13],[9,-16]]:
      [[0,12],[-11,1],[0,-4],[11,1],[0,-11],[9,-16]];
    const npcNames=['Captain Finn','Elder Rowan','Nova','Kael','Ancient Keeper'];
    this.add('npc','npc',npcNames[island],stagePositions[0][0],stagePositions[0][1],undefined,undefined,island===4?4:0);
    if(island===0) {
      this.add('lighthouse','landmark','Explore the lighthouse',0,-12,undefined,undefined,3);
      this.add('boat','portal','Repair the boat',-14,8,undefined,undefined,5);
      this.add('mira','npc','Mira the merchant',8,10);
      this.add('pet','pet','A lost little fox',-21,3);
      for(let i=0;i<10;i++){const a=i*Math.PI*2/10; this.add('wood'+i,'driftwood','Driftwood',Math.sin(a)*(10+i%3*4),Math.cos(a)*(10+i%3*4),'driftwood',1,1);}
      [[-13,-5],[15,4],[6,18]].forEach(([x,z],i)=>this.add('compass'+i,'compass','Compass fragment',x,z,'compass',1,2));
    } else if(island===1) {
      [[-14,3],[13,5],[0,-18]].forEach(([x,z],i)=>this.add('tablet'+i,'tablet','Ancient tablet',x,z,'tablet',1,1));
      [[-12,-7],[0,-8],[12,-7]].forEach(([x,z],i)=>this.add('statue'+i,'statue','Turn guardian statue',x,z,undefined,undefined,2));
      this.add('temple','landmark','Open the forest temple',0,-12,undefined,undefined,3);
      this.add('relic','relic','Emerald Relic',3,-13,'emeraldRelic',1,4);
      this.add('gem2','gem','Canopy gemstone',-10,-14,'gem',1);
      const elevated=this.entities[this.entities.length-1];elevated.baseY+=2.9;elevated.pos.y=elevated.baseY;
    } else if(island===2) {
      for(let i=0;i<5;i++){const a=i*Math.PI*2/5; this.add('energy'+i,'crystal','Energy crystal',Math.sin(a)*17,Math.cos(a)*17,'crystal',1,1);}
      [[-12,-7],[0,-13],[12,-7]].forEach(([x,z],i)=>this.add('switch'+i,'switch','Activate crystal switch',x,z,undefined,undefined,2));
      [[-11,3],[0,0],[11,3]].forEach(([x,z],i)=>this.add('mirror'+i,'mirror','Align light mirror',x,z,undefined,undefined,3));
      this.add('relic','relic','Crystal Relic',3,-13,'crystalRelic',1,4);
    } else if(island===3) {
      [[-13,3],[0,1],[13,3]].forEach(([x,z],i)=>this.add('wind'+i,'mechanism','Repair wind mechanism',x,z,undefined,undefined,1));
      this.add('shrine','landmark','Reach the wind shrine',0,-12,undefined,undefined,2);
      const shrine=this.entities[this.entities.length-1];shrine.baseY+=3;shrine.pos.y=shrine.baseY;
      this.add('relic','relic','Sky Relic',3,-13,'skyRelic',1,3);
    } else {
      this.add('altar','landmark','Offer the four relics',0,12,undefined,undefined,0);
      this.add('leap','trial','Leap Trial',-11,1,undefined,undefined,1);
      this.add('light','trial','Light Trial',0,-4,undefined,undefined,2);
      this.add('windtrial','trial','Wind Trial',11,1,undefined,undefined,3);
    }
    this.add('beacon','beacon',island===4?'Restore the Great Beacon':'Restore the ancient beacon',9,-16,undefined,undefined,island===0?4:island===3?4:5);
    if(island>0&&island<4) this.add('portal','portal','Sail to the next island',-14,8);
    if(island===4) this.add('portal','portal','Return to the islands',-14,8);
    for(let i=0;i<18;i++){const a=(i*.6180339%1)*Math.PI*2,r=7+(i*13%18); this.add('coin'+i,'coin','Gold coin',Math.sin(a)*r,Math.cos(a)*r,'coin',1);}
    [[19,-12],[-19,-12],[18,14]].forEach(([x,z],i)=>this.add('chest'+i,'chest','Hidden treasure chest',x,z));
    this.add('page','journal','Lost journal page',-19,17,'journal',1);
    this.add('gem','gem','Rare gemstone',17,-19,'gem',1);
    for(const e of this.entities) {
      const key=island+':'+e.id;
      if(data.puzzles[key]!==undefined)e.mesh.rotation.y=data.puzzles[key]*Math.PI/4;
      if(data.collected.includes(key)){
        e.active=false;e.mesh.visible=['statue','mirror','mechanism','switch'].includes(e.kind);
        if(e.kind==='mechanism'||e.kind==='switch')e.mesh.rotation.y=Math.PI/2;
      }
    }
    this.portalLight.position.set(9,5,-16);
    const points:number[]=[]; for(let i=0;i<80;i++){const a=rand()*Math.PI*2,r=rand()*27;points.push(Math.sin(a)*r,2+rand()*6,Math.cos(a)*r);}
    this.particles.geometry.dispose();this.particles.geometry=new THREE.BufferGeometry();this.particles.geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  }
  update(time:number,data:SaveData):void {
    const daylight=(Math.sin(data.seconds/95+.7)+1)/2;
    (this.scene.background as THREE.Color).copy(this.skyNight).lerp(this.skyDay,.22+daylight*.78);
    if(this.scene.fog)(this.scene.fog as THREE.FogExp2).color.copy(this.scene.background as THREE.Color);
    (this.ocean.material as THREE.ShaderMaterial).uniforms.uTime.value=data.settings.reducedMotion?0:time;
    this.ocean.position.y=-.62+(data.settings.reducedMotion?0:Math.sin(time*.9)*.03);
    if(!data.settings.reducedMotion)this.clouds.forEach((c,i)=>{c.position.x=c.userData.startX+Math.sin(time*.12+i)*2.2;});
    for(const e of this.entities) {
      if(!e.active) continue;
      if(['coin','compass','crystal','relic','gem','tablet'].includes(e.kind)) {e.mesh.rotation.y=time*1.2+e.pos.x;e.mesh.position.y=e.baseY+Math.sin(time*2+e.pos.x)*.12;}
      if(e.kind==='beacon' && data.beacons[this.island]) e.mesh.rotation.y=time*.25;
      if(e.kind==='npc') e.mesh.children[3].position.y=3.16+Math.sin(time*2)*.13;
    }
    this.particles.rotation.y=time*.005;
    this.portalLight.intensity=data.beacons[this.island]?3+Math.sin(time*2)*.4:1.1;
  }
  near(position:THREE.Vector3,range=3):Entity|null {
    let found:Entity|null=null,dist=range;
    for(const e of this.entities) if(e.active&&e.kind!=='coin'&&e.kind!=='driftwood'&&e.kind!=='compass'&&e.kind!=='tablet'&&e.kind!=='crystal'&&e.kind!=='relic'&&e.kind!=='gem'&&e.kind!=='journal'){
      const d=Math.hypot(position.x-e.pos.x,position.z-e.pos.z);if(d<dist){dist=d;found=e;}
    }
    return found;
  }
  collectibleNear(position:THREE.Vector3):Entity[] {return this.entities.filter(e=>e.active&&!!e.item&&position.distanceTo(e.pos)<1.7);}
  remove(e:Entity):void {e.active=false;e.mesh.visible=false;}
}
export function makePlayer():THREE.Group {
  const g=new THREE.Group(), coat=mat(0x496e82),skin=mat(0xe9b78f),pants=mat(0x41475a),scarf=mat(0xe46f60),bag=mat(0x9d6a42);
  g.add(mesh(geometry.cyl,coat,0,1.28,0,.4,.9,.28));
  g.add(mesh(geometry.ball,skin,0,2.04,0,.38,.42,.36));
  g.add(mesh(geometry.cone,mat(0x4d3d45),0,2.43,0,.48,.4,.48));
  g.add(mesh(geometry.box,bag,0,1.35,-.34,.7,.72,.25));
  g.add(mesh(geometry.box,scarf,0,1.72,.08,.77,.17,.4));
  for(const s of [-1,1]) {
    g.add(mesh(geometry.cyl,coat,s*.48,1.23,0,.13,.7,.14));
    g.add(mesh(geometry.cyl,pants,s*.2,.48,0,.14,.8,.15));
    g.add(mesh(geometry.box,mat(0x4b3d35),s*.2,.1,.13,.27,.19,.45));
  }
  return g;
}
export function makeLumi():THREE.Group {
  const g=new THREE.Group(),m=mat(0xb8f6f4,0x7cebec);
  g.add(mesh(geometry.ball,m,0,0,0,.32,.38,.32));
  for(const s of [-1,1]){g.add(mesh(geometry.cone,m,s*.35,-.16,0,.19,.55,.16));}
  const eye=mat(0x305b67);g.add(mesh(geometry.ball,eye,-.11,.04,.29,.045,.06,.04));g.add(mesh(geometry.ball,eye,.11,.04,.29,.045,.06,.04));
  return g;
}
export { palette };
