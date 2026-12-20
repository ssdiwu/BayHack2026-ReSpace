const finite=value=>Number.isFinite(value)
const range=(value,min,max)=>finite(value)&&value>=min&&value<=max
const positive=value=>finite(value)&&value>0
export const presentationModes={
 fixed:'固定展示',
 turn:'单向旋转',
 pingpong:'往复停转',
 lift:'升降展示',
 light:'灯光联动'
}

export function validatePresentation(strategy={mode:'fixed'}){
 const mode=strategy.mode||'fixed'
 if(!Object.hasOwn(presentationModes,mode))throw Error('展示方式无效。')
 if(mode==='fixed')return {mode}
 if(mode==='turn'){
  if(![-1,1].includes(strategy.direction)||!range(strategy.initial,0,359)||!range(strategy.period,1,3600))throw Error('单向旋转需要方向、起始角度和周期。')
  return {mode,direction:strategy.direction,initial:strategy.initial,period:strategy.period}
 }
 if(mode==='pingpong'){
  if(!range(strategy.center,0,359)||!range(strategy.maxAngle,.1,180)||!range(strategy.period,1,3600)||!range(strategy.pause,0,3600))throw Error('往复停转需要中心角、摆幅、周期和停驻时长。')
    return {mode,center:strategy.center,maxAngle:strategy.maxAngle,period:strategy.period,pause:strategy.pause,...(strategy.threshold===undefined?{}:{threshold:requireThreshold(strategy.threshold)})}
 }
 if(mode==='lift'){
  if(!range(strategy.low,.05,10)||!range(strategy.high,.05,10)||strategy.high<=strategy.low||!range(strategy.rise,.1,3600)||!range(strategy.dwell,0,3600)||!range(strategy.fall,.1,3600)||!range(strategy.wait,0,3600))throw Error('升降展示需要有效的低位、高位、升降时长和停留时长。')
    return {mode,low:strategy.low,high:strategy.high,rise:strategy.rise,dwell:strategy.dwell,fall:strategy.fall,wait:strategy.wait,...(strategy.threshold===undefined?{}:{threshold:requireThreshold(strategy.threshold)})}
 }
 if(!Array.isArray(strategy.stops)||strategy.stops.length<1||strategy.stops.length>12||strategy.stops.some(stop=>!range(stop.angle,0,359)||!positive(stop.seconds))||!range(strategy.beam,1,180)||!range(strategy.intensity,0,100))throw Error('灯光联动需要至少一个停驻点、光束范围和强度。')
 return {mode,stops:strategy.stops.map(stop=>({angle:stop.angle,seconds:stop.seconds})),beam:strategy.beam,intensity:strategy.intensity,color:strategy.color||'#fff1d6'}
}

function requireThreshold(value){
 if(!range(value,0.1,3600))throw Error('连续可视阈值必须在 0.1 至 3600 秒之间。')
 return value
}

const mod=(value,base)=>((value%base)+base)%base
export function angleAt(strategy,time){
 const item=validatePresentation(strategy)
 if(time<0)throw Error('时间不能为负。')
 if(item.mode==='fixed'||item.mode==='lift'||item.mode==='light')return item.mode==='light'?item.stops[0].angle:0
 if(item.mode==='turn')return mod(item.initial+item.direction*360*time/item.period,360)
 const travel=item.period/2,cycle=item.period+item.pause*2,phase=mod(time,cycle)
 if(phase<item.pause)return item.center-item.maxAngle
 if(phase<item.pause+travel)return item.center-item.maxAngle+2*item.maxAngle*(phase-item.pause)/travel
 if(phase<item.pause*2+travel)return item.center+item.maxAngle
 return item.center+item.maxAngle-2*item.maxAngle*(phase-item.pause*2-travel)/travel
}

export function heightAt(strategy,time){
 const item=validatePresentation(strategy)
 if(time<0)throw Error('时间不能为负。')
 if(item.mode!=='lift')return item.height??null
 const cycle=item.rise+item.dwell+item.fall+item.wait,phase=mod(time,cycle)
 if(phase<item.rise)return item.low+(item.high-item.low)*phase/item.rise
 if(phase<item.rise+item.dwell)return item.high
 if(phase<item.rise+item.dwell+item.fall)return item.high-(item.high-item.low)*(phase-item.rise-item.dwell)/item.fall
 return item.low
}

export function lightAt(strategy,time){
 const item=validatePresentation(strategy)
 if(item.mode!=='light')return null
 const total=item.stops.reduce((sum,stop)=>sum+stop.seconds,0),phase=mod(time,total)
 let elapsed=0
 for(const stop of item.stops){
  if(phase<elapsed+stop.seconds)return {...stop,beam:item.beam,intensity:item.intensity,color:item.color,progress:(phase-elapsed)/stop.seconds}
  elapsed+=stop.seconds
 }
 return {...item.stops.at(-1),beam:item.beam,intensity:item.intensity,color:item.color,progress:1}
}

export function continuousIntervals(samples,predicate,threshold){
 if(!Array.isArray(samples)||samples.length<2||!positive(threshold))throw Error('连续时间采样和阈值无效。')
 const intervals=[]
 let start=null
 for(let index=0;index<samples.length;index++){
  const sample=samples[index],active=!!predicate(sample,index)
  if(active&&start===null)start=sample.time
  const last=index===samples.length-1
  if(start!==null&&(!active||last)){
   const end=active&&last?sample.time:samples[index-1].time
   if(end-start>=threshold)intervals.push([start,end])
   start=null
  }
 }
 return intervals
}

export function strategySignature(strategy){
 return JSON.stringify(validatePresentation(strategy))
}
