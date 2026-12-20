import test from 'node:test'
import assert from 'node:assert/strict'
import {preset} from './projects.mjs'
import {studySite,validateSite} from '../decision/RD/site.mjs'
import {indoorProject,sourceOf,recordText,parseCounts,halls} from './ui-evidence.mjs'
import {openPlatform} from './api.mjs'
test('未保存资料不冒充版本，超出参考场地不得签发',()=>{
 const p=indoorProject(preset('expo'),'macau');p.site.width=50;p.site.depth=50
 const api=openPlatform(':memory:');try{
 const saved=api.handle('POST','/api/platform/projects',p)
 assert.match(recordText(saved,true),/未保存草稿/)
 assert.match(recordText(saved),/超出参考厅/)
 assert.throws(()=>api.handle('POST','/api/platform/deliveries',{projectId:p.id,version:1,index:0,reviewer:'检查'}),/超出参考厅/)
 }finally{api.close()}
})

test('室内展厅采用公制规格，入场口单独建模；改尺寸不得冒充官方尺寸',()=>{
 const p=indoorProject(preset('expo'),'macau');const main=p.site.items.find(i=>i.id===p.site.main)
 assert.deepEqual([p.site.width,p.site.depth,halls[p.hallRef].height],[37.3,16.4,8.7]);assert.equal(sourceOf(main).id,'car-01');assert.equal(sourceOf({...main,width:4}),undefined)
 assert.match(recordText(p),/640/);assert.match(recordText(p),/模拟/)
 const open=structuredClone(p.site);open.edges.forEach(e=>delete e.doorWidth)
 assert.notDeepEqual(studySite(open).batch,studySite(p.site).batch)
})
test('室内模板可保存复算，签发单有来源，旧项目不自动套入来源',()=>{
 const api=openPlatform(':memory:');try{
 for(const name of ['expo','tea','tech','stage','store','mall']){
 const p=indoorProject(preset(name));validateSite(p.site,true);const result=studySite(p.site)
 assert.ok(result.best>=0);const saved=api.handle('POST','/api/platform/projects',p)
 const order=api.handle('POST','/api/platform/deliveries',{projectId:p.id,version:saved.version,index:result.best,reviewer:'复核人'})
 assert.match(order.report,/https:\/\//);assert.match(order.report,/展区/)
 }
 assert.equal(api.handle('POST','/api/platform/projects',preset('expo')).hallRef,undefined)
 }finally{api.close()}
})
test('四向汇总仅接受同一时间窗内的完整计数，不用缺失值补零',()=>{
 const hdr='start,end,north,east,south,west\n2026-01-01T10:00,2026-01-01T11:00,'
 assert.deepEqual(parseCounts(hdr+'1,2,0,4').counts,[1,2,0,4]);assert.throws(()=>parseCounts(hdr+'1,2,,4'));assert.throws(()=>parseCounts(hdr+'1,2,0,4\n1,2'))
})
