import {room,initial,homeInitial,cloneLayout} from './data.js'
import {sight,seats,solve,conflicts,routeCable,distance} from './geometry.js'
import {build,draw,view,bind,walk,aspect,setEyeHeight,setCinematic} from './scene.js'

const byId=id=>document.getElementById(id)
const text=(id,value)=>{byId(id).textContent=value}
const show=(id,on)=>{byId(id).hidden=!on}
const option=(id,name)=>new Option(name,id)
const venueB={...room,width:10,depth:12,aisle:{...room.aisle,z2:6},plug:{x:3.6,z:5.4}}
const living={width:7,depth:6.6,height:3}
const library=[...homeInitial,{type:'armchair',name:'弧形休闲椅',w:1.04,d:.84,h:.96}]
const find=(id,items=current())=>items.find(item=>item.id===id)
let hall=cloneLayout(initial),home=cloneLayout(homeInitial),personal=false,venue=room
let mode='edit',selected='lightbox',before=null,replaying=false,comparing=false,drag=null
let roomId,storageOK=true
let addedCount=0
const current=()=>personal?home:hall
const space=()=>personal?living:venue
const seat=()=>find(byId('seat').value,hall)
const height=()=>Number(byId('height').value)
const locked=item=>item.fixed||item.locked||(!personal&&item.row!=null&&byId('rows').checked)
const busy=()=>replaying||comparing
const fmt=value=>Number(value.toFixed(2))
const roomKey=()=>`respace:room:${roomId}`
function newRoom() {
  roomId=crypto.randomUUID()
  home=cloneLayout(homeInitial)
  save()
}
function save() {
  if(!personal)return
  try {
    localStorage.setItem(roomKey(),JSON.stringify(home))
    localStorage.setItem('respace:active',roomId)
    text('saved',`本机房间 ${roomId.slice(0,6)} · 已自动保存。共用设备请点「下一位」。`)
  } catch {
    storageOK=false
    text('saved','无法写入本机存储，当前改动仅在页面内保留。')
  }
}
function loadHome() {
  if(roomId)return
  try {
    roomId=localStorage.getItem('respace:active')
    if(!roomId)return newRoom()
    const saved=JSON.parse(localStorage.getItem(roomKey()))
    home=homeInitial.map(({id})=>{
      const record=saved.find(item=>item.id===id)
      const model=library.find(item=>item.type===record.type)
      if(!model||![record.x,record.z,record.rot].every(Number.isFinite))throw Error()
      return {...model,id,x:record.x,z:record.z,rot:record.rot,locked:!!record.locked}
    })
    if(conflicts(home,living).length)throw Error()
    text('saved',`本机房间 ${roomId.slice(0,6)} · 已恢复。共用设备请点「下一位」。`)
  } catch {
    newRoom()
    text('saved','旧房间无法读取，已另开房间。'+(storageOK?'':'存储不可用。'))
  }
}
function display(items=current(),prior=[]) {
  const route=personal?null:routeCable(items,venue)
  draw(items,mode==='edit'?selected:null,mode==='sit'?seat().id:null,byId('wire').checked?route:null,prior)
  if(personal)return
  const metrics=sight(items,seat(),height(),aspect())
  text('score',`${metrics.percent}%`)
  text('problem',metrics.blockers.length?'视线风险 · '+metrics.blockers.join('、'):'当前座位的新品区域无遮挡')
  byId('problem').classList.toggle('clear',!metrics.blockers.length)
  const {plug}=route
  const review=route.error || (route.crossings.length?`跨通道 ${route.crossings.length} 段，需合格过桥板，待现场复核`:'建议路径未穿过划定通道')
  const details=route.error?'':` · 橙线 ${route.length.toFixed(2)} m`+
    (route.avoided.length?`\n已绕开${route.avoided.join('、')}`:'')
  text('cable',`固定接电点 (${plug.x}, ${plug.z}) m${details}\n${review}\n仅作路径示意，需现场核验供电和安全。`)
  text('wireReview',review)
}
function refresh() {
  const editing=mode==='edit',item=find(selected)
  for(const id of ['personal','library'])show(id,personal)
  for(const id of ['audience','inspect','modes','layer','stock'])show(id,!personal)
  show('remove',!!item.extra)
  byId('remove').disabled=!!locked(item)
  show('editor',editing)
  show('steps',mode==='walk')
  for(const id of ['undo','compare'])show(id,!personal&&!!before&&!replaying)
  for(const id of ['product','edit','walk','sit','home','hall'])byId(id).setAttribute('aria-pressed',String(id===mode||id===(personal?'home':'hall')))
  text('venue',`${personal?'客厅':venue===room?'A 厅':'B 厅'} · ${space().width} × ${space().depth} m`)
  text('hint',editing?'拖动物料 · 拖空白转动视角 · 方向键微调':mode==='walk'?'方向键行走 · 拖动转头 · 点绿椅入座':'已固定座位、视角和朝向 · 点漫游起身')
  text('badge',personal?'选中家具后可拖动或替换':editing?'点绿色办公椅，坐下看新品':mode==='walk'?'展厅漫游':`${seat().name} · 坐姿视角`)
  if(mode==='product') {
    text('badge','弦月　/　胡桃木 · 织物')
    text('hint','新品近景 · 选择座位查看现场视线')
  }
  byId('object').replaceChildren(...current().map(entry=>option(entry.id,entry.name)))
  byId('object').value=selected
  text('dims',`${item.w} × ${item.d} × ${item.h} m　·　${item.rot||0}°\n位置 (${fmt(item.x)}, ${fmt(item.z)}) m`)
  text('lock',item.fixed?'场地固定':item.locked?'解锁':'锁定')
  byId('lock').disabled=!!item.fixed
  for(const button of document.querySelectorAll('#rotate,#arrows button,#catalog button'))button.disabled=!!locked(item)
  if(!personal) {
    text('sit','入座 '+seat().name.slice(-3))
    text('title',mode==='sit'?'坐下看新品':'从观众席看新品')
    text('centimeters',height()+' cm')
    byId('sign').checked=!!find('lightbox').locked
    const samples=[150,170,190]
    const affected=[]
    byId('risks').replaceChildren(...seats(hall).map(place=>{
      const line=document.createElement('p')
      const views=samples.map(cm=>sight(hall,place,cm,aspect()))
      if(before) {
        const previous=sight(before,find(place.id,before),height(),aspect()).percent
        const next=sight(hall,place,height(),aspect()).percent
        if(previous!==next)affected.push(`${place.name.slice(-3)}  ${previous}% → ${next}%`)
      }
      line.textContent=place.name.slice(-3)+'　'+views.map((entry,index)=>`${samples[index]} ${entry.percent}%`).join(' · ')+'　'+[...new Set(views.flatMap(entry=>entry.blockers))].join('、')
      return line
    }))
    byId('risks').prepend('身高 cm / 新品可见比例 · 包围盒近似')
    if(before) {
      const change=document.createElement('p')
      change.textContent=`${height()} cm 受影响座位　${affected.join('，')||'无'}`
      byId('risks').prepend(change)
    }
    const changes=before?hall.filter(entry=>distance(entry,find(entry.id,before))>.001).map(entry=>{
      const old=find(entry.id,before)
      return `${entry.name}　(${fmt(old.x)}, ${fmt(old.z)}) → (${fmt(entry.x)}, ${fmt(entry.z)}) m`
    }):[]
    text('list',changes.join('\n')||'暂无试排位移')
  }
  display()
}
function enter(next) {
  mode=next
  text('notice','')
  view(mode,space(),seat(),height())
  refresh()
}
function clearResult() {
  before=null
  text('report','')
}
function restore() {
  if(before)hall=before
  clearResult()
}
function setScene(isHome) {
  personal=isHome
  if(personal)loadHome()
  selected=personal?'green':'lightbox'
  build(space())
  enter('edit')
}
function editItem(changes) {
  const item=find(selected)
  if(locked(item))return
  const proposal=current().map(entry=>entry===item?{...entry,...changes}:entry)
  const problems=conflicts(proposal,space())
  if(problems.length) {
    text('notice',problems[0]+'，已保留上次可用位置。')
    return
  }
  text('notice','')
  if(personal){home=proposal;save()}
  else {hall=proposal;clearResult()}
  refresh()
}
function move(dx,dz) {
  if(mode==='walk')walk(-dz*.33,dx*.33,venue)
  if(mode==='edit')editItem({x:fmt(find(selected).x+dx/10),z:fmt(find(selected).z+dz/10)})
}
async function run() {
  if(busy())return
  restore()
  if(mode!=='sit')enter('sit')
  const baseline=hall
  replaying=true
  const enabled=[...document.querySelectorAll('button:enabled,input:enabled,select:enabled')]
  enabled.forEach(control=>control.disabled=true)
  show('compare',false)
  text('badge','本地自动试排 · 正在检查遮挡与碰撞')
  try {
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const ratio=aspect()
    const result=solve(baseline,seat().id,height(),byId('rows').checked,venue,ratio)
    const summary=`本地自动试排 ${result.tested} 组 · ${result.feasible} 组可行`
    let previous=baseline
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for(const frame of result.frames) {
        display(frame.items,previous)
        text('badge',`真实候选回放 · 可见 ${frame.percent}%`)
        previous=frame.items
        await new Promise(resolve=>setTimeout(resolve,480))
      }
    }
    if(aspect()!==ratio) {
      text('report','画面比例已变化，请按当前视角重新试排。')
    } else if(result.best) {
      before=baseline
      hall=result.best.items
      text('report',`${summary}\n${sight(before,seat(),height(),ratio).percent}% → ${result.best.percent}% · 入口${result.best.brand?'可见灯箱正面':'看不清灯箱正面'}\n${result.range}`)
      byId('changes').open=true
    } else text('report',`${summary}\n本次范围无解，已保留原布局与锁定。\n${result.range}\n${result.reasons.slice(0,4).join('；')}`)
  } finally {
    replaying=false
    enabled.forEach(control=>control.disabled=false)
    refresh()
  }
}
byId('seat').replaceChildren(...seats(hall).map(item=>option(item.id,item.name.slice(-3))))
byId('seat').value='seat-1'
byId('seat').onchange=()=>{restore();enter('sit')}
byId('height').oninput=()=>{
  if(mode==='walk')setEyeHeight(height())
  if(mode==='sit')view(mode,space(),seat(),height())
  if(byId('report').textContent)text('report','已按当前身高复核现有布局，请重新试排。')
  refresh()
}
byId('solve').onclick=run
byId('undo').onclick=()=>{restore();refresh()}
byId('rows').onchange=()=>{const retry=mode==='sit';restore();refresh();if(retry)run()}
byId('sign').onchange=()=>{
  restore()
  find('lightbox').locked=byId('sign').checked
  refresh()
  if(mode==='sit')run()
}
byId('wire').onchange=()=>display()
byId('hall').onclick=()=>setScene(false)
byId('home').onclick=()=>setScene(true)
byId('next').onclick=()=>{newRoom();setScene(true)}
for(const id of ['product','edit','sit','walk'])byId(id).onclick=()=>enter(id)
function project(active) {
  document.body.classList.toggle('projection',active)
  text('project',active?'退出投影':'投影')
}
byId('project').onclick=()=>project(!document.body.classList.contains('projection'))
let cinematic=true
byId('quality').onclick=()=>{
  cinematic=!cinematic
  byId('quality').setAttribute('aria-pressed',String(cinematic))
  byId('quality').textContent=cinematic?'电影质感':'标准视图'
  document.body.classList.toggle('cinematic',cinematic)
  setCinematic(cinematic)
}
document.body.classList.add('cinematic')
window.addEventListener('keydown',event=>{if(event.key==='Escape')project(false)})
byId('switch').onclick=()=>{
  const next=venue===room?venueB:room
  const problems=conflicts(hall,next)
  if(problems.length)return text('notice','换场失败 · '+problems[0])
  venue=next
  clearResult()
  setScene(false)
}
byId('reset').onclick=()=>{
  if(personal){home=cloneLayout(homeInitial);save()}
  else {
    hall=cloneLayout(initial)
    venue=room
    clearResult()
    byId('rows').checked=false
    byId('seat').value='seat-1'
    byId('height').value='170'
    byId('wire').checked=true
  }
  setScene(personal)
}
byId('object').onchange=event=>{selected=event.target.value;refresh()}
byId('rotate').onclick=()=>editItem({rot:((find(selected).rot||0)+45)%360})
byId('lock').onclick=()=>{
  const item=find(selected)
  item.locked=!item.locked
  if(personal)save()
  else clearResult()
  refresh()
}
for(const model of library) {
  const button=document.createElement('button')
  button.textContent=model.name
  button.onclick=()=>{
    const {type,name,w,d,h}=model
    editItem({type,name,w,d,h})
  }
  byId('catalog').append(button)
  const add=document.createElement('button')
  add.textContent='+ '+model.name.replace('我的','')
  add.onclick=()=>{
    const number=addedCount+1
    const extra={...model,id:`extra-${number}`,name:`${model.name.replace('我的','')} ${number}`,rot:0,extra:true}
    for(let depth=-2;depth<venue.depth/2;depth+=1) {
      for(const side of [-1,1]) {
        const entry={...extra,x:side*(venue.width/2-extra.w/2-.35),z:depth}
        if(conflicts([...hall,entry],venue).length)continue
        hall.push(entry)
        selected=entry.id
        addedCount=number
        clearResult()
        text('notice',entry.name+' 已放在侧边，可拖动到合适位置。')
        refresh()
        return
      }
    }
    text('notice','两侧预设位置已满，请先挪动展品。')
  }
  byId('inventory').append(add)
}
byId('remove').onclick=()=>{
  if(personal||!find(selected).extra||locked(find(selected)))return
  hall=hall.filter(item=>item.id!==selected)
  selected='lightbox'
  clearResult()
  text('notice','已移除新增展品。')
  refresh()
}
for(const button of document.querySelectorAll('[data-shift]'))button.onclick=()=>move(...button.dataset.shift.split(',').map(Number))
for(const button of document.querySelectorAll('[data-go]'))button.onclick=()=>walk(...button.dataset.go.split(',').map(Number).map(value=>value*.33),venue)
const compare=byId('compare')
function hold(active) {
  if(!before||replaying||personal)return
  comparing=active
  if(active){display(before);text('badge','调整前 · 同一机位')}
  else refresh()
}
compare.onpointerdown=event=>{compare.setPointerCapture(event.pointerId);hold(true)}
compare.onlostpointercapture=()=>hold(false)
compare.onkeydown=event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();hold(true)}}
compare.onkeyup=compare.onblur=window.onblur=()=>{if(comparing)hold(false)}
window.addEventListener('keydown',event=>{
  if(busy()||event.target.matches('input,select,button'))return
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key]
  if(delta){event.preventDefault();move(...delta)}
})
bind({
  busy,edit:()=>mode==='edit',walk:()=>mode==='walk',
  start(id) {
    if(id&&mode==='edit'){selected=id;drag={...find(id)};refresh()}
  },
  move(dx,dz) {
    if(drag&&!locked(drag))editItem({x:fmt(drag.x+dx),z:fmt(drag.z+dz)})
  },
  end(id,moved,canceled) {
    if(canceled&&drag)editItem({x:drag.x,z:drag.z})
    if(!canceled&&!moved&&!personal&&find(id)?.row!=null) {
      byId('seat').value=id
      restore()
      enter('sit')
    }
    drag=null
  }
})
setScene(false)
if(location.hash==='#product'){enter('product');project(true)}
let lastAspect=aspect()
new ResizeObserver(()=>{
  if(lastAspect===aspect())return
  lastAspect=aspect()
  if(replaying)return
  if(byId('report').textContent)text('report','画面比例已变化，请按当前视角重新试排。')
  if(comparing)display(before)
  else refresh()
}).observe(document.querySelector('canvas'))
