import test from 'node:test';
import assert from 'node:assert/strict';
import {STAGES,traceBeam,solveStage} from './adventure-rules.js';

test('nine escalating chambers have reachable optical routes',()=>{
  assert.equal(STAGES.length,9);
  for(const [index,stage] of STAGES.entries()){
    const initial=stage.mirrors.map(m=>m.initial);
    const path=solveStage(stage,initial);
    assert.ok(path?.length,`chamber ${index+1} is solvable`);
    const orientation=initial.slice();let filterState=0;
    for(const step of path){if(step.type==='filter')filterState^=1;else orientation[step.index]^=1;}
    const route=traceBeam(stage,orientation,{gateOpen:true,filterState});
    assert.equal(route.hit,true,`chamber ${index+1} reaches its star`);
    assert.equal(route.hitMirrors.length,stage.mirrors.length,`chamber ${index+1} uses every lens`);
    if(stage.gate)assert.equal(traceBeam(stage,orientation,{gateOpen:false,filterState}).blocked,true,`chamber ${index+1} gate stops the beam`);
    if(stage.filter)assert.equal(traceBeam(stage,orientation,{gateOpen:true,filterState:0}).wrongColor,true,`chamber ${index+1} needs amber light`);
    assert.ok(Math.hypot(...stage.spawn)<5.65,`chamber ${index+1} spawn is on the floor`);
    assert.ok(Math.hypot(...stage.target)<5.65,`chamber ${index+1} target is reachable`);
  }
});
