import {createStudio} from './studio.mjs'
import {confirmRound,counterexample,decisionText,directionRows,labels,names,objectives,projectData,projectDefaults,projectVersion,rankRound} from './planner.mjs'
import {angleAt,fixed,sample} from './rotation.mjs'
import {poseAt,sides} from './engine.mjs'
import {choice,documentFor,evidence} from './handoff.mjs'
import {signed} from './decision.mjs'
import {openEditor} from './editor.mjs'
import {tablesFor} from './placement.mjs'
import {installAssistant} from './assistant-ui.mjs'
import {installProjects,saveProject,loadProject} from './projects.mjs'
import {installBlank} from './site-ui.mjs'
import {installBlankAssistant} from './blank-agent-ui.mjs'
import {installTeaAssistant} from './tea-agent-ui.mjs'
import {ceramicCase} from './tile-case.mjs'
import {prepareReplay} from './replay.mjs'

const get=id=>document.getElementById(id)
const text=(id,value)=>get(id).textContent=value
const pressed=(node,active)=>node.setAttribute('aria-pressed',String(active))
const form=get('settings'),fields=form.elements,panel=get('panel')
const quiet=matchMedia('(prefers-reduced-motion: reduce)')
const history=[]
const initialState=()=>({stamp:20.11,visitor:5,view:'close',partner:0,heat:false,cones:false,speed:1,playing:!quiet.matches,index:0})
let state=initialState(),config=structuredClone(projectDefaults),data=projectData(config)
let studio,worker,entry,replay,hold,editor,mode='intro',progress=[],last=0,stagedGoal=config.goal
let qualityMode='decision'
const solverUrl=URL.createObjectURL(new Blob([document.getElementById('solver').textContent],{type:'text/javascript'}))
const session=Date.now().toString(36).toUpperCase()
const endTime=()=>Math.max(...data.trips.map(trip=>trip.arrival+trip.seconds))
const goalButtons=()=>`<div class="goal">${[2,0,1,3,4].map(index=>`<button data-goal="${index}" aria-pressed="${index===stagedGoal}">${labels[index]}</button>`).join('')}</div>`
const action=(id,label,primary=false)=>`<button data-action="${id}" class="${primary?'primary':'text'}">${label}</button>`
const conditions=()=>`${config.wall===-1?'四面开放':sides[config.wall]+'侧背墙'} · ${config.placement?'自定桌位':config.parallel?'并排同内容':'三桌错开'} · 1,000 模拟访次`
const tell=message=>text('status',message)
const current=()=>hold?0:state.index
const holdButton=get('hold')
function toggle(play){
 state.playing=play
 last=performance.now()
 text('play',play?'暂停':'播放')
}
function showInfo(title,html){
 toggle(false)
 text('infoTitle',title)
 get('infoContent').innerHTML=html
 get('info').showModal()
 get('info').scrollTop=0
}
function sync(){
 get('time').max=endTime()
 get('time').value=state.stamp
 text('speed',state.speed+'×')
 pressed(get('heat'),state.heat)
 pressed(get('zones'),state.cones)
 document.querySelectorAll('[data-view]').forEach(button=>pressed(button,button.dataset.view===state.view))
 get('legend').hidden=!state.heat&&!state.cones
 text('legend',[state.heat?'橙色 · 累计经过':null,state.cones?'青色 · 正面　琥珀 · 背环方向':null].filter(Boolean).join('　'))
 const locked=!!replay||mode==='running'||!!editor
 for(const node of document.querySelectorAll('#stage button:not(#skip), #time, #conditions, #records, #place, #assistant, #rdBack'))node.disabled=locked
 get('skip').hidden=!replay
 holdButton.hidden=locked||!entry||!state.index
 toggle(state.playing)
}
function draw(now=performance.now()){
 if(!studio||get('rdApp').hidden)return
 if(editor){editor.render();return}
 const index=current(),plan=entry?.round.plans[index]
 const drive=plan?.drive??fixed
 const previous=replay?.previous
 const {count,pose}=studio.draw(data,state,drive,previous,previous?1-(now-replay.changed)/530:0)
 const angle=(angleAt(drive,state.stamp)+(data.env.placement?.[0].turn??0))%360
 get('time').value=state.stamp
 text('clock',`${state.stamp.toFixed(1)} s`)
 const shot=state.view==='eye'&&pose?`#${state.visitor+1} · 固定眼位`:state.view==='product'?'RD280U · 3∶2':`画面抽样 ${count} 人`
 const zone=pose&&state.view==='eye'?sample(data,drive,state.stamp,pose.at):null
 const region=zone?(zone.pair?'两屏同点':zone.front?'正面范围':zone.rear?'背环范围':'范围外'):shot
 text('shotTitle',`${replay?'候选回放 · ':''}${names[index]}　${angle.toFixed(1)}°`)
 text('shotNote',`${zone?'#'+(state.visitor+1)+' · ':''}${region}${drive.direction?' · '+drive.period+' 秒/圈':''}`)
}
function tick(now){
 if(replay){
  if(now-replay.changed>1180){
   if(!replay.queue.length)finishReplay()
   else{
    replay.previous=entry.round.plans[state.index].drive
    state.index=replay.queue.shift()
    replay.changed=now
    showPanel()
   }
  }
  draw(now)
 }else if(state.playing&&now-last>=32){
  state.stamp+=(now-last)*state.speed/1000
  last=now
  if(state.stamp>Number(get('time').max))state.stamp=0
  if(state.view==='eye'){
   const trip=data.trips[state.visitor]
   if(!poseAt(trip,state.stamp-trip.arrival)){state.view='close';state.partner=0;sync()}
  }
  draw(now)
 }
 requestAnimationFrame(tick)
}
function showPanel(){
 const step=mode==='intro'?0:entry?.confirmed?2:1
 document.querySelectorAll('.steps span').forEach((item,index)=>item.classList.toggle('active',index===step))
 tell('')
 if(mode==='intro'){
  panel.innerHTML=`<div class="homeBrand"><span>ReSpace 易场｜AI 商业空间体验仿真与陈列决策平台</span>
   <p>让 AI 在虚拟空间里反复试错，帮你在现实世界里少走弯路。</p></div>
   <div class="client"><b>明基</b><div>品牌负责人<small>客户变更 · 情景演示</small></div></div>
   <blockquote>程序员要看代码，也想让他们发现背面的灯环，要不要加个旋转展台？</blockquote>
   <p>${conditions()}</p><div class="intro">${action('solve','试排三种方案　→',true)}${action('free','跳过引导，自由设置')}
   <h3>这轮最看重什么？</h3>${goalButtons()}
   <p>正面连续 ${config.front} 秒，背环连续 ${config.rear} 秒。保持同一批人的来向和路线，比较固定、顺转和逆转。</p></div>
   <p class="muted">本地规则计算 · 未接摄像头<br>几何可视机会不能证明注视或读懂代码。</p>`
  return
 }
 if(mode==='running'){
  panel.innerHTML=`<div class="label">本地约束搜索</div><h1>让同一批访客走过三种方案</h1><p>${conditions()}</p>`+
   progress.map((all,index)=>`<p>${names[index]} · ${objectives[stagedGoal].metric} ${all[objectives[stagedGoal].key]} 次</p>`).join('')+
   '<p>正在逐段核对连续可视时间…</p>'
  return
 }
 const {round,ranking,confirmed,withdrawn}=entry
 const {key,best,rival,candidates,delta,metric}=ranking
 const result=decisionText(round,ranking)
 const maximum=Math.max(1,...candidates.map(item=>item.value))
 const rows=candidates.map(({index,value,eligible})=>`<button class="compare ${state.index===index?'current':''}" data-plan="${index}" ${replay?'disabled':''}>
  <span>${names[index]}</span><span class="track"><i style="width:${100*value/maximum}%"></i></span><b>${value}</b><em>${!eligible?'受限':index===best?'建议':'次'}</em></button>`).join('')
 if(replay){
  const current=candidates[state.index]
  panel.innerHTML=`<div class="label">真实候选回放 · 全场时钟已锁定</div><h1>${names[state.index]}</h1>
   <p>${metric} · 1,000 次入场</p>${rows}
   <p>${current.issues.join('、')||'通过本轮硬约束'}。半透明轮廓为上一个候选。</p>`
  return
 }
 const comparison=round.plans[rival].all,base=round.plans[0].all
 const worst=directionRows(round,rival,key).sort((left,right)=>left[5]-right[5])[0]
 const risk=worst[5]<0?`${worst[0]}侧减少最多，少 ${-worst[5]} 次。`:'各来向均无净损失。'
 const blockedAlt=candidates[rival].issues
 const active=history.find(item=>item.confirmed)
 const accepted=confirmed?`<div class="stamp"><b>已确认试摆 · ${choice(best)}</b><br>${entry.id}</div>`:
  active?`<p class="warn">当前有效单 ${active.id}。确认新方案会替代该单。</p>`:''
 panel.innerHTML=`${accepted}<div class="label">${withdrawn?'已撤回 · ':''}${conditions()}</div>
  <h1>${result.title}</h1><p>${result.action}</p>${confirmed?'':goalButtons()}
  <div class="metricDefinition"><b>${result.target}</b><br>${result.metricDefinition}<br>${result.hardConstraint}</div>
  <p class="muted">指标口径：${metric} · 分母为 1,000 次模拟入场，点方案看机位</p>${rows}
  ${candidates.some(item=>item.issues.length)?`<p class="warn">${candidates.filter(item=>item.issues.length).map(item=>'ABC'[item.index]+' '+item.issues.join('、')).join('。')}</p>`:''}
  ${blockedAlt.length?`<p class="warn">${names[rival]} 只作受限参照，不采用：${blockedAlt.join('；')}。</p>`:
  `<h3>${names[rival]} 相对固定方案</h3>
  <p>正面 ${signed(comparison.front-base.front)} 次，背环 ${signed(comparison.rear-base.rear)} 次。${risk}</p>
  <div class="people"><button data-person="gains" ${delta.gains.length?'':'disabled'}>看新增 ${delta.gains.length} 次</button>
   <button data-person="losses" ${delta.losses.length?'':'disabled'}>看失去 ${delta.losses.length} 次</button></div>`}
  <div class="acts">${confirmed?action('export','下载已确认建议单　↓',true)+action('withdraw','撤回确认'):
   (best<0?action('edit','调整限制',true):action('approve',(active?'替换为方案 ':'确认试摆方案 ')+['A','B','C'][best],true))+action('again','再次回放')}
   ${action('review','核对依据')}</div><p class="muted">本地规则搜索 · 仅计几何机会</p>`
}
function chooseView(view){
 tell('')
 state.view=view
 state.partner=0
 if(view==='eye'){
  const trip=data.trips[state.visitor]
  if(!poseAt(trip,state.stamp-trip.arrival))nextVisitor()
 }
 sync()
 draw()
}
function nextVisitor(){
 const present=data.trips.filter(trip=>poseAt(trip,state.stamp-trip.arrival))
 if(!present.length){tell('这一刻没有访客在场，请调整时间。');state.view='3d';return}
 state.visitor=(present.find(trip=>trip.id>state.visitor+1)||present[0]).id-1
 state.view='eye'
 state.partner=0
}
function finishReplay(){
 replay=null
 state.index=Math.max(0,entry.ranking.best)
 showPanel()
 sync()
 draw()
}
function startReplay(){
 toggle(false)
 state=prepareReplay(state)
 const phase=state.stamp/config.period%1
 if(Math.abs(Math.sin(phase*2*Math.PI))<.38){
  state.stamp=(Math.floor(state.stamp/config.period)+.34)*config.period
  if(state.stamp>endTime())state.stamp-=config.period
 }
 if(quiet.matches)return finishReplay()
 replay={queue:[1,2],changed:performance.now(),previous:null}
 showPanel()
 sync()
 draw()
}
function newEntry(round,goal){
 stagedGoal=goal
 entry={round,ranking:rankRound(round,goal),id:`RD-${session}-${history.length+1}`,confirmed:false,withdrawn:false}
 history.push(entry)
 mode='results'
}
function run(next,study=null){
 const configNext={...next,goal:stagedGoal}
 const input=projectData(configNext)
 if(layoutChanged(config,configNext))invalidateLayout()
 closeEditor()
 toggle(false)
 replay=null
 hold=false
 mode='running'
 progress=[]
 worker?.terminate()
 showPanel()
 sync()
 const fail=message=>{
  worker?.terminate()
  mode=entry?'results':'intro'
  showPanel()
  sync()
  tell(`试排失败，未采用新结果。${message}`)
 }
 try{
  worker=new Worker(solverUrl)
  worker.onerror=event=>{event.preventDefault();fail(event.message||'浏览器无法运行本地计算线程。')}
  worker.onmessage=event=>{
   const {error,round,index,all}=event.data
   if(error)return fail(error)
   if(!round){progress[index]=all;showPanel();return}
   worker.terminate()
   worker=null
   data=input
   config=configNext
   if(study)round.study=study
   newEntry(round,stagedGoal)
   startReplay()
  }
  worker.postMessage(configNext)
 }catch(error){fail(error.message)}
}
function inspectPerson(type){
 const {ranking,round}=entry
 const found=counterexample(round,ranking,type)
 if(!found)return
 toggle(false)
 state.index=ranking.rival
 state.visitor=found.index
 state.view='eye'
 state.partner=found.partner
 state.stamp=data.trips[found.index].arrival+found.time
 showPanel();sync();draw()
 tell(`#${found.index+1} 在 ${names[found.success]} 达标。${found.note}。按住看原案，对照同一时刻和焦距。`)
}
function download(){
 if(!entry.confirmed)return
 const anchor=document.createElement('a')
 anchor.download=`易场-${entry.id}-试摆建议单.html`
 anchor.href=URL.createObjectURL(new Blob([documentFor(entry)],{type:'text/html;charset=utf-8'}))
 document.body.append(anchor);anchor.click();anchor.remove()
 setTimeout(()=>URL.revokeObjectURL(anchor.href),60000)
}
const lockWall=()=>sides.forEach((_,side)=>fields['flow'+side].disabled=Number(fields.wall.value)===side)
get('weights').innerHTML=sides.map((name,side)=>`<label>${name}<input name="flow${side}" type="number" min="0" max="10000" required></label>`).join('')
fields.wall.onchange=lockWall
function settings(){
 toggle(false)
 for(const key of ['wall','period','initial','front','rear','cap','minimum','price'])fields[key].value=config[key]??''
 fields.lock.checked=config.lock
 fields.parallel.value=Number(config.parallel)
 config.inflow.forEach((value,index)=>fields['flow'+index].value=value)
 lockWall()
 text('formError','')
 get('options').showModal()
}
form.onsubmit=event=>{
 event.preventDefault()
 const next={...config,parallel:!!Number(fields.parallel.value),lock:fields.lock.checked,
  inflow:sides.map((_,index)=>Number(fields['flow'+index].value)),price:fields.price.value===''?null:fields.price.valueAsNumber}
 for(const key of ['wall','period','initial','front','rear','cap','minimum'])next[key]=Number(fields[key].value)
 if(next.parallel!==config.parallel){
  if(tablesFor(config).some(table=>table.locked))return text('formError','已有桌位锁定。请先在移动测距中解锁，再切换布局。')
  delete next.placement
  delete next.focusTable
 }
 try{run(next);get('options').close()}catch(error){text('formError',error.message)}
}
function closeEditor(){
 editor?.close()
 editor=null
}
function invalidateLayout(){
 history.forEach(item=>{
  item.invalid=true
  if(item.confirmed){item.confirmed=false;item.withdrawn=true}
 })
 entry=null
 mode='intro'
}
function layoutChanged(before,after){
 return before.wall!==after.wall||before.parallel!==after.parallel||JSON.stringify(tablesFor(before))!==JSON.stringify(tablesFor(after))
}
get('place').onclick=()=>{
 if(!studio)return tell('三维不可用，无法测距。')
 toggle(false)
 tell('')
 document.querySelectorAll('.steps span').forEach((item,index)=>item.classList.toggle('active',index===1))
 editor=openEditor({data,config,studio,invalidate:invalidateLayout,
  commit:next=>{try{run(next)}catch(error){tell(error.message)}},
  leave:()=>{closeEditor();showPanel();sync();draw()}})
 sync()
 document.querySelector('aside').scrollTop=0
}
function restart(){
 closeEditor()
 if(layoutChanged(config,projectDefaults))invalidateLayout()
 worker?.terminate()
 worker=null
 hold=false
 replay=null
 state=initialState()
 config=structuredClone(projectDefaults)
 stagedGoal=config.goal
 data=projectData(config)
 entry=null
 mode='intro'
 showPanel();sync();draw()
 window.scrollTo(0,0)
 document.querySelector('aside').scrollTop=0
}
panel.onclick=event=>{
 const button=event.target.closest('button')
 if(!button||replay||editor||mode==='running')return
 const {goal,plan,action:command,person}=button.dataset
 if(goal!=null){
  stagedGoal=Number(goal)
  if(entry){
   newEntry(entry.round,stagedGoal)
   state.index=Math.max(0,entry.ranking.best)
   sync();draw()
  }
  showPanel()
 }else if(plan!=null){
  toggle(false)
  state.index=Number(plan)
  showPanel();sync();draw()
 }else if(person)inspectPerson(person)
 else if(command==='solve')run(config)
 else if(command==='again')startReplay()
 else if(command==='review')showInfo('原始计算与执行依据',evidence(entry))
 else if(command==='edit'||command==='free')settings()
 else if(command==='approve'&&entry.ranking.best>=0){
  entry=confirmRound(history,entry,`RD-${session}-${history.length+1}`)
  state.index=entry.ranking.best
  toggle(false);showPanel();sync();draw()
 }else if(command==='withdraw'){
  entry.confirmed=false;entry.withdrawn=true
  showPanel();tell('本轮确认已撤回。已下载文件请通知现场停用。')
 }else if(command==='export')download()
}
get('records').onclick=()=>showInfo('本次打开期间的试排记录',
 '<div class="acts"><button id="saveRD">保存当前条件</button><button id="loadRD">读取并重算</button></div><p id="rdStorage" role="status"></p>'+
 (history.length?history.map((item,index)=>`<button data-history="${index}" class="record">${item.id}　${item.ranking.metric}　${choice(item.ranking.best)}　${item.invalid?'已失效 · 仅查看':item.confirmed?'已确认':item.withdrawn?'已撤回':'待确认'}</button>`).reverse().join(''):'<p>还没有试排。点「试排三种方案」开始。</p>'))
get('infoContent').onclick=event=>{
 if(event.target.id==='saveRD')return text('rdStorage',saveProject('rd',{...config,goal:stagedGoal}))
 if(event.target.id==='loadRD'){
  try{
   const saved=loadProject('rd')
   const next=Object.fromEntries([...Object.keys(projectDefaults),'placement','focusTable'].map(key=>[key,saved[key]]))
   if(next.focusTable!==undefined&&![0,1,2].includes(next.focusTable))throw Error('保存的展台编号无效。')
   projectData(next)
   stagedGoal=next.goal;run(next);get('info').close()
  }catch(error){text('rdStorage',error.message)}
  return
 }
 const node=event.target.closest('[data-history]')
 if(!node)return
 const previous=history[Number(node.dataset.history)]
 if(previous.invalid){
  text('infoTitle','旧桌位 · 已失效')
  get('infoContent').innerHTML=evidence(previous)
  return
 }
 entry=previous
 config=entry.round.config
 stagedGoal=entry.ranking.goal
 data=projectData(config)
 state=initialState()
 state.playing=false
 state.index=Math.max(0,entry.ranking.best)
 mode='results'
 get('info').close()
 showPanel();sync();draw()
}
document.querySelectorAll('[data-close]').forEach(button=>button.onclick=()=>button.closest('dialog').close())
document.querySelectorAll('[data-view]').forEach(button=>button.onclick=()=>chooseView(button.dataset.view))
get('conditions').onclick=settings
get('restart').onclick=restart
get('skip').onclick=finishReplay
get('play').onclick=()=>toggle(!state.playing)
get('speed').onclick=()=>{state.speed=state.speed===1?2:state.speed===2?.5:1;sync()}
get('time').oninput=()=>{
 toggle(false);tell('');state.stamp=get('time').valueAsNumber
 if(state.view==='eye'){
  const trip=data.trips[state.visitor]
  if(!poseAt(trip,state.stamp-trip.arrival))nextVisitor()
 }
 sync();draw()
}
get('next').onclick=()=>{toggle(false);tell('');nextVisitor();sync();draw()}
get('heat').onclick=()=>{state.heat=!state.heat;chooseView('3d')}
get('zones').onclick=()=>{state.cones=!state.cones;chooseView('3d')}
get('quality').onclick=()=>{qualityMode=studio.setQuality(qualityMode==='cinematic'?'decision':'cinematic');get('rdApp').classList.toggle('filmMode',qualityMode==='cinematic');get('quality').textContent=qualityMode==='cinematic'?'决策模式':'电影模式';pressed(get('quality'),qualityMode==='cinematic');draw()}
function compare(active){
 if(hold===active)return
 hold=active
 toggle(false)
 text('hold',hold?'原案 A · 松开返回':'按住看原案')
 draw()
}
holdButton.onpointerdown=event=>{holdButton.setPointerCapture(event.pointerId);compare(true)}
holdButton.onlostpointercapture=holdButton.onpointerup=holdButton.onpointercancel=()=>compare(false)
holdButton.onkeydown=event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();compare(true)}}
holdButton.onkeyup=holdButton.onblur=()=>compare(false)
window.onblur=()=>{if(hold)compare(false)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)toggle(false)})
try{
studio=createStudio(get('space'))
studio.setQuality('decision')
 installAssistant({readProject:()=>({config}),adopt:({config:next,version,study})=>{
  if(projectVersion(config)!==version)return tell('这份建议已过期，请重新试排。')
  stagedGoal=1
  run(next,study)
 }})
 new ResizeObserver(()=>{if(!get('rdApp').hidden){studio.setSize();draw()}}).observe(get('stage'))
 showPanel();sync();draw()
 requestAnimationFrame(tick)
}catch(error){
 text('shotTitle','三维场景加载失败')
 text('shotNote','请使用支持 WebGL 2 的浏览器')
 showPanel()
 tell(error.message)
}
let resumePlayback=false
 const projectNavigation=installProjects({
 cover(){studio.draw(data,{...state,view:'product'},fixed)},
 visible(active){
  if(!active){
   if(state.playing)resumePlayback=true
   toggle(false)
  }else{
   studio?.setSize();toggle(resumePlayback);resumePlayback=false;draw()
  }
 }
})
const blankNavigation=installBlank({openHub:()=>projectNavigation.open(get('hub'))})
installBlankAssistant({readProject:blankNavigation.readProject,preview:blankNavigation.previewAgent,adopt:blankNavigation.adoptAgent,drawPreview:blankNavigation.drawPreview})
installTeaAssistant({readGallery:projectNavigation.readGallery,adoptGallery:projectNavigation.adoptGallery})
get('openBlank').onclick=()=>blankNavigation.open()
get('openTile').onclick=()=>blankNavigation.open(ceramicCase())
