import {galleryStage} from './ceramics.mjs'
import {initialGallery,galleryItems,galleryHeights,galleryEye,galleryGoals,gallerySlotNames,gallerySlots,gallerySizes,validateGallery,runGallery,rankGallery,witness} from './gallery.mjs'
import {galleryDocument,galleryEvidence,measures,titleOf} from './gallery-report.mjs'
import {cardinal,facing} from './placement.mjs'
import {galleryVersion} from '../assistant/gallery.mjs'

const get=id=>document.getElementById(id)
const fmt=value=>value.toFixed(2)
const button=(key,text,main=false)=>`<button data-tea="${key}" class="${main?'primary':'ghost'}">${text}</button>`
const options=(items,selected)=>items.map(([key,label])=>`<option value="${key}" ${key===selected?'selected':''}>${label}</option>`).join('')
const indexed=items=>items.map((label,index)=>[index,label])
const field=(name,title,items,current)=>`<label>${title}<select name="${name}">${options(items,current)}</select></label>`
const number=(name,title,value,max=1000)=>`<label>${title}<input name="${name}" type="number" min="0" max="${max}" step="1" required value="${value}"></label>`
const saveKey=key=>'respace.demo.2.'+key
export function saveProject(key,value){
 try{localStorage.setItem(saveKey(key),JSON.stringify(value));return '已在本机保存原案与条件。确认单请另行下载。'}
 catch{return '浏览器不允许保存。本页仍保留进度。'}
}
export function loadProject(key){
 const value=localStorage.getItem(saveKey(key))
 if(!value)throw Error('这台设备尚未保存此项目。')
 return JSON.parse(value)
}

export function installProjects(rd){
 const hub=get('hub'),tea=get('teaApp'),display=get('rdApp'),panel=get('teaPanel')
 const dialog=get('teaDialog'),body=get('teaBody')
 const quiet=matchMedia('(prefers-reduced-motion: reduce)')
 const message=text=>get('teaMessage').textContent=text
 const current=()=>result?.candidates[holding?0:selected]?.setup??setup
 let stage,setup=initialGallery(),result,selected=0,holding=false,id='',undo=null,active=false,qualityMode='decision'
 const state={view:'detail',stamp:20.11,visitor:20,zone:false,traffic:false,playing:false}
 let last=0,frame=0
 const play=enabled=>{
  state.playing=enabled;last=performance.now()
  get('teaPlay').textContent=enabled?'暂停':'播放'
 }
 function draw(){
  if(!stage||!active)return
  const shown=current(),primary=shown.exhibits[shown.primary]
  const {count,pose,trip,endTime}=stage.draw(shown,state)
  get('teaTime').max=Math.ceil(Math.max(endTime,result?.baseline.endTime??0,result?.candidates[selected].metrics.endTime??0)*100)/100
  get('teaTime').value=state.stamp
  get('teaClock').textContent=state.stamp.toFixed(1)+' s'
  get('teaTitle').textContent=`${!result||holding||!selected?'原案':selected===result.bestIndex?'建议':'对照'} · ${titleOf(primary)}　${fmt(primary.height)} m　朝${facing(primary.turn)}`
  const overview=state.view==='hall'||state.view==='eye'&&!pose
  get('teaNote').textContent=overview?`抽样 ${count} 人 · #${trip.id} ${trip.error?'未通行':'深绿路径'}${state.zone?' · 青色可视':''}${state.traffic?' · 橙色经过':''}`:
   state.view==='eye'?`#${trip.id} · 眼高 ${fmt(shown.eyeHeight)} m · 朝向展品`:`${galleryItems[primary.item].craft} · 展品近景`
  get('teaHold').hidden=!selected
  get('teaZone').setAttribute('aria-pressed',state.zone)
  get('teaHeat').setAttribute('aria-pressed',state.traffic)
  document.querySelectorAll('[data-tea-view]').forEach(node=>node.setAttribute('aria-pressed',node.dataset.teaView===state.view))
 }
 function tick(now){
  if(!active)return
  if(state.playing&&now-last>36){
   state.stamp=(state.stamp+Math.min(.2,(now-last)/1000))%Number(get('teaTime').max)
   last=now;draw()
  }
  frame=requestAnimationFrame(tick)
 }
 function render(){
  const focus=setup.exhibits[setup.primary],name=titleOf(focus)
  const goal=`<div class="fields">${field('objective','本轮目标',indexed(galleryGoals),setup.goal)}${field('eyes','观察眼高 · m',galleryEye.map(value=>[value,fmt(value)]),setup.eyeHeight)}</div>
   <div class="goal">${['仅比台高','换位 / 转向 / 台高'].map((label,index)=>`<button data-scope="${index}" aria-pressed="${setup.heightOnly===(index===0)}">${label}</button>`).join('')}</div>`
  const head=`<div class="label">山月集　/　${setup.wall<0?'四面开放':cardinal[setup.wall]+'侧背墙'}　/　1,000 模拟访次</div>`
  const question=setup.heightOnly?`隔屏要留下。调整台高，能让更多人看见${name}吗？`:`隔屏不动，${name}摆在哪、朝哪边更合适？`
  let content=`<blockquote>${question}</blockquote>
   <p>主展品 · ${name}　${gallerySlotNames[focus.slot]}，高 ${fmt(focus.height)} m，朝${facing(focus.turn)}。${focus.locked?'主台已锁定，只核验原案。':'另外两台不动。'}</p>${goal}
   ${button('run','开始试排　→',true)}<p>从展品与场地更换器物、台面尺寸、来向和限制。移动测距可选点位，核对四边距离。</p>`
  if(result){
   const {candidates,best,bestIndex,eligibleCount,baseline}=result
   const choices=setup.heightOnly?candidates.map((_,index)=>index):[...new Set([0,bestIndex,selected,...candidates.map((_,index)=>index).sort((left,right)=>candidates[right].score-candidates[left].score)])].filter(index=>index>=0).slice(0,4)
   const maximum=Math.max(1,...candidates.map(row=>row.score))
   const rows=choices.map(index=>{
    const row=candidates[index],item=row.setup.exhibits[setup.primary]
    return `<button class="compare ${index===selected?'current':''}" data-candidate="${index}"><span>${!index?'原案 ':setup.heightOnly?'':gallerySlotNames[item.slot]+'·'+facing(item.turn)+' '}${fmt(item.height)} m</span><span class="track"><i style="width:${100*row.score/maximum}%"></i></span><b>${row.score}</b><em>${index===bestIndex?'建议':row.eligible?'通过':'受限'}</em></button>`
   }).join('')
   const gain=best?.metrics.seen[setup.primary].filter((hit,index)=>hit&&!baseline.seen[setup.primary][index]).length??0
   const loss=best?baseline.visible[setup.primary]+gain-best.metrics.visible[setup.primary]:0
   const why=candidates[selected].issues.join('，')
   const method=focus.locked?'主台已锁定，仅核验原案。':setup.heightOnly?'同路线，只改台高。':'按新点位和朝向重新寻路。'
   const tied=best&&candidates.some(row=>row!==best&&row.eligible&&row.score===best.score)
   content=`${id?`<div class="stamp">已确认试摆 · ${id}</div>`:''}
    <h1>${best?name+' · '+best.changed:'没有符合限制的方案'}</h1>
    <p>${result.goalLabel}，${eligibleCount} / ${candidates.length} 案合格。${best?`目标 ${candidates[0].score} → ${best.score} 次。${method}`:'不放宽限制，不执行。'}</p>
    <p class="muted">眼高 ${fmt(setup.eyeHeight)} m · 展示面以台签朝向为准。${tied?'同分优先原案，再选改动少的方案，台高仍并列时优先低台。':''}</p>
    ${rows}${why?`<p class="warn">${why}</p>`:''}
    <p>${best?`建议相对原案，${name}新增 ${gain} 次，失去 ${loss} 次。`:'请检查保底、锁位和其他展品损失上限。'}当前预览未通行 ${candidates[selected].metrics.fail} 次。</p>
    <div class="acts">${gain&&setup.heightOnly?button('witness','看差异访客'):''}${button('review','全部候选与得失')}</div>
    <div class="acts">${id?(selected===bestIndex?button('download','下载已确认建议单',true):button('approve','返回已确认位置',true))+button('withdraw','撤回确认'):best?button('approve',selected===bestIndex?'确认建议方案':'回到建议方案',true):button('limits','调整限制',true)}</div>
    ${id?'':goal+button('run','再试一轮')}`
  }
  panel.innerHTML=head+content+`<p class="muted">几何可视 · 不代表注视或停留。茶器使用本地规则计算，Pi 仅支持明基选址。</p>
   <div class="acts">${button('save','保存原案')}${button('restore','读取原案')}${undo?button('undo','撤销修改'):''}</div>`
  draw()
 }
 function change(next,remember=true){
  validateGallery(next)
  if(remember)undo=setup
  const old=id
  setup=next;result=null;selected=0;id='';holding=false
  state.view='hall';state.stamp=20.11;state.visitor=20;play(false);render()
  message(old?`条件已变，${old} 失效。已下载单请通知停用。`:'已按原案更新预览，请重新试排。')
 }
 function show(title,html){
  play(false);get('teaHeading').textContent=title;body.innerHTML=html
  dialog.showModal();dialog.scrollTop=0
 }
 function edit(map=false,primary=setup.primary){
  const focus=setup.exhibits[primary]
  const {diagram,margins}=measures({...setup,primary})
  const allowed=galleryItems.map((item,index)=>[index,item.name]).filter(([index])=>!setup.exhibits.some((other,station)=>station!==primary&&other.item===index))
  show(map?'移动与测距 · 原案':'展品与场地 · 原案',`<form id="teaForm">
   ${map?`<div id="teaPlan">${diagram}</div><p id="teaMargins">${cardinal.map((side,index)=>side+' '+margins[index]).join('　')} m</p><p>从展台外缘量至展位边界，单位米。仅移动到未占用的展示点。</p>`:''}
   <div class="fields">${field('primary','主展台 · 切换后再编辑',indexed(setup.exhibits.map((item,index)=>`${index+1} · ${titleOf(item)}`)),primary)}
   <label>本台设置<select name="locked">${options([[0,'允许调整'],[1,'锁定本台']],Number(focus.locked))}</select></label></div>
   <fieldset ${focus.locked?'disabled':''}><legend>展台 ${primary+1} · ${titleOf(focus)}</legend>
   <div class="fields">${field('item','陈列器物',allowed,focus.item)}
   ${field('size','台面宽 × 深 · m',indexed(gallerySizes.map(pair=>pair.map(fmt).join(' × '))),focus.size)}
   ${field('slot','展示点 · 距西 / 距北',indexed(gallerySlotNames.map((name,index)=>name+' '+gallerySlots[index].join(' / '))).filter(([index])=>!setup.exhibits.some((other,station)=>station!==primary&&other.slot===index)),focus.slot)}
   ${field('turn','展示面',[0,90,180,270].map(turn=>[turn,facing(turn)]),focus.turn)}
   ${field('height','原案台高 · m',galleryHeights.map(value=>[value,fmt(value)]),focus.height)}</div></fieldset>
   ${map?'':`<div class="fields">${field('wall','开放边',[[-1,'四面开放'],...indexed(cardinal.map(side=>side+'侧背墙'))],setup.wall)}
   ${number('minimum','主款可视保底',setup.minimum)}${number('cap','其他每款可视损失上限',setup.cap)}</div>
   <p>来向权重 · 开放边为零时仍可离场</p><div class="fields teaWeights">${cardinal.map((side,index)=>number('weight'+index,side,setup.inflow[index],10000)).join('')}</div>`}
   <p id="teaError" class="warn" role="alert"></p><button class="primary">应用到原案并清除旧结果</button></form>`)
  const form=get('teaForm'),fields=form.elements
  const draft=()=>{
   const next=structuredClone({...setup,primary}),display=next.exhibits[primary]
   display.locked=fields.locked.value==='1'
   if(!focus.locked)for(const key of ['slot','turn','item','size','height'])display[key]=Number(fields.namedItem(key).value)
   if(!map){
    next.wall=Number(fields.wall.value)
    next.inflow=cardinal.map((_,index)=>Number(fields['weight'+index].value))
    next.minimum=fields.minimum.valueAsNumber;next.cap=fields.cap.valueAsNumber
   }
   return next
  }
  const sync=()=>{
   if(!map)cardinal.forEach((_,index)=>fields['weight'+index].disabled=Number(fields.wall.value)===index)
   else{
    const {diagram,margins}=measures(draft())
    get('teaPlan').innerHTML=diagram
    get('teaMargins').textContent=cardinal.map((side,index)=>side+' '+margins[index]).join('　')+' m'
   }
  }
  form.onchange=sync;sync()
  fields.primary.onchange=()=>{
   const next=Number(fields.primary.value)
   dialog.close();edit(map,next)
  }
  form.onsubmit=event=>{
   event.preventDefault()
   try{change(draft());dialog.close()}catch(error){get('teaError').textContent=error.message}
  }
 }
 panel.onchange=event=>{
  const field=event.target
  if(field.name==='objective'&&result&&!id){
   undo=setup
   result=rankGallery(result,Number(field.value))
   setup=result.candidates[0].setup
   selected=Math.max(0,result.bestIndex)
   state.view='hall';play(false);render()
   message(`已按新目标重排本轮 ${result.count} 案，访次与条件不变。`)
   return
  }
  if(field.name==='eyes'||field.name==='objective')change({...setup,[field.name==='eyes'?'eyeHeight':'goal']:Number(field.value)})
 }
 panel.onclick=event=>{
  const node=event.target.closest('button')
  if(!node)return
  const {tea:command,scope,candidate}=node.dataset
  message('')
  try{
   if(scope!=null){if(setup.heightOnly!==(scope==='0'))change({...setup,heightOnly:scope==='0'});return}
   if(candidate!=null){
    selected=Number(candidate)
    state.stamp=Math.min(state.stamp,Math.max(result.baseline.endTime,result.candidates[selected].metrics.endTime))
    play(false);render();return
   }
   if(command==='run'){
    result=runGallery(setup);selected=Math.max(0,result.bestIndex)
    state.view='hall';state.zone=true;play(false);render()
   }else if(command==='witness'){
    const example=witness(result.candidates[0],result.best)
    if(!example)throw Error('未找到同路线可视差异。')
    selected=result.bestIndex;state.view='eye';state.stamp=example.stamp;state.visitor=example.visitor
    play(false);render();message(`访次 #${state.visitor+1}，按住画面右下角看原案。眼位、视角和时刻固定，比较器物中心能否露出。`)
   }else if(command==='review')show('原案与建议 · 现场复核',galleryEvidence(result))
   else if(command==='limits')edit()
   else if(command==='approve'&&result.best){
    if(selected===result.bestIndex)id='TEA-'+crypto.randomUUID().toUpperCase()
    selected=result.bestIndex;play(false);render()
   }else if(command==='withdraw'){id='';render();message('确认已撤回。已下载文件请通知停用。')}
   else if(command==='download'&&id&&selected===result.bestIndex&&!holding){
    const anchor=document.createElement('a')
    anchor.href=URL.createObjectURL(new Blob([galleryDocument(result,id)],{type:'text/html;charset=utf-8'}))
    anchor.download=`易场-${id}-茶器建议单.html`;anchor.click();setTimeout(()=>URL.revokeObjectURL(anchor.href),60000)
   }else if(command==='save')message(saveProject('tea',setup))
   else if(command==='restore')change(loadProject('tea'))
   else if(command==='undo'&&undo){change(undo,false);undo=null;render()}
  }catch(error){message(error.message)}
 }
 get('teaMap').onclick=()=>edit(true)
 get('teaEdit').onclick=()=>edit()
 get('teaClose').onclick=()=>dialog.close()
 get('teaReset').onclick=()=>{state.zone=false;state.traffic=false;change(initialGallery())}
 get('teaPlay').onclick=()=>{if(state.view==='detail')state.view='hall';play(!state.playing);draw()}
 get('teaTime').oninput=event=>{play(false);state.stamp=event.target.valueAsNumber;draw()}
 function follow(next){
  play(false)
  for(let offset=Number(next);offset<=1000;offset++){
   const index=(state.visitor+offset)%1000,trip=stage.arrive(current(),index)
   if(!trip.error&&trip.arrival<=state.stamp&&trip.arrival+trip.seconds>=state.stamp){state.visitor=index;state.view='eye';draw();return}
  }
  message('当前没有在场访客，请调整时间。')
 }
 get('teaNext').onclick=()=>follow(true)
 document.querySelectorAll('[data-tea-view]').forEach(node=>node.onclick=()=>{
  if(node.dataset.teaView==='eye')return follow(false)
  state.view=node.dataset.teaView
  if(state.view==='detail')play(false)
  draw()
 })
 get('teaQuality').onclick=()=>{qualityMode=stage.setQuality(qualityMode==='cinematic'?'decision':'cinematic');tea.classList.toggle('filmMode',qualityMode==='cinematic');get('teaQuality').textContent=qualityMode==='cinematic'?'决策模式':'电影模式';get('teaQuality').setAttribute('aria-pressed',String(qualityMode==='cinematic'))}
 for(const [key,name] of [['teaZone','zone'],['teaHeat','traffic']])get(key).onclick=()=>{state[name]=!state[name];state.view='hall';draw()}
 const hold=get('teaHold')
 const compare=active=>{if(active===holding)return;holding=active;play(false);draw()}
 hold.onpointerdown=event=>{hold.setPointerCapture(event.pointerId);compare(true)}
 hold.onpointerup=hold.onlostpointercapture=hold.onpointercancel=hold.onblur=()=>compare(false)
 hold.onkeydown=event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();compare(true)}}
 hold.onkeyup=()=>compare(false)
 window.addEventListener('blur',()=>compare(false))
 document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)})
 new ResizeObserver(draw).observe(get('teaStage'))
 function open(project){
  active=project===tea
  hub.hidden=project!==hub;display.hidden=project!==display;tea.hidden=!active
  rd.visible(project===display)
  cancelAnimationFrame(frame)
  if(active){play(!quiet.matches&&state.view==='hall'&&!result);render();frame=requestAnimationFrame(tick)}
  else play(false)
  window.scrollTo(0,0)
 }
 get('openTea').onclick=()=>open(tea)
 get('openRD').onclick=()=>open(display)
 get('rdBack').onclick=get('teaBack').onclick=()=>open(hub)
 try{
  rd.cover()
  get('rdCover').src=get('space').toDataURL('image/jpeg',.93)
 }catch{get('rdCover').alt='三维预览不可用'}
 try{
  stage=galleryStage(get('teaSpace'))
  stage.draw(setup,state)
  get('teaCover').src=get('teaSpace').toDataURL('image/jpeg',.93)
 }catch(error){message('三维预览不可用。'+error.message)}
 state.view='hall'
 open(hub)
 display.classList.remove('preparing');tea.classList.remove('preparing')
 return {open,readGallery(){return {setup:structuredClone(setup),version:galleryVersion(setup)}},adoptGallery(next){change(structuredClone(next));message('茶器 Agent 候选已带入主工作台，请重新试排后确认。')}}
}
