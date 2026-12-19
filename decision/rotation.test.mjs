import assert from 'node:assert/strict'
import test from 'node:test'
import {compareDrives,defaultTrial,evaluateDrive,fixed,spinning,angleAt,keys,sample,zones} from './RD/rotation.mjs'
import {poseAt} from './RD/engine.mjs'

const demo=compareDrives(defaultTrial,fixed,spinning)
test('固定与两种转向，以场内绝对秒数和指定周期为准',()=>{
 for(const period of [15,30,60,120]){
  for(const direction of [-1,0,1]){
   const drive={...spinning,direction,period,initial:30}
   assert.equal(angleAt(drive,period*3),30)
   assert.equal(angleAt(drive,period/4),(390-direction*90)%360)
  }
 }
 assert.throws(()=>evaluateDrive(demo.data,{...fixed,swivel:16},defaultTrial))
 assert.throws(()=>evaluateDrive(demo.data,{...fixed,period:0},defaultTrial))
 assert.throws(()=>evaluateDrive(demo.data,fixed,{...defaultTrial,front:0}))
 assert.throws(()=>evaluateDrive(demo.data,fixed,{...defaultTrial,price:-1}))
 const [front,back]=zones(demo.data,{...spinning,swivel:15},7.5)
 assert.ok(Math.abs(front[3]-Math.sin(-75*Math.PI/180))<1e-8)
 assert.equal(front[3],-back[3])
 assert.equal(front[4],-back[4])
})
test('相同固定参数各项一致，换向只影响主屏机会',()=>{
 const {data,first,second,gains,losses,diff}=demo
 assert.deepEqual(first.all,evaluateDrive(data,{...fixed,period:120},defaultTrial).all)
 assert.equal(data.count,1000)
 assert.equal(diff,gains.length-losses.length)
 assert.ok(diff<0&&second.all.rear>first.all.rear)
 for(const key of ['nearby','second','third'])assert.equal(first.all[key],second.all[key])
 for(const plan of [first,second]){
  for(const key of keys){
   assert.equal(plan.all[key],plan.bySide.reduce((sum,row)=>sum+row[key],0))
   assert.equal(plan.all[key],plan.visits.filter(visit=>visit.hit[key]).length)
  }
  assert.ok(plan.all.sequence<=plan.all.both)
  for(const [index,visit] of plan.visits.entries()){
   const trip=data.trips[index]
   for(const key of ['front','rear']){
    if(!visit.hit[key])continue
    const instant=visit.times[key]
    const point=poseAt(trip,instant)
    assert.ok(sample(data,plan.drive,trip.arrival+instant,point.at)[key])
   }
  }
 }
})
test('静态站位人工构造反例，连续时间不能跨越背面累计',()=>{
 const trip={arrival:0,from:0,seconds:18,timeline:[{node:16*49+10,arrived:0,leave:0,meters:0},{node:16*49+10,arrived:18,leave:18,meters:0}]}
 const result=evaluateDrive({...demo.data,trips:[trip]},{...spinning,period:15},{...defaultTrial,front:6})
 assert.equal(result.all.rear,1)
 assert.equal(result.all.front,0)
 assert.equal(result.all.both,0)
})
test('边界反例，背环 1.7 秒时不得按粗采样建议试租',()=>{
 const config={...defaultTrial,rear:1.7}
 const {data,first,second,fine,title}=compareDrives(config,fixed,spinning)
 assert.deepEqual([first.all.both,second.all.both],[5,4])
 assert.deepEqual(fine,[5,4])
 assert.deepEqual([fixed,spinning].map(drive=>evaluateDrive(data,drive,config,.01).all.both),[5,4])
 assert.match(title,/保留固定/)
})
test('并排同内容有同屏机会，阈值跨越两款不可拼接',()=>{
 const {data,first,second}=compareDrives({...defaultTrial,parallel:true,goal:4},fixed,spinning)
 assert.ok(first.all.pair>0&&second.all.pair>0)
 for(const plan of [first,second]){
  for(const [index,visit] of plan.visits.entries()){
   if(!visit.hit.pair)continue
   const trip=data.trips[index],center=visit.times.pair
   for(let tick=-9;tick<=9;tick++){
    const time=center+tick/10
    const state=sample(data,plan.drive,trip.arrival+time,poseAt(trip,time).at)
    assert.ok(state.front&&state[visit.times.partner===1?'second':'third'])
   }
  }
 }
})
