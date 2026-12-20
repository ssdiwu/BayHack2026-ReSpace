import {blankVersion} from '../assistant/blank.mjs'

const get=id=>document.getElementById(id)
const clock=()=>new Date().toLocaleTimeString('zh-CN',{hour12:false})
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))
const positionName=(site,index)=>index===0?'原案':site==='Agent 建议'?'Agent 建议':site

export function installBlankAssistant({readProject,preview,adopt,drawPreview}){
 const dialog=get('blankAgentDialog'),form=get('blankAgentForm'),question=get('blankAgentQuestion'),model=get('blankAgentModel'),send=get('blankAgentSend'),carry=get('blankAgentCarry'),log=get('blankAgentLog'),result=get('blankAgentResult'),status=get('blankAgentStatus'),evidence=get('blankAgentEvidence'),tabs=get('blankAgentTabs'),note=get('blankAgentCanvasNote'),button=get('blankAssistant'),summary=get('blankAgentSummary'),canvas=get('blankAgentSpace'),playButton=get('blankAgentPlay'),timeInput=get('blankAgentTime'),timeOutput=get('blankAgentClock'),timelineState=get('blankAgentTimelineState')
 let proposal=null,selected=0,controller=null,ready=false,request=0,agentClock=0,agentPlaying=false,agentFrame=0
 const candidate=()=>proposal?.candidates?.[selected]
 const updateSummary=()=>{const current=readProject(),site=current.site,main=site.items.find(item=>item.id===site.main);summary.textContent=`当前版本 ${current.version} · ${site.width} × ${site.depth} m · ${site.edges.filter(edge=>edge.open).length} 面开放 · ${site.items.length} 件物料 · 主品 ${main?.name||'未选择'}。Agent 只在副本中试排。`}
 const talk=(role,text)=>{const entry=document.createElement('div');entry.className='piEntry '+role;const author=document.createElement('b');author.textContent=role==='user'?'你 · '+clock():'Agent · '+clock();const body=document.createElement('p');body.textContent=text;entry.append(author,body);log.append(entry);log.scrollTop=log.scrollHeight}
 const setActions=()=>{const current=readProject();const valid=!!candidate()&&proposal.version===blankVersion(current.site);carry.disabled=!valid;get('blankAgentStop').disabled=!controller;get('blankAgentRetry').hidden=!!proposal&&valid}
 const clearProposal=(message)=>{proposal=null;selected=0;result.textContent=message;evidence.textContent='';tabs.replaceChildren();get('blankAgentPlaces').replaceChildren();carry.disabled=true}
 const duration=site=>Math.max(60,...site.items.map(item=>{const p=item.presentation||{};return p.period??((p.rise??0)+(p.dwell??0)+(p.fall??0)+(p.wait??0))}))
 const draw=()=>{const row=candidate();if(!row)return;preview(row.site);drawPreview(canvas,row.site,agentClock);timeInput.max=duration(row.site);timeInput.value=agentClock;timeOutput.textContent=agentClock.toFixed(1)+' s';timelineState.textContent=`${row.label} · 统一时间`;note.textContent=`${row.label} · ${row.site.name} · ${agentClock.toFixed(1)} s · 主品 ${row.metrics.main} 次 · 未通行 ${row.metrics.fail} 次（模拟）`}
 const tick=now=>{if(!agentPlaying)return;const row=candidate();if(!row)return;agentClock=(agentClock+Math.min(.2,(now-(tick.last??now))/1000))%duration(row.site);tick.last=now;draw();agentFrame=requestAnimationFrame(tick)}
 const show=response=>{
  proposal=response;selected=Math.max(0,response.best);tabs.replaceChildren()
  agentClock=0;agentPlaying=false;playButton.textContent='播放'
  response.candidates.forEach((row,index)=>{const tab=document.createElement('button');tab.type='button';tab.textContent=row.label;tab.setAttribute('aria-pressed',String(index===selected));tab.onclick=()=>{selected=index;for(const other of tabs.children)other.setAttribute('aria-pressed',String(other===tab));draw()};tabs.append(tab)})
  const table=document.createElement('table');table.innerHTML='<thead><tr><th>候选</th><th>主品可视</th><th>最弱款</th><th>至少两件</th><th>未通行</th><th>判定</th></tr></thead>'
  const body=document.createElement('tbody')
  response.candidates.forEach((row,index)=>{const tr=document.createElement('tr');if(index===response.best)tr.className='chosen';const values=[row.label,row.metrics.main,row.metrics.weak,row.metrics.two,row.metrics.fail,row.issues.join('；')||'通过'];values.forEach(value=>{const cell=document.createElement('td');cell.textContent=value;tr.append(cell)});body.append(tr)})
  table.append(body);get('blankAgentPlaces').append(table)
  if(response.best<0)result.textContent='没有满足当前限制的候选。Agent 未放宽保底、锁位或场地边界。'
  else{const chosen=response.candidates[response.best];result.textContent=`建议${chosen.label}。主品可视 ${response.candidates[0].metrics.main} → ${chosen.metrics.main} 次，最弱款 ${response.candidates[0].metrics.weak} → ${chosen.metrics.weak} 次，未通行 ${response.candidates[0].metrics.fail} → ${chosen.metrics.fail} 次。先查看副本预览，再由人决定是否带入。`}
  evidence.textContent=JSON.stringify({模型:response.model,版本:response.version,工具:response.evidence,变更:response.change,token用量:response.usage},null,2)
  draw();setActions()
 }
 const submit=async text=>{
  if(!text.trim()||!ready||controller)return
  const snapshot=readProject(),version=blankVersion(snapshot.site)
  clearProposal('');talk('user',text.trim());controller=new AbortController();const ticket=++request
  status.textContent='Agent 正在读取空白项目，在副本中调用受控工具并重跑本地仿真…';setActions()
  try{
   const response=await fetch('/api/assistant/ask-blank',{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',body:JSON.stringify({version,project:snapshot.site,question:text.trim(),modelId:model.value}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(70000)])})
   const payload=await response.json().catch(()=>({error:'本机服务没有返回有效结果。'}))
   if(!response.ok)throw Error(payload.error||'本机 Agent 请求失败。')
   if(blankVersion(readProject().site)!==version||payload.version!==version)throw Error('项目已变化，这份 Agent 建议已过期，不能采用。')
   if(!Array.isArray(payload.candidates)||payload.candidates.length<2||payload.candidates.some(row=>!row.site||!row.metrics||!Number.isFinite(row.metrics.main)))throw Error('Agent 结果格式无效，未展示建议。')
   if(ticket!==request)return
   show(payload);status.textContent='本地模型调用完成，候选由当前项目副本和规则引擎复算。空间预览不代表现场已执行。'
  }catch(error){if(ticket!==request)return;clearProposal(error.name==='AbortError'?'请求已取消，未采用任何 Agent 建议。':'没有可用建议：'+(error.message||'本机 Agent 失败')+' 可继续手动试排。');status.textContent=result.textContent}
  finally{if(ticket===request){controller=null;setActions()}}
 }
 form.onsubmit=event=>{event.preventDefault();submit(question.value)}
 question.oninput=()=>{if(controller){request++;controller.abort();controller=null;clearProposal('需求已修改，正在等待的旧请求已取消，请重新试排。');status.textContent='旧请求已取消，未采用任何结果。';setActions()}else if(proposal){clearProposal('需求已修改，旧建议不再可带入。请重新请求试排。');note.textContent='修改需求后，请重新请求 Agent 试排。';setActions()}}
 document.querySelectorAll('[data-blank-prompt]').forEach(item=>item.onclick=()=>{question.value=item.dataset.blankPrompt;question.dispatchEvent(new Event('input'));question.focus()})
 carry.onclick=()=>{const current=readProject();const row=candidate();if(!row||proposal.version!==blankVersion(current.site)){clearProposal('版本已变化，旧建议失效，请重新试排。');return}adopt(row.site);dialog.close();status.textContent='候选已带入主工作台，请人工点击开始试排。'}
 playButton.onclick=()=>{agentPlaying=!agentPlaying;playButton.textContent=agentPlaying?'暂停':'播放';if(agentPlaying){cancelAnimationFrame(agentFrame);agentFrame=requestAnimationFrame(tick)}else{cancelAnimationFrame(agentFrame)}}
 timeInput.oninput=()=>{agentPlaying=false;playButton.textContent='播放';agentClock=timeInput.valueAsNumber;draw()}
 get('blankAgentStop').onclick=()=>{request++;controller?.abort();controller=null;clearProposal('已取消，未采用。');status.textContent='本轮已取消';setActions()}
 get('blankAgentRetry').onclick=()=>probe()
 model.onchange=()=>{clearProposal('已切换模型，请重新请求 Agent 试排。');probe()}
 get('blankAgentClose').onclick=()=>dialog.close()
 dialog.addEventListener('close',()=>{request++;controller?.abort();controller=null;agentPlaying=false;cancelAnimationFrame(agentFrame);setActions()})
 async function probe(){
  ready=false;send.disabled=true;clearProposal('');status.textContent='正在检查本机 Agent 模型，不发送项目数据…'
  try{
   if(location.protocol!=='http:'||!['localhost','127.0.0.1'].includes(location.hostname))throw Error('离线模式')
   const response=await fetch('/api/assistant/health',{signal:AbortSignal.timeout(2400),cache:'no-store',redirect:'error'}),info=await response.json()
   if(!response.ok)throw Error('本机 Agent 服务尚未就绪。')
   const id=model.value.slice('magpie:'.length),entry=info.magpie?.find(item=>item.id===id)
   if(!entry)throw Error(id.includes('mmx')?'本机喜鹊没有提供 MMX auto。':'本机喜鹊模型尚未就绪。')
   if(!entry.toolCall)throw Error('当前喜鹊模型目录没有声明受控工具调用能力。')
   ready=true;send.disabled=false;status.textContent=`已连接喜鹊 · ${entry.name||id} · 当前空白项目仅在本机副本中试算。`
  }catch(error){status.textContent='当前未连接所选模型。本文件仍可手动试排。启动本机 Agent 服务后点“重试”。';clearProposal('Agent 是可选入口：模型未就绪时不会生成建议。')}
  setActions()
 }
 button.onclick=()=>{if(!dialog.open){clearProposal('');dialog.showModal();updateSummary();setActions();probe()}}
 window.addEventListener('resize',()=>{if(dialog.open)draw()})
 return {close(){if(dialog.open)dialog.close()}}
}
