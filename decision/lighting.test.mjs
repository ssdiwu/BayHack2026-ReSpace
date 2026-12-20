import test from 'node:test'
import assert from 'node:assert/strict'
import {coverageAt,lightSchedule,validateLight,spotLightParameters} from './RD/lighting.mjs'

test('灯具目标点和光束范围进入覆盖预检',()=>{
 const light={east:2,south:2,targetEast:5,targetSouth:2,beam:30,intensity:70,presentation:{stops:[{angle:0,seconds:2}]}}
 assert.doesNotThrow(()=>validateLight(light,{width:10,depth:7}))
 assert.equal(coverageAt(light,[4,2]).covered,true)
 assert.equal(coverageAt(light,[4,5]).covered,false)
})

test('灯光时间表按停驻顺序返回当前状态',()=>{
 const light={east:2,south:2,targetEast:5,targetSouth:2,beam:30,intensity:70,presentation:{stops:[{angle:0,seconds:2},{angle:90,seconds:3}]}}
 assert.equal(lightSchedule(light,0).angle,0)
 assert.equal(lightSchedule(light,2.5).angle,90)
 assert.equal(lightSchedule(light,2.5).progress,1/6)
})

test('灯光参数越界时明确拒绝',()=>{
 assert.throws(()=>validateLight({east:2,south:2,targetEast:11,targetSouth:2,beam:30,intensity:70},{width:10,depth:7}),/灯具/)
})
test('展示级 SpotLight 参数与灯具数据一致',()=>{
 const params=spotLightParameters({east:2,south:2,targetEast:5,targetSouth:2,beam:30,intensity:70},{width:10,depth:7})
 assert.equal(params.angle,Math.PI/6)
 assert.equal(params.intensity,7)
 assert.equal(params.distance,10)
 assert.equal(params.penumbra,.42)
})
