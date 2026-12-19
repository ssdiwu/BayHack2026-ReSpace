import test from 'node:test'
import assert from 'node:assert/strict'
import {projectDefaults,projectData,runRound,rankRound,directionRows} from './RD/planner.mjs'
import {documentFor} from './RD/handoff.mjs'

const round=runRound(projectDefaults)
test('同场三案按目标重排，拒绝不满足的候选',()=>{
 assert.deepEqual(round.plans.map(plan=>plan.all.both),[18,14,12])
 assert.deepEqual([0,1,2,3].map(goal=>rankRound(round,goal).best),[0,1,0,1])
 const locked=rankRound({...round,config:{...round.config,lock:true}},1)
 assert.equal(locked.best,0)
 assert.deepEqual(locked.candidates.map(item=>item.eligible),[true,false,false])
 const blocked=rankRound({...round,config:{...round.config,minimum:1000}})
 assert.equal(blocked.best,-1)
 assert.ok(blocked.candidates.every(item=>item.issues.length))
})
test('确认和撤回有独立文案，交接单保持原案和静态口径',()=>{
 const entry={round,ranking:rankRound(round,1),id:'RD-test',confirmed:true}
 const delivery=documentFor(entry)
 for(const token of ['RD-test','确认试摆','试摆顺时针','近主桌 433','独立参照','待补','原装支架'])assert.ok(delivery.includes(token))
 const withdrawn=documentFor({...entry,confirmed:false,withdrawn:true})
 assert.ok(withdrawn.includes('已撤回')&&withdrawn.includes('请勿执行'))
})
test('背墙、零入场与并排两屏，逐方向汇总等于全场',()=>{
 const trial=runRound({...projectDefaults,wall:0,inflow:[40,0,15,25],parallel:true})
 assert.equal(trial.out[0],0)
 assert.equal(trial.origins[1],0)
 assert.ok(trial.out[1]>0)
 const rank=rankRound(trial,4)
 assert.equal(directionRows(trial,rank.rival,rank.key).reduce((total,row)=>total+row[5],0),rank.delta.net)
 assert.throws(()=>projectData({...projectDefaults,inflow:[0,0,0,0]}))
 assert.throws(()=>projectData({...projectDefaults,price:-1}))
})
