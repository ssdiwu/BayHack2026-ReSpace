import {validateSite} from './site.mjs'

const prefix='respace.blank.project.'
export const sides=['北','东','南','西']
export const newProject=site=>({projectId:crypto.randomUUID(),revision:0,site})
export function saveProject(storage,project){
 const key=prefix+project.projectId
 validateSite(project.site)
 const last=JSON.parse(storage.getItem(key)||'null')
 if(last&&(last.revision>project.revision||last.draftId!==project.draftId))throw Error('另一个窗口已写入更新版本。请读取最新版或另存副本。')
 const draftId=crypto.randomUUID()
 storage.setItem(key,JSON.stringify({...project,draftId,updated:Date.now()}))
 project.draftId=draftId
}
export function archives(storage){
 const projects=[]
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i)
  if(!key.startsWith(prefix)&&key!=='respace.blank.site')continue
  try{
   const value=JSON.parse(storage.getItem(key))
   const project=key.startsWith(prefix)?value:{...newProject(value),legacy:true}
   if(!project.legacy&&(prefix+project.projectId!==key||!Number.isSafeInteger(project.revision)||project.revision<0))continue
   validateSite(project.site)
   projects.push(project)
  }catch{ /* 保留损坏记录，其他项目仍能读取。 */ }
 }
 return projects.sort((a,b)=>(b.updated||0)-(a.updated||0))
}
export function verifyRun(run,expected,summary){
 if(!run?.runId||run.revision!==expected.revision||run.projectId!==expected.projectId||run.best!==summary.best||JSON.stringify(run.rows)!==JSON.stringify(summary.rows))throw Object.assign(Error('本机与服务的项目、版本或试排结果不一致，请刷新页面并读取最新版。'),{status:409})
}
export async function request(path,body){
 const options=body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}
 let response,data
 try{
  response=await fetch('/api/twin/v1/'+path,{...options,signal:AbortSignal.timeout(30000),redirect:'error',cache:'no-store'})
  data=await response.json()
 }catch{throw Error('本机服务不可用。请启动服务后重试；仍可离线试排。')}
 if(!response.ok){
  const message=response.status===409?'已有更新或写入冲突，请读取最新版或另存副本。':response.status===404?'未找到版本，请检查本机服务或另存副本。':data.message||'请求失败，请重试。'
  throw Object.assign(Error(message),{field:data.field,status:response.status})
 }
 return data
}
export function observation(input,site,runId,candidateId){
 const invalid=(field,message)=>{throw Object.assign(Error(message),{field})}
 const start=new Date(input.start),end=new Date(input.end)
 if(!Number.isFinite(+start))invalid('start','请填写开始时间。')
 if(!(end>start))invalid('end','结束时间须晚于开始时间。')
 const counts=site.edges.map(({open},i)=>{
  const value=input.counts[i],count=Number(value)
  if(!/^\d+$/.test(value)||!Number.isSafeInteger(count))invalid(`count${i}`,`${sides[i]}侧请填非负整数，未计数请勿提交。`)
  if(!open&&count)invalid(`count${i}`,`${sides[i]}侧封闭，计数须为零。`)
  return count
 })
 const total=counts.reduce((a,b)=>a+b)
 if(!total||!Number.isSafeInteger(total))invalid('count'+site.edges.findIndex(edge=>edge.open),'请核对现场总数，须为有效正整数。')
 return {runId,candidateId,start:start.toISOString(),end:end.toISOString(),counts}
}
