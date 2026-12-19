import test from 'node:test'
import assert from 'node:assert/strict'
import {cohort,defaults,simulate,start,search,poseAt,point,slots,size} from './RD/engine.mjs'
import {comparison} from './RD/reel.mjs'
import {compareField,emptyRecord,describe,verdict,writeReport,version} from './RD/decision.mjs'

const {first,second,index}=comparison()
test('四面、背墙与零流量保持访次及进出守恒',()=>{
 for(const wall of [-1,0,1,2,3]){
  const result=simulate(start,{...defaults,wall},true)
  assert.equal(result.fail,0)
  for(let side=0;side<4;side++){
   assert.equal(result.origins[side]>0,side!==wall)
   assert.equal(result.out[side]>0,side!==wall)
   assert.equal(result.bySide[side].count,result.origins[side])
  }
  for(const trip of result.trips){
   assert.notEqual(trip.from,wall)
   assert.notEqual(trip.to,wall)
   assert.equal(trip.path[0],trip.source)
   assert.equal(trip.path.at(-1),trip.dest)
  }
 }
 const result=simulate(start,{...defaults,inflow:[40,0,15,25]})
 assert.equal(result.origins[1],0)
 assert.ok(result.out[1]>0)
 assert.throws(()=>cohort({...defaults,inflow:[0,0,0,0]}))
})
test('指定去向、近桌范围和通道外扩',()=>{
 for(const pattern of [1,2,3]){
  const result=simulate(start,{...defaults,pattern},true)
  for(const trip of result.trips){
   const difference=Math.abs(trip.from-trip.to)
   assert.equal(Math.min(difference,4-difference),pattern-1)
   for(const node of trip.path){
    const [east,south]=point(node)
    for(const [product,slot] of start.entries()){
     const [left,top]=slots[slot]
     assert.ok(Math.abs(east-left)/4>=size[product][0]/2+.3||Math.abs(south-top)/4>=size[product][1]/2+.3)
    }
   }
  }
 }
})
test('真实同轨迹、同坐标对照，达标秒数与热力守恒',()=>{
 assert.ok(index>=0)
 for(const [offset,trip] of first.trips.entries()){
  const other=second.trips[offset]
  for(const key of ['id','source','dest','from','to','arrival','choices','target','type','path'])assert.deepEqual(trip[key],other[key])
 }
 const step=second.trips[index].stops.find(stop=>stop.index===0).step
 const positions=[first,second].map(result=>{
  const trip=result.trips[index]
  assert.equal(result.dwell[0],result.watch[0]+result.trial[0])
  assert.ok(Math.abs(result.dwellHeat.reduce((sum,num)=>sum+num,0)-result.duration.reduce((sum,num)=>sum+num,0))<.01)
  return poseAt(trip,trip.timeline[step].arrived).at
 })
 assert.deepEqual(positions[0],positions[1])
 assert.deepEqual(first.all,second.all)
 assert.equal(first.trips[index].visible&1,0)
 assert.equal(second.trips[index].visible&1,1)
 assert.deepEqual(first.visible.slice(1),second.visible.slice(1))
})
test('有阻断不补抽、不放宽；无改善保留原案',()=>{
 const blocked=search(start,{...defaults,partition:true})
 assert.equal(blocked.passed,0)
 assert.ok(blocked.best.fail>0)
 assert.equal(blocked.best.out.reduce((sum,num)=>sum+num,0)+blocked.best.fail,1000)
 const unchanged=search(start,{...defaults,goal:5})
 assert.deepEqual(unchanged.best.env.angles,defaults.angles)
 assert.deepEqual(unchanged.best.layout,start)
})
test('缺联合、意图、可视及保护记录不采信，实测反证同步报告标题',()=>{
 const input=emptyRecord()
 for(const row of input.rows.slice(0,2))row.splice(0,4,'10','8','7','6')
 for(const goal of [0,4,8,11])assert.ok(compareField(input,first,second,{...second.env,goal}).unverified)
 input.rows[0].splice(7,3,'6','3','4')
 input.rows[1].splice(7,3,'2','3','4')
 const field=compareField(input,first,second,second.env),decision=describe(first,second,second.env)
 assert.equal(verdict(decision,field),'暂停采用 B')
 const report=writeReport(first,second,second.env,decision,[],field,input,'测试')
 for(const label of ['<title>暂停采用 B','近桌 A → B','可视机会变化','经过至少两款','可视至少两款'])assert.ok(report.includes(label))
 assert.notEqual(version(start,first.env),version(start,second.env))
 input.rows[0][13]='9'
 assert.equal(compareField(input,first,second,second.env).ok,false)
})
