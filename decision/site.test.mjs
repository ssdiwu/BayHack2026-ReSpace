import test from 'node:test'
import assert from 'node:assert/strict'
import {blankSite,studySite,validateSite,revise,comparison,productsOf} from './RD/site.mjs'

function blindSite(){
 const site=blankSite()
 site.name='春山器物'
 site.width=9
 site.depth=6
 site.edges=[{open:true,weight:35},{open:true,weight:25},{open:true,weight:20},{open:true,weight:20}]
 site.items=[
  {id:'table-a',name:'杉木台',kind:'table',east:2,south:2,width:1.5,depth:.85,height:.8,turn:0,face:0,mode:'fixed',alt:.8,parent:'',locked:false},
  {id:'pot-a',name:'蓝壶',kind:'product',east:2,south:2,width:.65,depth:.45,height:.7,turn:0,face:0,mode:'turn',alt:.7,parent:'table-a',locked:false},
  {id:'screen-a',name:'青屏',kind:'barrier',east:5,south:3,width:1.8,depth:.15,height:1.65,turn:0,face:0,mode:'fixed',alt:1.65,parent:'',locked:false}
 ]
 site.main='pot-a';site.protect='none'
 return site
}
test('U1 自定义场地、物料和朝向进入真实候选',()=>{
 const site=blindSite(),result=studySite(site)
 assert.deepEqual(result.rows.map(row=>row.score),[377,438,413,414])
 assert.equal(result.best,1)
 assert.equal(result.rows[result.best].config.items.find(item=>item.id==='pot-a').turn,90)
 const view=comparison(result,result.best)
 assert.ok(view.witness.visit>0)
 assert.notDeepEqual(view.witness.observations[0],view.witness.observations[1])
})
test('自定义项目修改尺寸、保护对象和目标后重新计算',()=>{
 const site=blindSite(),base=studySite(site)
 site.protect='screen-a'
 assert.throws(()=>validateSite(site,true))
 site.protect='none';site.minimum=999
 const impossible=studySite(site)
 assert.equal(impossible.best,-1)
 const moved=revise({...site,minimum:0},'screen-a',{east:3})
 const next=studySite(moved)
 assert.notDeepEqual(next.rows.map(row=>row.score),base.rows.map(row=>row.score))
})
test('删除物料处理关联和主品选择，避免旧身份残留',()=>{
 const site=blindSite()
 assert.throws(()=>revise(site,'table-a'))
 const removed=revise(site,'screen-a')
 assert.equal(removed.items.length,2)
 const product=productsOf(removed)[0]
 const cleared=revise({...removed,main:product.id},product.id)
 assert.equal(cleared.main,'')
 assert.equal(cleared.items.length,1)
})
test('封闭边与零来向保留离场分母',()=>{
 const site=blindSite()
 site.edges[0]={open:false,weight:0}
 site.edges[1].weight=0
 const result=studySite(site)
 assert.equal(result.batch.length,1000)
 assert.equal(result.batch.filter(trip=>trip.from===1).length,0)
 assert.ok(result.batch.some(trip=>trip.to===1))
})
