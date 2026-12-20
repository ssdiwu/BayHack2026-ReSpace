import test from 'node:test'
import assert from 'node:assert/strict'
import {projectDefaults,projectData,runRound,rankRound,directionRows,counterexample,confirmRound,decisionText} from './RD/planner.mjs'
import {documentFor} from './RD/handoff.mjs'
import {sample} from './RD/rotation.mjs'
import {poseAt} from './RD/engine.mjs'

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
 for(const token of ['RD-test','确认试摆','试摆顺时针','近主桌 433','独立参照','原装支架','为什么这轮建议不加转盘','每 1,000 位模拟访客'])assert.ok(delivery.includes(token))
 for(const token of ['转盘报价待补','未估算回报','加密复算','分款展示','本场转盘增量报价'])assert.equal(delivery.includes(token),false)
 const withdrawn=documentFor({...entry,confirmed:false,withdrawn:true})
 assert.ok(withdrawn.includes('已撤回')&&withdrawn.includes('请勿执行'))
})
test('撤回再确认生成新编号，其他轮次的确认同时失效',()=>{
 const draft={round,ranking:rankRound(round,1),id:'D'}
 const history=[draft]
 const first=confirmRound(history,draft,'1')
 first.confirmed=false
 first.withdrawn=true
 assert.throws(()=>confirmRound(history,first,'1'))
 const next=confirmRound(history,first,'2')
 assert.notEqual(documentFor(next),documentFor(first))
 const other=confirmRound(history,{...draft,ranking:rankRound(round,0)},'3')
 assert.deepEqual(history.filter(item=>item.confirmed),[other])
 assert.equal(next.replacedBy,'3')
 assert.equal(other.previous,'2')
 assert.ok(first.withdrawn&&next.withdrawn)
})
test('双面损失定位到失去的正面区间，A 与 B 处于同一位置',()=>{
 const ranking=rankRound(round)
 const found=counterexample(round,ranking,'losses')
 const trip=projectData(projectDefaults).trips[found.index]
 assert.equal(trip.id,137)
 assert.equal(found.metric,'front')
 const pose=poseAt(trip,found.time)
 const data=projectData(projectDefaults)
 const flags=round.plans.slice(0,2).map(plan=>sample(data,plan.drive,trip.arrival+found.time,pose.at).front)
 assert.deepEqual(flags,[true,false])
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
test('结果解释使用人话定义 225 次并说明转盘被排除的原因',()=>{
 const round=runRound({...projectDefaults,goal:1,minimum:225}),ranking=rankRound(round,1),text=decisionText(round,ranking)
 assert.match(text.title,/建议先保留现在的固定展台/)
 assert.match(text.target,/背面灯环/)
 assert.match(text.metricDefinition,/1,000 位模拟访客/)
 assert.match(text.metricDefinition,/背环连续看到 1 秒/)
 assert.match(text.hardConstraint,/225 次的意思是/)
 assert.match(text.action,/正面阅读机会分别只有 80 次和 100 次/)
 assert.match(text.action,/不建议加转盘/)
 assert.doesNotMatch(text.action,/报价|回报|租赁成本|加密复算|分款展示|驱动/)
})
