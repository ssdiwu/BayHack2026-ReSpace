import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {blankSite,studySite,validateSite} from './RD/site.mjs'
import {siteHandoff} from './RD/site-handoff.mjs'
import {openStore} from './twin/store.mjs'

function hall(){
 return {...blankSite(),name:'室内展厅',width:8,depth:6,main:'main',protect:'none',
  edges:[{open:true,weight:1,doorWidth:1},{open:true,weight:0,doorWidth:2},{open:false,weight:1},{open:false,weight:0}],
  items:[{id:'main',kind:'product',name:'陈列品',east:2,south:3,width:1,depth:1,height:1,turn:0,face:0,mode:'fixed',parent:'',locked:false}]}
}

test('北门居中一米，东门仅出不进，封闭边不参与路径',()=>{
 const {grid,batch,rows}=studySite(hall())
 assert.equal(grid.edges[0].length,4)
 assert.equal(grid.edges[1].length,8)
 assert.ok(batch.some(t=>t.to===1))
 for(const {id,from,to,source,dest} of batch){
  assert.equal(from,0)
  assert.ok(to===0||to===1)
  assert.notEqual(source,dest)
  const [x,y]=grid.positions[source],[u,v]=grid.positions[dest]
  assert.ok(x>=3.5&&x<=4.5&&y===.125)
  assert.ok(to===0?u>=3.5&&u<=4.5&&v===.125:v>=2&&v<=4&&u===7.875)
  assert.equal(rows[0].routes[id-1][0],source)
  assert.equal(rows[0].routes[id-1].at(-1),dest)
 }
})

test('堵住唯一入口不重抽；拓宽门后部分恢复；整边门还原旧项目',()=>{
 const site=hall()
 Object.assign(site.items[0],{east:4,south:.5})
 const blocked=studySite(site)
 assert.equal(blocked.rows[0].metrics.fail,1000)
 assert.equal(blocked.batch.length,1000)
 assert.equal(blocked.best,-1)
 site.edges[0].doorWidth=8
 site.edges[1].doorWidth=6
 const full=studySite(site)
 assert.ok(full.rows[0].metrics.fail>0&&full.rows[0].metrics.fail<1000)
 for(const edge of site.edges)delete edge.doorWidth
 const legacy=studySite(site)
 assert.deepEqual(full.batch,legacy.batch)
 assert.deepEqual(full.rows[0].routes,legacy.rows[0].routes)
})

test('门宽须为正的有限数，南北按宽、东西按深校验',()=>{
 for(const [i,value] of [[0,0],[0,null],[0,NaN],[0,'1'],[0,8.1],[1,6.1],[2,-1],[3,7]]){
  const site=hall();site.edges[i].doorWidth=value
  assert.throws(()=>validateSite(site,true),/门宽/)
 }
})

test('偶数格与奇数格分别要求至少两个门内网格中心，单门进出不重合',()=>{
 const site=hall()
 site.edges[1].open=false
 site.edges[0].doorWidth=.24
 assert.throws(()=>validateSite(site,true),/门宽.*0\.25/)
 site.edges[0].doorWidth=.25
 assert.ok(studySite(site).batch.every(t=>t.source!==t.dest&&Number.isInteger(t.dest)))
 site.width=8.25
 assert.throws(()=>validateSite(site,true),/门宽.*0\.5/)
 site.edges[0].doorWidth=.5
 assert.ok(studySite(site).batch.every(t=>t.source!==t.dest&&Number.isInteger(t.dest)))
})

test('物料规格编号是可省略的短英文数字横线串',t=>{
 const store=openStore(':memory:');t.after(store.close)
 const site=hall(),projectId=randomUUID()
 for(const invalid of ['',null,'中文','abc/123','x'.repeat(65)]){
  site.items[0].specId=invalid
  assert.throws(()=>validateSite(site,true),/规格编号/)
 }
 site.items[0].specId='AA-12'
 store.run({projectId,site,revision:1})
 assert.equal(store.snapshot(projectId).site.items[0].specId,'AA-12')
})

test('建议单列出开放边的居中门宽，封闭边不显示通行门',()=>{
 const site=hall(),report=siteHandoff(site,studySite(site),'SITE-HALL')
 assert.match(report,/北开放·居中门宽 1.00 m/)
 assert.match(report,/东开放·居中门宽 2.00 m/)
 assert.doesNotMatch(report,/南封闭·居中门宽/)
})

test('本机保存读取门宽；错误门宽不写入下一版本',t=>{
 const store=openStore(':memory:');t.after(store.close)
 const site=hall(),projectId=randomUUID()
 store.run({projectId,site,revision:1})
 const saved=store.snapshot(projectId)
 assert.deepEqual(saved.site.edges,site.edges)
 site.edges[1].doorWidth=7
 assert.throws(()=>store.run({projectId,site,revision:2}),{status:422})
 assert.deepEqual(store.snapshot(projectId),saved)
})
