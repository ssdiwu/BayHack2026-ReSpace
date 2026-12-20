import {validateSite,revise,itemBy,visitEvidence,productsOf} from '../decision/RD/site.mjs'
import {stock,preset,venues,insert} from './projects.mjs'
import {treeHTML,properties,icon,esc,sides} from './ui.mjs'
import {createScene} from './scene.mjs'
import {renderOffice} from './office.mjs'
import {renderAnalysis,indicators} from './analytics.mjs'
import {overview} from './ui-board.mjs'
import {halls,indoorProject,sourceOf,specChange,parseCounts} from './ui-evidence.mjs'
import {sources} from './ui-sources.mjs'
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)]
const desk=$('desk'),tree=$('tree'),right=$('inspector'),office=$('officeHost'),modal=$('modal'),body=$('body')
for(const el of all('[data-icon]'))el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon))
let project=indoorProject(preset('expo')),selected=project.site.main,mode='edit',tool='tree',index=0,layer='solid',camera='inside',hidden=[],dirty=false,saving=false,result=null,summary=null,scene,worker,timer,evidence='',prior=null
const undo=[],redo=[],mobile=matchMedia('(max-width:800px)')
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,time=14,speed=1
function notify(text){clearTimeout(timer);$('notice').hidden=false;$('notice').textContent=text;timer=setTimeout(()=>$('notice').hidden=true,4500)}
function dialog(title,content){$('heading').textContent=title;body.innerHTML=content;if(!modal.open)modal.showModal()}
$('close').onclick=()=>modal.close()
async function api(path,body){
 const r=await fetch('/api/platform/'+path,{...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)})
 const data=await r.json();if(!r.ok)throw Object.assign(Error(data.message||'操作失败'),{status:r.status});return data
}
const shown=()=>result?.rows[index]?.config||project.site
function refreshScene(){
 const site=shown()
 $('environment').value=project.indoor?'indoor':'outdoor'
 document.querySelector('[data-view=inside]').hidden=!project.indoor
 scene?.update({site,venue:project.venue,indoor:!!project.indoor,height:halls[project.hallRef]?.height??10.5,selected,result,index,layer,hidden,quality:$('quality').value})
 scene?.time(time)
 for(const el of all('#overlays [data-layer]')){el.setAttribute('aria-pressed',el.dataset.layer===layer);el.disabled=!result&&['paths','heat'].includes(el.dataset.layer)}
 for(const el of all('[data-view]'))el.setAttribute('aria-pressed',el.dataset.view===camera)
 const labels={heat:'橙色越深，经过该格的访次越多',paths:'模拟路径抽样',sight:'重点面视域示意',solid:venues[project.venue]}
 $('caption').textContent=[result?.rows[index]?.label||'编辑中',labels[layer],evidence,hidden.length?`隐藏 ${hidden.length} 件，仍计入仿真`:''].filter(Boolean).join('　/　')
 $('restore').hidden=!index
 $('status').textContent=`${site.width} × ${site.depth} m　/　${site.items.length} 件　/　${worker?'计算中':result?`${result.batch.length} 模拟访次`:'待仿真'}`
 $('hint').textContent='拖动物件移动　·　拖动空地环绕　·　滚轮缩放　·　Shift 平移'
}
function view(next,witness){camera=next;if(next!=='eye')evidence='';refreshScene();scene?.view(next,witness)}
function showLayer(next){layer=next;if(['heat','paths'].includes(next)&&camera==='inside')view('overview');else refreshScene()}
function candidate(i){
 if(!result?.rows[i])return
 if(i!==index&&camera==='eye')view('overview')
 index=i;render()
}
function witness(id,visit){
 const found=visitEvidence(result,index,id,visit);if(!found)return notify('此访次没有可复核的命中点')
 selected=id;playing=false;syncPlay();layer='solid';evidence=`#${visit} 原案${found.observations[0]} → 候选${found.observations[1]}`;view('eye',found);desk.classList.remove('rightOpen')
}
function context(){return {project,result,summary,index,dirty:dirty||!project.version,api,notify,save,open:openProject,newProject:key=>openProject(indoorProject(preset(key))),add,navigate,close:()=>navigate('edit'),onCandidate:candidate,onLayer:showLayer,onWitness:witness,onChange:s=>{if(change(s))run(true)},onCost:cost=>{project={...project,cost};dirty=true;render()}}}
function top(){
 $('project').textContent=project.name;$('version').textContent=project.version?`V${project.version}${dirty?' · 未保存':''}`:dirty?'未保存':project.site.items.length?'示例':'新项目'
 $('save').disabled=saving||(!dirty&&!!project.version);$('run').disabled=!!worker||saving
 all('[data-page]').forEach(b=>b.setAttribute('aria-current',b.dataset.page===mode))
 all('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===tool&&mode==='edit'))
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;$('rotate').disabled=!selected||mode!=='edit'
}
function render(){
 top();const inDesk=['edit','analysis','board'].includes(mode);desk.hidden=!inDesk;office.hidden=inDesk
 if(!inDesk){const host=document.createElement('section');host.style.height='100%';office.replaceChildren(host);renderOffice(host,mode,context());return}
 desk.classList.toggle('analysis',mode!=='edit');desk.classList.toggle('board',mode==='board');$('board').hidden=mode!=='board'
 if(mode==='board')$('board').innerHTML=overview(context())
 const scroll=tree.scrollTop;tree.innerHTML=treeHTML(project.site,selected,hidden,tool);tree.scrollTop=scroll
 if(mode!=='edit'&&result)renderAnalysis(right,context());else right.innerHTML=properties(project,selected,result)
 $('indicators').innerHTML=result?indicators(context()).map(v=>`<button title="${esc(v.hint)}">${esc(v.label)}<b>${esc(v.value)}<small>${esc(v.unit)}</small></b></button>`).join(''):`<p style="grid-column:1/-1;padding-inline:20px">${worker?'正在复算路径、遮挡与逐品得失…':'场地参数已变更，运行仿真后重新比较。'}</p>`
 refreshScene()
}
function navigate(next){
 if(['analysis','board'].includes(next)&&!result)return run(next)
 desk.classList.remove('leftOpen','rightOpen','show');right.scrollTop=0
 if(next==='edit'){index=0;if(camera==='eye')view('overview')}
 mode=next;render();if(['analysis','board'].includes(mode)&&mobile.matches)desk.classList.add('rightOpen')
}
async function save(){
 if(saving)return false
 const current=project
 try{
  validateSite(current.site);saving=true;top()
  const saved=await api('projects',current)
  if(project.id!==current.id)return false
  const changed=project!==current;project=changed?{...project,version:saved.version}:saved;dirty=changed
  notify(changed?'保存期间原案又有变化，请再次保存':`已保存第 ${saved.version} 版`);return !changed
 }catch(e){if(e.status===409){dialog('版本已更新',`<p>未覆盖已保存的项目。将当前内容另存为新项目，或从项目中心打开最新版。</p><button id="copyProject">另存副本</button>`);$('copyProject').onclick=()=>{modal.close();project={...project,id:crypto.randomUUID(),version:0};dirty=true;save()}}else notify(e.message);return false}
 finally{saving=false;render()}
}
function cancel(){worker?.terminate();worker=null;if(camera==='eye'){camera='overview';scene?.view(camera)}result=summary=null;index=0;evidence='';layer='solid'}
function run(analysis=false){
 if(worker)return
 try{validateSite(project.site,true)}catch(e){navigate('edit');select('');notify(e.message);return}
 cancel();mode='edit';worker=new Worker(new URL('./app-worker.mjs',import.meta.url),{type:'module'});const active=worker
 active.onmessage=({data})=>{
  if(active!==worker)return
  active.terminate();worker=null
  if(data.error){notify(data.error);render();return}
  result=data.result;summary=data.summary
  if(analysis&&mode==='edit'){index=Math.max(0,result.best);navigate(analysis==='board'?'board':'analysis')}
  else render()
  if(prior&&prior.id===project.site.main){const score=summary.rows[0].items.find(o=>o.id===prior.id).total;notify(`同批主品可视 ${prior.total} → ${score} 次（${score>=prior.total?'+':''}${score-prior.total}）`)}prior=null
 }
 active.onerror=()=>{if(active===worker){cancel();render();notify('仿真计算失败，请检查配置并重试')}}
 active.postMessage(project.site);render()
}
function openProject(p){
 if(saving||dirty&&!confirm('放弃当前尚未保存的修改并切换项目？'))return false
 validateSite(p.site);cancel();project=structuredClone(p);selected=p.site.main;dirty=false;prior=null;hidden=[];undo.length=redo.length=0;tool='tree';time=14;navigate('edit');view(project.indoor?'inside':'overview');if(selected&&p.site.protect)run();return true
}
function change(site,track=true){
 try{
  site={...site,items:site.items.map(item=>{if(!item.specId||sourceOf(item))return item;const {specId,...custom}=item;return custom})}
  if(site.width!==project.site.width||site.depth!==project.site.depth)camera=project.indoor?'inside':'overview'
  validateSite(site)
  if(site.items.length>64||site.items.reduce((n,i)=>n+(i.mode==='turn'?3:i.mode==='level'?1:0),1)>32)throw Error('最多 64 件物料、32 个候选，请减少比较项')
  if(track){undo.push(project.site);if(undo.length>60)undo.shift();redo.length=0}
  if(result){const row=summary.rows[0].items.find(i=>i.id===project.site.main);prior=row?{id:row.id,total:row.total}:null}
  cancel();project={...project,name:site.name,site};dirty=true;mode='edit';if(!itemBy(site,selected))selected='';hidden=hidden.filter(id=>itemBy(site,id));render();if(camera==='eye')view('overview');return true
 }catch(e){notify(e.message);return false}
}
function add(asset){try{const next=insert(project.site,asset);selected=next.items.at(-1).id;if(!change(next))return false;navigate('edit');notify('已添加，拖动物件或输入坐标定位');return true}catch(e){notify(e.message);return false}}
function modify(id,patch){try{return change(revise(project.site,id,patch))}catch(e){notify(e.message);refreshScene();return false}}
function select(id){selected=id;right.scrollTop=0;desk.classList.remove('leftOpen');if(mobile.matches&&mode==='edit')desk.classList.add('rightOpen');render()}
function move(id,east,south){
 if(mode!=='edit'||index){notify('请返回空间编辑后移动原案');refreshScene();return}
 const scale=$('snap').getAttribute('aria-pressed')==='true'?10:1000
 selected=id;modify(id,{east:Math.round(east*scale)/scale,south:Math.round(south*scale)/scale})
}
right.addEventListener('change',e=>{
 const input=e.target,k=input.dataset.field;if(!k||mode!=='edit')return
 const s=project.site,scroll=right.scrollTop
 let v=input.type==='number'?input.valueAsNumber:input.value.trim()
 if(['turn','face','site.goal'].includes(k))v=Number(v)
 if(k==='owner'){project={...project,owner:v};dirty=true;top();return}
 if(k.startsWith('site.')){const key=k.slice(5);change({...s,[key]:v,...(key==='main'&&v!==s.main?{protect:''}:{})})}
 else if(k.includes('.')){const [key,j]=k.split('.'),edges=structuredClone(s.edges);if(key==='edge')edges[j].open=v==='1';else if(key==='door'){if(input.value==='')delete edges[j].doorWidth;else edges[j].doorWidth=v}else edges[j].weight=v;change({...s,edges})}
 else if(k==='parent'){
  const base=itemBy(s,v);modify(selected,base?{parent:v,east:base.east,south:base.south}:{parent:'',mode:'fixed'})
 }else modify(selected,{[k]:v})
 render();right.scrollTop=scroll
})
right.addEventListener('click',e=>{
 if(mode!=='edit')return
 const action=e.target.closest('[data-do]')?.dataset.do
 if(action==='basis')openSources()
 if(action==='toggle')select(selected?'':project.site.main)
 if(action==='lock')modify(selected,{locked:!itemBy(project.site,selected).locked})
 if(action==='remove')modify(selected,null)
})
tree.oninput=e=>{const q=e.target.value.toLowerCase();for(const n of tree.querySelectorAll('[data-name]'))n.hidden=!n.dataset.name.toLowerCase().includes(q)}
tree.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const {id,hide,lock,asset}=b.dataset
 if(id!==undefined)select(id)
 if(hide){hidden=hidden.includes(hide)?hidden.filter(x=>x!==hide):[...hidden,hide];render()}
 if(lock)modify(lock,{locked:!itemBy(project.site,lock).locked})
 if(asset!==undefined)add(stock[asset])
 if(b.hasAttribute('data-switch')){tool=tool==='tree'?'library':'tree';render()}
}
function travel(from,to){if(!from.length)return;to.push(project.site);change(from.pop(),false)}
$('undo').onclick=()=>travel(undo,redo);$('redo').onclick=()=>travel(redo,undo)
$('rotate').onclick=()=>modify(selected,{turn:(itemBy(project.site,selected).turn+90)%360})
$('snap').onclick=e=>{const b=e.currentTarget;b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');notify(b.getAttribute('aria-pressed')==='true'?'拖动按 0.1 m 吸附':'已关闭吸附')}
$('expand').onclick=()=>desk.classList.toggle('show');$('drawer').onclick=()=>desk.classList.toggle('rightOpen')
$('restore').onclick=()=>candidate(0);$('quality').onchange=refreshScene
$('board').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.compare)candidate(+b.dataset.compare);else showLayer(b.dataset.boardLayer)}
$('save').onclick=save;$('run').onclick=()=>run(true);$('indicators').onclick=()=>navigate('analysis')
all('[data-page]').forEach(b=>b.onclick=()=>navigate(b.dataset.page))
all('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view))
all('[data-layer]').forEach(b=>b.onclick=()=>showLayer(b.dataset.layer))
all('[data-tool]').forEach(b=>b.onclick=()=>{
 const next=b.dataset.tool
 if(next==='help')return dialog('工作站操作',`<p>选择物件可改尺寸、朝向与承载。按 0.1 m 吸附拖动；撤销 Ctrl+Z，重做 Ctrl+Y。双指缩放或滚轮拉近，Shift 拖动平移。Esc 退出展示。</p><p>时间轴把抽样路径映射到一分钟，只用于回放，不代表真实速度与同时在场人数。隐藏仅改变画面。装饰建筑为示意，计算范围以矩形场地为准。</p><p><a href="/classic" target="_blank">原版案例与本机助手</a>　<a href="/workbench/" target="_blank">发布会座席与房间</a></p>`)
 if(next==='calibrate')return calibration()
 if(next==='venue'){
  dialog('新建场馆',`<p>从可编辑布局开始。建筑背景不计入单层场地的通行面积。</p>${Object.entries({...venues,blank:'空白场地'}).map(([v,n])=>`<button data-venue="${v}">${n}</button>`).join('')}`)
  body.querySelectorAll('button').forEach(button=>button.onclick=()=>{if(openProject(indoorProject(preset(button.dataset.venue))))modal.close()});return
 }
 const close=tool===next&&desk.classList.contains('leftOpen');tool=next;navigate('edit');desk.classList.toggle('leftOpen',!close)
})
function environment(indoor,hallRef){
 project={...project,indoor,hallRef};dirty=true;render();view(indoor?'inside':'overview')
 notify('已切换展示环境，展区边界及开口保持不变')
}
$('environment').onchange=e=>environment(e.target.value==='indoor',project.hallRef??'hk1a')
$('basis').onclick=openSources
function openSources(){
 dialog('数据依据','')
 sources(body,project,selected,(key,create)=>{
  if(create){if(openProject(indoorProject(preset('expo'),key)))modal.close()}
  else{modal.close();environment(true,key);navigate('edit')}
 },(ref,replace)=>{
  try{
   let next=replace?revise(project.site,selected,specChange(ref)):insert(project.site,ref)
   if(!replace){selected=next.items.at(-1).id;next.items.at(-1).specId=ref.id}
   if(change(next)){modal.close();navigate('edit');notify('已引用原始外廓，运行仿真以更新结果。')}
  }catch(e){let error=body.querySelector('[role=alert]');if(!error){error=document.createElement('p');error.setAttribute('role','alert');body.prepend(error)}error.textContent=e.message;error.scrollIntoView()}
 },dirty)
}
async function calibration(){
 if(!result||dirty||!project.version)return notify('先保存项目并运行仿真，再录入现场计数')
 const current=project,at=index,base=summary.rows[at]
 const query={projectId:project.id,version:project.version,index:at}
 dialog('现场校准',`<p>V${project.version} · ${esc(base.label)}。仅记录匿名计数，单位为入场访次。</p><form id="observations"><div class="fields"><label>开始时间<input type="datetime-local" required></label><label>结束时间<input type="datetime-local" required></label>${sides.map((s,i)=>`<label>${s}侧<input type="number" min="0" required ${current.site.edges[i].open?'':'readonly value="0"'}></label>`).join('')}</div><button class="primary">保存计数</button><p role="alert"></p></form><section id="records"></section>`)
 const form=$('observations'),records=$('records'),error=form.querySelector('p')
 form.insertAdjacentHTML('beforebegin','<label>导入单个时间窗 · CSV<input id="csvImport" type="file" accept=".csv,text/csv"></label><small>start,end,north,east,south,west · 本地时间 YYYY-MM-DDTHH:mm</small>')
 $('csvImport').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>4096)throw Error('请选择单行汇总文件');const row=parseCounts(await file.text());[row.start,row.end,...row.counts].forEach((value,i)=>form.elements[i].value=value);error.textContent='已预填，核对后再保存。'}catch(err){form.reset();error.textContent=err.message}}
 function append(r){const line=document.createElement('section');line.innerHTML=`<p>${esc(new Date(r.start).toLocaleString())}　现场比模拟 · 百分点</p><p>${sides.map((n,i)=>`${n} ${r.deltaPP[i].toFixed(1)}`).join('　')}</p><button>采用这组来向并复算</button>`;line.querySelector('button').onclick=()=>{if(project!==current)return;modal.close();const s=structuredClone(project.site);s.edges.forEach((e,i)=>e.weight=r.weights[i]);if(change(s))run(true)};records.prepend(line)}
 try{const rows=await api('observations');rows.filter(r=>Object.keys(query).every(k=>r[k]===query[k])).forEach(append)}catch(e){error.textContent=e.message}
 form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button');button.disabled=true
  try{const [a,b,...c]=form.querySelectorAll('input');append(await api('observations',{...query,start:new Date(a.value).toISOString(),end:new Date(b.value).toISOString(),counts:c.map(i=>i.valueAsNumber)}));form.reset();error.textContent='已记录，原案未变更'}catch(e){error.textContent=e.message}finally{button.disabled=false}}
}
function syncPlay(){const b=$('play');b.innerHTML=icon(playing?'pause':'play');b.setAttribute('aria-label',playing?'暂停':'播放')}
$('play').onclick=()=>{playing=!playing;syncPlay()};$('speed').onclick=()=>{speed=speed===2?.5:speed*2;$('speed').textContent=speed+'×'}
$('clock').oninput=e=>{time=e.target.valueAsNumber;playing=false;syncPlay();scene?.time(time)}
let last=0,start=0,frames=0
function tick(now){
 if(!desk.hidden&&!document.hidden){
  if(playing&&result){time=(time+Math.min(.2,(now-last)/1000)*speed)%60;scene?.time(time)}
  $('clock').value=time;$('stamp').textContent='00:'+String(Math.floor(time)).padStart(2,'0')
  frames++;if(now-start>=1200){$('performance').textContent=`${Math.round(frames*1000/(now-start))} Hz · 界面刷新`;frames=0;start=now}
 }last=now;requestAnimationFrame(tick)
}
window.addEventListener('keydown',e=>{
 if(modal.open||desk.hidden)return
 if(e.key==='Escape'){desk.classList.remove('show','rightOpen','leftOpen');return}
 if(e.target.matches('input,select,textarea'))return
 if(e.ctrlKey&&['s','z','y'].includes(e.key)){e.preventDefault();$({s:'save',z:'undo',y:'redo'}[e.key]).click()}
})
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}}
try{scene=createScene($('world'),{onSelect:select,onMove:move});$('loading').hidden=true}catch(e){console.error(e);$('loading').textContent='三维不可用，请开启 WebGL 2。仍可编辑参数与复算。'}
syncPlay();run();requestAnimationFrame(tick)
