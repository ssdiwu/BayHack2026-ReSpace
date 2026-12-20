import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import {dirname} from 'node:path'
import {library,validateSite,studySite} from '../decision/RD/site.mjs'
import {siteHandoff} from '../decision/RD/site-handoff.mjs'
import {weights} from '../decision/twin/analysis.mjs'
import {InputError} from '../decision/twin/store.mjs'
import {halls,recordText,sourceOf,exceeds} from './ui-evidence.mjs'

function check(condition,message,status=422){
 if(!condition)throw new InputError('platform',message,status)
}
function fields(value,keys){
 check(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(k=>keys.includes(k)),'请检查提交字段。')
}
function title(value){
 check(typeof value==='string'&&value.trim()&&value.length<=48&&!/[\x00-\x1f\x7f]/.test(value),'名称或人员姓名须为 1 至 48 个字符。')
 return value.trim()
}
function uuid(value){
 check(typeof value==='string'&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value),'请提供有效的项目编号。')
 return value.toLowerCase()
}
function validateProject(p){
 fields(p,['id','version','name','venue','site','cost','owner','archived','indoor','hallRef'])
 check(p.indoor===undefined||typeof p.indoor==='boolean','室内外类型无效。')
 check((!p.indoor&&p.hallRef===undefined)||(typeof p.hallRef==='string'&&Object.hasOwn(halls,p.hallRef)),'请核对场馆资料。')
 check(Number.isSafeInteger(p.version)&&p.version>=0,'项目版本无效。')
 check(['expo','tech','tea','mall','store','stage'].includes(p.venue),'请选择有效的场馆。')
 check(p.cost===null||Number.isFinite(p.cost)&&p.cost>=0,'费用须为非负数。')
 check(typeof p.archived==='boolean','归档状态无效。')
 if(p.owner!=='')title(p.owner)
 const {site}=p
 fields(site,['name','width','depth','edges','items','main','protect','goal','minimum','loss','eye','reach','angle'])
 check(p.name===site.name,'项目名称与场地名称不一致。')
 check(typeof site.main==='string'&&typeof site.protect==='string','请检查主品和保护对象。')
 check(Array.isArray(site.edges)&&site.edges.length===4,'请填写四边。')
 for(const edge of site.edges)fields(edge,['open','weight','doorWidth'])
 check(Array.isArray(site.items)&&site.items.length<=64,'场地最多容纳 64 件物料。')
 let candidates=1
 for(const item of site.items){
  fields(item,['id','name','kind','east','south','width','depth','height','turn','face','mode','alt','parent','locked','category','specId'])
  check(item.specId===undefined||sourceOf(item),'尺寸与厂商规格不一致，请取消引用或恢复原值。')
  check(item.alt==null||Number.isFinite(item.alt),'备选台高须为数字。')
  candidates+=item.mode==='turn'?3:item.mode==='level'?1:0
 }
 check(candidates<=32,'含原案最多估算 32 行，请减少同时比较的展品。')
 try{validateSite(site)}catch(error){throw new InputError('site',error.message)}
}

function instant(text){
 const iso=/^(\d{4}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/
 const day=typeof text==='string'&&iso.exec(text)?.[1]
 check(day&&Number.isFinite(Date.parse(text))&&new Date(day).toISOString().slice(0,10)===day,'请填写带时区的有效日期和时间。')
 return Date.parse(text)
}

export function openPlatform(path){
 if(path!==':memory:')mkdirSync(dirname(path),{recursive:true})
 const db=new DatabaseSync(path)
 db.exec(`PRAGMA foreign_keys=ON;
  PRAGMA busy_timeout=3000;
  CREATE TABLE IF NOT EXISTS platform_versions(
   project TEXT NOT NULL,version INTEGER NOT NULL,at TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(project,version));
  CREATE TABLE IF NOT EXISTS platform_deliveries(
   id TEXT PRIMARY KEY, projectId TEXT NOT NULL, version INTEGER NOT NULL, "index" INTEGER NOT NULL,
   reviewer TEXT NOT NULL, at TEXT NOT NULL, report TEXT NOT NULL, status TEXT NOT NULL, name TEXT NOT NULL,
   FOREIGN KEY(projectId,version) REFERENCES platform_versions(project,version));
  CREATE UNIQUE INDEX IF NOT EXISTS platform_active ON platform_deliveries(projectId) WHERE status='active';
  CREATE TABLE IF NOT EXISTS platform_observations(
   project TEXT NOT NULL, version INTEGER NOT NULL, candidate INTEGER NOT NULL,
   start INTEGER NOT NULL, end INTEGER NOT NULL, data TEXT NOT NULL,
   PRIMARY KEY(project,version,candidate,start), FOREIGN KEY(project,version) REFERENCES platform_versions(project,version));
  CREATE TABLE IF NOT EXISTS platform_assets(id TEXT PRIMARY KEY,data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS platform_logs(at TEXT NOT NULL,action TEXT NOT NULL,name TEXT NOT NULL);`)
 const latest=db.prepare('SELECT data FROM platform_versions WHERE project=? ORDER BY version DESC LIMIT 1')
 const log=db.prepare('INSERT INTO platform_logs(at,action,name) VALUES(?,?,?)')
 function current(id){
  const row=latest.get(id)
  return row&&JSON.parse(row.data)
 }
 function save(input,at,action){
  validateProject(input)
  const id=uuid(input.id),old=current(id)
  check(input.version===(old?.version??0),'项目已更新，请读取最新版或另存副本。',409)
  const saved={...input,id,version:input.version+1}
  db.prepare('INSERT INTO platform_versions(project,version,at,data) VALUES(?,?,?,?)').run(id,saved.version,at,JSON.stringify(saved))
  const revoked=db.prepare("UPDATE platform_deliveries SET status='revoked' WHERE projectId=? AND status='active' RETURNING name").get(id)
  if(revoked)log.run(at,'交付单失效',revoked.name)
  const change=!old?'新建项目':old.archived===input.archived?'保存项目':input.archived?'归档项目':'取消归档'
  log.run(at,action??change,saved.name)
  return saved
 }
 function restore(input,at){
  fields(input,['projectId','version','name'])
  check(Number.isSafeInteger(input.version)&&input.version>0,'请选择历史版本。')
  const row=db.prepare('SELECT data FROM platform_versions WHERE project=? AND version=?').get(uuid(input.projectId),input.version)
  check(row,'没有找到该项目版本。',404)
  const p=JSON.parse(row.data)
  const name=input.name===undefined?Array.from(p.name).slice(0,22).join('')+' 副本':title(input.name)
  return save({...p,id:randomUUID(),name,version:0,archived:false,site:{...p.site,name}},at,'还原副本')
 }
 function asset(input,at){
  fields(input,['name','kind','width','depth','height','category'])
  const {kind,width,depth,height}=input
  check(library.some(([key])=>key===kind),'请选择有效的资产类型。')
  check([width,depth,height].every(n=>Number.isFinite(n)&&n>=.01&&n<=50)&&height<=12,'宽深为 0.01 至 50 米，高度为 0.01 至 12 米。')
  const saved={...input,id:randomUUID(),name:title(input.name)}
  if('category' in input){
   check(kind==='product','仅自定义展品支持品类。')
   saved.category=title(input.category)
  }
  db.prepare('INSERT INTO platform_assets(id,data) VALUES(?,?)').run(saved.id,JSON.stringify(saved))
  log.run(at,'新增资产',saved.name)
  return saved
 }
 function candidate({projectId,version,index}){
  const project=current(uuid(projectId))
  check(project&&project.version===version,'请先载入并保存当前项目的最新版本。',409)
  check(!project.archived,'归档项目须先取消归档。',409)
  check(Number.isSafeInteger(index)&&index>=0,'请选择有效方案。')
  let result
  try{result=studySite(project.site)}catch(error){throw new InputError('site',error.message)}
  check(index<result.rows.length,'请选择本轮已有的方案。')
  return {project,result}
 }
 function deliver(input,at){
  fields(input,['projectId','version','index','reviewer'])
  const reviewer=title(input.reviewer),{version,index}=input
  const {project,result}=candidate(input)
  check(!exceeds(project),'展区超出参考厅，请先调整尺寸或更换参考厅。')
  check(result.best>=0&&result.best===index,'请先预览满足限制的推荐方案。')
  const {id:projectId,name,site}=project
  check(!db.prepare("SELECT 1 FROM platform_deliveries WHERE projectId=? AND status='active'").get(projectId),'已有有效交付单，请先撤回。',409)
  const id='SITE-'+randomUUID().replaceAll('-','').toUpperCase()
  const config=result.rows[index].config
  const report=`项目 ${projectId} · 版本 ${version} · 复核人 ${reviewer} · ${at}\n${siteHandoff(site,result,id,index)}\n\n${recordText({...project,site:config})}`
  const status='active'
  db.prepare('INSERT INTO platform_deliveries(id,projectId,version,"index",reviewer,at,report,status,name) VALUES(?,?,?,?,?,?,?,?,?)')
   .run(id,projectId,version,index,reviewer,at,report,status,name)
  log.run(at,'签发交付单',name)
  return {id,projectId,version,index,reviewer,at,report,status,name}
 }
 function revoke(input,at){
  fields(input,['id'])
  check(typeof input.id==='string','请提供交付单编号。')
  const row=db.prepare("UPDATE platform_deliveries SET status='revoked' WHERE id=? AND status='active' RETURNING *").get(input.id)
  check(row,'未找到有效交付单，请刷新列表。',409)
  log.run(at,'撤回交付单',row.name)
  return {...row}
 }
 function observe(input,at){
  fields(input,['projectId','version','index','counts','start','end'])
  const {version,index,counts}=input,start=instant(input.start),end=instant(input.end)
  check(end>start,'结束须晚于开始。')
  let normalized
  try{normalized=weights(counts)}catch(error){throw new InputError('counts',error.message)}
  const {project,result}=candidate(input),projectId=project.id
  check(!project.site.edges.some((edge,i)=>!edge.open&&counts[i]),'封闭方向的计数必须为零。')
  const overlap=db.prepare('SELECT 1 FROM platform_observations WHERE project=? AND version=? AND candidate=? AND start<? AND end>?')
  check(!overlap.get(projectId,version,index,end,start),'本方案该时段已记录客流，请检查起止时间。',409)
  const from=[0,0,0,0],total=counts.reduce((a,b)=>a+b)
  for(const visit of result.batch)from[visit.from]++
  const deltaPP=counts.map((n,i)=>n/total*100-from[i]/result.batch.length*100)
  const record={...input,projectId,id:randomUUID(),at,weights:normalized,deltaPP}
  db.prepare('INSERT INTO platform_observations(project,version,candidate,start,end,data) VALUES(?,?,?,?,?,?)')
   .run(projectId,version,index,start,end,JSON.stringify(record))
  log.run(at,'记录现场客流',project.name)
  return record
 }
 function read(route){
  const history=/^\/api\/platform\/history\/([^/]+)$/.exec(route)
  if(history)return db.prepare('SELECT data,at FROM platform_versions WHERE project=? ORDER BY version DESC').all(uuid(history[1])).map(row=>({...JSON.parse(row.data),at:row.at}))
  switch(route){
   case '/api/platform/projects':return db.prepare(`SELECT data FROM platform_versions v WHERE NOT EXISTS
    (SELECT 1 FROM platform_versions newer WHERE newer.project=v.project AND newer.version>v.version) ORDER BY v.rowid DESC`).all().map(r=>JSON.parse(r.data))
   case '/api/platform/deliveries':return db.prepare('SELECT * FROM platform_deliveries ORDER BY rowid DESC').all().map(r=>({...r}))
   case '/api/platform/observations':return db.prepare('SELECT data FROM platform_observations ORDER BY rowid DESC').all().map(r=>JSON.parse(r.data))
   case '/api/platform/assets':return db.prepare('SELECT data FROM platform_assets ORDER BY rowid DESC').all().map(r=>JSON.parse(r.data))
   case '/api/platform/logs':return db.prepare('SELECT at,action,name FROM platform_logs ORDER BY rowid DESC').all().map(r=>({...r}))
   default:throw new InputError('route','没有找到该资源。',404)
  }
 }
 const writes=new Map([
  ['/api/platform/deliveries',deliver],['/api/platform/revoke',revoke],['/api/platform/observations',observe],
  ['/api/platform/projects',save],['/api/platform/restore',restore],['/api/platform/assets',asset]
 ])
 function handle(method,route,body){
  if(method==='GET')return read(route)
  check(method==='POST'&&writes.has(route),'没有找到该资源。',404)
  db.exec('BEGIN IMMEDIATE')
  try{
   const result=writes.get(route)(body,new Date().toISOString())
   db.exec('COMMIT')
   return result
  }catch(error){db.exec('ROLLBACK');throw error}
 }
 return {handle,close:()=>db.close()}
}
