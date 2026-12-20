import {intercepted} from './engine.mjs'
import {facing} from './placement.mjs'
import {angleAt,continuousIntervals,heightAt,lightAt,presentationModes,validatePresentation} from './presentation.mjs'
import {validateLight} from './lighting.mjs'

export const library=[
 ['product','自定义展品',.65,.45,.7],
 ['table','展台 / 展桌',1.5,.85,.8],
 ['barrier','隔板 / 障碍物',1.8,.15,1.65],
 ['tile-wall','岩板展示墙',7.4,.25,2.8],
 ['tile-island','岩板中岛展陈',2.8,1.6,.95],
 ['selection-desk','选材台',1.6,.7,1.05],
 ['meeting-table','洽谈桌',1.8,.9,.75],
 ['tile-slab','岩板样板',.82,.12,1.82],
 ['monitor','RD280U',.61,.25,.59],
 ['pot','青瓷执壶',.46,.30,.42],
 ['cup','陶杯',.30,.30,.27],
 ['burner','香炉',.38,.38,.24],
 ['caddy','漆罐',.31,.31,.32],
 ['cabinet','自定义展柜',1.2,.6,1.1],
 ['light','轨道灯',.18,.18,2.4]
]
export const strategies={fixed:'固定',turn:'单向旋转 / 四向对照',level:'比较台高',pingpong:presentationModes.pingpong,lift:presentationModes.lift,light:presentationModes.light}
export const supportKinds=new Set(['table','tile-wall','tile-island','selection-desk','meeting-table'])
export const fixtureKinds=new Set(['barrier','light',...supportKinds])
export const faces=['正面','右面','背面','左面']
export const goals=['主品可视最多','提高最弱款可视量','至少两件可视最多']
export const isProduct=item=>!fixtureKinds.has(item.kind)
export const blankSite=()=>({name:'',width:10,depth:7,shape:'rectangle',notch:{east:6,south:3},edges:Array.from({length:4},()=>({open:true,weight:1})),items:[],main:'',protect:'',goal:0,minimum:0,loss:0,eye:1.55,reach:3,angle:65,visibilityMetric:'instant',visibilityThreshold:2})
export const rounded=value=>Math.round(value*1e6)/1e6
export const itemBy=(site,id)=>site.items.find(item=>item.id===id)
export const productsOf=site=>site.items.filter(isProduct)
export const effectiveFace=item=>(item.turn+item.face)%360
const dynamicModes=new Set(['turn','pingpong','lift','light'])
export function presentationMissing(item){
 return dynamicModes.has(item.mode)&&(!item.presentation||item.presentation.mode!==item.mode)
}
export function normalizePresentation(item){
 const p=item.presentation||{}
 if(item.mode==='turn')return {mode:'turn',direction:Number(p.direction??1),initial:Number(p.initial??item.turn),period:Number(p.period??30)}
 if(item.mode==='pingpong')return {mode:'pingpong',center:Number(p.center??item.turn),maxAngle:Number(p.maxAngle??45),period:Number(p.period??30),pause:Number(p.pause??2),...(p.threshold===undefined?{}:{threshold:Number(p.threshold)})}
 if(item.mode==='lift')return {mode:'lift',low:Number(p.low??Math.max(.05,Math.min(item.alt??item.height*.7,item.height*.9))),high:Number(p.high??item.height),rise:Number(p.rise??4),dwell:Number(p.dwell??3),fall:Number(p.fall??2),wait:Number(p.wait??1),...(p.threshold===undefined?{}:{threshold:Number(p.threshold)})}
 if(item.mode==='light')return {mode:'light',stops:Array.isArray(p.stops)&&p.stops.length?p.stops.map(stop=>({angle:Number(stop.angle),seconds:Number(stop.seconds)})):[{angle:Number(item.turn),seconds:3}],beam:Number(item.beam??p.beam??35),intensity:Number(item.intensity??p.intensity??70),color:item.color??p.color??'#fff1d6'}
 return {mode:'fixed'}
}
export function presentationOf(item){
 if(item.presentation&&item.presentation.mode===item.mode)return validatePresentation(normalizePresentation(item))
 // 老项目可能只有 mode，没有保存过动态参数。保持原有固定展示结果，
 // 由编辑器的补录提示要求用户先保存完整策略，避免运行时静默猜测。
 if(item.mode==='pingpong')return validatePresentation({mode:'pingpong',center:item.turn,maxAngle:45,period:30,pause:2})
 if(item.mode==='lift'){
  const high=item.height,low=Math.min(item.alt??high*.7,high*.9)
  return validatePresentation({mode:'lift',low:Math.max(.05,low),high,rise:4,dwell:3,fall:2,wait:1})
 }
 if(item.mode==='light')return validatePresentation(normalizePresentation(item))
 return validatePresentation({mode:'fixed'})
}
export const surface= (site,item)=>itemBy(site,item.parent)?.height??0
export function footprint(site,item){
 const angle=(Number(item.turn)||0)*Math.PI/180,cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle)),width=item.width*cos+item.depth*sin,depth=item.width*sin+item.depth*cos
 const left=rounded(item.east-width/2),right=rounded(item.east+width/2)
 const top=rounded(item.south-depth/2),bottom=rounded(item.south+depth/2)
 return {width,depth,left,right,top,bottom,margins:[top,rounded(site.width-right),rounded(site.depth-bottom),left]}
}
export function selectionData(site,id){
 const item=itemBy(site,id)
 if(!item)return null
 return {item,area:footprint(site,item),parent:itemBy(site,item.parent),strategy:strategies[item.mode]||item.mode}
}
export function pointInSite(site,east,south){
 if(!inside(east,0,site.width)||!inside(south,0,site.depth))return false
 const shape=site.shape||'rectangle',notch=site.notch
 if(shape==='L')return Boolean(notch&&!(east>notch.east&&south<notch.south))
 if(shape==='U')return Boolean(notch&&(east<=notch.east||east>=site.width-notch.east||south>=notch.south))
 return true
}
export function areaInSite(site,area){
 if(![[area.left,area.top],[area.right,area.top],[area.left,area.bottom],[area.right,area.bottom]].every(([east,south])=>pointInSite(site,east,south)))return false
 const notch=site.notch,forbidden=site.shape==='L'&&notch?[{left:notch.east,right:site.width,top:0,bottom:notch.south}]:site.shape==='U'&&notch?[{left:notch.east,right:site.width-notch.east,top:0,bottom:notch.south}]:[]
 return !forbidden.some(zone=>area.left<zone.right&&area.right>zone.left&&area.top<zone.bottom&&area.bottom>zone.top)
}
export function visibilityMetrics(samples,predicate,threshold){
 if(!Array.isArray(samples)||!samples.length)return {instant:false,continuous:false,intervals:[]}
 const instant=samples.some(predicate),intervals=samples.length<2?[]:continuousIntervals(samples,predicate,threshold)
 return {instant,continuous:intervals.length>0,intervals}
}
const inside=(value,min,max)=>Number.isFinite(value)&&value>=min&&value<=max
const integer=(value,max)=>Number.isInteger(value)&&inside(value,0,max)
const named=text=>typeof text==='string'&&text.trim()&&text.length<=48&&!/[\u0000-\u001f\u007f]/.test(text)
export function validateSite(site,ready=false){
 if(!site||!named(site.name)||![site.width,site.depth].every(value=>inside(value,2,50)))throw Error('填写项目名称，长宽各为 2 至 50 米。')
 const shape=site.shape||'rectangle'
 if(!['rectangle','L','U'].includes(shape))throw Error('异形场地的形状无效。')
 if(shape==='L'&&(!site.notch||!inside(site.notch.east,2,site.width-.01)||!inside(site.notch.south,.5,site.depth-2)))throw Error('异形场地的缺口参数无效。')
 if(shape==='U'&&(!site.notch||!inside(site.notch.east,.5,site.width/3)||!inside(site.notch.south,.5,site.depth-1)))throw Error('U 形场地的臂宽或开口深度无效。')
 if(!Array.isArray(site.edges)||site.edges.length!==4||site.edges.some(edge=>!edge||typeof edge.open!=='boolean'||!integer(edge.weight,10000)))throw Error('逐边填写 0 到 10000 的整数权重。')
 if(!site.edges.some(edge=>edge.open&&edge.weight>0))throw Error('至少开放一边并给它正的来向权重。')
 if(!Array.isArray(site.items)||new Set(site.items.map(item=>item.id)).size!==site.items.length)throw Error('物料编号重复或清单损坏。')
 const occupied=[]
 for(const item of site.items){
  if(typeof item.id!=='string'||!/^[a-zA-Z0-9-]{1,64}$/.test(item.id)||!named(item.name)||!library.some(([key])=>key===item.kind))throw Error('请检查物料名称、编号和类别。')
  if(typeof item.locked!=='boolean'||typeof item.parent!=='string'||![item.turn,item.face].every(value=>[0,90,180,270].includes(value))||!Object.hasOwn(strategies,item.mode)||typeof item.mode!=='string')throw Error('物料朝向或展示方式无效。')
  if(![item.east,item.south].every(Number.isFinite)||![item.width,item.depth].every(value=>inside(value,.01,50))||!inside(item.height,.01,12))throw Error('位置必须有效，宽深为 0.01 至 50 米，高度为 0.01 至 12 米。')
  if(!isProduct(item)&&(item.parent||(!['fixed','light'].includes(item.mode))))throw Error('展具只能落地固定，灯具可用联动参数，展品可选换向、台高或动态展示。')
  if(item.presentation){
   const presentation=validatePresentation(item.mode==='light'?{...item.presentation,beam:item.beam??item.presentation.beam,intensity:item.intensity??item.presentation.intensity}:item.presentation)
   if(item.mode!==presentation.mode&&!(item.mode==='turn'&&presentation.mode==='turn')&&!(item.mode==='level'&&presentation.mode==='lift'))throw Error('物料展示方式与时间策略不一致。')
  }
  if(item.kind==='light')validateLight(item,site)
  const area=footprint(site,item)
  if(area.margins.some(value=>value<0)||!areaInSite(site,area))throw Error(`${item.name} 超出场地，请调整中心或尺寸。`)
  if(item.parent){
   const table=itemBy(site,item.parent)
   if(!supportKinds.has(table?.kind))throw Error('承载展台不存在。请先选择展台或落地。')
   const base=footprint(site,table)
   if(area.left<base.left||area.right>base.right||area.top<base.top||area.bottom>base.bottom)throw Error(`${item.name} 超出 ${table.name} 台面，请调整位置、尺寸或朝向。`)
  }
  if(item.mode==='level'){
   if(!item.parent)throw Error('比较台高须先将展品放上展台。')
   if(!inside(item.alt,.05,4)||item.alt===itemBy(site,item.parent).height)throw Error('备选台高为 0.05 至 4 米，且应与原台高不同。')
  }
  const hit=occupied.find(other=>other.parent===item.parent&&area.left<other.right&&area.right>other.left&&area.top<other.bottom&&area.bottom>other.top)
  if(hit)throw Error(`${item.name} 与 ${hit.name} 重叠，请改位置或选择承载展台。`)
  occupied.push({...area,parent:item.parent,name:item.name})
 }
 if(!integer(site.goal,2)||!integer(site.loss,1000)||!integer(site.minimum,1000)||!inside(site.eye,.5,2.5)||!inside(site.reach,.5,30)||!inside(site.angle,5,90)||!['instant','continuous'].includes(site.visibilityMetric??'instant')||!inside(site.visibilityThreshold??2,.1,3600))throw Error('请检查目标、底线、眼高、观察距离、可视口径和连续阈值。')
 const products=productsOf(site)
 if(site.main&&!products.some(item=>item.id===site.main)||site.protect&&site.protect!=='none'&&!products.some(item=>item.id===site.protect&&item.id!==site.main))throw Error('请重新选择有效的主品和保护对象。')
 if(ready&&(!site.main||!site.protect))throw Error('请明确选择主品及保护对象，可选不保护。')
 return site
}
export function revise(site,id,change){
 const item=itemBy(site,id)
 if(!item)throw Error('没有找到该物料。')
 const children=site.items.filter(other=>other.parent===id)
 if(item.locked&&(!change||Object.keys(change).some(key=>key!=='locked'&&change[key]!==item[key])))throw Error(`${item.name} 已锁定，请先解锁。`)
 if(!change){
  if(children.length)throw Error('还有展品放在此台上，请先移开或删除关联展品。')
  const next={...site,items:site.items.filter(other=>other.id!==id)}
  if(site.main===id){next.main='';next.protect=''}
  if(site.protect===id)next.protect=''
  return validateSite(next)
 }
 const updated={...item,...change,id,kind:item.kind}
 const rotation=(updated.turn-item.turn)*Math.PI/180
 const items=site.items.map(other=>{
  if(other.id===id)return updated
  if(other.parent!==id)return other
  if(other.locked&&['east','south','turn','height'].some(key=>updated[key]!==item[key]))throw Error(`${other.name} 已锁定，不能随台移动、转向或调高。`)
  const dx=other.east-item.east,dz=other.south-item.south
  return {...other,east:rounded(updated.east+dx*Math.cos(rotation)+dz*Math.sin(rotation)),south:rounded(updated.south+dz*Math.cos(rotation)-dx*Math.sin(rotation)),turn:(other.turn+updated.turn-item.turn+360)%360}
 })
 return validateSite({...site,items})
}
export function applyProjectDraft(original,proposed){
 const next=new Map(proposed.items.map(item=>[item.id,item]))
 const comparable=item=>{const {locked,presentation,...rest}=item;return {...rest,presentation:presentation?normalizePresentation(item):null}}
 const sameItem=(left,right)=>JSON.stringify(comparable(left))===JSON.stringify(comparable(right))
 for(const item of original.items){
  if(!next.has(item.id)&&original.items.some(other=>other.parent===item.id&&next.has(other.id)))throw Error(`还有展品放在 ${item.name} 上，请先移开或删除关联展品。`)
  const candidate=next.get(item.id)
  if(!candidate)continue
  if(item.locked&&!sameItem(item,candidate))throw Error(`${item.name} 已锁定，不能修改尺寸、位置、朝向或展示方式。`)
 }
 for(const parent of original.items.filter(item=>item.kind==='table')){
  const updated=next.get(parent.id)
  if(!updated)continue
  const changed=['east','south','turn','height'].some(key=>updated[key]!==parent[key])
  if(!changed)continue
  const angle=(updated.turn-parent.turn)*Math.PI/180
  for(const child of original.items.filter(item=>item.parent===parent.id)){
   const proposedChild=next.get(child.id)
   if(!proposedChild||proposedChild.parent!==parent.id)continue
   if(child.locked)throw Error(`${child.name} 已锁定，不能随展具移动、转向或调高。`)
   const movedExplicitly=['east','south','turn'].some(key=>proposedChild[key]!==child[key])
   if(movedExplicitly)continue
   const dx=child.east-parent.east,dz=child.south-parent.south
   Object.assign(proposedChild,{east:rounded(updated.east+dx*Math.cos(angle)+dz*Math.sin(angle)),south:rounded(updated.south+dz*Math.cos(angle)-dx*Math.sin(angle)),turn:(child.turn+updated.turn-parent.turn+360)%360})
  }
 }
 return validateSite(proposed)
}

function gridOf(site){
 const pitch=Math.max(.25,Math.max(site.width,site.depth)/80)
 const cols=Math.ceil(site.width/pitch),rows=Math.ceil(site.depth/pitch)
 const positions=Array.from({length:cols*rows},(_,index)=>[(index%cols+.5)*site.width/cols,(Math.floor(index/cols)+.5)*site.depth/rows])
 const edges=[0,1,2,3].map(side=>Array.from({length:side%2?rows:cols},(_,along)=>[along,along*cols+cols-1,(rows-1)*cols+along,along*cols][side]).filter(node=>pointInSite(site,...positions[node])))
 return {cols,rows,positions,edges}
}
function demand(site,grid){
 let seed=507
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const pick=items=>items[Math.floor(random()*items.length)]
 const open=site.edges.map((edge,index)=>edge.open&&grid.edges[index].length?index:-1).filter(side=>side>=0)
 const weights=site.edges.map((edge,index)=>edge.open&&grid.edges[index].length?edge.weight:0),sum=weights.reduce((left,right)=>left+right)
 return Array.from({length:1000},(_,index)=>{
  if(!sum)return {id:index+1,from:-1,to:-1,source:null,dest:null,invalid:'no-valid-entry'}
  let ticket=random()*sum
  const from=weights.findIndex(weight=>(ticket-=weight)<0),to=pick(open),source=pick(grid.edges[from]),alternatives=grid.edges[to].filter(node=>node!==source),dest=pick(alternatives.length?alternatives:grid.edges[to])
  if(!Number.isInteger(source)||!Number.isInteger(dest))return {id:index+1,from,to,source:null,dest:null,invalid:'no-valid-endpoint'}
  return {id:index+1,from,to,source,dest,invalid:null}
 })
}
function routeField(site,grid,batch){
 const {cols,rows,positions}=grid
 const solids=site.items.filter(item=>!item.parent).map(item=>footprint(site,item))
 const blocked=positions.map(([east,south])=>!pointInSite(site,east,south)||solids.some(area=>east>area.left-.25&&east<area.right+.25&&south>area.top-.25&&south<area.bottom+.25))
 const graph=positions.map((_,node)=>{
  if(blocked[node])return []
  const column=node%cols,row=Math.floor(node/cols),neighbors=[]
  if(column>0)neighbors.push(node-1)
  if(column<cols-1)neighbors.push(node+1)
  if(row>0)neighbors.push(node-cols)
  if(row<rows-1)neighbors.push(node+cols)
  return neighbors.filter(next=>!blocked[next])
 })
 const trees=new Map(),queue=new Int32Array(positions.length)
 function tree(dest){
  if(trees.has(dest))return trees.get(dest)
  const parent=new Int32Array(positions.length).fill(-1)
  parent[dest]=dest;queue[0]=dest
  let length=1
  for(let index=0;index<length;index++){
   const node=queue[index]
   for(const neighbor of graph[node])if(parent[neighbor]<0){queue[length++]=neighbor;parent[neighbor]=node}
  }
  trees.set(dest,parent)
  return parent
 }
 const routes=batch.map(({source,dest,invalid})=>{
  if(invalid||!Number.isInteger(source)||!Number.isInteger(dest)||blocked[source]||blocked[dest])return []
  const parent=tree(dest)
  if(parent[source]<0)return []
  const path=[source]
  while(path.at(-1)!==dest)path.push(parent[path.at(-1)])
  return path
 })
 return routes
}
export function aim(site,item){
 const angle=effectiveFace(item)*Math.PI/180
 const normal=[Math.sin(angle),Math.cos(angle)],length=Math.hypot(...normal)
 normal[0]/=length;normal[1]/=length
 const distance=(item.face%180?item.width:item.depth)/2
 return {point:[item.east+normal[0]*distance,surface(site,item)+item.height/2,item.south+normal[1]*distance],normal}
}
function observer(site,product){
 const {point,normal}=aim(site,product),cosine=Math.cos(site.angle*Math.PI/180)
 const obstacles=site.items.filter(item=>item.id!==product.id).map(item=>{
  const area=footprint(site,item)
  return {item,box:[item.east,surface(site,item)+item.height/2,item.south,area.width,item.height,area.depth]}
 })
 return ([east,south])=>{
  const dx=east-point[0],dz=south-point[2],range=Math.hypot(dx,dz)
  if(!range||range>site.reach)return '超出观察距离'
  if(dx*normal[0]+dz*normal[1]<range*cosine-1e-9)return '在重点面角度外'
  const hit=obstacles.find(({box})=>intercepted([east,site.eye,south],point,box))
  return hit?`被${hit.item.name}遮挡`:'可视'
 }
}
function dynamicSite(site,product,time){
 const strategy=presentationOf(product)
 if(strategy.mode==='fixed'||strategy.mode==='light')return site
 if(strategy.mode==='turn'){
  const next={...product,turn:angleAt(strategy,time)}
  return {...site,items:site.items.map(item=>item.id===product.id?next:item)}
 }
 if(strategy.mode==='pingpong'){
  const next={...product,turn:angleAt(strategy,time)}
  return {...site,items:site.items.map(item=>item.id===product.id?next:item)}
 }
 if(strategy.mode==='lift'){
  const height=heightAt(strategy,time),parentId=product.parent
  return {...site,items:site.items.map(item=>item.id===parentId?{...item,height}:item)}
 }
 return site
}
function observerAt(site,product,time){
 const dynamic=dynamicSite(site,product,time),active=itemBy(dynamic,product.id)||product
 return observer(dynamic,active)
}
function presentationState(item,time){
 const strategy=presentationOf(item)
 if(strategy.mode==='turn'||strategy.mode==='pingpong')return {mode:strategy.mode,angle:angleAt(strategy,time)}
 if(strategy.mode==='lift')return {mode:strategy.mode,height:heightAt(strategy,time)}
 if(strategy.mode==='light')return {mode:strategy.mode,light:lightAt(strategy,time)}
 return {mode:'fixed',angle:item.turn,height:item.height}
}
function evaluate(site,grid,batch,routes){
 const counts={},products=productsOf(site),seen=new Uint16Array(batch.length)
 const metric=site.visibilityMetric??'instant',threshold=site.visibilityThreshold??2
 for(const item of products){
  const dynamic=presentationOf(item)
  const observe=observer(site,item)
  const hits=new Int32Array(batch.length).fill(-1),bySide=[0,0,0,0]
  const witnesses=Array.from({length:batch.length},()=>null)
  let total=0,instant=0,continuousVisitors=0,continuous=0,lit=0
  routes.forEach((path,index)=>{
   const samples=path.map((node,offset)=>{
    const time=offset*.5,light=dynamic.mode==='light'?lightAt(dynamic,time):null
    const angle=light?Math.abs((((light.angle-effectiveFace(item)+180)%360)+360)%360-180):0
    return {node,time,visible:observerAt(site,item,time)(grid.positions[node])==='可视'&&(!light||angle<=light.beam/2)}
   })
   const itemThreshold=item.presentation?.threshold??threshold
   const visibility=visibilityMetrics(samples,sample=>sample.visible,itemThreshold)
   if(visibility.instant)instant++
   if(visibility.continuous){continuousVisitors++;continuous+=visibility.intervals.length}
   const chosen=metric==='continuous'?visibility.continuous:visibility.instant
   const firstVisible=samples.find(sample=>sample.visible),first=metric==='continuous'&&visibility.intervals.length?samples.find(sample=>sample.time===visibility.intervals[0][0]):firstVisible
   const interval=visibility.intervals[0]??null
   witnesses[index]={visit:batch[index].id,position:first?.node===undefined?null:grid.positions[first.node],time:first?.time??null,state:first?presentationState(item,first.time):presentationState(item,0),interval,threshold:itemThreshold,reason:chosen?'达标':path.length===0?'未通行':metric==='continuous'&&visibility.instant?'瞬时可视但未达到连续阈值':'未出现可视机会'}
   if(!chosen)return
   total++;hits[index]=first?.node??-1;seen[index]++;bySide[batch[index].from]++
  })
  if(dynamic.mode==='light')lit=instant
  counts[item.id]={hits,witnesses,total,instant,continuousVisitors,bySide,continuous,lit,metric,threshold}
 }
 const invalid=batch.filter(trip=>trip.invalid).length,fail=routes.filter((route,index)=>!batch[index].invalid&&!route.length).length
 return {counts,two:seen.filter(value=>value>=2).length,weak:Math.min(...products.map(item=>counts[item.id].total)),fail,invalid,valid:batch.length-invalid,metric,threshold}
}
const signature=site=>JSON.stringify(site.items.filter(item=>!item.parent).map(item=>footprint(site,item)))
export function studySite(site){
 validateSite(site,true)
 const grid=gridOf(site),batch=demand(site,grid),rows=[],rejected=[]
 if(!site.edges.some((edge,index)=>edge.open&&edge.weight>0&&grid.edges[index].length))throw Error('当前场地没有位于场地内的有效开放入场边。')
 const initial=signature(site),originalRoutes=routeField(site,grid,batch)
 function evaluateRow(config,label){
  const routes=signature(config)===initial?originalRoutes:routeField(config,grid,batch)
  const metrics=evaluate(config,grid,batch,routes)
  const issues=[],base=rows[0]?.metrics??metrics
  const main=metrics.counts[site.main].total
  if(main<site.minimum)issues.push(`主品 ${main} 次，低于 ${site.minimum} 次`)
  if(site.protect!=='none'){
   const lost=base.counts[site.protect].total-metrics.counts[site.protect].total
   if(lost>site.loss)issues.push(`保护对象净减 ${lost} 次，超过 ${site.loss} 次`)
  }
  if(metrics.fail>base.fail||metrics.fail===metrics.valid)issues.push(`合法端点未通行 ${metrics.fail} 次，原案 ${base.fail} 次`)
  if(metrics.invalid)issues.push(`无效端点 ${metrics.invalid} 次，未计入走不通分母`)
  rows.push({config,label,metrics,issues,routes})
 }
 evaluateRow(site,'保留原案')
 const levels=new Set()
 for(const item of productsOf(site)){
  if(item.mode==='fixed')continue
  const attempt=(label,change)=>{
   let candidate
   try{candidate=change()}catch(error){rejected.push({label,reason:error.message});return}
   evaluateRow(candidate,label)
  }
  if(item.mode==='turn'){
   for(const turn of [0,90,180,270])if(turn!==item.turn)attempt(`${item.name} 朝${facing(turn)}`,()=>revise(site,item.id,{turn}))
  }else if(item.mode==='level'){
   const table=itemBy(site,item.parent),key=table.id+':'+item.alt
   if(levels.has(key))continue
   levels.add(key)
   attempt(`${table.name} 调至 ${item.alt} m`,()=>{
    const items=site.items.map(other=>other.parent===table.id&&other.mode==='level'&&other.alt===item.alt?{...other,alt:table.height}:other)
    return revise({...site,items},table.id,{height:item.alt})
   })
  }
  if(['pingpong','lift','light'].includes(item.mode)){
   attempt(`${item.name} · 固定对照`,()=>revise(site,item.id,{mode:'fixed',presentation:{mode:'fixed'}}))
  }
 }
 return rankSite({grid,batch,rows,rejected},site.goal)
}
export function rankSite(result,goal){
 if(!integer(goal,2))throw Error('目标不可用。')
 let best=-1
 const rows=result.rows.map(row=>({...row,config:{...row.config,goal},score:[row.metrics.counts[row.config.main].total,row.metrics.weak,row.metrics.two][goal]}))
 rows.forEach((row,index)=>{if(!row.issues.length&&(best<0||row.score>rows[best].score))best=index})
 return {...result,rows,goal,best}
}
export function comparison(result,index){
 const {grid,batch,rows}=result,base=rows[0],candidate=rows[index],site=base.config
 const items=productsOf(site).map(item=>{
  const before=base.metrics.counts[item.id],after=candidate.metrics.counts[item.id]
  const gain=[],loss=[]
  for(let visit=0;visit<batch.length;visit++){
   if(before.hits[visit]<0&&after.hits[visit]>=0)gain.push(visit)
   if(before.hits[visit]>=0&&after.hits[visit]<0)loss.push(visit)
  }
  return {item,before,after,gain,loss}
 })
 const focus=items.find(row=>row.item.id===site.main)
 const changed=[focus,...items].find(row=>row.gain.length||row.loss.length)??focus
 const visit=changed.gain[0]??changed.loss[0]??changed.after.hits.findIndex(node=>node>=0)
 let witness=null
 if(visit>=0){
  const node=Math.max(changed.before.hits[visit],changed.after.hits[visit]),position=grid.positions[node]
  const candidateItem=itemBy(candidate.config,changed.item.id)
  const beforeWitness=base.metrics.counts[changed.item.id].witnesses?.[visit],afterWitness=candidate.metrics.counts[changed.item.id].witnesses?.[visit],observations=[observer(site,changed.item)(position),observer(candidate.config,candidateItem)(position)]
  const from=changed.after.hits[visit]>=0?candidate.config:site
  const path=routeField(from,grid,[batch[visit]])[0].map(cell=>grid.positions[cell])
  witness={visit:visit+1,position,observations,path,item:changed.item,point:aim(from,itemBy(from,changed.item.id)).point,source:from===site?'原案':'预览',time:afterWitness?.time??beforeWitness?.time??null,threshold:afterWitness?.threshold??beforeWitness?.threshold??null,states:{before:beforeWitness?.state??null,after:afterWitness?.state??null},intervals:{before:beforeWitness?.interval??null,after:afterWitness?.interval??null},reasons:{before:beforeWitness?.reason??'无记录',after:afterWitness?.reason??'无记录'}}
 }
 return {items,focus,witness}
}
