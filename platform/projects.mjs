import {blankSite,validateSite,isProduct,library} from '../decision/RD/site.mjs'
export const venues={expo:'国际车展',tech:'数码体验馆',tea:'茶器艺术馆',mall:'商业中庭',store:'品牌旗舰店',stage:'新品发布会'}
export const stock=[...library.map(([kind,name,width,depth,height])=>({kind,name,width,depth,height})),...[
 ['汽车',4.6,1.95,1.45],['无人机',1.2,.9,.42],['音响',.52,.38,.8],['照明',.52,.52,1.7],['座椅',.55,.6,.92],['沙发',2.2,.94,.88],['舞台',6,2.4,.42],['展牌',1,.26,2],['橱窗',2,.65,2.1],['雕塑',1.5,1.5,2.6],['装置',1.8,1.8,2.5]
].map(([category,width,depth,height])=>({kind:'product',category,name:category,width,depth,height}))]
function item(asset,east,south){
 const {kind,name,width,depth,height,category}=asset
 return {id:crypto.randomUUID(),kind,name,width,depth,height,...(category&&kind==='product'?{category}:{}),east,south,turn:0,face:0,locked:false,parent:'',alt:1.15,mode:'fixed'}
}
export function insert(site,asset){
 if(site.items.length>=64)throw Error('项目最多容纳 64 件物料')
 const obj=item(asset,0,0)
 for(let z=asset.depth/2+.1;z<=site.depth-asset.depth/2+.1;z+=.4)for(let x=asset.width/2+.1;x<=site.width-asset.width/2+.1;x+=.4){
  obj.east=+x.toFixed(3);obj.south=+z.toFixed(3)
  const next={...site,items:[...site.items,obj]}
  if(!next.main&&isProduct(obj)){next.main=obj.id;next.protect='none';obj.mode='turn'}
  try{return validateSite(next)}catch{continue}
 }
 throw Error('未找到满足尺寸的空位，请扩大场地或调整物料')
}
export function experiment(site,key,value){return validateSite({...site,[key]:value})}
export function preset(type){
 const venue=type==='blank'?'expo':type
 const name=type==='blank'?'未命名场地':({expo:'湾区未来出行展 · A01',tech:'光域 · 数码体验馆',tea:'山间 · 茶器艺术馆',mall:'中庭 · 夏季装置展',store:'序间 · 旗舰店',stage:'启幕 · 新品发布会'})[venue]
 const site={...blankSite(),name,protect:'none',reach:6,edges:[15,20,45,20].map(weight=>({open:true,weight}))}
 const project={name,venue,site,id:crypto.randomUUID(),version:0,archived:false,cost:null,owner:'本机工作区'}
 if(type==='blank')return project
 ;[site.width,site.depth]=({expo:[24,16],tech:[18,12],tea:[14,10],mall:[26,20],store:[12,10],stage:[20,16]})[type]
 const add=(code,label,x,z,props={})=>{
  const data=stock.find(a=>a.kind===code||a.category===code)
  const obj={...item(data,x,z),name:label,...props};site.items.push(obj);return obj
 }
 const desk=(x,z,code,label,turn=0)=>{
  const base=add('table',label+' · 台座',x,z,{width:2.1,depth:1.45,height:.86})
  return add(code,label,x,z,{turn,parent:base.id})
 }
 const wall=(x,z,width,height=2.7)=>add('barrier','品牌展墙',x,z,{width,height,depth:.25})
 let main,protect
 if(type==='expo'){
  const island=add('table','中心展岛',12,9,{width:5.9,depth:5.9,height:.18})
  main=add('汽车','GT 01 · 概念跑车',12,9,{parent:island.id});protect=desk(4.2,6,'无人机','飞行平台',90)
  desk(20.3,6,'monitor','智能座舱',270);desk(4.2,12,'音响','空间声学',90);desk(20.3,12,'无人机','航拍系统',270)
  wall(12,2,8,3.8);wall(4,3,4);wall(20,3,4)
  add('展牌','技术参数',8,11);add('展牌','车型导览',16,11)
  for(const x of [8.8,15.2])add('沙发','洽谈席',x,3.7)
  site.reach=8
 }else if(type==='stage'){
  const base=add('舞台','发布台',10,3,{width:10});wall(10,1,13,4)
  main=desk(10,5.4,'monitor','新品演示');protect=add('音响','主音响',4,3)
  for(const z of [8,10,12,14])for(const x of [4,5.5,7,8.5,11.5,13,14.5,16])add('座椅',`座席 ${z}-${x}`,x,z,{turn:180})
  site.reach=12;site.edges[0].open=false
 }else if(type==='mall'){
  main=add('雕塑','中央雕塑',13,10);protect=add('装置','光影互动',7,5)
  for(const x of [4,22])for(const z of [4,10,16])add('橱窗','品牌橱窗',x,z,{turn:x===4?90:270})
  for(const x of [8,18])add('沙发','休息区',x,15)
 }else if(type==='store'){
  main=add('沙发','限定沙发',6,4);protect=add('照明','阅读灯',8,4)
  for(const x of [1,11])for(const z of [2,5,8])add('橱窗','侧柜',x,z,{turn:x===1?90:270})
  desk(5,8,'音响','试听台');site.edges.forEach((e,i)=>e.open=i===2)
 }else{
  const tea=type==='tea',w=site.width,d=site.depth
  main=desk(w/2,d*.58,tea?'pot':'monitor',tea?'青釉执壶':'设计屏');protect=desk(3,3,tea?'cup':'无人机',tea?'茶盏':'航拍机',90)
  desk(w-3,3,tea?'burner':'音响',tea?'香炉':'监听音响',270);desk(3,d-2,tea?'caddy':'monitor',tea?'茶罐':'创作屏',90)
  wall(w/2,2,tea?3:6,tea?1.7:3);add('照明','氛围灯',w-2,d-2)
  if(tea){main.mode='level';main.alt=1.3;wall(w/2,d*.77,2.4,1.25)}
 }
 if(main.mode==='fixed')main.mode='turn'
 site.main=main.id;site.protect=protect.id
 return project
}
