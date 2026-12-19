import {tableSize,catalog} from './specs.mjs'

export const width=12,depth=8
export const cardinal=['北','东','南','西']
export const facing=turn=>['南','东','北','西'][turn/90]
export const quantize=value=>Math.round(value*100)/100
export const dimensions=turn=>turn%180?[tableSize[1],tableSize[0]]:[...tableSize]
export const defaultTables=parallel=>(parallel?[[4.5,2],[6,2],[7.5,2]]:[[2.5,2],[6,5.25],[9.5,2]])
 .map(([east,south])=>({east,south,turn:0,locked:false}))
export const tablesFor=config=>config.placement??defaultTables(config.parallel)
export function survey(table){
 const {east,south,turn}=table
 const [wide,deep]=dimensions(turn)
 const left=quantize(east-wide/2),right=quantize(east+wide/2)
 const top=quantize(south-deep/2),bottom=quantize(south+deep/2)
 const margins=[top,quantize(width-right),quantize(depth-bottom),left]
 const lines=[[east,top,east,0],[right,south,width,south],[east,bottom,east,depth],[left,south,0,south]]
 return {left,right,top,bottom,wide,deep,margins,lines}
}
export function validateTables(tables,fixtures=[]){
 if(!Array.isArray(tables)||tables.length!==3)throw Error('请保留三张展桌。')
 const occupied=fixtures.map(([east,south,wide,deep])=>({left:(east-wide/2)/4,right:(east+wide/2)/4,top:(south-deep/2)/4,bottom:(south+deep/2)/4,name:'固定设施'}))
 for(const [index,table] of tables.entries()){
  if(!table||![table.east,table.south].every(value=>Number.isFinite(value)&&value===quantize(value))||
   ![0,90,180,270].includes(table.turn)||typeof table.locked!=='boolean')throw Error('桌心以米计，最多两位小数；展桌仅支持直角转向。')
  const area=survey(table)
  const name=catalog[index].name
  if(area.margins.some(length=>length<0))throw Error(name+' 桌边越出展位，请往内移动。')
  const hit=occupied.find(other=>area.left<other.right&&area.right>other.left&&area.top<other.bottom&&area.bottom>other.top)
  if(hit)throw Error(name+' 与'+hit.name+'重叠，请换一个位置。')
  occupied.push({...area,name})
 }
}
export function moveTable(tables,index,patch,fixtures){
 const current=tables[index]
 if(!current)throw Error('未选中展桌。')
 if(current.locked&&Object.keys(patch).some(key=>key!=='locked'))throw Error('展桌位置已锁定，请先解锁。')
 const next=tables.map((table,offset)=>offset===index?{...table,...patch}:table)
 validateTables(next,fixtures)
 return next
}
export function floorDiagram(tables,selected=0,fixtures=[]){
 const rectangles=tables.map((table,index)=>{
  const {left,top,wide,deep}=survey(table)
  return `<rect x="${left}" y="${top}" width="${wide}" height="${deep}" fill="${index===selected?'#057867':'#536866'}"/><text x="${table.east}" y="${table.south+.095}" fill="white">${index+1}</text>`
 }).join('')
 const dimensions=survey(tables[selected])
 const guides=dimensions.lines.map(([startX,startY,endX,endY],index)=>{
  const vertical=index%2===0
  const east=vertical?Math.min(11.35,Math.max(.65,startX)):(startX+endX)/2
  const south=vertical?(startY+endY)/2:startY-.09
  return `<path d="M${startX} ${startY}L${endX} ${endY}" stroke="#bd4b20" stroke-width=".035"/>
   <circle cx="${startX}" cy="${startY}" r=".05" fill="#bd4b20"/><circle cx="${endX}" cy="${endY}" r=".05" fill="#bd4b20"/>
   <text x="${east}" y="${south}" fill="#883a17" stroke="#fcfbf5" stroke-width=".065" paint-order="stroke">${cardinal[index]} ${dimensions.margins[index].toFixed(2)}</text>`
 }).join('')
 return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${catalog[selected].name} 桌边到四面边界，单位米" viewBox="-1 -0.6 14 9.2" style="max-width:540px;width:100%;display:block;margin:auto" text-anchor="middle" font-size=".25" font-family="system-ui"><rect width="12" height="8" fill="#f3f2ea" stroke="#183e36" stroke-width=".04"/>${fixtures.map(([east,south,wide,deep])=>`<rect x="${(east-wide/2)/4}" y="${(south-deep/2)/4}" width="${wide/4}" height="${deep/4}" fill="#c0b8aa"/>`).join('')}${rectangles}${guides}<text x="6" y="-.2">北 · 12 m</text><text x="6" y="8.4">南</text><text x="-.6" y="4">西</text><text x="12.6" y="4">东</text></svg>`
}
