import test from 'node:test'
import assert from 'node:assert/strict'
import {studySite,validateSite} from './RD/site.mjs'
import {preset,venues,insert,experiment} from '../platform/projects.mjs'

test('六个场馆均可编辑、独立计算，空场没有案例数据',()=>{
 assert.equal(Object.keys(venues).length,6)
 assert.equal(preset('blank').site.items.length,0)
 for(const venue of Object.keys(venues)){
  const {site}=preset(venue);validateSite(site,true)
  const result=studySite(site)
  assert.ok(result.rows.length>=2&&result.best>=0,venue)
  assert.ok(result.rows[0].metrics.counts[site.main].total>0,venue)
 }
})
test('新增物料不覆盖已占区域，独立实验不写原案',()=>{
 const s=preset('expo').site,copy=structuredClone(s)
 const next=insert(s,{kind:'table',name:'新展台',width:1,height:1,depth:1})
 assert.equal(next.items.length,s.items.length+1);validateSite(next)
 assert.throws(()=>insert(s,{kind:'table',name:'大展台',width:51,height:1,depth:1}))
 const r=experiment(s,'eye',1.25);assert.equal(r.eye,1.25);assert.deepEqual(s,copy)
})
test('平台入口只公开客户端模块，服务端模块不可下载',async t=>{
 const {createTwinServer}=await import('./twin/server.mjs');const server=createTwinServer({path:':memory:',log:()=>{}})
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close())
 const get=path=>fetch('http://127.0.0.1:'+server.address().port+path)
 assert.match(await (await get('/')).text(),/platform\/app.mjs/)
 assert.equal((await get('/platform/api.mjs')).status,404)
 assert.deepEqual(await (await get('/api/platform/projects')).json(),[])
})
