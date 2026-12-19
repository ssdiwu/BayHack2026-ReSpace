import {fixtures} from '../RD/engine.mjs'
import {moveTable,tablesFor,quantize} from '../RD/placement.mjs'
import {projectData,validateProject} from '../RD/planner.mjs'
import {fixed,evaluateDrive} from '../RD/rotation.mjs'

export const offsets=[0,-.5,.5]
export function baseline(project){
 const {wall,inflow,front,rear,parallel,price,period,minimum,cap,initial}=project
 const tables=tablesFor(project)
 const placement=tables.map(({east,south,turn,locked})=>({east,south,turn,locked}))
 const config={wall,inflow:[...inflow],front,rear,parallel,price,period,minimum,cap,initial,
  placement,lock:true,goal:1,focusTable:0}
 validateProject(config)
 if(typeof config.parallel!=='boolean'||![-1,0,1,2,3].includes(wall)||inflow.length!==4||!inflow.every(value=>Number.isInteger(value)&&value>=0&&value<=10000))throw Error('项目边界或来向无效。')
 if(initial!==0||placement[0].turn!==0)throw Error('本轮只比较固定朝南的主屏。请先将主桌朝南并将整机起始角设为 0°。')
 projectData(config)
 return config
}
export function atOffset(base,offset){
 if(!offsets.includes(offset))throw Error('本轮只允许原位和东西各半米。')
 if(offset===0)return structuredClone(base)
 const placement=moveTable(base.placement,0,{east:quantize(base.placement[0].east+offset)},fixtures(base))
 return {...structuredClone(base),placement}
}
export function trial(base,offset){
 const east=quantize(base.placement[0].east+offset)
 let config
 try{config=atOffset(base,offset)}catch(error){
  return {offset,east,issues:[error.message],all:null}
 }
 const data=projectData(config)
 const {all}=evaluateDrive(data,fixed,config)
 const fine=evaluateDrive(data,fixed,config,.025).all
 return {offset,east,all,fine,fail:data.fail,issues:data.fail?[`未通行 ${data.fail} 次`]:[]}
}
export function decide(base,rows,minimum){
 if(!Number.isInteger(minimum)||minimum<0||minimum>1000)throw Error('正面保底必须为 0 至 1,000 次的整数。')
 if(rows.length!==3||rows.some((row,index)=>row.offset!==offsets[index])||!rows[0].all)throw Error('候选缺失，不能比较。')
 const original=rows[0]
 const results=rows.map(row=>{
  const issues=row.issues.slice()
  if(!row.all)return {...row,issues}
  if(Math.min(row.all.front,row.fine.front)<minimum)issues.push(`正面未达 ${minimum} 次`)
  for(const [key,name] of [['second','RD270Q'],['third','RD320U']]){
   if(['all','fine'].some(set=>original[set][key]-row[set][key]>base.cap))issues.push(`${name} 正面损失超过 ${base.cap} 次`)
  }
  return {...row,issues,frontChange:row.all.front-original.all.front,rearChange:row.all.rear-original.all.rear}
 })
 const eligible=results.filter(row=>!row.issues.length)
 const pick=set=>eligible.slice().sort((left,right)=>right[set].rear-left[set].rear||Math.abs(left.offset)-Math.abs(right.offset))[0]
 const primary=pick('all'),fine=pick('fine')
 const unstable=primary?.offset!==fine?.offset
 const winner=unstable?-1:results.indexOf(primary)
 return {results,minimum,winner,unstable}
}
export function verifyProposal(config,proposal){
 const base=baseline(config)
 if(proposal.winner<0||proposal.winner>2)throw Error('不能采用无解方案。')
 const rows=offsets.map(offset=>trial(base,offset))
 const check=decide(base,rows,proposal.minimum)
 if(check.winner!==proposal.winner||!check.results.every((row,index)=>{
  const previous=proposal.results[index]
  return row.east===previous?.east&&row.all?.front===previous?.all?.front&&row.all?.rear===previous?.all?.rear&&row.fail===previous?.fail&&row.issues.join()===previous.issues.join()
 }))throw Error('副本与当前项目复算不一致，已拒绝应用。')
 return {next:{...atOffset(base,offsets[check.winner]),minimum:check.minimum},check}
}
