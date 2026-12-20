import {simulate,weight,products,slots,names,start,score,delta,place,search,cohort,defaults,validate,
 metric,focus,sides,point,preferences,exitRatios,poseAt} from './engine.mjs'
import {originalAngles,trialAngles} from './specs.mjs'
import {visibleGuests} from './visitors.mjs'
import {short,goals,intents,signed,tone,describe,table,compareField,writeReport,version,verdict,reportName,
 emptyRecord,fieldRows,fieldNames,flowHead,flowRows,failures,directionTable,checkTable,kind,meter,coord,origins,
 settingName,appliedWeights,roundLabels,outcomes,rules} from './decision.mjs'
import {pixel,drawPlan,paint,col} from './floor.mjs'
import {createStage} from './walk.mjs'

const el=id=>document.getElementById('sf'+id)
const text=(id,value)=>el(id).textContent=value
const query=selector=>Array.from(document.getElementById('flow').querySelectorAll(selector))
const map=el('Map'),scene=el('Three')
const inputs=query('#sfWeights input[type=number]'),locks=query('.sflocks input')
const presets=[defaults.inflow,[5,5,85,5],[25,25,25,25]]
const initial=()=>({...defaults,angles:trialAngles})
const trial=start
let settings=initial(),layout=trial.slice(),mode='B',selected=0,lens='map',side=-1,visitor=22,time=5
let aligned=null
let original,alternative,shown,decision,artwork,stage,drag,batch,findings
let playing=false,last=0,animation=0,customPending=false,weightsPending=false,capPending=false
let source='只转 RD280U',activeId='',record=emptyRecord(),field,dirty=false,storageProblem=false,revision=0
const records=new Map(),history=[],fields=[]
const metrics=()=>metric(settings.goal)
const scope=result=>side<0?result:result.bySide[side]
const travelers=()=>shown.trips.filter(trip=>side<0||trip.from===side)
const pending=()=>customPending||weightsPending||capPending
const renderValue=num=>`<span class="${tone(num)}">${signed(num)}</span>`
const same=(first,second)=>JSON.stringify(first)===JSON.stringify(second)
const press=(button,active)=>button.setAttribute('aria-pressed',String(active))

function render(){
 const trip=shown.trips[visitor]
 time=Math.min(time,trip?.seconds||0)
 const pose=poseAt(trip,time)
 let count=0
 if(lens==='map'){
  paint(map,artwork,shown,visitor,time,drag,side,!!aligned)
  count=aligned?1:visibleGuests(shown,visitor,time,side).length
 }else count=stage(shown,visitor,time,lens,{heat:el('Heat').value,cones:el('Cones').checked,side,solo:!!aligned,inspect:!!aligned,lines:!aligned}).count
 el('Time').value=trip?.seconds?Math.round(time/trip.seconds*1000):0
 text('Clock',`${lens==='eye'?'第一视角':'抽样 '+count+' 人'} · ${time.toFixed(1)} s · ${pose?.action||'无路线'}`)
}
function tick(now){
 if(!playing)return
 if(!last)last=now
 if(lens==='map'?now-last>=15:stage.cinema.frameDue(now-last)){
  time=Math.min(shown.trips[visitor].seconds,time+(now-last)*Number(el('Speed').value)/1000)
  last=now
  render()
 }
 if(time>=shown.trips[visitor].seconds)toggle(false)
 else animation=requestAnimationFrame(tick)
}
function toggle(active){
 playing=active&&!!shown?.trips[visitor]?.path.length
 last=0
 cancelAnimationFrame(animation)
 const done=time>=shown?.trips[visitor]?.seconds
 if(playing){aligned=null;if(done)time=0;animation=requestAnimationFrame(tick);trace()}
 text('Play',playing?'暂停动线':done?'重播动线':'播放动线')
}
function trace(){
 const trip=shown.trips[visitor]
 const empty=!trip||!!trip.error
 for(const id of ['Play','Time'])el(id).disabled=empty
 el('Next').disabled=!trip
 el('Fail').disabled=!scope(shown).fail
 el('Visitor').value=trip?.id??''
 if(empty)toggle(false)
 if(!trip){
  text('Lens','无入场样本')
  text('Trace',side===settings.wall?'该面为背墙，不能进出。':'该面没有入场样本，仍可离场。')
  return
 }
 const intent=['直达出口','先到服务点','专程找'+short[trip.target]][trip.type]
 const seen=short.filter((_,index)=>trip.mask&(1<<index)).join('、')||'无'
 const port=(direction,node)=>node==null?'无可用出口':sides[direction]+coord(point(node))+' m'
 text('Lens',`${mode} 案　/　#${trip.id} · ${shown.env.angles[0]}° · ${aligned?(mode==='A'?'屏幕后侧':'进入可视区'):trip.error||intent}`)
 text('Trace',`${mode} 案 #${trip.id}　${port(trip.from,trip.source)} → ${port(trip.to,trip.dest)}　·　${intent}　·　`+
  (trip.error?'未通行，'+trip.error:`${trip.meters.toFixed(2)} m　·　经过 ${seen}`)+
  (aligned?` · 同点 ${coord(point(aligned.node))} m · A/B 抵达时刻分别为 ${aligned.A.toFixed(2)} / ${aligned.B.toFixed(2)} 秒。固定镜头检查，不代表注视。`:''))
}
function view(next){
 if(next!=='map'&&!stage){
  try{stage=createStage(scene)}catch{
   text('Notice','三维视图不可用，请检查 WebGL 2。平面仿真可继续。')
   next='map'
  }
 }
 lens=next
 if(stage)stage.cinema.control.hidden=lens==='map'
 query('[data-view]').forEach(button=>press(button,button.dataset.view===lens))
 map.hidden=lens!=='map'
 scene.hidden=el('Lens').hidden=!map.hidden
 trace()
 render()
}
function plan(){
 shown=mode==='A'?original:alternative
 if(!shown.trips[visitor]||side>=0&&shown.trips[visitor].from!==side)visitor=shown.trips.findIndex(trip=>side<0||trip.from===side)
 if(aligned)time=aligned[mode]
 artwork=drawPlan(shown,el('Heat').value,mode==='A'?-1:selected,false,metrics(),side,el('Cones').checked)
 query('[data-layout]').forEach(button=>press(button,button.dataset.layout===mode))
 const readonly=mode==='A'||pending()||settings.turnOnly
 el('Yaw').disabled=mode==='A'||pending()||dirty
 el('Tools').hidden=settings.turnOnly
 el('Pick').disabled=readonly
 map.classList.toggle('readonly',readonly)
 query('[data-slot]').forEach((button,slot)=>{
  const fill=shown.layout.indexOf(slot)
  press(button,shown.layout[selected]===slot)
  button.title=names[slot]+(fill<0?'空位':products[fill])
  button.setAttribute('aria-label','移至'+button.title)
  button.disabled=readonly||settings.locks[selected]||settings.locks[fill]===true
 })
 el('Exits').innerHTML=`<p>${mode} 案 · 去向列只计成功离场</p>`+table(flowHead,flowRows(shown))+
  `<p>每个来向的出口权重按北、东、南、西排列。${sides.map((name,index)=>name+' '+exitRatios(settings,index).join('/')).join('，')}。</p>`
 trace()
 render()
}
function lostTrip(product){
 return original.trips.findIndex((trip,index)=>{
  const next=alternative.trips[index]
  const counted=entry=>metrics()==='visible'?entry.visible&(1<<product):metrics()==='dwell'?
   entry.stops.some(stop=>stop.index===product&&stop.qualified):entry.mask&(1<<product)
  return (side<0||trip.from===side)&&!trip.error&&!next.error&&(metrics()!=='reach'||trip.target!==product)&&counted(trip)&&!counted(next)
 })
}
function followLoss(product){
 const index=lostTrip(product)
 if(index<0)return text('Notice','该来向暂无可回放的单款损失。')
 toggle(false)
 visitor=index
 aligned=null
 time=.37
 mode='A'
 readiness()
 plan()
 text('Notice',`#${index+1} 在 A 计入 ${short[product]} ${kind(settings.goal)}，在 B 未计入。切到 B 查看同一访次。原案只读。`)
}
function stats(){
 const first=scope(original),second=scope(alternative),loss=delta(first,second,settings.goal)
 const empty=!first.count
 query('[data-side]').forEach(button=>{
  const index=Number(button.dataset.side)
  press(button,index===side)
  button.textContent=index<0?'全场 '+original.count:sides[index]+' '+(settings.wall===index?'封闭':original.origins[index])
 })
 text('Population',`${side<0?'全场':sides[side]+'侧入场'} · ${first.count.toLocaleString('en-US')} / 1,000 模拟访次`)
 const diff=score(second,settings.goal)-score(first,settings.goal)
 text('Big',empty?'无样本':signed(diff))
 el('Big').className=empty?'':tone(diff)
 text('What',goals[settings.goal]+(empty?'':`　${score(first,settings.goal)} → ${score(second,settings.goal)}`))
 text('Metric',kind(settings.goal))
 el('Stats').innerHTML=short.map((name,index)=>{
  const action=loss[index]<0&&lostTrip(index)>=0?`<button class="sfloss" data-loss="${index}" aria-label="查看${name}损失访次">${signed(loss[index])} ↗</button>`:renderValue(loss[index])
  const format=value=>empty?'—':`${value} <small>${(100*value/first.count).toFixed(1)}%</small>`
  return `<tr><td><b style="color:${col(index)}">${names[layout[index]]} ${name}</b></td><td>${format(first[metrics()][index])}</td><td>${format(second[metrics()][index])}</td><td>${empty?'—':action}</td></tr>`
 }).join('')
 query('[data-loss]').forEach(button=>button.onclick=()=>followLoss(Number(button.dataset.loss)))
 const worst=loss.map((value,index)=>({value,index})).sort((left,right)=>left.value-right.value).find(item=>lostTrip(item.index)>=0)
 el('Lost').disabled=!worst
 el('Lost').onclick=()=>{if(worst)followLoss(worst.index)}
 text('ScopeText',(metrics()==='reach'?'已扣除专程找本款者。':'含专程找本款者。')+'每款每访次只计一次。'+(side>=0?'筛选只改变视图，全场建议不变。':'点下降数字可看同一访次。'))
 const rate=row=>row.all[0]?(100*row.dwell[0]/row.all[0]).toFixed(1)+'%':'—'
 const seconds=row=>row.dwell[0]?(row.duration[0]/row.dwell[0]).toFixed(1)+' 秒':'—'
 el('MainDwell').innerHTML=`<b>RD280U · 规则停留 ≥ ${settings.threshold} 秒</b><br>${first.dwell[0]} / ${first.all[0]} → ${second.dwell[0]} / ${second.all[0]} 近桌访次<br>停留率 ${rate(first)} → ${rate(second)}　均时 ${seconds(first)} → ${seconds(second)}`
 el('Outcomes').innerHTML=outcomes(first,second)
 text('Rules',(side<0?'全场':sides[side]+'侧入场')+` · 可视至少两款 ${first.visibleTwo} → ${second.visibleTwo} 次。`+rules(settings.threshold))
 text('Failure',`走不通 A ${first.fail} / B ${second.fail}。成功路线平均 ${meter(first.meters)} → ${meter(second.meters)}。`+
  (first.fail||second.fail?`A 为${failures(first)}，B 为${failures(second)}。失败留在分母内。`:''))
 el('Failure').classList.toggle('sfdown',!!(first.fail||second.fail))
 el('Break').innerHTML='<h4>当前来向 · 每款经过构成</h4>'+table(['A → B',...short],
  intents.map((name,column)=>[name,...short.map((_,index)=>first.groups[index][column]+'→'+second.groups[index][column])])
  .concat([['专程找本款',...short.map((_,index)=>first.direct[index]+'→'+second.direct[index])],
   ['总经过',...short.map((_,index)=>first.all[index]+'→'+second.all[index])]]))+
  `<p>入场中直达、逛展、找款分别为 ${first.types.join(' / ')} 次。经过至少两款 ${first.two} → ${second.two} 次。找款目标按商品身份保持不变。</p>`
}
function selectSide(index){
 toggle(false)
 aligned=null
 side=index
 stats()
 plan()
}
;['全场',...sides].forEach((label,index)=>{
 const button=document.createElement('button')
 button.dataset.side=index-1
 button.textContent=label
 button.onclick=()=>selectSide(index-1)
 el('Scope').append(button)
})
function publish(){
 const title=verdict(decision,field)
 text('Verdict',title)
 el('Verdict').classList.toggle('sfdown',!!field.paused)
 const searchText=findings?`按约束枚举 ${findings.count} 种，含原案 ${findings.passed} 种通过。`+
  (decision.n?'':`没有可行改善，保留 A。${findings.rejected.slice(0,2).join('，')}`):source+'，未重新寻优。'
 el('Result').innerHTML=(field.paused?`<p class="caution">${field.reasons.join('，')}。请先恢复 A。</p>`:'')+
  `<p><b>原预测 · 全场</b>　${decision.action}，目标 ${signed(decision.diff)} 次。</p>`+
  `<p>${decision.issues.join('，')}${decision.issues.length?'。':''}${decision.why}${decision.downside}</p>`+
  `<p class="caution">${decision.risk}</p><p class="sfsmall">${searchText}</p>`
 el('FieldState').innerHTML=field.html
}
function formValue(){
 return {directional:el('Directional').checked,rows:fields.map(line=>line.map(input=>input.validity.badInput?'invalid':input.value)),blocked:el('Blocked').checked}
}
function readiness(){
 el('Find').disabled=pending()||mode==='A'||dirty
 el('Export').disabled=pending()||dirty||storageProblem||!field?.ok
 el('Record').disabled=pending()||!dirty
 text('Status',pending()?'尚有输入未应用。图表仍按上次有效设置，暂不可导出。':dirty?'现场录入未应用，请到下方应用或清空。':storageProblem?'现场存档损坏，请复核或清空后再导出。':`第 ${revision} 轮 · ${settingName(settings)} · ${origins[settings.origin]}`)
}
function draft(){
 const input=formValue(),checked=compareField(input,original,alternative,settings)
 dirty=!same(input,record)
 readiness()
 el('Record').disabled=pending()||!dirty||!checked.ok||checked.empty
 text('Saved',!checked.ok?checked.html:dirty?'尚未应用，主面板仍显示上次有效结论。':'当前表单与已应用记录一致。')
}
function buildForm(directional){
 fields.length=0
 el('Directional').checked=directional
 el('Form').classList.toggle('directional',directional)
 const columns=fieldNames(directional)
 el('Form').innerHTML=['轮次',...columns].map(label=>`<b>${label}</b>`).join('')
 fieldRows(directional).forEach((label,row)=>{
  const header=document.createElement('b')
  header.textContent=label
  el('Form').append(header)
  fields.push(columns.map((name,index)=>{
   const input=document.createElement('input')
   input.type='number'
   input.step='1'
   input.min=index?'0':'1'
   input.max='100000'
   input.inputMode='numeric'
   input.placeholder='—'
   input.disabled=directional&&(settings.wall===row%4||index>=roundLabels.length&&index-roundLabels.length===settings.wall)
   input.setAttribute('aria-label',label+' '+name)
   input.oninput=draft
   el('Form').append(input)
   return input
  }))
 })
}
el('Directional').onchange=()=>{
 const next=el('Directional').checked
 if(fields.some(row=>row.some(input=>input.value!==''))&&!confirm('切换模式将清空本页表格。已应用的记录在再次应用前保留。')){
  el('Directional').checked=!next
  return
 }
 buildForm(next)
 draft()
}
el('Blocked').onchange=draft
function fillForm(input){
 buildForm(input.directional)
 fields.forEach((row,index)=>row.forEach((element,column)=>element.value=input.rows[index][column]))
 el('Blocked').checked=input.blocked
}
function syncField(){
 const id='respace.flow.'+version(layout,settings)
 if(activeId!==id){
  activeId=id
  storageProblem=false
  let saved=records.get(id),message='本轮没有已应用的现场记录。'
  let item=null
  if(!saved)try{
   item=localStorage.getItem(id)
  }catch{message='无法使用本机存储，仅在本页保留。'}
  if(item!=null)try{
   const payload=JSON.parse(item)
   if(payload?.id!==id||!compareField(payload.input,original,alternative,settings).ok)throw Error()
   saved=payload.input
  }catch{
   storageProblem=true
   message='此版本有无法校验的记录。请重新应用有效数据或清空本组。'
  }
  record=saved||emptyRecord()
  fillForm(record)
  dirty=false
  text('Saved',saved?'已恢复本版本的人工汇总。':message)
 }
 field=compareField(record,original,alternative,settings)
 publish()
 readiness()
}
el('Record').onclick=()=>{
 if(pending())return
 const input=formValue(),checked=compareField(input,original,alternative,settings)
 if(!checked.ok||checked.empty)return draft()
 field=checked
 storageProblem=false
 record=input
 records.set(activeId,input)
 dirty=false
 try{
  localStorage.setItem(activeId,JSON.stringify({id:activeId,input}))
  text('Saved','已应用并保存至本机。仅在相同版本恢复。')
 }catch{text('Saved','已应用，本机存储不可用，请下载建议单留存。')}
 publish()
 readiness()
}
el('Clear').onclick=()=>{
 if((!field.empty||storageProblem)&&!window.confirm('清除当前版本已保存的现场汇总？'))return
 storageProblem=false
 record=emptyRecord()
 records.set(activeId,record)
 fillForm(record)
 dirty=false
 try{localStorage.removeItem(activeId);text('Saved','本组已清空。')}
 catch{text('Saved','已清空页面记录，无法更改本机存储。')}
 syncField()
}
el('FieldLink').onclick=()=>{el('Field').open=true;el('Field').scrollIntoView({block:'start'})}
function remember(){
 const id=version(layout,settings)
 const existing=history.findIndex(entry=>entry.id===id)
 if(existing>=0)history.splice(existing,1)
 history.unshift({id,settings:structuredClone(settings),layout:layout.slice(),source,revision,diff:decision.diff})
 el('Records').replaceChildren(...history.map(entry=>{
  const button=document.createElement('button')
  button.textContent=`第 ${entry.revision} 轮　${settingName(entry.settings)}　${goals[entry.settings.goal]} ${signed(entry.diff)}　·　${entry.layout.map(slot=>slot+1).join(' / ')}`
  button.disabled=entry.id===id
  button.onclick=()=>{
   if(dirty&&!confirm('未应用的录入会丢失，仍要恢复其他版本吗？'))return
   settings=structuredClone(entry.settings)
   source=entry.source
   layout=entry.layout.slice()
   side=-1
   mode='B'
   customPending=weightsPending=capPending=false
   syncControls()
   update('已恢复这轮条件和位置，原案 A 保持只读。')
  }
  return button
 }))
}
function update(note,doSearch=false){
 toggle(false)
 aligned=null
 drag=null
 validate(settings)
 batch=cohort(settings)
 original=simulate(start,{...settings,angles:originalAngles},true,batch)
 findings=doSearch?search(start,settings,batch):null
 if(findings){
  layout=findings.best.layout.slice()
  settings={...settings,angles:findings.best.env.angles}
  el('Yaw').value=settings.angles[0]
  source='按目标枚举'
 }
 alternative=simulate(layout,settings,true,batch)
 decision=describe(original,alternative,settings)
 revision++
 text('CapTitle',(focus(settings.goal)<0?'每款':'其他每款')+'最多损失 / 千访')
 el('Directions').innerHTML=directionTable(original,alternative,settings.goal)
 el('Sensitivity').innerHTML='<h4>全场 · 固定摆位，只改一项假设</h4>'+checkTable(decision)+
  `<p>${preferences[settings.preference]}。入场权重依北东南西为 ${appliedWeights(settings)}。当前直达、逛展、找款为 ${settings.mix.join(' / ')}%。</p>`
 text('Notice',mode==='A'?'原案 A 只读，请切到 B 再调整。':note||'用「同位置看转屏」锁定机位，再切换 A / B。')
 el('Pick').selectedIndex=selected
 syncField()
 remember()
 stats()
 plan()
}
function rearrange(next,note){
 const repeat=!!findings&&!Object.hasOwn(next,'manual')
 delete next.manual
 try{validate(next)}catch(error){
  syncControls()
  readiness()
  plan()
  text('WeightState',`${error.message} 已保留原条件，请先调整权重。`)
  return
 }
 if(dirty&&!same(next,settings)&&!confirm('现场表单还未应用。切换条件将丢弃草稿，继续吗？')){
  syncControls()
  readiness()
  plan()
  return
 }
 settings=next
 if(settings.turnOnly)layout=start.slice()
 if(!repeat)source='手动方案'
 syncControls()
 update(note||(repeat?'按新条件重搜，所有限制保持生效。':'保留 B 的摆位，已在相同条件下重算两案。'),repeat)
}
function syncControls(){
 const {wall,inflow,pattern,preference,mix,origin,partition,goal,cap,limit}=settings
 press(el('Island'),wall<0)
 press(el('Back'),wall>=0)
 el('WallLabel').hidden=wall<0
 if(wall>=0)el('Wall').selectedIndex=wall
 inputs.forEach((input,index)=>{input.disabled=wall===index;input.value=inflow[index]})
 el('Pattern').selectedIndex=pattern
 el('Preference').selectedIndex=preference
 el('Partition').checked=partition
 const preset=presets.findIndex(values=>same(values,inflow))
 el('Preset').selectedIndex=preset<0?3:preset
 el('Goal').selectedIndex=goal
 el('Limit').value=limit
 el('Range').selectedIndex=settings.turnOnly?0:1
 el('Limit').disabled=settings.turnOnly
 el('Threshold').value=settings.threshold
 el('Yaw').value=settings.angles[0]
 el('Cap').value=cap
 locks.forEach((control,index)=>{control.checked=settings.locks[index];control.disabled=settings.turnOnly})
 el('Mix').selectedIndex=origin?3:weight.findIndex(values=>same(values,mix))
 el('Custom').hidden=!origin
 el('Fast').value=mix[0]
 el('Visit').value=mix[1]
 el('History').checked=origin===2
 text('Remaining','已应用 · 找款 '+mix[2]+'%')
 text('WeightState','开放边填 0 仍可离场，背墙不进出。')
 weightsPending=customPending=capPending=false
 el('Apply').disabled=el('Use').disabled=true
}
function conditional(next){
 if(pending()){
  if(!confirm('放弃尚未应用的条件，切换设置吗？')){
   const draftWeights=weightsPending&&inputs.map(input=>input.value)
   const draftMix=customPending&&[el('Fast').value,el('Visit').value,el('History').checked]
   const draftCap=capPending&&el('Cap').value
   syncControls()
   if(draftWeights){inputs.forEach((input,index)=>input.value=draftWeights[index]);weightsDraft()}
   if(draftMix){
    el('Mix').selectedIndex=3
    el('Custom').hidden=false
    el('Fast').value=draftMix[0]
    el('Visit').value=draftMix[1]
    el('History').checked=draftMix[2]
    customState()
   }
   if(draftCap!==false){el('Cap').value=draftCap;el('Cap').oninput()}
   readiness()
   plan()
   return
  }
 }
 rearrange({...settings,...next})
}
el('Goal').replaceChildren(...goals.map(label=>new Option(label)))
for(let angle=-15;angle<=15;angle+=5)el('Yaw').add(new Option(signed(angle)+'°',angle))
for(let seconds=1;seconds<=20;seconds++)el('Threshold').add(new Option(seconds+' 秒',seconds))
el('Range').onchange=()=>{
 const turnOnly=el('Range').selectedIndex===0
 conditional({turnOnly,locks:products.map(()=>turnOnly),limit:turnOnly?0:1})
}
el('Yaw').onchange=()=>conditional({angles:[Number(el('Yaw').value),0,0],manual:true})
el('Threshold').onchange=()=>conditional({threshold:Number(el('Threshold').value)})
el('Match').onclick=()=>{
 toggle(false)
 if(!same(layout,start))return text('Notice','桌位已不同。请先选择只转主屏，再用同一点比较。')
 for(const trip of original.trips){
  const index=trip.id-1,next=alternative.trips[index]
  if((side>=0&&trip.from!==side)||trip.error||next.error||trip.target===0||trip.visible&1||!(next.visible&1))continue
  const stop=next.stops.find(item=>item.index===0&&item.qualified&&original.field[next.path[item.step]].some(value=>value.index===0&&value.cosine<0))
  if(!stop)continue
  visitor=index
  aligned={node:trip.path[stop.step],A:trip.timeline[stop.step].arrived,B:next.timeline[stop.step].arrived}
  plan()
  view('eye')
  return text('Notice','锁定同一位置和镜头。切换 A / B 看屏幕朝向，播放或拖时间条退出对齐。')
 }
 text('Notice','当前来向和阈值没有从背面转入可视区并达标停留的配对访次。')
}
el('Island').onclick=()=>conditional({wall:-1})
el('Back').onclick=()=>conditional({wall:el('Wall').selectedIndex})
el('Wall').onchange=()=>conditional({wall:el('Wall').selectedIndex})
el('Pattern').onchange=()=>conditional({pattern:el('Pattern').selectedIndex})
el('Preference').onchange=()=>conditional({preference:el('Preference').selectedIndex})
el('Partition').onchange=()=>conditional({partition:el('Partition').checked})
el('Goal').onchange=()=>conditional({goal:el('Goal').selectedIndex})
el('Limit').onchange=()=>conditional({limit:Number(el('Limit').value)})
el('Preset').onchange=()=>conditional({inflow:presets[el('Preset').selectedIndex]})
locks.forEach(control=>control.onchange=()=>conditional({locks:locks.map(input=>input.checked)}))
el('Cap').oninput=()=>{
 capPending=!el('Cap').validity.valid||el('Cap').valueAsNumber!==settings.cap
 readiness()
}
el('Cap').onchange=()=>{
 if(!el('Cap').reportValidity())return
 capPending=false
 conditional({cap:el('Cap').valueAsNumber})
}
function weightsDraft(){
 const values=inputs.map(input=>input.valueAsNumber)
 const valid=inputs.every(input=>input.disabled||input.validity.valid)&&values.some((value,index)=>settings.wall!==index&&value>0)
 weightsPending=!same(values,settings.inflow)
 text('WeightState',!valid?'请填 0 至 10,000 的整数，开放面不能全为零。':weightsPending?'新权重尚未应用。':'开放边填 0 仍可离场，背墙不进出。')
 el('Apply').disabled=!weightsPending||!valid
 readiness()
}
inputs.forEach(input=>input.oninput=weightsDraft)
el('Apply').onclick=()=>{
 if(el('Apply').disabled)return
 weightsPending=false
 conditional({inflow:inputs.map(input=>input.valueAsNumber)})
}
function customState(){
 const fast=el('Fast'),visit=el('Visit'),remaining=100-fast.valueAsNumber-visit.valueAsNumber
 const valid=fast.validity.valid&&visit.validity.valid&&remaining>=0
 customPending=true
 el('Use').disabled=!valid
 text('Remaining',valid?'找款 '+remaining+'% · 尚未应用':'请输入 0 至 100 的整数，合计不能超过 100。')
 readiness()
}
el('Mix').onchange=()=>{
 if(el('Mix').selectedIndex===3){
  el('Custom').hidden=false
  customState()
 }else{
  customPending=false
  conditional({mix:weight[el('Mix').selectedIndex],origin:0})
 }
}
for(const id of ['Fast','Visit','History'])el(id).oninput=customState
el('Use').onclick=()=>{
 if(el('Use').disabled)return
 const fast=el('Fast').valueAsNumber,visit=el('Visit').valueAsNumber
 customPending=false
 conditional({mix:[fast,visit,100-fast-visit],origin:el('History').checked?2:1})
}
function changePosition(slot){
 if(mode==='A'||pending()||dirty||settings.turnOnly)return text('Notice','请在可编辑的 B 案选择搬桌，并先应用输入。')
 const dst=layout.indexOf(slot)
 if(settings.locks[selected]||settings.locks[dst])return text('Notice','所选款或目标位已锁定，请先解除锁定。')
 if(dst===selected)return plan()
 layout=place(layout,selected,slot)
 source='手动调整'
 update(products[selected]+' 移到 '+names[slot]+(dst<0?'。':'，与'+short[dst]+'互换。')+'按目标试排将从原案 A 重新搜索。')
}
slots.forEach((_,slot)=>{
 const button=document.createElement('button')
 button.textContent=names[slot]
 button.dataset.slot=slot
 button.onclick=()=>changePosition(slot)
 el('Slots').append(button)
})
function coords(event){
 const rect=map.getBoundingClientRect(),unit=Math.min(rect.width/1440,rect.height/960)
 return {x:(event.clientX-rect.x-rect.width/2)/unit+720,y:(event.clientY-rect.y-rect.height/2)/unit+480}
}
function nearest(pos){
 return slots.findIndex(slot=>{
  const [x,y]=pixel(slot)
  return Math.abs(x-pos.x)<164&&Math.abs(y-pos.y)<126
 })
}
map.onpointerdown=event=>{
 if(!event.isPrimary||event.button!==0)return
 if(settings.turnOnly)return text('Notice','当前只转主屏。选择「按当前角度搬桌」可拖动展桌。')
 if(mode==='A'||pending()||dirty)return text('Notice','原案 A 只读。请应用输入并切换到试排 B 再拖动。')
 const pos=coords(event),slot=nearest(pos)
 if(slot<0)return
 const index=layout.indexOf(slot)
 if(index<0)return changePosition(slot)
 selected=index
 el('Pick').selectedIndex=index
 plan()
 if(settings.locks[index])return text('Notice','该款锁定在原位。')
 drag={i:index,...pos}
 map.setPointerCapture(event.pointerId)
}
map.onpointermove=event=>{if(drag){Object.assign(drag,coords(event));render()}}
map.onpointerup=event=>{
 if(!drag)return
 const slot=nearest(coords(event))
 drag=null
 if(slot>=0)changePosition(slot)
 else{text('Notice','请放在六个编号位内，已保留上次摆法。');plan()}
 render()
}
map.onpointercancel=map.onlostpointercapture=()=>{if(drag){drag=null;render()}}
el('Pick').onchange=()=>{selected=el('Pick').selectedIndex;plan()}
el('Play').onclick=()=>toggle(!playing)
el('Time').oninput=()=>{aligned=null;time=el('Time').valueAsNumber*shown.trips[visitor].seconds/1000;toggle(false);trace();render()}
el('Next').onclick=()=>{
 const eligible=travelers()
 if(!eligible.length)return
 visitor=(eligible.find(trip=>trip.id>visitor+1)||eligible[0]).id-1
 aligned=null
 time=.03
 trace()
 render()
 toggle(!matchMedia('(prefers-reduced-motion: reduce)').matches)
}
el('Go').onclick=()=>{
 if(!el('Visitor').reportValidity())return
 visitor=el('Visitor').valueAsNumber-1
 time=0
 selectSide(-1)
}
el('Fail').onclick=()=>{
 const failed=travelers().find(trip=>trip.error)
 if(!failed)return
 visitor=failed.id-1
 aligned=null
 toggle(false)
 plan()
}
el('Heat').onchange=plan
el('Cones').onchange=plan
query('[data-layout]').forEach(button=>button.onclick=()=>{
 mode=button.dataset.layout
 toggle(false)
 readiness()
 plan()
 text('Notice',mode==='A'?'原案 A 只读，切到 B 可看同一访客。':aligned?'同一访客，同一位置和镜头。':'可调整 B 的屏幕朝向。')
})
query('[data-view]').forEach(button=>button.onclick=()=>view(button.dataset.view))
el('Find').onclick=()=>{
 if(mode==='A'||pending()||dirty)return
 update('按本轮限制搜索完成。切到 A 可看同一访次。',true)
}
el('Reset').onclick=()=>{
 if(dirty&&!confirm('重置时丢弃尚未应用的现场记录？'))return
 settings=initial()
 dirty=false
 activeId=''
 layout=trial.slice()
 selected=0
 visitor=22
 side=-1
 el('Wall').selectedIndex=0
 mode='B'
 time=5
 source='只转 RD280U'
 el('Heat').value='traffic'
 el('Cones').checked=true
 el('Speed').value='1'
 syncControls()
 update()
 view('3d')
}
el('Export').onclick=()=>{
 if(pending()||dirty||storageProblem||!field.ok)return
 if(activeId!=='respace.flow.'+version(layout,settings)||!same(original.env,{...settings,angles:originalAngles})||!same(alternative.env,settings)||
  !same(original.layout,start)||!same(alternative.layout,layout))return text('Status','条件和结果不一致，已阻止导出。请重置本轮。')
 const pics=[original,alternative].map(result=>drawPlan(result,'none',-1,true,metrics()).toDataURL('image/png'))
 const doc=writeReport(original,alternative,settings,decision,pics,field,record,source)
 const url=URL.createObjectURL(new Blob([doc],{type:'text/html;charset=utf-8'}))
 const anchor=document.createElement('a')
 anchor.href=url
 anchor.download=reportName(layout,settings,field)
 document.body.append(anchor)
 anchor.click()
 anchor.remove()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)toggle(false)})
syncControls()
update()
view('3d')
if(!matchMedia('(prefers-reduced-motion: reduce)').matches)toggle(true)
