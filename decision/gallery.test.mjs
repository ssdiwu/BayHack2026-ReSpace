import test from 'node:test'
import assert from 'node:assert/strict'
import {initialGallery,runGallery,rankGallery,galleryTrips,validateGallery,visibleMap,witness,envOf} from './RD/gallery.mjs'
import {measures,galleryDocument} from './RD/gallery-report.mjs'
import {point,poseAt,scenarioKey} from './RD/engine.mjs'

test('三档台高共用轨迹，眼高会改变结论，原案同分时保留',()=>{
 for(const [eyeHeight,scores,height] of [[1.48,[338,339,350],1.06],[1.55,[338,350,350],.84],[1.8,[350,350,350],.62]]){
  const setup={...initialGallery(),eyeHeight}
  const result=runGallery(setup)
  assert.deepEqual(result.candidates.map(row=>row.score),scores)
  assert.equal(result.best.setup.exhibits[0].height,height)
  assert.deepEqual(result.best.metrics.near,result.baseline.near)
  assert.deepEqual(galleryTrips(setup).trips.map(trip=>trip.path),galleryTrips(result.best.setup).trips.map(trip=>trip.path))
 }
})
test('同一访次的原案与建议，隔屏遮住和露出器物中心',()=>{
 const setup=initialGallery(),result=runGallery(setup)
 const example=witness(result.candidates[0],result.best)
 const trip=galleryTrips(setup).trips[example.visitor]
 assert.equal(trip.id,4)
 assert.equal(visibleMap(setup)[0].map[example.node],0)
 assert.equal(visibleMap(result.best.setup)[0].map[example.node],1)
 const pose=poseAt(trip,example.stamp-trip.arrival)
 assert.ok(pose.at.every((value,index)=>Math.abs(value-point(example.node)[index])<1e-7))
 const [east,south]=point(example.node).map(value=>value/4)
 assert.ok(east>=4.75&&east<=7.25&&south>6.625)
 const rayHeight=height=>setup.eyeHeight+(height+.21-setup.eyeHeight)*(south-6.375)/(south-5.25)
 assert.ok(rayHeight(.62)<1.25&&rayHeight(.84)>1.25)
})
test('回放覆盖最后一次离场和第 1000 访次的晚段达标',()=>{
 const result=runGallery({...initialGallery(),heightOnly:false})
 for(const row of [result.candidates[0],result.best]){
  const {trips,endTime}=galleryTrips(row.setup)
  assert.equal(endTime,Math.max(...trips.map(trip=>trip.arrival+trip.seconds)))
  assert.equal(row.metrics.endTime,endTime)
  assert.ok(endTime>870)
 }
 const trip=galleryTrips(result.best.setup).trips[999]
 const map=visibleMap(result.best.setup)[0].map
 const first=trip.timeline.find(step=>map[step.node])
 assert.ok(trip.arrival+first.arrived>860)
 assert.ok(trip.arrival+first.arrived<result.best.metrics.endTime)
})
test('换目标与损失上限会重新排序，拒绝行保留，原始进出与意图不变',()=>{
 const setup={...initialGallery(),heightOnly:false}
 const result=runGallery(setup)
 assert.deepEqual([result.count,result.eligibleCount,result.best.score],[48,12,584])
 assert.strictEqual(result.candidates[result.bestIndex],result.best)
 assert.ok(result.candidates.some(row=>row.score>result.best.score&&row.issues.length))
 const relaxed=runGallery({...setup,cap:10})
 assert.deepEqual([relaxed.best.score,relaxed.best.setup.exhibits[0].slot],[594,5])
 const weakest=runGallery({...setup,goal:1})
 assert.deepEqual(weakest.best.metrics.visible,[458,440,556])
 const ranked=rankGallery(result,1)
 assert.equal(ranked.bestIndex,weakest.bestIndex)
 assert.equal(ranked.best.score,440)
 assert.strictEqual(ranked.best.metrics,result.candidates[ranked.bestIndex].metrics)
 assert.equal(result.best.score,584)
 const tripKeys=plan=>galleryTrips(plan).trips.map(({id,from,to,source,dest,type,target,speed,arrival})=>[id,from,to,source,dest,type,target,speed,arrival])
 assert.deepEqual(tripKeys(setup),tripKeys(weakest.best.setup))
 const impossible=runGallery({...setup,minimum:999})
 assert.equal(impossible.bestIndex,-1)
 assert.throws(()=>galleryDocument(impossible,'TEA-TEST'))
 setup.exhibits[0].locked=true
 assert.equal(runGallery(setup).count,1)
})
test('逐边双向、封闭与零入场分开，保留分母',()=>{
 for(const wall of [-1,0,1,2,3]){
  const setup={...initialGallery(),wall}
  const {baseline}=runGallery(setup)
  assert.equal(baseline.count,1000)
  assert.equal(baseline.fail,0)
  baseline.bySide.forEach((side,index)=>{
   assert.equal(side.incoming>0,index!==wall)
   assert.equal(side.outgoing>0,index!==wall)
  })
  assert.equal(baseline.bySide.reduce((sum,side)=>sum+side.visible[0],0),baseline.visible[0])
 }
 const zero=runGallery({...initialGallery(),inflow:[0,0,95,5],wall:0})
 assert.equal(zero.baseline.bySide[1].incoming,0)
 assert.ok(zero.baseline.bySide[1].outgoing>0)
})
test('茶罐转向后测距及交接图更新，不复用显示器尺寸和指标',()=>{
 const setup=initialGallery(),key=scenarioKey(envOf(setup))
 Object.assign(setup.exhibits[0],{item:3,slot:3,turn:90})
 assert.deepEqual(measures(setup).margins,['4.80','9.15','2.30','2.15'])
 assert.notEqual(scenarioKey(envOf(setup)),key)
 const report=galleryDocument(runGallery(setup),'TEA-TEST')
 assert.match(report,/朱漆茶罐/)
 assert.match(report,/北 4.80/)
 assert.doesNotMatch(report,/RD280U|背环|转盘|听泉执壶|paint-order/)
})
test('拒绝重叠、重复展品、异常尺寸、无效条件与入口',()=>{
 for(const patch of [{size:4},{slot:0},{turn:15},{item:1},{locked:1},{height:-1}]){
  const setup=initialGallery()
  Object.assign(setup.exhibits[0],patch)
  assert.throws(()=>validateGallery(setup))
 }
 for(const patch of [{primary:3},{goal:'0'},{wall:0,inflow:[100,0,0,0]},{eyeHeight:0},{heightOnly:'false'}]){
  assert.throws(()=>validateGallery({...initialGallery(),...patch}))
 }
})
