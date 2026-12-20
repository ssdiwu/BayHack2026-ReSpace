import test from 'node:test'
import assert from 'node:assert/strict'
import {defaultTables,moveTable,survey} from './RD/placement.mjs'
import {projectData,projectDefaults,rankRound,runRound} from './RD/planner.mjs'
import {fixtures} from './RD/engine.mjs'
import {fixed,zones} from './RD/rotation.mjs'
import {documentFor} from './RD/handoff.mjs'

const start=defaultTables(false),limits=fixtures(projectDefaults)
const moved=moveTable(start,0,{east:3},limits)
const turned=moveTable(moved,0,{turn:90},limits)
test('12×8 m 四边距从桌边量起，整桌转向交换投影长宽',()=>{
 assert.deepEqual(survey(start[0]).margins,[1.6,8.8,5.6,1.8])
 assert.deepEqual(survey(moved[0]).margins,[1.6,8.3,5.6,2.3])
 assert.deepEqual(survey(turned[0]).margins,[1.3,8.6,5.3,2.6])
 for(const table of [...start,...moved,...turned]){
  const {lines,margins}=survey(table)
  lines.forEach(([east,south,endX,endZ],index)=>assert.ok(Math.abs(Math.hypot(east-endX,south-endZ)-margins[index])<1e-8))
 }
})
test('锁位、越界、碰撞、无效角度、无效坐标均拒绝',()=>{
 const locked=moveTable(start,0,{locked:true},limits)
 assert.throws(()=>moveTable(locked,0,{east:3},limits),/锁定/)
 for(const invalid of [{east:.1},{south:7.97},{east:6,south:5.25},{east:2,south:.5},{turn:45},{east:1.234},{east:NaN}]){
  assert.throws(()=>moveTable(start,0,invalid,limits))
 }
 assert.equal(start[0].east,2.5)
})
test('移动位置改变真实路线和区域，配对访次保留，单独转屏不改变桌边距',()=>{
 const before=projectData(projectDefaults),after=projectData({...projectDefaults,placement:moved})
 assert.deepEqual(after.centers[0],[3,2])
 assert.ok(before.trips.some((trip,index)=>trip.path.join()!==after.trips[index].path.join()))
 after.trips.forEach((trip,index)=>{
  for(const key of ['id','from','to','target','source','dest','arrival'])assert.equal(trip[key],before.trips[index][key])
 })
 const directed=projectData({...projectDefaults,placement:turned})
 assert.equal(zones(directed,fixed,0)[0][3],1)
 assert.ok(zones(directed,{...fixed,swivel:15},0)[0][3]<1)
 assert.deepEqual(survey(turned[0]).margins,[1.3,8.6,5.3,2.6])
})
test('东移半米后重算，报告同步图、桌心、边距及三案新结果',()=>{
 const round=runRound({...projectDefaults,placement:moved})
 assert.deepEqual(round.plans.map(plan=>plan.all.both),[20,17,10])
 assert.equal(round.fail,0)
 const report=documentFor({id:'RD-move',confirmed:true,round,ranking:rankRound(round)})
 for(const value of ['<svg','北 1.60','东 8.30','南 5.60','西 2.30','<td>3.00</td><td>2.00</td>','固定方案达到条件 20 次'])assert.ok(report.includes(value))
})
test('桌面朝东时，体验区域与找款点一起转到东侧',()=>{
 const round=runRound({...projectDefaults,placement:turned})
 assert.deepEqual(round.staticPlans.map(plan=>plan.trial[0]),[38,38])
 const data=projectData({...projectDefaults,placement:turned})
 const targets=data.trips.filter(trip=>trip.target===0)
 assert.ok(targets.length>0&&targets.every(trip=>trip.via%49===15))
})
test('找款点移出场地时保留未通行访次，不绕回下一行',()=>{
 const placement=moveTable(start,0,{east:11.6,south:5,turn:90},limits)
 const data=projectData({...projectDefaults,placement})
 const targets=data.trips.filter(trip=>trip.target===0)
 assert.ok(targets.length>0&&targets.every(trip=>trip.error))
 assert.ok(data.fail>=targets.length)
})
