const finite=value=>Number.isFinite(value)
const range=(value,min,max)=>finite(value)&&value>=min&&value<=max
export function validateLight(light,site={width:50,depth:50}){
 if(!range(light.targetEast,0,site.width)||!range(light.targetSouth,0,site.depth)||!range(light.beam,1,180)||!range(light.intensity,0,100))throw Error('灯具目标点、光束范围和强度无效。')
 return light
}
export function coverageAt(light,point){
 const dx=point[0]-light.east,dz=point[1]-light.south,distance=Math.hypot(dx,dz)
 if(distance===0)return {covered:true,distance,angle:0}
 const tx=light.targetEast-light.east,tz=light.targetSouth-light.south,targetLength=Math.hypot(tx,tz)||1
 const cosine=(dx*tx+dz*tz)/(distance*targetLength)
 const angle=Math.acos(Math.max(-1,Math.min(1,cosine)))*180/Math.PI
 return {covered:angle<=light.beam/2,distance,angle}
}
export function spotLightParameters(light,site={width:50,depth:50}){
 validateLight(light,site)
 return {angle:Math.min(Math.PI*.48,Math.max(.08,light.beam*Math.PI/180)),intensity:light.intensity/10,distance:Math.max(2,Math.max(site.width,site.depth)),penumbra:.42,decay:1.35}
}
export function lightSchedule(light,time){
 const stops=light.presentation?.stops?.length?light.presentation.stops:[{angle:0,seconds:1}]
 const total=stops.reduce((sum,stop)=>sum+stop.seconds,0),phase=((time%total)+total)%total
 let elapsed=0
 for(const stop of stops){
  if(phase<elapsed+stop.seconds)return {angle:stop.angle,progress:(phase-elapsed)/stop.seconds,beam:light.beam,intensity:light.intensity,color:light.color||'#fff1d6'}
  elapsed+=stop.seconds
 }
 return {...stops.at(-1),progress:1,beam:light.beam,intensity:light.intensity,color:light.color||'#fff1d6'}
}
