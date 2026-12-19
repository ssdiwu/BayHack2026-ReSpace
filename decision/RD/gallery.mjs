import {cohort,routesFor,defaults,intercepted,cols,rows,validate} from './engine.mjs'

export const galleryItems=[
 {type:'pot',name:'听泉执壶',craft:'青瓷 · 冰裂纹',width:.46,depth:.30,height:.42,color:'#7ca795',accent:'#d8c07e'},
 {type:'cup',name:'陶月杯',craft:'白陶 · 柴烧',width:.30,depth:.30,height:.27,color:'#c7b091',accent:'#806349'},
 {type:'burner',name:'云岫炉',craft:'铜胎 · 点金',width:.38,depth:.38,height:.24,color:'#65736a',accent:'#d5a85f'},
 {type:'caddy',name:'朱漆茶罐',craft:'木胎 · 大漆',width:.31,depth:.31,height:.32,color:'#8f4936',accent:'#d3a26c'}
]
export const galleryHeights=[.62,.84,1.06]
export const gallerySizes=[[.9,.7],[1.1,.8],[.75,.6]]
export const gallerySlots=[[2.5,2],[6,2],[9.5,2],[2.5,5.25],[6,5.25],[9.5,5.25]]
export const gallerySlotNames=['西北','北中','东北','西南','南中','东南']
export const galleryGoals=['主展品可视最多','提高最弱款可视量','至少两件可视最多']
export const galleryFixtures=[
 [8,1,3,2,.88], [47,12,2,3,.88], [33,31,3,2,.88], [1,24,2,3,.88],
 [24,26,10,1,1.25]
]
export const galleryEye=[1.48,1.55,1.68,1.80]
export const galleryReach=2.8,galleryAngle=70
export function idleExhibit(index){
 return {item:index,slot:[4,0,2][index],turn:0,height:index===0?.62:.84,size:index===1?2:0,locked:false}
}
export function initialGallery(){
 return {wall:-1,inflow:[40,20,15,25],exhibits:[idleExhibit(0),idleExhibit(1),idleExhibit(2)],
  eyeHeight:1.55,goal:0,primary:0,minimum:0,cap:0,heightOnly:true}
}
export function validateGallery(setup){
 if(!setup||![-1,0,1,2,3].includes(setup.wall)||![0,1,2].includes(setup.goal)||![0,1,2].includes(setup.primary)||!galleryEye.includes(setup.eyeHeight)||typeof setup.heightOnly!=='boolean')throw Error('请检查项目条件。')
 if(!Array.isArray(setup.inflow)||setup.inflow.length!==4||!setup.inflow.every(value=>Number.isInteger(value)&&value>=0&&value<=10000)||!setup.inflow.some((value,index)=>index!==setup.wall&&value>0))throw Error('开放来向不能全为零。')
 if(!Array.isArray(setup.exhibits)||setup.exhibits.length!==3)throw Error('请保留三件展品。')
 if(!Number.isInteger(setup.minimum)||setup.minimum<0||setup.minimum>1000||!Number.isInteger(setup.cap)||setup.cap<0||setup.cap>1000)throw Error('保底和损失上限应为 0 到 1,000 次。')
 for(const item of setup.exhibits){
  if(!item||![0,1,2,3].includes(item.item)||![0,1,2].includes(item.size)||![0,1,2,3,4,5].includes(item.slot)||![0,90,180,270].includes(item.turn)||!galleryHeights.includes(item.height)||typeof item.locked!=='boolean')throw Error('展品设置范围有误。')
 }
 if(new Set(setup.exhibits.map(item=>item.item)).size!==3)throw Error('请为三台选择不同展品。')
 validate(envOf(setup))
}
export function envOf(setup,exhibits=setup.exhibits){
 const stationSize=exhibits.map(item=>item.turn%180?gallerySizes[item.size].slice().reverse():gallerySizes[item.size])
 return {...defaults,wall:setup.wall,inflow:[...setup.inflow],angles:[0,0,0],parallel:false,
  placement:exhibits.map(item=>({east:gallerySlots[item.slot][0],south:gallerySlots[item.slot][1],turn:item.turn,locked:item.locked})),
  stationSize,fixtures:galleryFixtures.map(item=>item.slice(0,4))}
}
function routeCache(env,batch,animate=false){
 const routeGuest=routesFor([0,1,2],env,batch)
 let endTime=0
 const trips=batch.trips.map(trip=>{
  const {route}=routeGuest(trip)
  endTime=Math.max(endTime,trip.arrival+(route.meters??0)/trip.speed)
  if(typeof route==='string')return {...trip,error:route,path:[],seconds:0}
  if(!animate)return {id:trip.id,from:trip.from,to:trip.to,path:route.path}
  let distance=0
  const timeline=route.path.map((node,index)=>{
   if(index){
    const jump=Math.abs(node-route.path[index-1])
    distance+=(jump===1||jump===cols?1:Math.SQRT2)/4
   }
   const time=distance/trip.speed
   return {node,arrived:time,leave:time,meters:distance}
  })
  return {...trip,path:route.path,seconds:distance/trip.speed,timeline}
 })
 return {trips,endTime}
}
export function visibleMap(setup,exhibits=setup.exhibits){
 const {stationSize}=envOf(setup,exhibits)
 const fixed=galleryFixtures.map(([cx,cz,width,depth,height])=>[cx/4,height/2,cz/4,width/4,height,depth/4])
 const solids=[]
 const targets=exhibits.map((display,index)=>{
  const [east,south]=gallerySlots[display.slot],item=galleryItems[display.item],angle=display.turn*Math.PI/180
  const [width,depth]=stationSize[index],center=display.height+item.height/2
  solids.push([east,display.height/2,south,width,display.height,depth])
  solids.push([east,center,south,display.turn%180?item.depth:item.width,item.height,display.turn%180?item.width:item.depth])
  return [east,center,south,Math.sin(angle),Math.cos(angle)]
 })
 const maps=[]
 for(let item=0;item<3;item++){
  const target=targets[item],map=new Uint8Array(rows*cols),nearMap=new Uint8Array(rows*cols)
  for(let row=1;row<rows-1;row++)for(let col=1;col<cols-1;col++){
   const east=col/4,south=row/4,horizontal=east-target[0],vertical=south-target[2],range=Math.hypot(horizontal,vertical)
   if(range>galleryReach||!range)continue
   nearMap[row*cols+col]=1
   const cosine=(horizontal*target[3]+vertical*target[4])/range
   if(cosine<Math.cos(galleryAngle*Math.PI/180))continue
   const node=row*cols+col,camera=[east,setup.eyeHeight,south]
   if(fixed.some(box=>intercepted(camera,target,box)))continue
   if(solids.some((box,index)=>Math.floor(index/2)!==item&&intercepted(camera,target,box)))continue
   map[node]=1
  }
  maps.push({map,nearMap})
 }
 return maps
}
function measure(setup,routes,exhibits){
 const maps=visibleMap(setup,exhibits)
 const visible=[0,0,0],near=[0,0,0],seen=Array.from({length:3},()=>new Uint8Array(1000))
 const bySide=Array.from({length:4},()=>({incoming:0,outgoing:0,visible:[0,0,0]}))
 let two=0,fail=0
 for(const trip of routes.trips){
  bySide[trip.from].incoming++
  if(trip.error){fail++;continue}
  bySide[trip.to].outgoing++
  const hits=[false,false,false],close=[false,false,false]
  for(const node of trip.path)for(let index=0;index<3;index++){
   if(maps[index].map[node])hits[index]=true
   if(maps[index].nearMap[node])close[index]=true
  }
  let count=0
  for(let index=0;index<3;index++){
   if(hits[index]){visible[index]++;bySide[trip.from].visible[index]++;seen[index][trip.id-1]=1;count++}
   if(close[index])near[index]++
  }
  if(count>=2)two++
 }
 return {visible,near,two,seen,fail,count:routes.trips.length,bySide,endTime:routes.endTime}
}
function scoreOf(metrics,setup){return setup.goal===0?metrics.visible[setup.primary]:setup.goal===1?Math.min(...metrics.visible):metrics.two}
function labelChange(item,previous){
 const parts=[]
 if(item.slot!==previous.slot)parts.push('移至'+gallerySlotNames[item.slot]+'展示点')
 if(item.turn!==previous.turn)parts.push('朝向'+['南','东','北','西'][item.turn/90])
 if(item.height!==previous.height)parts.push((item.height===.62?'低台 ':item.height===.84?'标准台 ':'高台 ')+item.height.toFixed(2)+' m')
 return parts.join('，')
}
export function runGallery(setup){
 validateGallery(setup)
 const {primary}=setup,batch=cohort(envOf(setup))
 const routeMemo=new Map()
 const getRoutes=exhibits=>{
  const env=envOf(setup,exhibits),key=JSON.stringify([env.placement.map(({east,south,turn})=>[east,south,turn]),env.stationSize])
  if(!routeMemo.has(key))routeMemo.set(key,routeCache(env,batch))
  return routeMemo.get(key)
 }
 const baseRoutes=getRoutes(setup.exhibits),baseline=measure(setup,baseRoutes,setup.exhibits)
 const candidates=[]
 const baseIssues=[]
 if(baseline.visible[primary]<setup.minimum)baseIssues.push(`主角可视 ${baseline.visible[primary]} 次，低于保底 ${setup.minimum} 次`)
 if(baseline.fail)baseIssues.push(`有 ${baseline.fail} 次未能走通`)
 candidates.push({setup,metrics:baseline,issues:baseIssues,eligible:!baseIssues.length,changed:'保留原案',isBase:true})
 const current=setup.exhibits[primary]
 if(!current.locked){
  const occupied=new Set(setup.exhibits.filter((_,index)=>index!==primary).map(item=>item.slot))
  for(let slot=0;slot<6;slot++){
   if(occupied.has(slot))continue
   for(const turn of [0,90,180,270]){
    if(setup.heightOnly&&(slot!==current.slot||turn!==current.turn))continue
    for(const height of galleryHeights){
     if(slot===current.slot&&turn===current.turn&&height===current.height)continue
     const exhibits=setup.exhibits.map((item,index)=>index===primary?{...item,slot,turn,height}:item)
     validateGallery({...setup,exhibits})
     const routes=getRoutes(exhibits),metrics=measure(setup,routes,exhibits)
     const issues=[]
     if(metrics.visible[primary]<setup.minimum)issues.push(`主角可视 ${metrics.visible[primary]} 次，低于保底 ${setup.minimum} 次`)
     if(metrics.fail)issues.push(`有 ${metrics.fail} 次未能走通`)
     setup.exhibits.forEach((_,index)=>{
      if(index!==primary&&baseline.visible[index]-metrics.visible[index]>setup.cap)issues.push(`${galleryItems[setup.exhibits[index].item].name} 可视损失超过 ${setup.cap} 次`)
     })
     const changes=['slot','turn','height'].filter(key=>current[key]!==exhibits[primary][key]).length
     candidates.push({setup:{...setup,exhibits},metrics,issues,eligible:!issues.length,changed:labelChange(exhibits[primary],current),changes,isBase:false})
    }
   }
  }
 }
 return rankGallery({candidates},setup.goal)
}
export function rankGallery(result,goal){
 if(![0,1,2].includes(goal))throw Error('请选择已有的展示目标。')
 const candidates=result.candidates.map(row=>{
  const setup={...row.setup,goal}
  return {...row,setup,score:scoreOf(row.metrics,setup)}
 })
 const {metrics:baseline,setup:{primary}}=candidates[0]
 const eligible=candidates.filter(item=>item.eligible)
 const best=eligible.sort((left,right)=>right.score-left.score||(left.changes??0)-(right.changes??0))[0]??null
 return {baseline,candidates,bestIndex:candidates.indexOf(best),best,count:candidates.length,eligibleCount:eligible.length,goal,goalLabel:galleryGoals[goal],primary}
}
export function galleryTrips(setup){
 validateGallery(setup)
 const env=envOf(setup)
 return routeCache(env,cohort(env),true)
}
export function witness(before,after){
 const primary=before.setup.primary
 const field=visibleMap(after.setup)[primary].map
 const trips=galleryTrips(after.setup).trips
 for(const [index,trip] of trips.entries()){
  if(before.metrics.seen[primary][index]||!after.metrics.seen[primary][index])continue
  const step=trip.timeline.find(step=>field[step.node])
  if(step)return {visitor:index,stamp:trip.arrival+step.arrived,node:step.node}
 }
 return null
}
