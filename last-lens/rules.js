// The puzzle rules are deliberately independent of Three.js so every chamber can be verified.
// Directions are east, south, west, north. A lens has one of two diagonal orientations.
export const STAGES = [
  {
    title:'First Light', constellation:'THE WANDERER',
    description:'One lens, one missing star. Find where the beam wants to go.',
    intro:'The observatory remembers one small path. Turn the lone lens toward the crystal.',
    hint:'Give the first lens a quarter turn toward the star crystal.',
    lumi:'One turn is enough to wake a sleeping star.',
    source:[-5,0], target:[-1,4],
    mirrors:[{x:-1,z:0,initial:0,label:'A'}],
  },
  {
    title:'Quiet Meridian', constellation:'THE COMPASS',
    description:'Two lenses form a corner. Follow the ray from one to the next.',
    intro:'A second constellation waits above the floor. Trace the first reflection before turning the next lens.',
    hint:'Lens A should find B. Lens B should face the star crystal.',
    lumi:'I can see the second lens from here. Can the beam?',
    source:[-5,1], target:[3,-3],
    mirrors:[{x:-2,z:1,initial:1,label:'A'},{x:-2,z:-3,initial:1,label:'B'}],
  },
  {
    title:'The Long Night', constellation:'THE NORTHSTAR',
    description:'Four lenses make a winding path. Every reflection counts.',
    intro:'The final star is farther away. Trust the path you have learned to see.',
    hint:'Follow the chain A → B → C → D toward the star crystal.',
    lumi:'The long route can still lead you home.',
    source:[-5,0], target:[4,-2],
    mirrors:[{x:-3,z:0,initial:0,label:'A'},{x:-3,z:3,initial:0,label:'B'},{x:1,z:3,initial:1,label:'C'},{x:1,z:-2,initial:1,label:'D'}],
  },
];

const vectors=[[1,0],[0,1],[-1,0],[0,-1]];
const reflections=[[3,2,1,0],[1,0,3,2]];

export function traceBeam(stage,orientations){
  let [x,z]=stage.source,dir=0;
  const segments=[],visited=new Set(),hitMirrors=[];
  for(let bounce=0;bounce<12;bounce++){
    const [dx,dz]=vectors[dir];
    const objects=[...stage.mirrors.map((m,i)=>({...m,index:i,kind:'mirror'})),{x:stage.target[0],z:stage.target[1],kind:'target'}];
    const ahead=objects.map(o=>({o,distance:dx?(o.x-x)/dx:(o.z-z)/dz}))
      .filter(({o,distance})=>distance>0.001&&(dx?Math.abs(o.z-z)<0.001:Math.abs(o.x-x)<0.001))
      .sort((a,b)=>a.distance-b.distance)[0];
    if(!ahead){const end=dx?[x+dx*12,z]:[x,z+dz*12];segments.push({from:[x,z],to:end,kind:'escape'});return {segments,hit:false,hitMirrors};}
    const o=ahead.o;segments.push({from:[x,z],to:[o.x,o.z],kind:o.kind});
    if(o.kind==='target')return {segments,hit:true,hitMirrors};
    const key=`${o.index}:${dir}`;if(visited.has(key))return {segments,hit:false,hitMirrors};
    visited.add(key);hitMirrors.push(o.index);[x,z]=[o.x,o.z];dir=reflections[orientations[o.index]][dir];
  }
  return {segments,hit:false,hitMirrors};
}

export function solveStage(stage,orientations){
  const start=orientations.join(''),queue=[[start,[]]],seen=new Set([start]);
  for(let head=0;head<queue.length;head++){
    const [key,path]=queue[head],state=[...key].map(Number);
    if(traceBeam(stage,state).hit)return path;
    for(let i=0;i<state.length;i++){
      const next=state.slice();next[i]^=1;const code=next.join('');
      if(!seen.has(code)){seen.add(code);queue.push([code,[...path,i]]);}
    }
  }
  return null;
}
