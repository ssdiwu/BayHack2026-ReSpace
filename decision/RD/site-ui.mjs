import {blankSite,sampleSite,validateSite,studySite,comparison,visitEvidence,itemBy,productsOf} from './site.mjs'
import {siteHandoff} from './site-handoff.mjs'
import {summarize,weights} from '../twin/analysis.mjs'
import {createStage} from './twin-ui-stage.mjs'
import {editSite} from './twin-ui-editor.mjs'
import {esc,fmt,analysisPanel,recordsPanel,measures,historyPanel} from './twin-ui-panel.mjs'
import {sides,newProject,saveProject,archives,request,verifyRun,observation} from './twin-ui-state.mjs'

const get=id=>document.getElementById(id)
const service=location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname)
export function installBlank({openHub}){
 const app=get('blankApp'),panel=get('blankPanel'),dialog=get('blankDialog'),body=get('blankBody'),toolbar=app.querySelector('.camera')
 const status=get('blankMessage');panel.before(status)
 const message=text=>status.textContent=text
 const show=(title,html)=>{get('blankHeading').textContent=title;body.innerHTML=html;if(!dialog.open)dialog.showModal()}
 const camera=(id,text)=>{const button=document.createElement('button');button.dataset.blankView=id;button.textContent=text;toolbar.append(button);return button}
 const measure=camera('measure','测距'),heat=camera('heat','经过热图'),eye=camera('eye','访客眼位')
 const expand=document.createElement('button');toolbar.append(expand);expand.textContent='全屏展示'
 const back=document.createElement('button');back.hidden=true;back.textContent='返回原案';get('blankStage').querySelector('.caption').append(back)
 const online=service?'未同步':'离线 · 未同步'
 let project=newProject(blankSite()),result,summary,run,records=[],index=0,compareIndex=0,witness,view='plan',confirmation='',busy=false,sync=online,draw,epoch=0
 let pendingObservation
 const conflicts=new Set()
 function invalidate(){
  conflicts.add(project.projectId)
  sync='版本冲突 · 请读取最新版或另存副本'
  message(confirmation?`原确认单 ${confirmation} 已失效，请勿执行。`:sync)
  confirmation='';run=null;records=[]
 }
 const save=()=>{
  try{saveProject(localStorage,project);return true}
   catch(error){if(error.message.includes('另一个窗口')){invalidate();render()}else message(error instanceof DOMException?'浏览器无法保存，请检查存储权限和空间。':error.message);return false}
 }
 function replace(next,note){
  const warning=confirmation?`原确认单 ${confirmation} 已失效，请勿执行。`:''
  epoch++;project=next;result=summary=run=witness=pendingObservation=null;records=[];index=compareIndex=0;view='plan';confirmation='';busy=false;sync=online
  render();message(warning+note)
 }
 function refresh(){
  if(app.hidden||!draw)return
  const site=result?.rows[index].config??project.site
  for(const button of toolbar.querySelectorAll('[data-blank-view]')){
   button.setAttribute('aria-pressed',String(button.dataset.blankView===view))
   if(button.dataset.blankView==='detail')button.disabled=!site.main
  }
  heat.disabled=!result;eye.disabled=!witness;measure.disabled=!site.items.length
  back.hidden=!result||!compareIndex;back.textContent=index?'返回原案':'返回候选'
  get('blankTitle').textContent=(site.name||'空白场地')+(result?' · '+result.rows[index].label:'')
  const legend=draw(site,project.site,view,witness,result,summary,index)
  const evidence=view==='eye'&&witness?`访次 #${witness.visit} · ${witness.item.name} · ${witness.source}命中点，距西 / 北 ${witness.position.map(fmt).join(' / ')} m。${witness.observations.map((value,i)=>`${i?'候选':'原案'}：${value}${witness.traversed[i]?'':'（路径未经过）'}`).join('；')}`:''
  get('blankNote').textContent=[evidence,legend].filter(Boolean).join(' · ')
 }
 function render(){
  const site=result?.rows[index].config??project.site,main=itemBy(site,site.main)
  const projects=`<div id="blankSync" role="status">${esc(conflicts.has(project.projectId)?'版本冲突，请读取最新版或另存副本':sync)}</div><div class="acts">
   ${service&&site.name?`<button data-action="latest" ${busy?'disabled':''}>读取最新版</button>`:''}
   ${service&&project.revision?'<button data-action="history">版本历史</button>':''}
   ${site.name?'<button data-action="copy">另存副本</button>':''}</div>`
  const initial=`<h1>${esc(site.name)||'从空白场地开始'}</h1><p>${site.width} × ${site.depth} m · ${site.edges.filter(edge=>edge.open).length} 面开放 · ${main?`主品 ${esc(main.name)}`:'未选择主品'}</p>
   <div class="acts"><button data-action="edit" class="${main?'':'primary'}">${site.name?'修改项目':'配置空白场地'}</button>
   ${productsOf(site).length?`<button data-action="run" class="primary" ${busy?'disabled':''}>${busy?'正在试排…':'开始试排'}</button>`:''}
   ${!site.name?'<button data-action="sample">载入可编辑示例</button>':''}</div>
   <p>${site.name?'固定、转向和台高按当前物料分别比较。':'添加展品和展具，选择主品及保护对象。示例为模拟项目，不含实测数据。'}</p>`
  panel.innerHTML=(result?analysisPanel(result,summary.rows,index,confirmation,busy,conflicts.has(project.projectId)):initial)+
   (site.items.length?`<details ${result&&view!=='measure'?'':'open'} id="blankMeasures"><summary>物料占地与四边距 · ${site.items.length} 件</summary><p>用户自建简模，尺寸自报。边距不等于通道净宽。</p>${measures(site)}</details>`:'')+
   `<h2>项目版本</h2>${projects}`+(result?`<h2>现场复核</h2>
    ${run?`<button class="ghost" data-action="observe">录入现场计数</button>${records.length?recordsPanel(records,summary.rows):'<p>本轮暂无现场记录。</p>'}`:`<p>未同步，不能写入现场记录。</p>${service&&!busy&&!conflicts.has(project.projectId)?'<button class="ghost" data-action="retry">重试同步</button>':''}`}`:'')
  refresh()
 }
 function setResult(calculation){
  result=calculation;summary=summarize(project.site,result)
  index=Math.max(0,result.best);compareIndex=index||Number(result.rows.length>1)
  witness=comparison(result,compareIndex).witness
 }
 async function calculate(){
  if(busy)return
  const {site}=project
  try{validateSite(site,true)}catch(error){message(error.message);return}
  const token=++epoch
  busy=true;render()
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  if(token!==epoch)return
  try{
   setResult(studySite(site));busy=false
   if(service)await synchronize()
   else{render();save()}
  }catch(error){busy=false;message(error.message);render()}
 }
 async function synchronize(){
  if(!service||busy||run||conflicts.has(project.projectId)){render();return}
  const token=++epoch,payload={projectId:project.projectId,revision:project.revision+1,site:project.site}
  busy=true;sync='正在同步本轮试排…';render()
  try{
   const response=await request('runs',payload)
   if(token!==epoch)return
   verifyRun(response,payload,summary)
   project={...payload,draftId:project.draftId};run=response;sync=`已同步 · 第 ${run.revision} 版`;save()
  }catch(error){if(token===epoch){if(error.status===409)invalidate();else sync=`未同步 · ${error.message}`}}
  finally{if(token===epoch){busy=false;render()}}
 }
 async function latest(){
  if(!service||busy)return
  const token=++epoch,{projectId}=project
  busy=true;sync='正在读取最新版…';render()
  try{
   const data=await request(`projects/${encodeURIComponent(projectId)}/latest`)
   if(token!==epoch)return
   const calculation=studySite(data.site)
   verifyRun(data.run,{projectId,revision:data.run.revision},summarize(data.site,calculation))
   const draft=archives(localStorage).find(p=>p.projectId===projectId)
   conflicts.delete(projectId)
   replace({projectId,site:data.site,revision:data.run.revision,draftId:draft?.draftId===project.draftId?project.draftId:undefined},'已恢复服务版本，请重新复核后确认。')
   setResult(calculation);run=data.run;records=data.observations;sync=`已同步 · 第 ${run.revision} 版`;render()
  }catch(error){if(token===epoch){busy=false;sync=`未同步 · ${error.message}`;run=null;records=[];if(error.status===409)invalidate();render()}}
 }
 function observe(){
  if(!run||busy)return
  const token=epoch,runId=run.runId,candidate=index
  const field=(name,label,type,attrs='')=>`<label for="obs-${name}">${label}<input type="${type}" name="${name}" id="obs-${name}" aria-describedby="obsError" ${attrs} required></label>`
  show('录入现场计数',`<form id="blankObservation" novalidate><p>第 ${run.revision} 版 · ${esc(result.rows[index].label)}。按本机时间填写，只记录匿名入场总数。缺失不能填零。</p>
   <div class="fields">${field('start','开始时间','datetime-local')}${field('end','结束时间','datetime-local')}
   ${sides.map((side,i)=>field(`count${i}`,`${side}侧入场${project.site.edges[i].open?'':'（封闭）'}`,'number',project.site.edges[i].open?'min="0" step="1"':'value="0" readonly')).join('')}</div>
   <p id="obsError" role="alert" class="warn"></p><button class="primary">保存计数并查看偏差</button></form>`)
  const form=get('blankObservation'),submit=form.querySelector('button')
  form.onsubmit=async event=>{
   event.preventDefault();if(submit.disabled||token!==epoch||run?.runId!==runId)return
   for(const input of form.querySelectorAll('input'))input.removeAttribute('aria-invalid')
   try{
    const data=new FormData(form)
    const payload=observation({start:data.get('start'),end:data.get('end'),counts:sides.map((_,i)=>data.get(`count${i}`))},project.site,runId,candidate)
    const key=JSON.stringify(payload)
    if(pendingObservation?.key!==key)pendingObservation={key,importId:crypto.randomUUID()}
    submit.disabled=true;get('obsError').textContent='正在保存…'
    const record=await request('observations',{...payload,importId:pendingObservation.importId})
    if(token!==epoch||run?.runId!==runId)return
    if(!records.some(r=>r.importId===record.importId))records.unshift(record)
    if(form.isConnected)dialog.close()
    render();panel.querySelector('[data-use]')?.focus();message('现场偏差已记录，尚未改变模拟来向。')
   }catch(error){
    if(token!==epoch)return
    if(error.status===409){invalidate();render()}
    if(!form.isConnected)return
    get('obsError').textContent=error.message
    const field=form.elements.namedItem(error.field)||form.elements.count0
    field.setAttribute('aria-invalid','true');field.focus()
   }finally{submit.disabled=false}
  }
 }
 function preview(next){
  if(!result?.rows[next])return
  if(next&&next!==compareIndex){compareIndex=next;witness=comparison(result,next).witness;if(!witness&&view==='eye')view='plan'}
  index=next;render();panel.querySelector(`[data-row="${index}"]`)?.focus({preventScroll:true})
 }
 function approve(){
  if(busy||confirmation||!result||index!==result.best||conflicts.has(project.projectId))return
  const id='SITE-'+crypto.randomUUID().slice(0,8).toUpperCase(),report=siteHandoff(project.site,result,id,index)
  const anchor=document.createElement('a');anchor.download=`易场-${id}-自建项目建议单.txt`
  anchor.href=URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}));anchor.click();requestAnimationFrame(()=>URL.revokeObjectURL(anchor.href))
  confirmation=id;render();message(`已确认 ${id}，已请求下载建议单。`)
 }
 function cameraView(mode){
  view=mode;refresh()
  if(view==='measure'&&get('blankMeasures'))get('blankMeasures').open=true
  if(view==='eye')get('blankStage').scrollIntoView({block:'nearest'})
 }
 panel.onchange=event=>{
  const {value,dataset}=event.target
  if(!dataset.visit||!value)return
  witness=visitEvidence(result,index,dataset.visit,Number(value));if(witness)cameraView('eye')
 }
 panel.onclick=event=>{
  const button=event.target.closest('button');if(!button)return
  const {action,row,use}=button.dataset
  if(row!==undefined)return preview(Number(row))
  if(use!==undefined&&run&&!busy){
   const record=records[Number(use)];if(record.runId!==run.runId)return
   const values=weights(record.counts),site=structuredClone(project.site)
   site.edges.forEach((edge,i)=>edge.weight=values[i])
   replace({...project,site},'已采用现场计数为新来向，重新试排。');calculate();return
  }
  if(action==='edit')editSite(project.site,show,site=>{dialog.close();replace({...project,site},'已更新原案，请重新试排。')})
  if(action==='sample')replace(newProject(sampleSite()),'示例已载入，可修改场地和物料。')
  if(action==='run')calculate()
  if(action==='retry')synchronize()
  if(action==='latest')latest()
  if(action==='history')historyList()
  if(action==='copy'){
   const copy=newProject(structuredClone(project.site))
   try{saveProject(localStorage,copy);replace(copy,'已切换至本机副本。')}catch{message('未能另存，请检查浏览器存储权限。')}
  }
  if(action==='observe')observe()
  if(action==='witness')witness?cameraView('eye'):message('本方案未找到可视命中点。')
  if(action==='approve')approve()
  if(action==='withdraw'&&confirmation){const id=confirmation;confirmation='';render();message(`已撤回 ${id}，下载单仅作追溯，请勿执行。`)}
 }
 async function historyList(){
  const path=`projects/${encodeURIComponent(project.projectId)}/revisions`
  show('版本历史','<section id="versionList">正在读取…</section><section id="versionDetail" aria-live="polite"></section>')
  const list=get('versionList'),detail=get('versionDetail')
  let active
  try{
   const revisions=await request(path)
   list.innerHTML=revisions.map(({name,revision})=>`<button class="record" data-revision="${esc(revision)}">第 ${esc(revision)} 版 · ${esc(name)}</button>`).join('')||'<p>暂无历史记录。</p>'
   list.onclick=async event=>{
    const revision=event.target.dataset.revision;if(!revision)return
    active=revision;detail.textContent='正在读取…'
    try{
     const snapshot=await request(`${path}/${encodeURIComponent(revision)}`)
     if(active===revision)detail.innerHTML=historyPanel(snapshot)
    }catch(error){if(active===revision)detail.textContent=error.message}
   }
  }catch(error){list.textContent=error.message}
 }
 const close=get('blankClose')
 if('commandForElement' in HTMLButtonElement.prototype){close.commandForElement=dialog;close.command='close'}
 else close.onclick=()=>dialog.close()
 get('blankBack').onclick=()=>{app.hidden=true;app.classList.remove('showcase');expand.textContent='全屏展示';openHub()}
 get('blankReset').textContent='新建';get('blankReset').onclick=()=>replace(newProject(blankSite()),'已创建独立空白项目。')
 get('blankSave').onclick=()=>{if(save())message('原案已保存在本机。')}
 get('blankLoad').onclick=()=>{
  let list
  try{list=archives(localStorage)}catch{message('请允许浏览器读取本机存储。');return}
  show('读取原案',list.map((value,i)=>`<button class="record" data-load="${i}">${esc(value.site.name)} · ${value.legacy?'旧存档副本':`${esc(value.projectId.slice(0,8))} · 上次同步 ${value.revision||'无'}`}</button>`).join('')||'<p>暂无可读取的本机原案。</p>')
  for(const button of body.querySelectorAll('[data-load]'))button.onclick=()=>{
   const value=list[Number(button.dataset.load)];if(!service)conflicts.delete(value.projectId)
   dialog.close();replace({projectId:value.projectId,site:value.site,revision:value.revision,draftId:value.draftId},'已读取原案。可重新试排，或读取最新版和现场记录。')
  }
 }
 toolbar.querySelectorAll('[data-blank-view]').forEach(button=>button.onclick=()=>cameraView(button.dataset.blankView))
 expand.onclick=()=>{const active=app.classList.toggle('showcase');expand.textContent=active?'退出展示':'全屏展示';expand.setAttribute('aria-pressed',String(active))}
 app.addEventListener('keydown',event=>{if(event.key==='Escape'&&app.classList.contains('showcase'))expand.click()})
 back.onclick=()=>preview(index?0:compareIndex)
 new ResizeObserver(refresh).observe(get('blankStage'))
 app.hidden=true
 return {open(){app.classList.remove('preparing');get('hub').hidden=true;app.hidden=false;draw??=createStage(get('blankSpace'),toolbar);render();window.scrollTo(0,0)}}
}
