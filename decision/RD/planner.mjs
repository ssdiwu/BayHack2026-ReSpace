import {cohort,simulate,defaults,sides} from './engine.mjs'
import {defaultTrial,tracks,evaluateDrive,keys,measures,fixed} from './rotation.mjs'

export const projectDefaults={...defaultTrial,period:30,initial:0,lock:false,minimum:0,cap:0}
export const names=['A · 固定','B · 顺时针','C · 逆时针']
export const labels=['正面读码','背面灯环','正反都看','先背后正','同点两屏']
export const objectives=labels.map((label,index)=>({label,key:keys[index],metric:measures[index]}))
export function projectVersion(config){
 const {wall,inflow,parallel,placement,front,rear,period,initial,minimum,cap,lock,price}=config
 return 'RD—v1:'+JSON.stringify({wall,inflow,parallel,placement:placement??null,front,rear,period,initial,minimum,cap,lock,price})
}
export function validateProject(config){
 if(!config||typeof config.parallel!=='boolean'||typeof config.lock!=='boolean'||!Number.isInteger(config.goal)||!keys[config.goal])throw Error('项目或目标有误，请重选。')
 if(![config.minimum,config.cap].every(value=>Number.isInteger(value)&&value>=0&&value<=1000))throw Error('保底访次和损失上限须为 0 到 1,000 的整数。')
 if(![15,30,60,120].includes(config.period)||!Number.isInteger(config.initial)||config.initial<0||config.initial>359)throw Error('请选择规定的转动周期和起始角。')
 if(![config.front,config.rear].every(value=>Number.isFinite(value)&&value>=.1&&value<=10))throw Error('连续时间请填 0.1 到 10 秒。')
 if(config.price!==null&&(!Number.isFinite(config.price)||config.price<0||config.price>1000000))throw Error('本场增量报价请填 0 到 100 万元，未知时留空。')
}
export function projectData(config){
 validateProject(config)
 return tracks(config)
}
export function runRound(config,onStep=()=>{}){
 const data=projectData(config)
 const plans=[0,1,-1].map((direction,index)=>{
  const drive={...fixed,direction,period:config.period,initial:config.initial}
  const result=evaluateDrive(data,drive,config)
  const fine=evaluateDrive(data,drive,config,.025)
  onStep(index,result.all)
  return {...result,fine:fine.all,index}
 })
 const batch=cohort(data.env)
 const staticPlans=[-15,15].map(yaw=>{
  const env={...data.env,angles:[yaw,0,0],threshold:defaults.threshold}
  const result=simulate(data.layout,env,false,batch)
  return {yaw,all:result.all,visible:result.visible,dwell:result.dwell,watch:result.watch,trial:result.trial,duration:result.duration}
 })
 return {config,plans,staticPlans,fail:data.fail,origins:data.origins,out:data.out,centers:data.centers}
}
export function difference(before,after,key){
 const gains=[],losses=[]
 before.visits.forEach((visit,index)=>{
  if(visit.hit[key]&&!after.visits[index].hit[key])losses.push(index)
  if(!visit.hit[key]&&after.visits[index].hit[key])gains.push(index)
 })
 return {gains,losses,net:gains.length-losses.length}
}
export function counterexample(round,ranking,type){
 const index=ranking.delta[type][0]
 if(index==null)return null
 const success=type==='losses'?0:ranking.rival
 const pair=[round.plans[0].visits[index],round.plans[ranking.rival].visits[index]]
 const [winner,other]=success===0?pair:[pair[1],pair[0]]
 let metric=ranking.key
 if(metric==='both'||metric==='sequence'){
  metric=!other.hit.front?'front':!other.hit.rear?'rear':'sequence'
 }
 const label={front:'正面',rear:'背环',pair:'同点两屏',sequence:'先背后正'}[metric]
 const times=pair.map(visit=>metric==='sequence'?(visit.hit.sequence?'达标':'顺序不符'):visit.maximum[metric].toFixed(2)+' 秒')
 return {index,success,metric,time:winner.times[metric],partner:metric==='pair'?winner.times.partner:0,
  note:`${label}${metric==='sequence'?'':'最长连续'}　A ${times[0]}　${'ABC'[ranking.rival]} ${times[1]}`}
}
export function confirmRound(history,draft,id){
 if(draft.ranking.best<0||draft.confirmed||history.some(item=>item.id===id))throw Error('本轮无法确认或编号已使用。')
 const previous=history.find(item=>item.confirmed)
 if(previous){
  previous.confirmed=false
  previous.withdrawn=true
  previous.replacedBy=id
 }
 const approved={round:draft.round,ranking:draft.ranking,id,confirmed:true,withdrawn:false,
  source:draft.id,previous:previous?.id}
 history.push(approved)
 return approved
}
export function rankRound(round,goal=round.config.goal){
 if(!Number.isInteger(goal)||!objectives[goal])throw Error('目标无效。')
 const {key,metric}=objectives[goal],{plans,config,fail}=round
 const original=plans[0]
 const candidates=plans.map(plan=>{
  const issues=[]
  if(fail)issues.push(`有 ${fail} 次未能通行`)
  if(plan.drive.direction&&config.lock)issues.push('禁止加装转盘')
  if(Math.min(plan.all.front,plan.fine.front)<config.minimum)issues.push(`正面未达到 ${config.minimum} 次`)
  for(const [column,name] of [['second','RD270Q'],['third','RD320U']]){
   if(['all','fine'].some(set=>original[set][column]-plan[set][column]>config.cap))issues.push(name+' 损失超限')
  }
  const value=plan.all[key],fine=plan.fine[key]
  return {index:plan.index,value,fine,issues,eligible:!issues.length}
 })
 const eligible=candidates.filter(choice=>choice.eligible)
 const pick=column=>eligible.slice().sort((left,right)=>right[column]-left[column]||left.index-right.index)[0]?.index??-1
 const coarse=pick('value'),precise=pick('fine')
 const uncertain=coarse!==precise
 const best=uncertain?(candidates[0].eligible?0:-1):coarse
 const rival=best>0?best:1
 const delta=difference(original,plans[rival],key)
 return {goal,key,metric,candidates,best,rival,uncertain,delta}
}
export function directionRows(round,index,key){
 return sides.map((side,position)=>{
  const start=round.plans[0].bySide[position]
  const end=round.plans[index].bySide[position]
  return [side+(position===round.config.wall?' · 封闭':''),round.origins[position],round.out[position],start[key],end[key],end[key]-start[key]]
 })
}
export function decisionText(round,ranking){
 const {config,plans}=round,{best,rival,uncertain,key}=ranking
 const metricText=key==='front'?`正面连续看到 ${config.front} 秒`:key==='rear'?`背环连续看到 ${config.rear} 秒`:key==='both'?`正面和背环都连续达标（正面 ${config.front} 秒，背环 ${config.rear} 秒）`:key==='sequence'?`先看到背环，再连续看到正面 ${config.front} 秒`:`正面与同点对照屏同时连续达标（正面 ${config.front} 秒）`
 const metricDefinition=`每 1,000 位模拟访客中，${metricText}的人数。`
 const hardConstraint=config.minimum>0?`${config.minimum} 次的意思是：每 1,000 位模拟访客里，至少有 ${config.minimum} 位能连续看到正面 ${config.front} 秒。`:'这轮没有额外设置正面最低人数。'
 const target=`本轮目标：${labels[ranking.goal]}`
 if(best<0)return {title:'没有满足条件的方案',action:uncertain?'两档精度下最佳方案不同，原案也不合格。':'请核对锁定、正面保底和通行条件。保留原始计算，暂不执行。',target,metricDefinition,hardConstraint}
 const title=best===0?'建议先保留现在的固定展台':`建议试摆${best===1?'顺时针':'逆时针'}转盘`
 const main=plans[best].all
 const position=round.study?`主桌${['保留原位','西移 0.50 m','东移 0.50 m'][round.study.winner]}，桌心距西 ${round.study.results[round.study.winner].east.toFixed(2)} m`:'主桌不动'
 const action=best===0?`${position}，整机保持 ${config.initial}°。`:`${position}，整机从 ${config.initial}° 起每 ${config.period} 秒转一圈。`
 const turnBelow=plans.slice(1).every(plan=>Math.min(plan.all.front,plan.fine.front)<config.minimum)
 const reason=uncertain?'两档精度的排序不同，暂保留原案。':best===0&&turnBelow&&config.minimum>0?
  `本轮先保证正面阅读。顺时针确实能让背环被看到 ${plans[1].all.rear} 次，逆时针为 ${plans[2].all.rear} 次，但正面阅读机会分别只有 ${plans[1].all.front} 次和 ${plans[2].all.front} 次，都会低于 ${config.minimum} 次，所以这轮不建议加转盘。固定展台虽然背环机会少一些，却能先保住正面阅读。`:
  best===0?(ranking.candidates[rival].issues.length?'本轮约束排除了转盘候选，先保留固定展台。':`固定方案达到条件 ${main[key]} 次，顺时针 ${plans[1].all[key]} 次，逆时针 ${plans[2].all[key]} 次。`):
  `原案 ${plans[0].all[key]} 次，试摆方案 ${main[key]} 次。`
 return {title,action:action+reason+' 换一个目标，推荐方案也可能改变。',target,metricDefinition,hardConstraint}
}
