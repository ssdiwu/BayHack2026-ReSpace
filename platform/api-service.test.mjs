import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {blankSite,sampleSite} from '../decision/RD/site.mjs'
import {openPlatform} from './api.mjs'

function client(t){
 const store=openPlatform(':memory:')
 t.after(store.close)
 return (path,body)=>store.handle(body===undefined?'GET':'POST','/api/platform/'+path,body)
}
function project(site=sampleSite()){
 const name=site.name||'新场地'
 return {id:randomUUID(),version:0,name,venue:'expo',site:{...site,name},cost:null,owner:'',archived:false}
}

test('空场地可保存；拒绝过期写入，历史还原不覆盖原项目',t=>{
 const api=client(t),draft=project(blankSite())
 const first=api('projects',draft)
 assert.deepEqual(first,{...draft,version:1})
 const latest=api('projects',{...first,archived:true})
 assert.equal(latest.version,2)
 assert.throws(()=>api('projects',first),{status:409})
 assert.deepEqual(api('projects'),[latest])
 const history=api('history/'+first.id)
 assert.deepEqual(history.map(p=>p.version),[2,1])
 assert.ok(history[0].at.endsWith('Z'))
 const copy=api('restore',{projectId:first.id,version:1,name:'异地试排'})
 assert.notEqual(copy.id,first.id)
 assert.equal(copy.version,1)
 assert.equal(copy.site.name,'异地试排')
 assert.equal(copy.archived,false)
 assert.deepEqual(api('projects'),[copy,latest])
 assert.deepEqual(api('logs').map(l=>l.action),['还原副本','归档项目','新建项目'])
})

test('项目不接收损坏的元数据或扩展物件，资产执行物件尺寸与品类规则',t=>{
 const api=client(t),draft=project()
 for(const change of [{cost:-1},{id:'a'},{name:'不同名'},{venue:'other'},{archived:0},{version:1.5}]){
  assert.throws(()=>api('projects',{...draft,...change}),{status:422})
 }
 draft.site.items[0].mesh='额外字段'
 assert.throws(()=>api('projects',draft),{status:422})
 const asset={name:'试摆音箱',kind:'product',category:'音响',width:1,depth:1,height:1}
 for(const change of [{height:13},{depth:0},{kind:'table'},{category:''}]){
  assert.throws(()=>api('assets',{...asset,...change}),{status:422})
 }
 const saved=api('assets',asset)
 assert.ok(saved.id)
 assert.deepEqual(api('assets'),[{...asset,id:saved.id}])
 assert.equal(api('logs').length,1)
})

function fixed(){
 const p=project()
 for(const item of p.site.items)item.mode='fixed'
 return p
}

test('按保存版本复算；撤回重发换号，版本变更只失效本项目',t=>{
 const api=client(t),a=api('projects',fixed()),b=api('projects',fixed())
 const request={projectId:a.id,version:1,index:0,reviewer:'陈工'}
 const send=change=>api('deliveries',{...request,...change})
 assert.throws(()=>send({index:1}),{status:422})
 assert.throws(()=>send({reviewer:'  '}),{status:422})
 const first=send()
 assert.ok(first.report.includes(first.id)&&first.report.includes('陈工')&&first.report.includes('橡木展台'))
 assert.equal(first.status,'active')
 assert.throws(()=>send(),{status:409})
 assert.equal(api('revoke',{id:first.id}).status,'revoked')
 const second=send(),other=send({projectId:b.id})
 assert.notEqual(first.id,second.id)
 assert.throws(()=>api('projects',{...a,version:0}),{status:409})
 assert.equal(api('deliveries')[1].status,'active')
 api('projects',{...a,archived:true})
 assert.throws(()=>send(),{status:409})
 assert.throws(()=>send({version:2}),{status:409})
 assert.deepEqual(api('deliveries'),[other,{...second,status:'revoked'},{...first,status:'revoked'}])
})

test('拒绝真实存在但非推荐的方案、无解和未配置主品的空场地',t=>{
 const api=client(t)
 const impossible=fixed()
 impossible.site.minimum=1000
 for(const p of [project(),impossible,project(blankSite())]){
  const {id,version}=api('projects',p)
  assert.throws(()=>api('deliveries',{projectId:id,version,index:0,reviewer:'陈工'}),{status:422})
 }
 assert.deepEqual(api('deliveries'),[])
})

test('现场汇总绑定版本与方案；封闭方向、无效日期、重复时段和过期写入均拒绝',t=>{
 const api=client(t),p=fixed()
 p.site.edges[2].open=false
 const saved=api('projects',p)
 const input={projectId:p.id,version:1,index:0,counts:[1,3,0,0],start:'2026-02-01T02:00:00.000Z',end:'2026-02-01T03:00:00.000Z'}
 const record=change=>api('observations',{...input,...change})
 for(const change of [{index:1},{counts:[0,0,1,0]},{counts:[0,0,0,0]},{counts:[1.5,0,0,0]},{end:input.start},{end:'2026-02-30T10:00Z'}]){
  assert.throws(()=>record(change),{status:422})
 }
 const first=record()
 assert.deepEqual(first.weights,[2500,7500,0,0])
 assert.equal(first.deltaPP[2],0)
 assert.throws(()=>record(),{status:409})
 assert.throws(()=>record({start:'2026-02-01T10:30+08:00'}),{status:409})
 api('projects',saved)
 assert.throws(()=>record({start:input.end,end:'2026-02-01T04:00Z'}),{status:409})
 assert.deepEqual(api('observations'),[first])
})
