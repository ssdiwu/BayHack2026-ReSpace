import * as THREE from 'three'
import {createStage} from './walk.mjs'
import {group,part,material} from './displays.mjs'
import {poseAt,sides} from './engine.mjs'
import {deskHeight,radians,reachRadius,halfAngle} from './specs.mjs'
import {signed,table} from './decision.mjs'
import {angleAt,compareDrives,defaultTrial,fixed,plateHeight,baseShift,keys,measures,sample,zones} from './rotation.mjs'

const get=name=>document.getElementById(name)
const form=get('drives')
form.elements.goal.replaceChildren(...measures.map((measure,index)=>new Option(measure,index)))
form.elements.goal.selectedIndex=defaultTrial.goal
const stage=createStage(get('world'),1440,960)
const main=stage.stations[0]
const rotor=group(main.root,0,deskHeight,0)
const platter=part(rotor,new THREE.CylinderGeometry(.20,.204,plateHeight,96),material('#4e5755',.31,.42),0,plateHeight/2,0)
platter.name='独立转盘'
rotor.add(main.monitor.root)
main.monitor.root.position.set(0,0,baseShift)
main.monitor.setHalo(true)
const originalArt=stage.stations.map(station=>station.monitor.head.getObjectByName('显示面').material)
const sharedArt=[1,32/27].map(ratio=>{
 const image=document.createElement('canvas')
 image.width=1920*ratio
 image.height=1280
 const paint=image.getContext('2d')
 paint.fillStyle='#0a1016'
 paint.fillRect(0,0,image.width,image.height)
 paint.translate((image.width-1920)/2,0)
 paint.drawImage(originalArt[0].map.image,0,0,1920,1280)
 paint.fillStyle='#124d4a'
 paint.fillRect(1115,173,755,340)
 paint.fillStyle='#fff9e8'
 paint.font='bold 92px system-ui'
 paint.fillText('ReSpace',1160,351)
 paint.font='36px monospace'
 paint.fillText('LIVE PREVIEW   /   01',1160,444)
 const map=new THREE.CanvasTexture(image)
 map.colorSpace=THREE.SRGBColorSpace
 map.anisotropy=8
 return new THREE.MeshBasicMaterial({map})
})
for(const station of stage.stations){
 for(const mesh of station.table.children)if(mesh.position.y>=deskHeight||mesh.isInstancedMesh)mesh.visible=false
}
const markers=['#008568','#f5962e','#43709a','#43709a'].map(color=>{
 const sector=part(stage.scene,new THREE.CircleGeometry(reachRadius,96,radians(-halfAngle),radians(2*halfAngle)),
  new THREE.MeshBasicMaterial({color,transparent:true,opacity:.32,depthWrite:false,side:THREE.DoubleSide}))
 sector.castShadow=sector.receiveShadow=false
 sector.rotation.order='YXZ'
 sector.rotation.x=-Math.PI/2
 return sector
})
let comparison,stamp=0,which='second',selected=0,cam='close',playing=false,last=0,end=0,partner=0
const reportKeys=[...keys,'second','third']
const labels=[...measures,'RD270Q 正面','RD320U 正面']
function driveLabel(drive){
 return (drive.direction?(drive.direction===1?'顺时针':'逆时针')+' '+drive.period+' 秒一圈':'固定')+'，起始 '+drive.initial+'°'
}
function summary(){
 const {first,second,config,key,gains,losses,diff,title,data,fine}=comparison
 get('judgement').textContent=title
 get('headline').textContent=`${measures[config.goal]} ${signed(diff)} 次，新增 ${gains.length}，失去 ${losses.length}。`
 get('summary').innerHTML=table(['模拟访次','A','B','净变'],reportKeys.map((name,index)=>[
  (name===key?'● ':'')+labels[index],first.all[name],second.all[name],signed(second.all[name]-first.all[name])
 ]))
 const price=config.price
 get('budget').textContent=(price===null?'尚无本场成本报价。':`B 比 A 多花 ${price} 元。`+
  (diff>0?`每净增一次目标机会约 ${(price/diff).toFixed(2)} 元。`:'目标没有净增，不折算单次成本。'))+
  ' 先复核电源、防缠绕、承重、转动净空与现场可读性，再决定是否采购。'
 const directionRows=sides.map((name,side)=>{
  const before=first.bySide[side],after=second.bySide[side]
  return [name+(side===config.wall?' · 背墙':''),before.count,...keys.map(item=>before[item]+' → '+after[item])]
 })
 const coords=data.centers.map(position=>position.join(', ')).join(' ／ ')
 get('details').innerHTML=`<h3>分来向 · A → B</h3>${table(['入场','访次',...measures],directionRows)}
  <p>全场 ${data.count} 访次，主桌近区 ${first.all.nearby} 次，未通行 ${data.fail} 次仍留在全场分母。入场按北、东、南、西权重 ${config.inflow.join(' / ')} 分配，封闭面剔除后重分。${config.parallel?'三桌并排，屏幕同内容':'三桌错开，各自显示示例内容'}。西北角为原点，向东、向南的桌心坐标依型号顺序为 ${coords} 米。</p>
  <h3>怎样复现这次判断</h3>
  <p>搜索间隔上限从 0.05 秒缩短至 0.025 秒，${measures[config.goal]}复算为 ${fine[0]} → ${fine[1]} 次。若净变化方向不同，先保留 A。比间隔更短的进出仍可能漏检。</p>
  <p>A ${driveLabel(first.drive)}。B ${driveLabel(second.drive)}。俯视零度向南，正角偏东。两案支架角度均为 ${first.drive.swivel}°，仅 B 旋转时在主桌上装直径约 40 厘米、高 2.8 厘米的转盘，底座随整机转动，展桌不动。两案移开键鼠。RD270Q、RD320U 是虚拟对照款。</p>
  <p>同批种子 507，锁定入场时间、速度、路径、找款意图和去向。各访客沿原路线匀速通过，不叠加静态实验的规则停留。沿每段轨迹用全场时钟计算朝向，检测到进出时二分细化到 0.000001 秒，按连续区间计时。只在距桌心 2.25 米以内、与目标法线夹角不超过 70°、1.55 米眼高到区域中心无遮挡时累计。地面扇形只示意方向。每项每人最多记一次。</p>
  <p>正面连续 ≥ ${config.front} 秒，背环连续 ≥ ${config.rear} 秒，中断重新计时。双面各自达标，先背后正要求背环先达标且之后正面达标。同点两屏要求同一访客同时处于 RD280U 和至少一款对照屏正面范围，连续达到正面阈值。未模拟眼球、人体遮挡、阅读、灯光照墙或排队。绝对时钟与播放速度分离。</p>
  <p>此页无真人记录。请以相近时段轮换固定与旋转，人工核对实际停看顺序、时长和安全干扰。目标反向或出现风险时停止旋转。未测留资与销售。</p>`
}
function pause(){
 playing=false
 get('run').textContent='播放'
}
function render(){
 const {data}=comparison,plan=comparison[which]
 const drive=plan.drive,trip=data.trips[selected]
 const time=stamp-trip.arrival,pose=poseAt(trip,time)
 const turn=angleAt(drive,stamp)
 const targets=zones(data,drive,stamp)
 const arrange=()=>{
  main.swivel(drive.swivel)
  rotor.rotation.y=radians(turn)
  platter.visible=!!drive.direction
  main.monitor.root.position.y=drive.direction?plateHeight:0
  markers.forEach((sector,index)=>{
   const [east,,south,horizontal,vertical]=targets[index]
   sector.position.set(east-6,.012,south-4)
   sector.rotation.y=Math.atan2(-vertical,horizontal)
   sector.visible=get('showZones').checked
  })
 }
 const camera=cam==='eye'&&!pose?'3d':cam
 const {count}=stage(data,selected,time,camera,{arrange,heat:'none',cones:false,lines:false,inspect:true,partner,labels:camera==='3d',solo:camera==='eye'})
 get('stamp').textContent=`${which==='first'?'A':'B'} · 全场 ${stamp.toFixed(2)} 秒　整机 ${turn.toFixed(1)}°　支架 ${drive.swivel}°　${camera==='eye'?'定点检查':camera==='product'?'整机特写':'抽样 '+count+' 人'}`
 get('seek').value=stamp
 const choice=plan.visits[selected]
 const state=pose&&sample(data,drive,stamp,pose.at)
 const region=state?.pair?'两屏同点':state?.front?'正面范围':state?.rear?'背环范围':'范围外'
 get('visitorInfo').textContent=`#${trip.id} · ${sides[trip.from]}侧入场 · ${pose?region:'当前未在场'}。全程最长连续正面 ${choice.maximum.front.toFixed(1)} 秒，背环 ${choice.maximum.rear.toFixed(1)} 秒。`
 get('fixed').setAttribute('aria-pressed',which==='first')
 get('candidate').setAttribute('aria-pressed',which==='second')
 get('pair').disabled=!plan.all.pair
 document.querySelectorAll('[data-cam]').forEach(button=>button.setAttribute('aria-pressed',button.dataset.cam===cam))
}
function highlight(indices,version,key){
 if(!indices.length)return
 pause()
 which=version
 selected=indices[0]
 partner=key==='pair'?comparison[which].visits[selected].times.partner:0
 const trip=comparison.data.trips[selected]
 stamp=trip.arrival+comparison[which].visits[selected].times[key]
 cam='eye'
 render()
}
function calculate(){
 const values=new FormData(form)
 const number=key=>Number(values.get(key))
 const config={...defaultTrial,goal:number('goal'),front:number('front'),rear:number('rear'),price:values.get('price')===''?null:number('price'),wall:number('wall'),parallel:!!number('parallel')}
 const baseline={...fixed,initial:number('fixed'),swivel:number('swivel')}
 const candidate={direction:number('direction'),period:number('period'),initial:number('initial'),swivel:number('swivel')}
 pause()
 partner=0
 try{comparison=compareDrives(config,baseline,candidate)}catch(error){get('driveStatus').textContent=error.message;return}
 stage.stations.forEach((station,index)=>{
  station.monitor.head.getObjectByName('显示面').material=config.parallel?sharedArt[index?1:0]:originalArt[index]
 })
 const {data,gains,losses}=comparison
 end=Math.max(...data.trips.map(trip=>trip.arrival+trip.seconds))
 get('seek').max=end
 get('gain').disabled=!gains.length
 get('loss').disabled=!losses.length
 get('download').disabled=false
 get('driveStatus').textContent=`已计算 · A ${driveLabel(baseline)}　→　B ${driveLabel(candidate)}`
 if(!stamp){selected=gains[0]??losses[0]??22;stamp=data.trips[selected].arrival+data.trips[selected].seconds/2}
 summary()
 render()
}
form.oninput=()=>{get('download').disabled=true;get('driveStatus').textContent='参数尚未应用，画面和结果仍按上轮计算。'}
form.onsubmit=event=>{event.preventDefault();calculate()}
get('resetDrive').onclick=()=>{form.reset();form.elements.goal.selectedIndex=defaultTrial.goal;stamp=0;cam='close';which='second';get('speed').value=1;get('showZones').checked=true;calculate()}
get('fixed').onclick=()=>{pause();which='first';render()}
get('candidate').onclick=()=>{pause();which='second';render()}
get('run').onclick=()=>{
 if(playing)return pause()
 if(stamp>=end)stamp=0
 last=performance.now()
 playing=true
 get('run').textContent='暂停'
}
get('seek').oninput=()=>{pause();stamp=get('seek').valueAsNumber;render()}
get('showZones').onchange=render
document.querySelectorAll('[data-cam]').forEach(button=>button.onclick=()=>{cam=button.dataset.cam;render()})
get('gain').onclick=()=>highlight(comparison.gains,'second',comparison.key)
get('loss').onclick=()=>highlight(comparison.losses,'first',comparison.key)
get('pair').onclick=()=>highlight([comparison[which].visits.findIndex(visit=>visit.hit.pair)],which,'pair')
get('followNext').onclick=()=>{
 pause()
 partner=0
 const present=comparison.data.trips.filter(trip=>poseAt(trip,stamp-trip.arrival))
 if(!present.length)return
 selected=(present.find(trip=>trip.id>selected+1)||present[0]).id-1
 cam='eye'
 render()
}
get('download').onclick=()=>{
 const title=get('judgement').textContent
 const content=['headline','summary','budget','details'].map(id=>`<section>${get(id).innerHTML}</section>`).join('')
 const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · 易场转盘建议</title><style>body{font:16px/1.75 system-ui;color:#143f38;max-width:1060px;margin:4% auto;padding:2%}section{margin:14px 0}.sfscroll{overflow:auto}table{width:100%;text-align:left;white-space:nowrap}td,th{padding:6px;border-bottom:1px solid #ccd8d1}</style><body>易场　/　RD280U · 转盘选择 · 规则仿真<h1>${title}</h1><h2>${measures[comparison.config.goal]}</h2>${content}</body></html>`
 const anchor=document.createElement('a')
 anchor.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}))
 anchor.download=`易场-RD280U-${comparison.key}-${Date.now()}.html`
 document.body.append(anchor)
 anchor.click()
 anchor.remove()
 setTimeout(()=>URL.revokeObjectURL(anchor.href),30000)
}
function tick(now){
 if(playing&&now-last>=32){
  stamp=Math.min(end,stamp+(now-last)/1000*Number(get('speed').value))
  last=now
  render()
  if(stamp>=end)pause()
 }
 requestAnimationFrame(tick)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
calculate()
requestAnimationFrame(tick)
