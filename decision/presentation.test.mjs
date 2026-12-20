import test from 'node:test'
import assert from 'node:assert/strict'
import {angleAt,continuousIntervals,heightAt,lightAt,strategySignature,validatePresentation} from './RD/presentation.mjs'
import {normalizePresentation,presentationMissing,presentationOf,visibilityMetrics} from './RD/site.mjs'

test('固定展示在时间轴上保持稳定',()=>{
 const strategy={mode:'fixed'}
 assert.equal(angleAt(strategy,0),0)
 assert.equal(angleAt(strategy,99),0)
 assert.equal(strategySignature(strategy),'{"mode":"fixed"}')
})

test('单向旋转按绝对时间计算起始角和周期',()=>{
 const strategy={mode:'turn',direction:1,initial:30,period:60}
 assert.equal(angleAt(strategy,0),30)
 assert.equal(angleAt(strategy,15),120)
 assert.equal(angleAt(strategy,60),30)
 assert.equal(angleAt({...strategy,direction:-1},15),300)
})

test('往复展示包含端点停驻和回程',()=>{
 const strategy={mode:'pingpong',center:90,maxAngle:30,period:20,pause:2}
 assert.equal(angleAt(strategy,0),60)
 assert.equal(angleAt(strategy,2),60)
 assert.equal(angleAt(strategy,12),120)
 assert.equal(angleAt(strategy,14),120)
 assert.equal(angleAt(strategy,24),60)
})

test('升降展示区分上升、高位停留、下降和低位等待',()=>{
 const strategy={mode:'lift',low:.6,high:1.8,rise:4,dwell:3,fall:2,wait:1}
 assert.equal(heightAt(strategy,0),.6)
 assert.ok(Math.abs(heightAt(strategy,2)-1.2)<1e-9)
 assert.equal(heightAt(strategy,5),1.8)
 assert.equal(heightAt(strategy,8),1.2)
 assert.equal(heightAt(strategy,10),.6)
})

test('灯光联动返回当前停驻点和停驻进度',()=>{
 const strategy={mode:'light',stops:[{angle:10,seconds:2},{angle:190,seconds:3}],beam:28,intensity:70,color:'#ffd9ad'}
 assert.deepEqual(lightAt(strategy,0),{angle:10,seconds:2,beam:28,intensity:70,color:'#ffd9ad',progress:0})
 assert.equal(lightAt(strategy,2.5).angle,190)
 assert.ok(Math.abs(lightAt(strategy,2.5).progress-1/6)<1e-9)
})
test('统一时钟同时给出旋转、升降和灯光状态',()=>{
 const turn={mode:'turn',direction:1,initial:0,period:30},lift={mode:'lift',low:.6,high:1.8,rise:4,dwell:3,fall:2,wait:1},light={mode:'light',stops:[{angle:15,seconds:2},{angle:195,seconds:3}],beam:30,intensity:70}
 assert.equal(angleAt(turn,15),180)
 assert.equal(heightAt(lift,10),.6)
 assert.equal(lightAt(light,15).angle,15)
})

test('连续展示只采纳达到阈值的连续区间',()=>{
 const samples=[0,1,2,3,4,5,6].map(time=>({time,visible:[true,true,true,false,true,true,true][time]}))
 assert.deepEqual(continuousIntervals(samples,sample=>sample.visible,2),[[0,2],[4,6]])
 assert.deepEqual(continuousIntervals(samples,sample=>sample.visible,2.1),[])
})

test('拒绝不完整或越界的展示策略',()=>{
 assert.throws(()=>validatePresentation({mode:'turn',direction:1,initial:0,period:0}),/单向旋转/)
 assert.throws(()=>validatePresentation({mode:'lift',low:1,high:1,rise:2,dwell:1,fall:2,wait:1}),/升降展示/)
 assert.throws(()=>validatePresentation({mode:'light',stops:[],beam:20,intensity:50}),/灯光联动/)
})

test('表单规范化保留各动态展示策略的全部参数',()=>{
 const turn={mode:'turn',turn:12,presentation:{mode:'turn',direction:-1,initial:37,period:61}}
 assert.deepEqual(normalizePresentation(turn),turn.presentation)
 assert.deepEqual(presentationOf(turn),turn.presentation)
 const pingpong={mode:'pingpong',turn:8,presentation:{mode:'pingpong',center:44,maxAngle:27,period:19,pause:3,threshold:1.5}}
 assert.deepEqual(normalizePresentation(pingpong),pingpong.presentation)
 assert.deepEqual(presentationOf(pingpong),pingpong.presentation)
 const lift={mode:'lift',height:1.2,presentation:{mode:'lift',low:.5,high:1.8,rise:5,dwell:4,fall:3,wait:2,threshold:2.5}}
 assert.deepEqual(normalizePresentation(lift),lift.presentation)
 assert.deepEqual(presentationOf(lift),lift.presentation)
 const light={mode:'light',turn:90,beam:42,intensity:65,color:'#ffd9ad',presentation:{mode:'light',stops:[{angle:15,seconds:2},{angle:195,seconds:3}]}}
 assert.deepEqual(normalizePresentation(light),{mode:'light',stops:light.presentation.stops,beam:42,intensity:65,color:'#ffd9ad'})
})

test('缺少历史动态参数会被标记补录而不会静默变成动态策略',()=>{
 const legacy={mode:'turn',turn:0}
 assert.equal(presentationMissing(legacy),true)
 assert.equal(presentationOf(legacy).mode,'fixed')
})

test('固定和动态共享瞬时与连续两种达标判定',()=>{
 const instantOnly=[0,1,2].map((time,index)=>({time,visible:[true,false,true][index]}))
 const exact=[0,1,2].map(time=>({time,visible:true}))
 const interrupted=[0,1,2,3,4].map((time,index)=>({time,visible:[true,true,false,true,true][index]}))
 assert.deepEqual(visibilityMetrics(instantOnly,sample=>sample.visible,2),{instant:true,continuous:false,intervals:[]})
 assert.deepEqual(visibilityMetrics(exact,sample=>sample.visible,2),{instant:true,continuous:true,intervals:[[0,2]]})
 assert.deepEqual(visibilityMetrics(interrupted,sample=>sample.visible,1),{instant:true,continuous:true,intervals:[[0,1],[3,4]]})
})
