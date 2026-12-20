import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {mkdirSync} from 'node:fs'
import {dirname} from 'node:path'
import {studySite,validateSite} from '../RD/site.mjs'
import {summarize,weights} from './analysis.mjs'

export class InputError extends Error {
 constructor(field,message,status=422){super(message);this.field=field;this.status=status}
}
function uuid(value,field){
 if(typeof value!=='string'||!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value))throw new InputError(field,'请提供有效的 UUID。')
 return value.toLowerCase()
}
function fields(object,allowed,field='body'){
 if(!object||typeof object!=='object'||Array.isArray(object)||Object.keys(object).some(key=>!allowed.includes(key)))throw new InputError(field,'数据结构错误或包含未支持的字段。')
}
function checkSite(site){
 fields(site,['name','width','depth','edges','items','main','protect','goal','minimum','loss','eye','reach','angle'],'site')
 if(!Array.isArray(site.items)||site.items.length>64)throw new InputError('site','物料须为列表，最多 64 件。')
 if(!Array.isArray(site.edges)||site.edges.length!==4)throw new InputError('site','请完整填写四边。')
 for(const edge of site.edges)fields(edge,['open','weight','doorWidth'],'site')
 let candidates=1
 for(const item of site.items){
  fields(item,['id','name','kind','east','south','width','depth','height','turn','face','mode','alt','parent','locked','category','specId'],'site')
  if('category' in item&&(item.kind!=='product'||typeof item.category!=='string'||!item.category.trim()||item.category.trim().length>48||/[\x00-\x1f\x7f]/.test(item.category)))throw new InputError('site','自定义展品的类别应为 1 至 48 个字符。')
  if('alt' in item&&item.alt!==null&&!Number.isFinite(item.alt))throw new InputError('site','备选台高须为数字。')
  candidates+=item.mode==='turn'?3:item.mode==='level'?1:0
 }
 if(candidates>32)throw new InputError('site','含原案最多估算 32 行，请减少同时比较的展品。')
 try{validateSite(site,true)}catch(error){throw new InputError('site',error.message)}
}
function instant(text,field){
 const pattern=/^(\d{4}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/
 const day=typeof text==='string'&&pattern.exec(text)?.[1]
 if(!day||!Number.isFinite(Date.parse(text))||new Date(day).toISOString().slice(0,10)!==day)throw new InputError(field,'请填写带时区的有效日期和时间。')
 return Date.parse(text)
}

export function openStore(path){
 if(path!==':memory:')mkdirSync(dirname(path),{recursive:true})
 const db=new DatabaseSync(path)
 db.exec(`PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS runs(
   runId TEXT PRIMARY KEY,projectId TEXT NOT NULL,revision INTEGER NOT NULL,
   site TEXT NOT NULL,result TEXT NOT NULL,UNIQUE(projectId,revision));
  CREATE TABLE IF NOT EXISTS observations(
   importId TEXT PRIMARY KEY,runId TEXT NOT NULL REFERENCES runs(runId),record TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS observations_by_run ON observations(runId);`)
 const newest=db.prepare('SELECT * FROM runs WHERE projectId=? ORDER BY revision DESC LIMIT 1')
 const observations=db.prepare('SELECT record FROM observations WHERE runId=? ORDER BY rowid')
 const history=db.prepare("SELECT revision,runId,json_extract(site,'$.name') AS name FROM runs WHERE projectId=? ORDER BY revision DESC")
 const version=db.prepare('SELECT * FROM runs WHERE projectId=? AND revision=?')
 function revisions(id){return history.all(uuid(id,'projectId'))}
 function snapshot(id,revision){
  const projectId=uuid(id,'projectId')
  if(revision!==undefined&&(!/^[1-9]\d*$/.test(revision)||!Number.isSafeInteger(Number(revision))))throw new InputError('revision','请指定正整数版本。')
  const row=revision===undefined?newest.get(projectId):version.get(projectId,Number(revision))
  if(!row)throw new InputError('projectId','没有找到本机试排记录。',404)
  return {site:JSON.parse(row.site),run:JSON.parse(row.result),observations:observations.all(row.runId).map(x=>JSON.parse(x.record))}
 }
 function run(input){
  fields(input,['projectId','revision','site'])
  const projectId=uuid(input.projectId,'projectId'),{revision,site}=input
  if(!Number.isSafeInteger(revision)||revision<1)throw new InputError('revision','版本须从 1 开始。')
  const current=newest.get(projectId)
  if(revision===current?.revision&&isDeepStrictEqual(site,JSON.parse(current.site)))return JSON.parse(current.result)
  if(revision!==(current?.revision??0)+1)throw new InputError('revision','版本冲突，请读取本机最新版或另存副本。',409)
  checkSite(site)
  const runId=randomUUID()
  const result={runId,projectId,revision,engineVersion:'site-1',...summarize(site,studySite(site))}
  db.prepare('INSERT INTO runs(runId,projectId,revision,site,result) VALUES(?,?,?,?,?)').run(runId,projectId,revision,JSON.stringify(site),JSON.stringify(result))
  return result
 }
 function observe(input){
  fields(input,['importId','runId','candidateId','start','end','counts'])
  const importId=uuid(input.importId,'importId'),runId=uuid(input.runId,'runId')
  const {candidateId,start,end,counts}=input
  const row=db.prepare('SELECT projectId FROM runs WHERE runId=?').get(runId)
  const current=row&&newest.get(row.projectId)
  if(current?.runId!==runId)throw new InputError('runId','试排已过期或未同步，请先读取最新版。',409)
  const previous=db.prepare('SELECT record FROM observations WHERE importId=?').get(importId)
  const record={importId,runId,candidateId,start,end,counts}
  if(previous){
   const saved=JSON.parse(previous.record)
   if(!isDeepStrictEqual(saved,{...record,deltaPP:saved.deltaPP}))throw new InputError('importId','该编号已经用于另一条现场记录。',409)
   return saved
  }
  const candidate=JSON.parse(current.result).rows[candidateId]
  if(!Number.isInteger(candidateId)||!candidate)throw new InputError('candidateId','请选择本轮已有的方案。')
  const begin=instant(start,'start')
  if(instant(end,'end')<=begin)throw new InputError('end','结束须晚于开始。')
  try{weights(counts)}catch(error){throw new InputError('counts',error.message)}
  if(JSON.parse(current.site).edges.some((edge,i)=>!edge.open&&counts[i]))throw new InputError('counts','封闭方向的计数必须为零。')
  const total=counts.reduce((a,b)=>a+b)
  record.deltaPP=counts.map((n,i)=>n/total*100-candidate.from[i]/candidate.entered*100)
  db.prepare('INSERT INTO observations(importId,runId,record) VALUES(?,?,?)').run(importId,runId,JSON.stringify(record))
  return record
 }
 function write(action){
  return input=>{
   db.exec('BEGIN IMMEDIATE')
   try{
    const value=action(input)
    db.exec('COMMIT')
    return value
   }catch(error){db.exec('ROLLBACK');throw error}
  }
 }
 return {snapshot,revisions,run:write(run),observe:write(observe),close:()=>db.close()}
}
