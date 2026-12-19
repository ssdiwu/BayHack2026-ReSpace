import {createStudio} from './studio.mjs'
import {projectVersion,projectData} from './planner.mjs'
import {fixed} from './rotation.mjs'
import {atOffset,baseline,decide,offsets,trial,verifyProposal} from '../assistant/study.mjs'
import {tablesFor} from './placement.mjs'

const get=id=>document.getElementById(id)
const offsetName=offset=>offset===0?'原位':offset<0?'西移 0.50 m':'东移 0.50 m'
const clock=()=>new Date().toLocaleTimeString('zh-CN',{hour12:false})
export function installAssistant({readProject,adopt}){
 const dialog=get('piDialog'),form=get('piForm'),question=get('piQuestion'),model=get('piModel'),send=get('piSend'),carry=get('piCarry'),log=get('piLog'),result=get('piResult'),status=get('piStatus'),evidence=get('piEvidence')
 const tabs=get('piTabs'),note=get('piCanvasNote'),button=get('assistant'),summary=get('piProjectSummary')
 let studio=null,controller=null,proposal=null,rows=[],selected=0,ready=false,request=0
 const updateSummary=()=>{const current=readProject(),config=current.config,tables=tablesFor(config);summary.textContent=`当前版本 ${current.version||projectVersion(config)} · ${config.wall===-1?'四面开放':'局部背墙'} · ${tables.length} 张展桌 · 1,000 次模拟访客 · Pi 只在副本中试排，确认仍由人完成。`}
 const setNote=text=>note.textContent=text
 const setActions=()=>{
  updateSummary()
  const current=readProject(),valid=!!proposal&&proposal.version===projectVersion(current.config)&&proposal.winner>=0&&!proposal.unstable
  carry.disabled=!valid
  get('piStop').disabled=!controller
  get('piRetry').hidden=!!proposal&&valid
 }
 const clearProposal=message=>{
  proposal=null
  rows=[]
  result.textContent=message
  evidence.textContent=''
  tabs.replaceChildren()
  get('piPlaces').replaceChildren()
  carry.disabled=true
 }
 const talk=(role,text)=>{
  const entry=document.createElement('div')
  entry.className='piEntry '+role
  const author=document.createElement('b');author.textContent=role==='user'?'你 · '+clock():'Pi · '+clock()
  const body=document.createElement('p');body.textContent=text
  entry.append(author,body);log.append(entry);log.scrollTop=log.scrollHeight
 }
 const draw=()=>{
  if(!studio)return
  const {config:rawConfig}=readProject()
  const config=proposal?atOffset(baseline(rawConfig),offsets[selected]):rawConfig
  const data=projectData(config)
  studio.setSize()
  studio.draw(data,{stamp:20.11,visitor:5,view:'close',partner:0,heat:false,cones:true},fixed)
  const row=rows[selected]
  setNote(row?`${offsetName(offsets[selected])} · 朝南固定 · 正面 ${row.all.front} 次 · 背环 ${row.all.rear} 次（模拟）`:'当前主展位 · 尚未移动')
 }
 const show=response=>{
  proposal=response
  selected=Math.max(0,response.winner)
  tabs.replaceChildren()
  for(const row of response.results){
   const button=document.createElement('button')
   button.type='button';button.disabled=!row.all;button.dataset.offset=row.offset
   button.textContent=offsetName(row.offset)
   button.setAttribute('aria-pressed',String(row.offset===offsets[selected]))
   button.onclick=()=>{selected=offsets.indexOf(row.offset);for(const other of tabs.children)other.setAttribute('aria-pressed',String(other===button));draw()}
   tabs.append(button)
  }
  get('piPlaces').replaceChildren()
  const table=document.createElement('table')
  table.innerHTML='<thead><tr><th>候选位置</th><th>正面</th><th>背环</th><th>未通行</th><th>判定</th></tr></thead>'
  const body=document.createElement('tbody')
  for(const row of response.results){
   const tr=document.createElement('tr')
   if(row.offset===offsets[response.winner])tr.className='chosen'
   for(const value of [offsetName(row.offset),row.all?.front??'—',row.all?.rear??'—',row.all?.issue??row.fail??'—',row.all?(row.issues.join('；')||'通过'):row.issues.join('；')]){
    const cell=document.createElement('td');cell.textContent=value;tr.append(cell)
   }
   body.append(tr)
  }
  table.append(body);get('piPlaces').append(table)
  const minimum=response.minimum
  if(response.winner<0)result.textContent=`没有满足约束的位置。正面保底 ${minimum} 次，保持其他款损失上限和展位净空；不改条件继续寻找答案不会凭空产生可行解。`
  else{
   const chosen=response.results[response.winner]
   result.textContent=`建议${offsetName(chosen.offset)}，主桌朝南固定。相比原位：正面 ${chosen.frontChange>=0?'+':''}${chosen.frontChange} 次，背环 ${chosen.rearChange>=0?'+':''}${chosen.rearChange} 次。正面最低要求 ${minimum} 次。`
   if(response.unstable)result.textContent+=' 两种时间精度排序不同，暂不自动采用。'
   if(chosen.issues.length)result.textContent+=' 该位置不符合本轮的保底或损失限制，仅供查看。'
  }
  evidence.textContent=JSON.stringify({模型:response.model,版本:response.version,工具:response.evidence,token用量:response.usage},null,2)
  draw();setActions()
 }
 const submit=async text=>{
  if(!text.trim()||!ready||controller)return
  const snapshot=readProject(),version=projectVersion(snapshot.config)
  if(Number(snapshot.config.initial)!==0||tablesFor(snapshot.config)[0].turn!==0){
   result.textContent='本轮助手只比较整机朝南、固定展示的主桌。请先复位原位或将起始角设为 0°。'
   return
  }
  clearProposal('')
  talk('user',text.trim())
  controller=new AbortController();const ticket=++request
  status.textContent='Pi 正在理解需求并调用本地试算，尚未生成建议…';setActions()
  try{
   const response=await fetch('/api/assistant/ask',{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',
    body:JSON.stringify({version,project:snapshot.config,question:text.trim(),modelId:model.value}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(70000)])})
   const payload=await response.json().catch(()=>({error:'本机服务没有返回有效结果。'}))
   if(!response.ok)throw Error(payload.error||'本机助手请求失败。')
   if(projectVersion(readProject().config)!==version||payload.version!==version)throw Error('项目已变化，这份建议已过期，不能采用。')
   if(!Array.isArray(payload.results)||payload.results.length!==3||payload.results.some((row,index)=>row.offset!==offsets[index]||(row.all&&(!row.all||!Number.isFinite(row.all.front)||!Number.isFinite(row.all.rear))))||!Number.isInteger(payload.minimum))throw Error('工具结果格式无效，未展示建议。')
   const base=baseline(snapshot.config),localRows=offsets.map(offset=>trial(base,offset)),local=decide(base,localRows,payload.minimum)
   if(local.winner!==payload.winner||local.results.some((row,index)=>row.all?.front!==payload.results[index].all?.front||row.all?.rear!==payload.results[index].all?.rear||row.fail!==payload.results[index].fail||row.issues.join()!==payload.results[index].issues.join()))
    throw Error('浏览器复算与提议不一致，已拒绝这份建议。')
   if(ticket!==request)return
   rows=local.results
   show({...payload,...local})
   status.textContent='本地模型调用完成，浏览器复算一致。空间预览不代表现场已执行。'
  }catch(error){
   if(ticket!==request)return
   clearProposal(error.name==='AbortError'?'请求已取消，未采用任何模型建议。':'没有可用建议：'+(error.message||'本机助手失败')+' 可继续手动试排。')
   status.textContent=result.textContent
  }finally{
   if(ticket===request){controller=null;setActions()}
  }
 }
 form.onsubmit=event=>{event.preventDefault();submit(question.value)}
 question.oninput=()=>{
  if(controller){
   request++
   controller.abort();controller=null
   clearProposal('需求已修改，正在等待的旧请求已取消，请重新试排。')
   status.textContent='旧请求已取消，未采用任何结果。'
   setActions()
  }else if(proposal){clearProposal('需求已修改，旧建议不再可带入。请重新请求试排。');tabs.replaceChildren();setNote('修改需求后，请点“交给 Pi 试排”。');draw();setActions()}
 }
 document.querySelectorAll('[data-prompt]').forEach(item=>item.onclick=()=>{question.value=item.dataset.prompt;question.dispatchEvent(new Event('input'));question.focus()})
 carry.onclick=()=>{
  const current=readProject()
  if(!proposal||proposal.winner<0||proposal.unstable||proposal.version!==projectVersion(current.config)){clearProposal('版本已变化，旧建议失效，请重新试排。');return}
  try{
   const {next,check}=verifyProposal(current.config,proposal)
   adopt({config:next,version:proposal.version,study:check})
  }catch(error){clearProposal(error.message);return}
  dialog.close()
 }
 get('piStop').onclick=()=>{request++;controller?.abort();controller=null;clearProposal('已取消，未采用。');status.textContent='本轮已取消';setActions()}
 get('piRetry').onclick=()=>{probe()}
 model.onchange=()=>{clearProposal('已切换模型，请重新请求试排。');probe()}
 get('piClose').onclick=()=>dialog.close()
 dialog.addEventListener('close',()=>{request++;controller?.abort();controller=null;setActions()})
 async function probe(){
  ready=false;send.disabled=true;clearProposal('')
  status.textContent='正在检查本机 Agent 模型，不发送项目数据…'
  try{
   if(location.protocol!=='http:'||!['localhost','127.0.0.1'].includes(location.hostname))throw Error('离线模式')
   const response=await fetch('/api/assistant/health',{signal:AbortSignal.timeout(2400),cache:'no-store',redirect:'error'})
   const info=await response.json()
   if(!response.ok)throw Error('本机 Agent 服务尚未就绪。')
   if(model.value.startsWith('magpie:')){
    const id=model.value.slice('magpie:'.length),entry=info.magpie?.find(item=>item.id===id)
    if(!entry)throw Error(id.includes('mmx')?'本机喜鹊没有提供 MMX auto。':'本机喜鹊模型尚未就绪。')
    ready=true;send.disabled=false;status.textContent=`已连接喜鹊 · ${entry.name||id} · 仅本机受控试算。`
   }else{
    if(!info.pi?.available&&!info.available)throw Error('本机 Pi 模型尚未就绪。')
    ready=true;send.disabled=false;status.textContent=`已连接本机 Pi · ${info.pi?.model||info.model||'本地模型'} · 仅本机处理。`
   }
  }catch(error){
   status.textContent='当前未连接所选模型。本文件仍可离线手动试排。启动本机 Agent 服务后点“重试”。'
   clearProposal('Pi 是可选入口：模型未就绪时不会生成建议。')
  }
  setActions()
 }
 button.onclick=()=>{
  if(!studio){studio=createStudio(get('piSpace'));studio.setSize()}
  if(!dialog.open){clearProposal('');dialog.showModal();studio.setSize();updateSummary();draw();probe()}
 }
 window.addEventListener('resize',()=>{if(dialog.open)draw()})
 return {close(){if(dialog.open)dialog.close()}}
}
