import {fixtures} from './engine.mjs'
import {catalog} from './specs.mjs'
import {cardinal,facing,defaultTables,moveTable,quantize,survey,tablesFor,validateTables} from './placement.mjs'

const get=id=>document.getElementById(id)
const format=value=>value.toFixed(2)
const same=(before,after)=>JSON.stringify(before)===JSON.stringify(after)
const offsets={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]}
function dimensionLayer(canvas,tables,index,wall){
 const width=canvas.clientWidth,height=canvas.clientHeight
 const small=width<600
 const scale=Math.min((width-(small?72:150))/12,(height-(small?108:164))/8)
 const left=width/2-scale*6,top=height/2-scale*4
 const px=value=>left+value*scale,pz=value=>top+value*scale
 const area=survey(tables[index])
 const label=(east,south,caption,color,span)=>{
  const high=small?22:28
  return `<g transform="translate(${east} ${south})"><rect x="${-span/2}" y="${-high/2}" width="${span}" height="${high}" fill="${color}" rx="5"/><text y="1" font-size="${small?11:14}" fill="#fffdf7">${caption}</text></g>`
 }
 const borders=cardinal.map((name,side)=>{
  const [east,south]=[[6,0],[12,4],[6,8],[0,4]][side]
  const shift=small?17:26
  return label(px(east)+[0,shift,0,-shift][side],pz(south)+[-shift,0,shift,0][side],
   name+(wall===side?' 封':side%2?' ⇄':' ⇅'),wall===side?'#77371f':'#18463e',small?34:51)
 }).join('')
 const marks=tables.map((table,item)=>{
  const shape=survey(table)
  const caption=small?String(item+1):`${item+1}  ${catalog[item].name}`
  const labelHeight=item===index?pz(table.south):table.south>6.6?pz(shape.top)-17:pz(shape.bottom)+17
  return `<rect x="${px(shape.left)}" y="${pz(shape.top)}" width="${scale*shape.wide}" height="${scale*shape.deep}" fill="none" stroke="${item===index?'#c24b15':'#46675e'}" stroke-width="${item===index?3:1.2}"/>`+
   label(px(table.east),labelHeight,caption,item===index?'#a13b12':'#15473f',small?21:98)
 }).join('')
 const lines=area.lines.map(([startX,startY,endX,endY],side)=>{
  const isVertical=side%2===0
  const near=area.margins[side]*scale<(small?88:115)
  const offX=isVertical?(startX>8?-1:1)*(small?38:54):0
  const offY=isVertical?0:(startY<1.1?1:-1)*(small?17:22)
  const middleX=(px(startX)+px(endX))/2,middleY=(pz(startY)+pz(endY))/2
  const labelX=Math.max(40,Math.min(width-40,middleX+offX))
  const labelY=middleY+offY+(near&&!isVertical?(side===1?19:-19):0)
  const stroke=`M${px(startX)} ${pz(startY)} L${px(endX)} ${pz(endY)}`
  const cap=(east,south)=>`<circle cx="${px(east)}" cy="${pz(south)}" r="${small?3.2:4.5}" fill="#ffefe0" stroke="#a13b12" stroke-width="2"/>`
  return `<path d="${stroke}" stroke="#fff8e8" stroke-width="5"/><path d="${stroke}" stroke="#a13b12" stroke-width="2"/>`+
   cap(startX,startY)+cap(endX,endY)+label(labelX,labelY,cardinal[side]+' '+format(area.margins[side])+' m','#723315',small?66:94)
 }).join('')
 get('measure').innerHTML=`<g text-anchor="middle" dominant-baseline="middle" font-weight="650">
  <rect x="${left}" y="${top}" width="${scale*12}" height="${scale*8}" stroke="#2a594e" stroke-width="1.5" fill="none"/>
  ${borders}${marks}${lines}</g>`
 return {scale,left,top}
}
export function openEditor({data,config,studio,commit,leave,invalidate}){
 const canvas=get('space'),stage=get('stage'),panel=get('panel')
 const controller=new AbortController()
 const bind=(element,event,listener)=>element.addEventListener(event,listener,{signal:controller.signal})
 const obstacles=fixtures(data.env)
 const undo=[]
 let tables=structuredClone(tablesFor(config)),index=config.focusTable??0,drag=null,frame,changed=false
 const selected=()=>tables[index]
 const message=value=>get('status').textContent=value
 stage.classList.add('editing')
 canvas.tabIndex=0
 get('measure').removeAttribute('hidden')
 panel.innerHTML=`<div class="label">12 × 8 m · 西北角为原点</div>
  <h1>展桌定位与四边距</h1>
  <p>拖动整桌，设备随桌。橙线从桌边量到展位边界，包含沿途物体占地，不代表通道净宽。</p>
  <div class="goal">${catalog.map((item,number)=>`<button data-table="${number}">${number+1} ${item.name}</button>`).join('')}</div>
  <div class="bar"><b id="selectedName"></b><button id="pin" class="ghost"></button></div>
  <div id="distances"></div>
  <form id="positionForm"><div class="fields">
   <label>桌心距西 / m<input name="east" required type="number" step=".01" min="0" max="12"></label>
   <label>桌心距北 / m<input name="south" required type="number" step=".01" min="0" max="8"></label>
  </div><div class="acts"><button id="coordinate" type="submit">应用坐标</button><button id="rotateTable" type="button">转向 90°</button></div></form>
  <div class="acts"><button id="undo">撤销上步</button><button id="resetTable">本桌复位</button></div>
  <p class="muted">拖动按 5 厘米吸附。聚焦画面后用方向键微调 1 厘米，按 Shift 加速。</p>
  <div id="validity" role="status"></div>
  <div class="acts"><button id="recalculate" class="primary">按位置重新试排</button><button id="returnScene">返回</button></div>`
 const position=get('positionForm'),inputs=position.elements
 function render(preview=tables){
  const table=preview[index],shape=survey(table)
  frame=dimensionLayer(canvas,preview,index,config.wall)
  studio.edit(data,preview,frame.scale)
  get('selectedName').textContent=`${catalog[index].name} · 朝${facing(table.turn)} · ${format(shape.wide)} × ${format(shape.deep)} m`
  get('distances').innerHTML=shape.margins.map((distance,side)=>`<span>${cardinal[side]}<b>${format(distance)} m</b></span>`).join('')
  get('pin').textContent=table.locked?'解锁':'锁位'
  inputs.east.value=format(table.east)
  inputs.south.value=format(table.south)
  for(const field of [...inputs,get('resetTable')])field.disabled=table.locked
  get('undo').disabled=!undo.length
  get('returnScene').disabled=changed
  get('validity').textContent=changed?'位置或锁位已变，旧仿真和确认失效。请重新试排。':'拖动仅更新尺寸，放下后再试排。'
  panel.querySelectorAll('[data-table]').forEach(button=>button.setAttribute('aria-pressed',Number(button.dataset.table)===index))
 }
 function update(next,save=true){
  if(same(next,tables)){render();return}
  if(save)undo.push({tables,index})
  tables=next
  if(!changed)invalidate()
  changed=true
  message('')
  render()
 }
 function apply(patch){
  try{update(moveTable(tables,index,patch,obstacles))}
  catch(error){render();message(error.message)}
 }
 function locate(event){
  const bounds=canvas.getBoundingClientRect()
  return [(event.clientX-bounds.left-frame.left)/frame.scale,(event.clientY-bounds.top-frame.top)/frame.scale]
 }
 function select(number){
  if(drag)return
  index=number
  message('')
  render()
 }
 bind(canvas,'pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return
  const [east,south]=locate(event)
  const hit=tables.findIndex(table=>{
   const shape=survey(table)
   return east>=shape.left&&east<=shape.right&&south>=shape.top&&south<=shape.bottom
  })
  if(hit<0)return
  select(hit)
  if(selected().locked)return message('本桌已锁位。')
  canvas.focus({preventScroll:true})
  canvas.setPointerCapture(event.pointerId)
  drag={start:[east,south],id:event.pointerId,next:tables,error:''}
 })
 bind(canvas,'pointermove',event=>{
  if(drag?.id!==event.pointerId)return
  const [east,south]=locate(event)
  const snap=value=>Math.round(value*20)/20
  const preview=tables.slice()
  preview[index]={...selected(),east:quantize(selected().east+snap(east-drag.start[0])),south:quantize(selected().south+snap(south-drag.start[1]))}
  drag.next=preview
  try{validateTables(preview,obstacles);drag.error=''}catch(error){drag.error=error.message}
  message(drag.error)
  render(preview)
 })
 bind(canvas,'pointerup',event=>{
  if(drag?.id!==event.pointerId)return
  const {next,error}=drag
  drag=null
  if(error){render();message(error+' 已恢复原位。')}
  else update(next)
 })
 for(const type of ['pointercancel','lostpointercapture'])bind(canvas,type,()=>{if(drag){drag=null;render()}})
 bind(canvas,'keydown',event=>{
  if(!Object.hasOwn(offsets,event.key)||drag)return
  event.preventDefault()
  const step=event.shiftKey?.1:.01
  const [horizontal,vertical]=offsets[event.key]
  apply({east:quantize(selected().east+horizontal*step),south:quantize(selected().south+vertical*step)})
 })
 panel.querySelectorAll('[data-table]').forEach(button=>bind(button,'click',()=>select(Number(button.dataset.table))))
 bind(position,'submit',event=>{
  event.preventDefault()
  apply({east:inputs.east.valueAsNumber,south:inputs.south.valueAsNumber})
 })
 bind(get('pin'),'click',()=>apply({locked:!selected().locked}))
 bind(get('rotateTable'),'click',()=>apply({turn:(selected().turn+90)%360}))
 bind(get('undo'),'click',()=>{
  const previous=undo.pop()
  if(!previous)return
  index=previous.index
  update(previous.tables,false)
 })
 bind(get('resetTable'),'click',()=>apply(defaultTables(config.parallel)[index]))
 bind(get('recalculate'),'click',()=>{
  if(drag)return
  if(Number(inputs.east.value)!==selected().east||Number(inputs.south.value)!==selected().south)return message('请先应用输入的坐标。')
  commit({...config,placement:tables,focusTable:index})
 })
 bind(get('returnScene'),'click',()=>{if(!changed)leave()})
 render()
 return {render,close(){
  controller.abort()
  stage.classList.remove('editing')
  get('measure').setAttribute('hidden','')
  canvas.removeAttribute('tabindex')
 }}
}
