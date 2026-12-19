import {cohort,defaults,fixtures,intercepted,poseAt,simulate,stationAt,start} from './engine.mjs'
import {catalog,halfAngle,panelCenter,pivotDepth,radians,reachRadius,screenOffset,validAngle} from './specs.mjs'

export const plateHeight=.028
export const baseShift=catalog[0].depth/2-.07885
export const fixed={direction:0,period:30,initial:0,swivel:0}
export const spinning={...fixed,direction:1}
export const measures=['正面连续达标','背环连续达标','双面分别达标','先背后正','同点两屏连续达标']
export const keys=['front','rear','both','sequence','pair']
export const defaultTrial={wall:-1,inflow:defaults.inflow,parallel:false,front:2,rear:1,goal:2,price:null}
const cosine=Math.cos(radians(halfAngle))
export function validateDrive(drive){
 if(!drive||![0,1,-1].includes(drive.direction)||![15,30,60,120].includes(drive.period)||
  !Number.isInteger(drive.initial)||drive.initial<0||drive.initial>359||!validAngle(drive.swivel))
  throw Error('请检查方向、周期、0 至 359° 起始角和支架 ±15° 限位。')
}
export function angleAt(drive,stamp){
 return ((drive.initial-drive.direction*360*stamp/drive.period)%360+360)%360
}
export function tracks(config){
 const env={...defaults,wall:config.wall,inflow:config.inflow,parallel:config.parallel,placement:config.placement,angles:[0,0,0]}
 const layout=config.parallel||config.placement?[0,1,2]:start
 const result=simulate(layout,env,true,cohort(env))
 const trips=result.trips.map(trip=>{
  const timeline=trip.timeline?.map(frame=>({
   node:frame.node,meters:frame.meters,arrived:frame.meters/trip.speed,leave:frame.meters/trip.speed
  }))||[]
  return {...trip,timeline,stops:[],seconds:trip.meters/trip.speed}
 })
 const centers=layout.map(slot=>stationAt(env,slot).map(value=>value/4))
 const obstacles=fixtures(env).map(([east,south,width,depth])=>[east/4,.415,south/4,width/4,.83,depth/4])
 return {trips,centers,obstacles,env,layout,origins:result.origins,fail:result.fail,count:result.count,out:result.out,ports:result.ports,heat:result.heat}
}
export function zones(data,drive,stamp){
 const spin=angleAt(drive,stamp)+(data.env?.placement?.[0].turn??0),yaw=radians(spin)
 const face=radians(spin+drive.swivel)
 const [shift,depth]=screenOffset(0,drive.swivel)
 const [east,south]=data.centers[0]
 const horizontal=east+Math.cos(yaw)*shift+Math.sin(yaw)*(baseShift+depth)
 const vertical=south-Math.sin(yaw)*shift+Math.cos(yaw)*(baseShift+depth)
 const normalX=Math.sin(face),normalZ=Math.cos(face)
 const lift=drive.direction?plateHeight:0
 const front=[horizontal,panelCenter(0)+lift,vertical,normalX,normalZ]
 const rear=[horizontal-normalX*pivotDepth[0],.88+lift+catalog[0].high-.2043,vertical-normalZ*pivotDepth[0],-normalX,-normalZ]
 return [front,rear,...data.centers.slice(1).map(([left,top],index)=>{
  const angle=radians(data.env?.placement?.[index+1].turn??0)
  return [left,panelCenter(index+1),top,Math.sin(angle),Math.cos(angle)]
 })]
}
function exposed(data,east,south,zone){
 const horizontal=east-zone[0],vertical=south-zone[2]
 if(horizontal*zone[3]+vertical*zone[4]<cosine*Math.hypot(horizontal,vertical))return false
 return !data.obstacles.some(box=>intercepted([east,1.55,south],zone,box))
}
export function sample(data,drive,stamp,at){
 const east=at[0]/4,south=at[1]/4
 const nearby=data.centers.map(([left,top])=>Math.hypot(east-left,south-top)<=reachRadius)
 const targets=zones(data,drive,stamp)
 const front=nearby[0]&&exposed(data,east,south,targets[0])
 const rear=nearby[0]&&exposed(data,east,south,targets[1])
 const second=nearby[1]&&exposed(data,east,south,targets[2])
 const third=nearby[2]&&exposed(data,east,south,targets[3])
 return {front,rear,second,third,pair:front&&(second||third),nearby:nearby[0]}
}
const empty=()=>({count:0,nearby:0,front:0,rear:0,both:0,sequence:0,pair:0,second:0,third:0})
const boundaries=['front','rear','second','third','pairSecond','pairThird','nearby']
function intervals(data,drive,trip,step){
 const spans=Object.fromEntries(boundaries.map(key=>[key,[]]))
 if(!trip.seconds)return spans
 const read=time=>{
  const state=sample(data,drive,trip.arrival+time,poseAt(trip,time).at)
  state.pairSecond=state.front&&state.second
  state.pairThird=state.front&&state.third
  return state
 }
 let previous=read(0),last=0
 const starts={}
 for(const key of boundaries)if(previous[key])starts[key]=0
 const scan=time=>{
  const next=read(time)
  for(const key of boundaries){
   if(previous[key]===next[key])continue
   let left=last,right=time
   while(right-left>1e-6){
    const middle=(left+right)/2
    if(read(middle)[key]===previous[key])left=middle
    else right=middle
   }
   const crossing=(left+right)/2
   if(next[key])starts[key]=crossing
   else spans[key].push([starts[key],crossing])
  }
  previous=next
  last=time
 }
 for(const frame of trip.timeline.slice(1)){
  const begin=last,length=frame.arrived-begin,parts=Math.ceil(length/step)
  for(let tick=1;tick<parts;tick++)scan(begin+length*tick/parts)
  scan(frame.arrived)
 }
 if(last<trip.seconds)scan(trip.seconds)
 for(const key of boundaries)if(previous[key])spans[key].push([starts[key],trip.seconds])
 return spans
}
export function evaluateDrive(data,drive,config,step=.05){
 validateDrive(drive)
 if(![config.front,config.rear].every(value=>Number.isFinite(value)&&value>=.1&&value<=10)||
  !Number.isInteger(config.goal)||!keys[config.goal]||!(step>=.01&&step<=.25)||
  config.price!==null&&(!Number.isFinite(config.price)||config.price<0||config.price>1000000))
  throw Error('连续阈值应在 0.1 至 10 秒，报价应在 0 至 100 万元，可留空。')
 const all=empty(),bySide=data.origins.map(empty)
 const visits=data.trips.map(trip=>{
  const spans=intervals(data,drive,trip,step)
  const hit={nearby:spans.nearby.some(([begin,end])=>end-begin>1e-6)},maximum=empty(),times={}
  for(const label of boundaries.slice(0,-1)){
   const key=label.startsWith('pair')?'pair':label
   const threshold=key==='rear'?config.rear:config.front
   for(const [begin,end] of spans[label]){
    maximum[key]=Math.max(maximum[key],end-begin)
    if(end-begin<threshold)continue
    hit[key]=true
    const center=begin+threshold/2
    if(times[key]===undefined||center<times[key]){
     times[key]=center
     if(key==='pair')times.partner=label==='pairSecond'?1:2
    }
   }
  }
  hit.both=!!(hit.front&&hit.rear)
  if(hit.both){
   const later=spans.front.find(([begin,end])=>begin>=times.rear+config.rear/2&&end-begin>=config.front)
   if(later){hit.sequence=true;times.sequence=later[0]+config.front/2}
  }
  times.both=Math.max(times.front||0,times.rear||0)
  for(const counts of [all,bySide[trip.from]]){
   counts.count++
   for(const key of Object.keys(hit))if(hit[key])counts[key]++
  }
  return {hit,maximum,times}
 })
 return {all,bySide,visits,drive,step}
}
export function compareDrives(config,baseline,candidate){
 const data=tracks(config)
 const first=evaluateDrive(data,baseline,config),second=evaluateDrive(data,candidate,config)
 const key=keys[config.goal]
 const gains=[],losses=[]
 first.visits.forEach((visit,index)=>{
  const next=second.visits[index]
  if(!visit.hit[key]&&next.hit[key])gains.push(index)
  if(visit.hit[key]&&!next.hit[key])losses.push(index)
 })
 const diff=gains.length-losses.length
 const fine=[baseline,candidate].map(drive=>evaluateDrive(data,drive,config,.025).all[key])
 const uncertain=Math.sign(fine[1]-fine[0])!==Math.sign(diff)
 const title=data.fail?'路线受阻，先复核展位':uncertain?'采样精度影响结论，保留 A':diff<=0?'保留固定方案 A':candidate.direction?'B 有更多达标机会，先试租验证':'B 的固定朝向表现更好'
 return {first,second,data,key,gains,losses,diff,title,config,fine}
}
