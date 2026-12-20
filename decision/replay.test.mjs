import test from 'node:test'
import assert from 'node:assert/strict'
import {prepareReplay} from './RD/replay.mjs'

test('回放保留全场视点',()=>{
 const next=prepareReplay({view:'3d',index:2,partner:1,cones:true,heat:true})
 assert.equal(next.view,'3d')
 assert.equal(next.index,0)
 assert.equal(next.partner,0)
 assert.equal(next.cones,false)
 assert.equal(next.heat,false)
})

test('回放保留新品特写视点',()=>assert.equal(prepareReplay({view:'product',index:2}).view,'product'))
test('回放保留访客视点',()=>assert.equal(prepareReplay({view:'eye',index:2}).view,'eye'))
test('非法视点回退到展桌视点',()=>assert.equal(prepareReplay({view:'unknown'}).view,'close'))
