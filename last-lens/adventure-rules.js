// Deterministic optical rules; coordinates use the observatory's x/z floor plane.
const make=(data)=>({...data,mirrors:data.mirrors.map(([x,z,initial],i)=>({x,z,initial,label:'ABCDEF'[i]})),shards:data.shards||[],sentinels:data.sentinels||[]});
const patrol=(radius,speed,phase=0)=>({radius,speed,phase});
export const STAGES=[
  make({title:'First Light',act:'THE ARRIVAL',constellation:'THE WANDERER',description:'Walk to Lens A. Turn it, then reach the awakened crystal.',intro:'Learn to move, turn one lens, and carry the light home.',hint:'Approach Lens A and turn it once.',lumi:'Stay close to a lens when you turn it.',source:[-5,0],target:[-1,4],spawn:[-2.8,.6],mirrors:[[-1,0,0]]}),
  make({title:'The Locked Ray',act:'THE ARRIVAL',constellation:'THE COMPASS',description:'Gather a light shard to open the shutter, then align two lenses.',intro:'A shutter guards the next star. A light shard will release it.',hint:'Find the glowing shard near the centre. Then turn A and B.',lumi:'A closed shutter cannot catch the beam.',source:[-5,1],target:[3,-3],spawn:[-4.1,.2],mirrors:[[-2,1,1],[-2,-3,1]],shards:[[0,0]],gate:[1,-3]}),
  make({title:'A Moving Shadow',act:'THE ARRIVAL',constellation:'THE WATCHER',description:'Follow three reflections while a shadow patrols the floor.',intro:'The observatory is no longer empty. Lumi can push shadows away.',hint:'The route is A → B → C. Use Space to pulse if a shadow nears.',lumi:'My pulse makes a little breathing room.',source:[-5,0],target:[1,-3],spawn:[-4.2,1],mirrors:[[-3,0,0],[-3,3,0],[1,3,1]],sentinels:[patrol(2.2,.65)]}),
  make({title:'The Split Passage',act:'THE ECLIPSE',constellation:'THE BRIDGE',description:'Two scattered shards unlock a longer four-lens route.',intro:'The dark has split the passage. Search both sides before aiming the light.',hint:'Collect both shards. Then trace A → B → C → D.',lumi:'Every detour can hold something useful.',source:[-5,0],target:[4,-2],spawn:[-4.3,-1],mirrors:[[-3,0,0],[-3,3,0],[1,3,1],[1,-2,1]],shards:[[0,-2],[3,2]],gate:[2,-2],sentinels:[patrol(2.7,.78,1)]}),
  make({title:'The Keeper’s Step',act:'THE ECLIPSE',constellation:'THE KEYSTONE',description:'Stand on the pressure plate to hold the shutter open while the crystal charges.',intro:'This chamber listens for footsteps. Find the plate after the lenses align.',hint:'Follow A → B → C → D → E, then stand on the centre plate.',lumi:'Sometimes you must hold the door open yourself.',source:[-5,-1],target:[3,1],spawn:[-4.2,0],mirrors:[[-3,-1,0],[-3,3,0],[0,3,1],[0,-3,1],[3,-3,0]],gate:[3,-1],plate:[0,0],sentinels:[patrol(2.9,.63,2)]}),
  make({title:'Chroma',act:'THE ECLIPSE',constellation:'THE FLAME',description:'The star needs amber light. Turn the color prism as well as six lenses.',intro:'The ray alone is not enough. Change its color before it reaches the crystal.',hint:'Align A → B → C → D → E → F. Turn the color prism to amber.',lumi:'Blue can find the way; amber can wake this star.',source:[-5,0],target:[4,0],spawn:[-4.4,1],mirrors:[[-4,0,0],[-4,4,0],[2,4,1],[2,-3,0],[-2,-3,0],[-2,0,1]],filter:[1,0],targetColor:'amber',sentinels:[patrol(3.1,.72)]}),
  make({title:'The Starfield',act:'THE RETURN',constellation:'THE HORIZON',description:'Cross the floor for three shards, then aim through five lenses.',intro:'A field of shadows has gathered around the outer path.',hint:'Gather all three shards. Follow A → B → C → D → E.',lumi:'Keep moving. Shadows dislike my pulse.',source:[-5,2],target:[-3,-1],spawn:[-4.5,0],mirrors:[[-1,2,1],[-1,-3,1],[3,-3,0],[3,3,1],[-3,3,0]],shards:[[0,0],[4,1],[0,-3]],gate:[-3,0],sentinels:[patrol(2.5,.8),patrol(4.2,-.57,1.8)]}),
  make({title:'Holding Pattern',act:'THE RETURN',constellation:'THE HELIX',description:'Six lenses, a color prism, a shutter, and a plate. Hold your ground.',intro:'The last mechanisms must work together before the sky can open.',hint:'Align A → B → C → D → E → F, change to amber, then stand on the plate.',lumi:'The strongest light comes from staying the course.',source:[-5,-2],target:[5,2],spawn:[-4.4,-.5],mirrors:[[-4,-2,0],[-4,3,0],[-1,3,1],[-1,-3,1],[2,-3,0],[2,2,0]],filter:[3,2],targetColor:'amber',gate:[4,2],plate:[0,0],sentinels:[patrol(2.5,.76),patrol(4.1,-.49,2.1)]}),
  make({title:'The Last Lens',act:'THE RETURN',constellation:'THE NORTHSTAR',description:'The final route combines shards, color, six lenses, and restless shadows.',intro:'One final constellation remains. Bring every skill into this room.',hint:'Gather three shards, align A → B → C → D → E → F, then make the ray amber.',lumi:'I will stay with you until the sky is whole.',source:[-5,0],target:[5,-1],spawn:[-4.5,1],mirrors:[[-3,0,1],[-3,-4,1],[3,-4,0],[3,3,1],[-1,3,0],[-1,-1,1]],filter:[2,-1],targetColor:'amber',gate:[4,-1],shards:[[0,0],[4,3],[-3,-2]],sentinels:[patrol(2.3,.88),patrol(3.6,-.61,1.5),patrol(4.6,.42,3)]}),
];
const vectors=[[1,0],[0,1],[-1,0],[0,-1]],reflections=[[3,2,1,0],[1,0,3,2]];
export function traceBeam(stage,orientations,{gateOpen=true,filterState=0}={}){
  let [x,z]=stage.source,dir=0,color='blue';const segments=[],visited=new Set(),hitMirrors=[];
  for(let step=0;step<24;step++){
    const [dx,dz]=vectors[dir],objects=[...stage.mirrors.map((m,i)=>({...m,index:i,kind:'mirror'})),{x:stage.target[0],z:stage.target[1],kind:'target'}];
    if(stage.gate)objects.push({x:stage.gate[0],z:stage.gate[1],kind:'gate'});
    if(stage.filter)objects.push({x:stage.filter[0],z:stage.filter[1],kind:'filter'});
    const ahead=objects.map(o=>({o,distance:dx?(o.x-x)/dx:(o.z-z)/dz}))
      .filter(({o,distance})=>distance>.001&&(dx?Math.abs(o.z-z)<.001:Math.abs(o.x-x)<.001)).sort((a,b)=>a.distance-b.distance)[0];
    if(!ahead){segments.push({from:[x,z],to:dx?[x+dx*12,z]:[x,z+dz*12],kind:'escape',color});return {segments,hit:false,hitMirrors,color,blocked:false};}
    const o=ahead.o;segments.push({from:[x,z],to:[o.x,o.z],kind:o.kind,color});
    if(o.kind==='target')return {segments,hit:color===(stage.targetColor||'blue'),hitMirrors,color,blocked:false,wrongColor:color!==(stage.targetColor||'blue')};
    if(o.kind==='gate'&&!gateOpen)return {segments,hit:false,hitMirrors,color,blocked:true};
    const key=`${o.kind}:${o.index??''}:${dir}:${color}`;if(visited.has(key))return {segments,hit:false,hitMirrors,color,blocked:false};visited.add(key);
    [x,z]=[o.x,o.z];if(o.kind==='mirror'){hitMirrors.push(o.index);dir=reflections[orientations[o.index]][dir];}if(o.kind==='filter'&&filterState===1)color='amber';
  }
  return {segments,hit:false,hitMirrors,color,blocked:false};
}
export function solveStage(stage,orientations,filterState=0){
  const start=[...orientations,stage.filter?filterState:0].join(''),queue=[[start,[]]],seen=new Set([start]);
  for(let head=0;head<queue.length;head++){
    const [key,path]=queue[head],bits=[...key].map(Number),state=bits.slice(0,stage.mirrors.length),filter=stage.filter?bits.at(-1):0;
    if(traceBeam(stage,state,{gateOpen:true,filterState:filter}).hit)return path;
    for(let i=0;i<state.length+(stage.filter?1:0);i++){const next=bits.slice();next[i]^=1;const code=next.join('');if(!seen.has(code)){seen.add(code);queue.push([code,[...path,i<state.length?{type:'mirror',index:i}:{type:'filter'}]]);}}
  }
  return null;
}
