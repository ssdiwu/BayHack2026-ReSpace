import test from 'node:test'
import assert from 'node:assert/strict'
import * as model from './RD/site.mjs'
import {siteHandoff} from './RD/site-handoff.mjs'

test('多份存档互不覆盖，旧标签页不可覆盖更新后的版本',async()=>{
 const {saveProject,archives}=await import('./RD/twin-ui-state.mjs')
 const store=new Map(),storage={getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value),key:index=>[...store.keys()][index],get length(){return store.size}}
 const a={projectId:crypto.randomUUID(),site:setup(),revision:2},b={projectId:crypto.randomUUID(),site:model.sampleSite(),revision:0}
 saveProject(storage,a);saveProject(storage,b)
 a.site.name='已修改'
 assert.deepEqual(archives(storage).map(project=>project.site.name).sort(),['声与光 · 巡展样例','试展'].sort())
  assert.throws(()=>saveProject(storage,{...a,revision:1}),/版本/)
  const stale=structuredClone(a)
  saveProject(storage,a)
  stale.site.name='并行草稿'
  assert.throws(()=>saveProject(storage,stale),/版本/)
})
test('拒绝异版、异项目或得失不一致的服务摘要',async()=>{
 const {verifyRun}=await import('./RD/twin-ui-state.mjs')
 const run={revision:2,projectId:crypto.randomUUID(),runId:crypto.randomUUID(),best:1,rows:[{score:73}]}
 verifyRun(run,run,run)
 for(const change of [{revision:1},{projectId:crypto.randomUUID()},{best:0},{rows:[{score:72}]}])assert.throws(()=>verifyRun({...run,...change},run,run),/不一致/)
})
test('现场校验拒绝缺失、封闭、零计数及颠倒时间，按本地时间关联当前方案',async()=>{
 const {observation}=await import('./RD/twin-ui-state.mjs')
 const input={start:'2026-02-01T08:30',end:'2026-02-01T09:30',counts:['3','0','4','0']},site=setup()
 site.edges[1].open=false
 const valid=observation(input,site,'run',2)
 assert.deepEqual(valid.counts,[3,0,4,0]);assert.equal(valid.candidateId,2);assert.equal(valid.runId,'run');assert.equal(Date.parse(valid.end)-Date.parse(valid.start),3600000)
 for(const counts of [['','0','4','0'],['3','2','0','0'],['0','0','0','0']])assert.throws(()=>observation({...input,counts},site,'run',2))
 assert.throws(()=>observation({...input,end:input.start},site,'run',2),/结束/)
})
test('对照视图显示得失和原因，转义用户文字，不在原案或无解时确认',async()=>{
 const {analysisPanel}=await import('./RD/twin-ui-panel.mjs')
 const site=setup();site.items[1].name='<A>'
 const result=model.studySite(site)
 const rows=result.rows.map((row,i)=>({label:row.label,score:row.score,issues:row.issues,entered:1000,passed:1000,from:[0,1000,0,0],items:[{id:'p',total:row.score,bySide:[0,row.score,0,0],gain:[5],loss:[7]}]}))
  const html=analysisPanel(result,rows,1,'')
  assert.doesNotMatch(analysisPanel(result,rows,1,'SITE-OLD',false,true),/SITE-OLD|data-action="approve"/)
 assert.match(html,/data-action="approve"/);assert.match(html,/&lt;A&gt;/);assert.doesNotMatch(html,/<A>/)
 assert.match(html,/#7/);assert.match(html,/净增/)
 assert.doesNotMatch(analysisPanel(result,rows,0,''),/data-action="approve"/)
 const impossible=analysisPanel({...result,best:-1,rejected:[{label:'转向',reason:'超出台面'}]},rows,0,'')
 assert.doesNotMatch(impossible,/data-action="approve"/);assert.match(impossible,/超出台面/)
})
test('历史快照只读，显示版本、样本数和现场记录，不提供采用或覆盖动作',async()=>{
 const {historyPanel}=await import('./RD/twin-ui-panel.mjs')
 const html=historyPanel({site:setup(),run:{revision:3,best:0,rows:[{score:42,label:'保留原案',entered:1000,issues:[]}]},observations:[]})
 assert.match(html,/第 3 版/);assert.match(html,/42 \/ 1000/);assert.match(html,/暂无现场记录/);assert.doesNotMatch(html,/<button/)
})
function setup(){
 const item={id:'p',kind:'product',name:'风铃',category:'乐器',width:1,depth:.5,height:.5,east:2,south:2,turn:0,face:0,parent:'t',locked:false,mode:'turn',alt:1}
 const table={...item,id:'t',name:'展台',kind:'table',width:2,depth:2,height:1,mode:'fixed',parent:''}
 delete table.category
 return {...model.blankSite(),name:'试展',main:'p',protect:'none',items:[table,item],edges:[0,1,0,0].map(weight=>({weight,open:true}))}
}
test('交接单按建议朝向量边，不修改原案；仅建议预览可确认',()=>{
 const site=setup(),result=model.studySite(site)
 assert.equal(result.best,1)
 const report=siteHandoff(site,result,'SITE-TEST')
 assert.match(report,/风铃 \[p\][^\n]*乐器\n[^\n]*朝东/)
 assert.match(report,/占地 0.50 × 1.00 m；四边距北\/东\/南\/西到矩形场地边界 1.50 \/ 7.75 \/ 4.50 \/ 1.75 m/)
 assert.equal(site.items[1].turn,0)
 assert.throws(()=>siteHandoff(site,result,'SITE-TEST',0),/建议/)
})
test('自建类别可省略，拒绝空白和过长内容',()=>{
 const site=setup()
 for(const category of ['  ','一'.repeat(49),null]){
  site.items[1].category=category
  assert.throws(()=>model.validateSite(site),/品类/)
 }
 delete site.items[1].category
 assert.equal(model.categoryOf(site.items[1]),'自定义展品')
})
test('模型承载中心、原始尺寸、单次转向与目标面一致',()=>{
 const site=setup(),item=site.items[1]
 item.turn=90;item.face=90
 const pose=model.itemPose(site,item)
 assert.deepEqual(pose.size,[1,.5,.5]);assert.deepEqual(pose.center,[2,1.25,2]);assert.equal(pose.yaw,Math.PI/2)
 assert.deepEqual(pose.point,[2,1.25,1.5]);assert.deepEqual(pose.normal,[0,-1])
})
test('损失访次用原案命中点，保留两案各自经过证据',()=>{
 const result=model.studySite(setup()),pair=model.comparison(result,1)
 const index=pair.focus.loss.at(-1)
 assert.ok(index>=0)
 const witness=model.visitEvidence(result,1,'p',index+1)
 assert.equal(witness.source,'原案');assert.equal(witness.visit,index+1)
 assert.deepEqual(witness.position,result.grid.positions[pair.focus.before.hits[index]])
 assert.equal(witness.observations[0],'可视');assert.notEqual(witness.observations[1],'可视')
 assert.equal(model.visitEvidence(result,1,'p',0),null)
})
test('可编辑示例有两类展品、有解、建议产生得失',()=>{
 const site=model.sampleSite(),result=model.studySite(site)
 assert.equal(new Set(model.productsOf(site).map(model.categoryOf)).size,2)
 assert.ok(result.best>0)
 const {focus}=model.comparison(result,result.best)
 assert.ok(focus.gain.length&&focus.loss.length)
})
