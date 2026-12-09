import assert from 'node:assert/strict';
import {STAGES,traceBeam,solveStage} from './rules.js';

for(const [index,stage] of STAGES.entries()){
  const initial=stage.mirrors.map(m=>m.initial),solution=solveStage(stage,initial);
  assert.ok(solution,`Chamber ${index+1} must be solvable`);
  assert.equal(solution.length,index===0?1:index===1?2:4,`Chamber ${index+1} difficulty`);
  const state=initial.slice();for(const move of solution)state[move]^=1;
  assert.equal(traceBeam(stage,state).hit,true,`Chamber ${index+1} receives light`);
  const allStates=1<<stage.mirrors.length;
  const wins=Array.from({length:allStates},(_,n)=>stage.mirrors.map((_,i)=>(n>>i)&1)).filter(s=>traceBeam(stage,s).hit);
  assert.equal(wins.length,1,`Chamber ${index+1} has exactly one solution`);
  console.log(`Chamber ${index+1}: ${solution.length} moves, ${allStates} states, unique solution`);
}
