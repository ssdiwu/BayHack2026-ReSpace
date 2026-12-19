import {catalog,tableSize,originalAngles,trialAngles,reachRadius,halfAngle,validAngle,radians,panelCenter,screenOffset} from './specs.mjs'
export const cols=49, rows=33, total=cols*rows
export const slots=[[10,8],[24,8],[38,8],[10,21],[24,21],[38,21]]
import {dimensions,validateTables} from './placement.mjs'
export const stationAt=(env,slot)=>env.placement?.[slot]?[env.placement[slot].east*4,env.placement[slot].south*4]:env.parallel?[[18,8],[24,8],[30,8]][slot]:slots[slot]
export const products=catalog.map(spec=>spec.name)
export const size=products.map(()=>tableSize)
export const names=['①','②','③','④','⑤','⑥']
export const sides=['北','东','南','西']
export const patterns=['混合去向','同侧折返','相邻侧离开','对侧穿行']
export const preferences=['同长时先直走','同长时先斜走']
export const sampleSize=1000
export const profiles=['直达为主','逛展为主','找款为主']
export const weight=[[50,25,25],[20,55,25],[20,20,60]]
export const start=[0,4,2]
export const defaults={wall:-1,inflow:[40,20,15,25],pattern:0,preference:0,partition:false,mix:weight[0],origin:0,
 angles:originalAngles,threshold:5,goal:0,cap:0,limit:0,locks:[true,true,true],turnOnly:true}
export const example={...defaults,angles:trialAngles}
export const demandKey=env=>JSON.stringify([env.wall,env.inflow,env.pattern,env.mix,env.partition,env.fixtures])
export const scenarioKey=env=>demandKey(env)+'/'+env.preference+'/'+env.angles.join('.')+'/'+env.threshold+'/'+Number(!!env.parallel)+'/'+JSON.stringify([env.placement,env.stationSize])
export function validate(env){
 const numbers=(values,count,max)=>Array.isArray(values)&&values.length===count&&values.every(num=>Number.isInteger(num)&&num>=0&&num<=max)
 if(!env||![-1,0,1,2,3].includes(env.wall)||![0,1,2,3].includes(env.pattern)||![0,1].includes(env.preference)||typeof env.partition!=='boolean')throw Error('请检查开放面、去向或路径偏好。')
 if(!numbers(env.inflow,4,10000))throw Error('各面来向权重请填 0 至 10,000 的整数。')
 if(!env.inflow.some((value,side)=>side!==env.wall&&value>0))throw Error('开放边的来向权重不能全部为零。')
 if(!numbers(env.mix,3,100)||env.mix.reduce((sum,num)=>sum+num,0)!==100)throw Error('三类客群需为 0 至 100 的整数，合计 100%。')
 if(!Array.isArray(env.angles)||env.angles.length!==3||!env.angles.every(validAngle))throw Error('屏幕相对底座的水平角度限于 ±15°。')
 if(!Number.isInteger(env.threshold)||env.threshold<1||env.threshold>20)throw Error('观察阈值须为 1 至 20 秒整数。')
 if(env.stationSize&&(!env.placement||!Array.isArray(env.stationSize)||env.stationSize.length!==3||!env.stationSize.every(item=>Array.isArray(item)&&item.length===2&&item.every(value=>Number.isFinite(value)&&value>0))))throw Error('展示台尺寸须为三组正数宽深。')
 if(env.placement)validateTables(env.placement,fixtures(env),env.stationSize)
}
export const service=env=>[[24,3],[45,15],[24,30],[3,15]][env.wall]||[31,15]
export function fixtures(env){
 if(env?.fixtures){
  if(!Array.isArray(env.fixtures)||env.fixtures.length>28||!env.fixtures.every(item=>Array.isArray(item)&&item.length===4&&item.every(Number.isFinite)))throw Error('固定陈列件格式无效。')
  return env.fixtures
 }
 const boxes=[[8,1,3,2],[47,12,2,3],[33,31,3,2],[1,24,2,3]]
 if(env.partition)boxes.push([17,16,.6,32])
 return boxes
}
const idx=(x,z)=>z*cols+x
export const point=id=>[id%cols,Math.floor(id/cols)]
const dx=[1,-1,0,0,1,1,-1,-1], dz=[0,0,1,-1,-1,1,-1,1]
const jumps=dx.map((x,j)=>idx(x,dz[j]))
const graph=Array.from({length:total},(_,i)=>{
 const [x,z]=point(i)
 return jumps.map((step,j)=>x+dx[j]<1||x+dx[j]>47||z+dz[j]<1||z+dz[j]>31?-1:i+step)
})
function occupancy(env,layout=[]){
 const blocked=new Uint8Array(total)
 const boxes=fixtures(env).concat(layout.map(slot=>[...stationAt(env,slot),...(env.stationSize?.[slot]??dimensions(env.placement?.[slot].turn??0)).map(value=>value*4)]))
 for(const [cx,cz,width,depth] of boxes){
  for(let row=1;row<rows-1;row++)for(let col=1;col<cols-1;col++)
   if(Math.abs(cx-col)<width/2+1.2&&Math.abs(cz-row)<depth/2+1.2)blocked[idx(col,row)]=1
 }
 return blocked
}
function openings(env){
 const blocked=occupancy(env)
 return sides.map((_,side)=>{
  const ports=[]
  if(side===env.wall)return ports
  for(let along=2;along<=(side%2?30:46);along++){
   const cell=[idx(along,1),idx(47,along),idx(along,31),idx(1,along)][side]
   if(!blocked[cell])ports.push(cell)
  }
  return ports
 })
}
export function exitRatios(env,side){
 const weights=[[2,2,4,2],[1,0,0,0],[0,1,0,1],[0,0,1,0]][env.pattern]
 return sides.map((_,other)=>other===env.wall||side===env.wall?0:weights[(4+other-side)%4])
}
function randomOrder(length,random){
 const order=Array.from({length},(_,index)=>index)
 for(let index=length-1;index>0;index--){
  const swap=Math.floor(random()*(index+1))
  ;[order[index],order[swap]]=[order[swap],order[index]]
 }
 return order
}
function distribute(weights,count,random){
 const sum=weights.reduce((acc,num)=>acc+num,0)
 if(!sum)return Array(count).fill(-1)
 const quota=weights.map(num=>num*count/sum)
 const counts=quota.map(Math.floor)
 const order=weights.map((_,side)=>side).sort((left,right)=>(quota[right]-counts[right])-(quota[left]-counts[left]))
 const rest=count-counts.reduce((acc,num)=>acc+num,0)
 for(let index=0;index<rest;index++)counts[order[index]]++
 const values=counts.flatMap((number,index)=>Array(number).fill(index))
 return randomOrder(count,random).map(index=>values[index])
}
export function cohort(env){
 validate(env)
 let seed=507
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const pick=list=>list[Math.floor(random()*list.length)]
 const ports=openings(env), incoming=distribute(env.inflow.map((num,side)=>side===env.wall?0:num),sampleSize,random)
 const ranks=randomOrder(sampleSize,random)
 const exits=sides.map((_,side)=>distribute(exitRatios(env,side),incoming.filter(value=>value===side).length,random))
 const trips=incoming.map((from,index)=>{
  const to=exits[from].pop(),source=pick(ports[from])
  const candidates=to<0?[]:ports[to].filter(cell=>cell!==source)
  const dest=pick(candidates)
  const type=ranks[index]<env.mix[0]*10?0:ranks[index]<(env.mix[0]+env.mix[1])*10?1:2
  const product=pick([0,1,2]),target=type===2?product:-1
  const off=pick([-1,0,1])
  const choices=Array.from({length:3},()=>Object.freeze({interest:random(),seconds:random(),try:random()}))
  return Object.freeze({id:index+1,from,to,source,dest,type,target,off,choices:Object.freeze(choices),
   speed:1.02+random()*.42,stature:1.56+random()*.29,arrival:index*.86+random()*.35})
 })
 return {id:demandKey(env),ports,trips:Object.freeze(trips)}
}
function gpath(layout,env){
 const blocked=occupancy(env,layout)
 const neighbors=graph.map((entries,node)=>entries.map((other,dir)=>{
  if(other<0||blocked[other]||(dir>=4&&(blocked[node+dx[dir]]||blocked[node+dz[dir]*cols])))return -1
  return other
 }))
 const directions=env.preference?[4,5,6,7,0,1,2,3]:[0,1,2,3,4,5,6,7]
 const cache=new Map()
 function parents(goal){
  if(cache.has(goal))return cache.get(goal)
  const d=new Int32Array(total).fill(999999)
  const queue=[goal],inq=new Uint8Array(total);d[goal]=0
  for(let j=0;j<queue.length;j++){
   const n=queue[j], adj=neighbors[n];inq[n]=0
   for(let k=0;k<8;k++){
    const m=adj[k];if(m<0)continue
    const ds=d[n]+(k>=4?1414:1000)
    if(ds>=d[m])continue
    d[m]=ds
    if(!inq[m]){queue.push(m);inq[m]=1}
   }
  }
  cache.set(goal,d)
  return d
 }
 return guest=>{
  const {source,via,dest}=guest
  if(source==null||blocked[source])return '入场点不可达'
  if(dest==null||blocked[dest])return '指定去向无开放出口'
  const path=[source];let last=source,meters=0
  for(const goal of via!=null?[via,dest]:[dest]){
   if(blocked[goal])return '目的点被占用'
   const distances=parents(goal)
   if(distances[last]===999999)return goal===via?'途经目标不可达':'出口不可达'
   while(last!==goal){
    const dir=directions.find(direction=>{
     const next=neighbors[last][direction]
     return next>=0&&distances[next]+(direction>=4?1414:1000)===distances[last]
    })
    if(dir===undefined)throw Error('路线长度与寻路结果不一致。')
    meters+=(dir<4?1:Math.SQRT2)/4
    last=neighbors[last][dir];path.push(last)
   }
  }
  return {path,meters}
 }
}
export const key=l=>l.join('')
export function valid(l){return Array.isArray(l)&&l.length===3&&new Set(l).size===3&&l.every(s=>Number.isInteger(s)&&s>=0&&s<6)}
export function place(l,i,slot){
 const b=l.slice(),o=l.indexOf(slot)
 if(o>=0)b[o]=l[i]
 b[i]=slot;return b
}
export const moves=(l,b=start)=>l.reduce((n,s,i)=>n+Number(s!==b[i]),0)
const memo=new Map()
const zeros=()=>products.map(()=>0)
export function intercepted(origin,end,box){
 let low=0,high=1
 for(let axis=0;axis<3;axis++){
  const step=end[axis]-origin[axis]
  const offset=box[axis]-origin[axis],extent=box[axis+3]/2
  if(Math.abs(step)<1e-9){
   if(Math.abs(offset)>extent)return false
   continue
  }
  low=Math.max(low,offset/step-Math.abs(extent/step))
  high=Math.min(high,offset/step+Math.abs(extent/step))
  if(low>high)return false
 }
 return true
}
function exposure(layout,env){
 const obstacles=fixtures(env).map(([cx,cz,width,depth])=>{
  const height=depth===32?1.65:.83
  return [cx/4,height/2,cz/4,width/4,height,depth/4]
 })
 const field=Array.from({length:total},()=>[])
 layout.forEach((slot,index)=>{
  const base=radians(env.placement?.[slot].turn??0)
  const [cx,cz]=stationAt(env,slot),angle=base+radians(env.angles[index])
  const normal=[Math.sin(angle),Math.cos(angle)]
  const [across,back]=screenOffset(index,env.angles[index])
  const shift=across*Math.cos(base)+back*Math.sin(base),retreat=back*Math.cos(base)-across*Math.sin(base)
  const target=[cx/4+shift,panelCenter(index),cz/4+retreat]
  for(let row=1;row<rows-1;row++)for(let col=1;col<cols-1;col++){
   const dx=(col-cx)/4,dz=(row-cz)/4,range=Math.hypot(dx,dz)
   if(range>reachRadius||!range)continue
   const cosine=((dx-shift)*normal[0]+(dz-retreat)*normal[1])/Math.hypot(dx-shift,dz-retreat)
   const possible=cosine>=Math.cos(radians(halfAngle))
   const hidden=possible&&obstacles.some(box=>intercepted([col/4,1.55,row/4],target,box))
   field[idx(col,row)].push({index,range,dx,dz,base,cosine,hidden,visible:possible&&!hidden})
  }
 })
 return field
}
function behavior(guest,route,field,env,detail){
 const {path}=route
 let mask=0,visible=0,rear=0,blocked=0
 const nearest=[null,null,null]
 for(let step=0;step<path.length;step++){
  for(const opportunity of field[path[step]]){
   const {index,cosine,range,hidden}=opportunity
   mask|=1<<index
   if(cosine<=0)rear|=1<<index
   if(hidden)blocked|=1<<index
   if(!opportunity.visible)continue
   visible|=1<<index
   const quality=cosine-.47*range
   if(!nearest[index]||quality>nearest[index].quality)
    nearest[index]={quality,step,opportunity}
  }
 }
 const stops=[]
 for(const [index,visit] of nearest.entries()){
  if(!visit)continue
  const {step,opportunity}=visit
  if(stops.some(stop=>stop.step===step))continue
  const {dx,dz,range,cosine,base}=opportunity
  const choice=guest.choices[index]
  const probability=(guest.target===index?.95:guest.type===0?.23:.52)*(.55+.45*cosine)
  if(choice.interest>=probability)continue
  const forward=dx*Math.sin(base)+dz*Math.cos(base)
  const across=dx*Math.cos(base)-dz*Math.sin(base)
  const trial=forward>1e-8&&forward<=.8+1e-8&&Math.abs(across)<=.25+1e-8&&choice.try<(guest.target===index?.7:.25)
  const duration=(trial?8:2)+Math.round(choice.seconds*(trial?100:80))/10
  stops.push({step,index,duration,qualified:duration>=env.threshold,action:trial?'体验':'观察',dx:-dx,dz:-dz,range,base})
 }
 stops.sort((first,second)=>first.step-second.step)
 const result={...route,mask,visible,rear,blocked:blocked&~visible,stops}
 if(detail){
  let seconds=0,meters=0
  const timeline=[]
  for(let step=0;step<path.length;step++){
   const node=path[step]
   const stop=stops.find(entry=>entry.step===step)
   const arrived=seconds
   if(stop){
    stop.at=seconds
    seconds+=stop.duration
   }
   timeline.push({node,arrived,leave:seconds,meters,stop})
   if(step+1>=path.length)continue
   const jump=Math.abs(path[step+1]-node)
   const distance=(jump===1||jump===cols?1:Math.SQRT2)/4
   const slowdown=stops.some(item=>Math.abs(item.step-step-.5)<=1.5)?.56:1
   seconds+=distance/(guest.speed*slowdown)
   meters+=distance
  }
  result.timeline=timeline
  result.seconds=seconds
 }
 return result
}
export function poseAt(trip,seconds){
 if(!trip?.timeline?.length||seconds<0||seconds>trip.seconds)return null
 const {timeline}=trip
 let first=0,last=timeline.length-1
 while(first<last){
  const middle=Math.ceil((first+last)/2)
  if(timeline[middle].arrived<=seconds)first=middle
  else last=middle-1
 }
 const step=timeline[first],next=timeline[first+1]||step
 const blend=next===step?0:Math.max(0,(seconds-step.leave)/(next.arrived-step.leave))
 const [x,z]=point(step.node),[tx,tz]=point(next.node)
 const prev=point(timeline[Math.max(0,first-1)].node)
 const stop=step.stop&&seconds<step.leave?step.stop:null
 let dx=tx-prev[0],dz=tz-prev[1]
 if(dx===0&&dz===0){dx=tx-x;dz=tz-z}
 const look=stop||timeline[first+1]?.stop||timeline[first-1]?.stop
 return {at:[x+(tx-x)*blend,z+(tz-z)*blend],dx:stop?stop.dx:dx,dy:stop?stop.dz:dz,
  walk:step.meters+(next.meters-step.meters)*blend,action:stop?.action||'行走',stop,look,
  seconds,progress:stop?seconds-stop.at:0}
}
function counts(){
 return {count:0,reach:zeros(),direct:zeros(),all:zeros(),groups:products.map(zeros),two:0,fail:0,dist:0,meters:null,
  visible:zeros(),blocked:zeros(),dwell:zeros(),duration:zeros(),watch:zeros(),trial:zeros(),visibleTwo:0,
  reasons:{},out:sides.map(()=>0),origins:sides.map(()=>0),types:zeros(),intended:zeros()}
}
function record(stats,guest,trip){
 stats.count++
 stats.types[guest.type]++
 stats.origins[guest.from]++
 if(guest.target>=0)stats.intended[guest.target]++
 if(trip.error){
  stats.fail++
  stats.reasons[trip.error]=(stats.reasons[trip.error]||0)+1
  return
 }
 stats.out[guest.to]++
 stats.dist+=trip.meters
 if(trip.mask&(trip.mask-1))stats.two++
 if(trip.visible&(trip.visible-1))stats.visibleTwo++
 for(const stop of trip.stops)if(stop.qualified){
  stats.dwell[stop.index]++
  stats.duration[stop.index]+=stop.duration
  stats[stop.action==='体验'?'trial':'watch'][stop.index]++
 }
 products.forEach((_,index)=>{
  if(trip.visible&(1<<index))stats.visible[index]++
  if(trip.blocked&(1<<index))stats.blocked[index]++
  if(!(trip.mask&(1<<index)))return
  stats.all[index]++
  if(index===guest.target)stats.direct[index]++
  else{stats.reach[index]++;stats.groups[index][guest.type]++}
 })
}
export function routesFor(layout,env,batch=cohort(env)){
 validate(env)
 if(!valid(layout)||env.parallel&&layout.some(slot=>slot>2)||batch.id!==demandKey(env)||batch.trips.length!==sampleSize)throw Error('布局或配对访次不匹配。')
 const router=gpath(layout,env)
 const checkpoint=idx(...service(env))
 return function routeGuest(guest){
  let via=guest.type===1?checkpoint:null
  if(guest.type===2){
   const station=layout[guest.target]
   const [east,south]=stationAt(env,station)
   const angle=radians(env.placement?.[station].turn??0)
   const approach=(center,offset,normal)=>{
    const target=center+offset+3*normal
    return Math.abs(normal)<.5?Math.round(target):normal>0?Math.ceil(target-1e-8):Math.floor(target+1e-8)
   }
   const targetX=approach(east,guest.off*Math.cos(angle),Math.sin(angle))
   const targetZ=approach(south,-guest.off*Math.sin(angle),Math.cos(angle))
   via=targetX>=1&&targetX<=47&&targetZ>=1&&targetZ<=31?idx(targetX,targetZ):-1
  }
  return {via,route:via===-1?'找款点越出可通行区':router({...guest,via})}
 }
}
export function simulate(layout,env=defaults,detail=false,batch=cohort(env)){
 const routeGuest=routesFor(layout,env,batch)
 const id=key(layout)+'/'+scenarioKey(env)
 if(!detail&&memo.has(id))return memo.get(id)
 const field=exposure(layout,env),all=counts(),bySide=sides.map(counts),heat=new Uint16Array(total),trips=[]
 const dwellHeat=new Float32Array(total),sideDwell=detail?sides.map(()=>new Float32Array(total)):null
 const sideHeat=detail?sides.map(()=>new Uint16Array(total)):null
 for(const guest of batch.trips){
  const {via,route}=routeGuest(guest)
  const trip=typeof route==='string'?{error:route,path:[],mask:0,meters:0,seconds:0,visible:0,stops:[]}:behavior(guest,route,field,env,detail)
  record(all,guest,trip)
  record(bySide[guest.from],guest,trip)
  if(detail){
   trips.push({...guest,via,...trip})
   for(const node of new Set(trip.path)){heat[node]++;sideHeat[guest.from][node]++}
   for(const stop of trip.stops)if(stop.qualified){
    const node=trip.path[stop.step]
    dwellHeat[node]+=stop.duration
    sideDwell[guest.from][node]+=stop.duration
   }
  }
 }
 for(const stats of [all,...bySide])if(stats.count>stats.fail)stats.meters=stats.dist/(stats.count-stats.fail)
 const result={...all,layout:layout.slice(),bySide,env,ports:batch.ports}
 if(memo.size>280)memo.clear()
 memo.set(id,result)
 return detail?{...result,heat,sideHeat,dwellHeat,sideDwell,trips,field}:result
}
export const metric=goal=>goal>=11?'reach':goal>=8?'dwell':goal>=5?'all':'visible'
export const focus=goal=>goal>=5?(goal-5)%3:goal<3?goal:-1
export function delta(a,b,goal=0){return b[metric(goal)].map((value,index)=>value-a[metric(goal)][index])}
export function score(result,goal){
 return goal===3?Math.min(...result.visible):goal===4?result.visibleTwo:result[metric(goal)][focus(goal)]
}
export function limits(a,b,config){
 const {goal,cap,limit,locks}=config
 const problems=[]
 if(moves(b.layout,a.layout)>limit)problems.push('超过搬动件数')
 if(locks.some((locked,index)=>locked&&a.layout[index]!==b.layout[index]))problems.push('改动了锁定展品')
 delta(a,b,goal).forEach((value,index)=>{
  if(index!==focus(goal)&&value< -cap)problems.push(products[index]+'少 '+(-value)+' 次，超出上限')
 })
 if(b.fail)problems.push('B 有 '+b.fail+' 次走不通')
 if(a.fail)problems.push('A 有 '+a.fail+' 次走不通，先核查基准')
 return problems
}
export function search(base,config,batch=cohort(config)){
 const {goal,limit,locks,cap}=config
 if(!Number.isInteger(goal)||goal<0||goal>13||!Number.isInteger(limit)||limit<0||limit>3||!Number.isInteger(cap)||cap<0||cap>1000||!Array.isArray(locks)||locks.length!==3||!locks.every(value=>typeof value==='boolean'))throw Error('目标或约束不合法。')
 const a=simulate(base,{...config,angles:originalAngles},false,batch)
 let best=a, count=0, passed=0
 const rejected=new Set()
 for(let i=0;i<6;i++)for(let j=0;j<6;j++)for(let k=0;k<6;k++){
  const l=[i,j,k];if(i===j||j===k||k===i||moves(l,base)>limit)continue
  if(locks.some((locked,index)=>locked&&base[index]!==l[index]))continue
  if(config.turnOnly&&moves(l,base))continue
  const choices=config.turnOnly?[-15,-10,-5,0,5,10,15]:[config.angles[0]]
  for(const yaw of choices){
   count++
   const angles=config.turnOnly?[yaw,0,0]:config.angles
   const b=simulate(l,{...config,angles},false,batch)
   const issues=limits(a,b,config)
   if(issues.length){issues.forEach(reason=>rejected.add(reason));continue}
   passed++
   const diff=score(b,goal)-score(best,goal)
   if(diff>0||diff===0&&best!==a&&(moves(l,base)<moves(best.layout,base)||moves(l,base)===moves(best.layout,base)&&b.meters<best.meters))best=b
  }
 }
 return {count,passed,best,rejected:[...rejected]}
}
