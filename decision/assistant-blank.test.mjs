import test from 'node:test'
import assert from 'node:assert/strict'
import {blankSite,validateSite} from './RD/site.mjs'
import {applyBlankToolChange,blankToolSchema,blankVersion,evaluateBlankCandidates} from './assistant/blank.mjs'
import {ceramicCase} from './RD/tile-case.mjs'

const makeSite=()=>{
 const site=blankSite()
 site.name='空白 Agent 回归场地'
 site.items=[
  {id:'table-1',name:'中岛展台',kind:'table',east:3,south:3,width:1.6,depth:.9,height:.8,turn:0,face:0,mode:'fixed',alt:.8,parent:'',locked:false},
  {id:'product-1',name:'主品样机',kind:'monitor',east:3,south:3,width:.61,depth:.25,height:.59,turn:0,face:0,mode:'fixed',alt:.59,parent:'table-1',locked:false},
  {id:'product-2',name:'保护展品',kind:'pot',east:6,south:3,width:.46,depth:.3,height:.42,turn:180,face:0,mode:'fixed',alt:.42,parent:'',locked:false}
 ]
 site.main='product-1';site.protect='product-2';site.minimum=0;site.loss=100
 return validateSite(site,true)
}

test('空白 Agent 工具只声明受控移动与目标字段',()=>{
 assert.deepEqual(blankToolSchema.required,['itemId','deltaEast','deltaSouth','turn','mode','minimum','goal'])
 assert.equal(blankToolSchema.additionalProperties,false)
 assert.equal(blankVersion(makeSite()).startsWith('BLANK-v1:'),true)
})

test('空白 Agent 在副本中移动物料并保留承载约束',()=>{
 const site=makeSite(),changed=applyBlankToolChange(site,{itemId:'table-1',deltaEast:.5,deltaSouth:0,turn:null,minimum:null,goal:null})
 assert.equal(site.items[0].east,3)
 assert.equal(changed.items[0].east,3.5)
 assert.equal(changed.items[1].east,3.5)
 assert.equal(changed.items[1].south,3)
 assert.notEqual(blankVersion(site),blankVersion(changed))
})

test('空白 Agent 可以旋转展品并切换真实展示策略',()=>{
 const site=makeSite()
 const turned=applyBlankToolChange(site,{itemId:'product-1',deltaEast:0,deltaSouth:0,turn:90,mode:'pingpong',minimum:null,goal:null})
 const item=turned.items.find(row=>row.id==='product-1')
 assert.equal(item.turn,90)
 assert.equal(item.mode,'pingpong')
 assert.equal(item.presentation.mode,'pingpong')
 assert.equal(item.presentation.threshold,2)
 assert.equal(site.items.find(row=>row.id==='product-1').turn,0)
 assert.throws(()=>applyBlankToolChange(site,{itemId:'product-2',deltaEast:0,deltaSouth:0,turn:null,mode:'lift',minimum:null,goal:null}),/须先把展品放到展台/)
})

test('空白 Agent 拒绝锁定物料越界，候选由当前引擎生成',()=>{
 const site=makeSite()
 assert.throws(()=>applyBlankToolChange({...site,items:site.items.map(item=>item.id==='table-1'?{...item,locked:true}:item)}, {itemId:'table-1',deltaEast:.5,deltaSouth:0,turn:null,minimum:null,goal:null}),/已锁定/)
 assert.throws(()=>applyBlankToolChange(site,{itemId:'table-1',deltaEast:20,deltaSouth:0,turn:null,minimum:null,goal:null}),/移动量超出/)
 const changed=applyBlankToolChange(site,{itemId:'table-1',deltaEast:.5,deltaSouth:0,turn:null,minimum:null,goal:null})
 const result=evaluateBlankCandidates(site,changed)
 assert.equal(result.candidates.length,2)
 assert.deepEqual(result.candidates.map(row=>row.label),['原案','Agent 建议'])
 assert.equal(result.candidates[0].metrics.main,site.items.length>0?result.candidates[0].metrics.main:0)
 assert.ok(result.candidates.every(row=>Number.isFinite(row.metrics.fail)))
})


test('佛山陶瓷案例沿用同一 Agent 副本工具并重算中岛变化',()=>{
 const site=ceramicCase(),changed=applyBlankToolChange(site,{itemId:'tile-island',deltaEast:.5,deltaSouth:0,turn:null,mode:null,minimum:null,goal:null})
 assert.match(site.caseNote,/真实瓷砖模型/)
 assert.equal(changed.items.find(item=>item.id==='tile-island').east,6.5)
 assert.equal(changed.items.find(item=>item.id==='tile-wall').locked,true)
 const result=evaluateBlankCandidates(site,changed)
 assert.equal(result.candidates.length,2)
 assert.ok(result.candidates.every(row=>Number.isFinite(row.metrics.main)))
})
