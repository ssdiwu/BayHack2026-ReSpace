import {simulate,cohort,defaults,example,start,point,slots,poseAt,products} from './engine.mjs'
import {reachRadius,halfAngle,deskHeight} from './specs.mjs'

export function comparison(){
 const batch=cohort(defaults)
 const [first,second]=[defaults,example].map(env=>simulate(start,env,true,batch))
 const index=first.trips.findIndex((trip,index)=>{
  const next=second.trips[index]
  if(trip.error||next.error||trip.target===0||trip.visible&1||!(next.visible&1))return false
  return next.stops.some(stop=>stop.index===0&&stop.qualified&&first.field[next.path[stop.step]].some(entry=>entry.index===0&&entry.cosine<0))
 })
 return {first,second,index}
}
export function snapshot(){
 const {first,second,index}=comparison()
 if(index<0)throw Error('当前条件未找到侧后方转入可视区的访次。')
 const reduce=result=>{
  const {angles,threshold}=result.env
  const trip=result.trips[index],node=second.trips[index].stops.find(stop=>!stop.index).step
  return {angles,threshold,count:result.count,fail:result.fail,products,slots:start.map(slot=>slots[slot].map(value=>value/4)),
   near:result.all,visible:result.visible,dwell:result.dwell,qualifiedSeconds:result.duration.map(value=>+value.toFixed(1)),
   observe:result.watch,trial:result.trial,visibleTwo:result.visibleTwo,origins:result.origins,out:result.out,
   perSide:result.bySide.map(side=>({count:side.count,near:side.all,visible:side.visible,dwell:side.dwell})),
   visitor:{id:trip.id,step:node,at:trip.timeline[node].arrived,position:point(trip.path[node]).map(value=>value/4),
    cosine:result.field[trip.path[node]].find(item=>!item.index).cosine,meters:trip.meters,seconds:trip.seconds,
    track:trip.timeline.map(frame=>[frame.arrived,frame.leave,...point(frame.node).map(value=>value/4),frame.stop?.action||'行走'])}}
 }
 return {units:'西北角为原点，东为 x 正，南为 z 正；米、秒、度',source:'规则仿真，不是现场行为记录',reachRadius,halfAngle,deskHeight,A:reduce(first),B:reduce(second)}
}
export {poseAt,point,start,slots,defaults,example,cohort,simulate}
