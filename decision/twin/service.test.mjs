import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {mkdtempDisposableSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {blankSite} from '../RD/site.mjs'

const projectId=randomUUID()
const site={...blankSite(),name:'单向入口',main:'a',protect:'none',
 edges:[{open:true,weight:1},{open:true,weight:0},{open:false,weight:0},{open:false,weight:0}],
 items:[{id:'a',name:'样品',category:'织物',kind:'product',parent:'',locked:false,mode:'turn',east:3,south:3,width:1,depth:1,height:1,turn:0,face:0}]}
const input={site,projectId,revision:1}
const latest=`/projects/${projectId}/latest`
async function start(t,path=':memory:'){
 const {createTwinServer}=await import('./server.mjs')
 const server=createTwinServer({path,log:()=>{}})
 server.listen(0,'127.0.0.1');await once(server,'listening')
 const origin=`http://127.0.0.1:${server.address().port}`
 const close=()=>server[Symbol.asyncDispose]()
 t.after(async()=>{if(server.listening)await close()})
 async function api(route,body,status=200){
  const res=await fetch(origin+'/api/twin/v1'+route,body===undefined?{}:{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)})
  assert.equal(res.status,status,route)
  const value=await res.json()
  if(status>=400)assert.deepEqual(Object.keys(value).sort(),['field','message'])
  return value
 }
 return {api,origin,close}
}

test('同版同输入按内容幂等，旧写入、冲突、跳版均不改最新版本',async t=>{
 const {api}=await start(t)
 await api(latest,undefined,404)
 const run=await api('/runs',input)
 assert.equal(run.rows.length,4)
 assert.deepEqual(run.rows[0].from,[1000,0,0,0])
 assert.deepEqual(await api('/runs',{...input,site:{main:'a',...site}}),run)
 await api('/runs',{...input,site:{...site,name:'不同'}},409)
 await api('/runs',{...input,revision:3},409)
 const next=await api('/runs',{...input,revision:2})
 await api('/runs',input,409)
 assert.deepEqual(await api(latest),{site,run:next,observations:[]})
})

test('现场占比减模拟占比，重启保留，重复不累加，异项目和过期轮次隔离',async t=>{
 const folder=mkdtempDisposableSync(join(tmpdir(),'respace-'))
 const path=join(folder.path,'twin.sqlite')
 const first=await start(t,path)
 const run=await first.api('/runs',input)
 const obs={runId:run.runId,importId:randomUUID(),candidateId:1,start:'2026-02-01T10:00+08:00',end:'2026-02-01T03:00:00Z',counts:[3,1,0,0]}
 for(const bad of [{start:'2026-02-01T10:00'},{end:'2026-02-30T12:00Z'},{end:obs.start},{counts:[0,0,0,0]},{counts:[0,1,1,0]},{counts:[1.5,0,0,0]},{candidateId:4}])await first.api('/observations',{...obs,...bad},422)
 const recorded=await first.api('/observations',obs)
 assert.deepEqual(recorded,{...obs,deltaPP:[-25,25,0,0]})
 await first.close()
 const {api}=await start(t,path)
 // Node 按注册顺序执行 after；Windows 需要先关闭 SQLite 再释放临时目录。
 t.after(()=>folder.remove())
 assert.deepEqual(await api('/observations',obs),recorded)
 await api('/observations',{...obs,counts:[1,1,0,0]},409)
 const other=randomUUID()
 await api('/runs',{...input,projectId:other})
 assert.deepEqual((await api(`/projects/${other}/latest`)).observations,[])
 assert.deepEqual(await api(latest),{site,run,observations:[recorded]})
 await api('/runs',{...input,revision:2})
 await api('/observations',{...obs,importId:randomUUID()},409)
 assert.deepEqual((await api(latest)).observations,[])
})

test('按项目倒序列版本，历史记录只带当轮观测且不影响最新版本',async t=>{
 const {api}=await start(t)
 const list=`/projects/${projectId}/revisions`
 const run=await api('/runs',input)
 const record=await api('/observations',{runId:run.runId,importId:randomUUID(),candidateId:0,start:'2026-02-01T02:00Z',end:'2026-02-01T03:00Z',counts:[1,3,0,0]})
 const second=await api('/runs',{...input,revision:2,site:{...site,name:'新场地'}})
 await api('/runs',{...input,projectId:randomUUID()})
 assert.deepEqual(await api(list),[{revision:2,runId:second.runId,name:'新场地'},{revision:1,runId:run.runId,name:'单向入口'}])
 assert.deepEqual(await api(list+'/1'),{site,run,observations:[record]})
 await api(list+'/3',undefined,404)
 await api(list+'/0',undefined,422)
 assert.deepEqual(await api(list+'/2'),await api(latest))
})

test('摘要逐访次去重热区、保留未通行来向和从一开始的得失编号',async()=>{
 const {summarize,weights}=await import('./analysis.mjs')
 const row=hits=>({routes:[[1,0,1],[0],[]],issues:['不满足'],label:'样本',score:1,metrics:{fail:1,counts:{a:{hits,total:1,bySide:[1,0,0,0]}}}})
 const result={grid:{positions:[[],[]]},batch:[{from:0},{from:0},{from:1}],rows:[row([1,-1,-1]),row([-1,0,-1])],best:-1}
 const summary=summarize(site,result)
 assert.equal(summary.best,-1)
 assert.deepEqual(summary.rows[1],{candidateId:1,label:'样本',issues:['不满足'],score:1,entered:3,passed:2,from:[2,1,0,0],items:[{id:'a',total:1,bySide:[1,0,0,0],gain:[2],loss:[1]}],heat:[2,1]})
 assert.deepEqual(weights([1,1,1,0]),[3334,3333,3333,0])
 assert.deepEqual(weights([1,0,2,0]),[3333,0,6667,0])
 assert.throws(()=>weights([0,0,0,0]))
})

test('拒绝跨源、超限和非场地数据；仅公开工作台资源',async t=>{
 const {api,origin}=await start(t)
 for(const bad of [{site:{...site,visitor:'匿名以外数据'}},{site:{...site,items:[null]}},{site:{...site,items:[{...site.items[0],category:' '}]}},{projectId:'abc'},{revision:0}])await api('/runs',{...input,...bad},422)
 await api('/runs',{text:'x'.repeat(300000)},413)
 assert.equal((await fetch(origin+'/api/twin/v1/runs',{method:'POST',headers:{origin:'https://example.com'}})).status,403)
 for(const route of ['/workbench/','/workbench/app.js','/workbench/vendor/three.core.min.js'])assert.equal((await fetch(origin+route)).status,200)
 for(const route of ['/decision/package.json','/workbench/README.md','/twin/server.mjs'])assert.equal((await fetch(origin+route)).status,404)
 await api(latest,undefined,404)
})
