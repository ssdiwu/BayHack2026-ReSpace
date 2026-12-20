import {studySite,goals,itemBy,productsOf,visitEvidence} from '../decision/RD/site.mjs'

const signed=n=>n>0?`+${n}`:String(n)
const percent=(n,total)=>total?(100*n/total).toFixed(1):'—'
const sides=['北','东','南','西']
const mainCount=row=>row.metrics.counts[row.config.main].total

export function indicators({result,index,summary}){
 const row=result.rows[index], n=result.batch.length, main=mainCount(row)
 return [
  {label:'主品可视',value:main,unit:'次',hint:`${n} 次模拟来访中，路径上至少一次可见主品重点面的访次。`},
  {label:'可视净增',value:signed(main-mainCount(result.rows[0])),unit:'次',hint:'相对原案，主品新增可视访次减去失去的访次。'},
  {label:'通行率',value:percent(summary.rows[index].passed,n),unit:'%',hint:'找到入口到出口路径的访次占全部模拟来访的比例。'},
  {label:'多品可视',value:row.metrics.two,unit:'次',hint:'可见至少两件不同展品的访次，不要求同时可见。'}
 ]
}

export function visitGroups({result,index,summary},id){
 const {gain,loss}=summary.rows[index].items.find(item=>item.id===id)
 const kept=[], before=result.rows[0].metrics.counts[id].hits
 result.rows[index].metrics.counts[id].hits.forEach((cell,i)=>{
  if(cell>=0&&before[i]>=0)kept.push(i+1)
 })
 return {gain,loss,kept}
}

export function flow({result,index,summary}){
 const {heat,passed}=summary.rows[index], peak=Math.max(...heat)
 const passedBySide=[0,0,0,0], {positions}=result.grid
 let length=0
 result.rows[index].routes.forEach((route,i)=>{
  if(!route.length)return
  passedBySide[result.batch[i].from]++
  for(let j=1;j<route.length;j++){
   const [x,z]=positions[route[j]], [a,b]=positions[route[j-1]]
   length+=Math.hypot(x-a,z-b)
  }
 })
 return {peak,peakCell:peak?heat.indexOf(peak):null,passedBySide,meanLength:passed?length/passed:null}
}

const parameters={
 reach:['观察距离','m',.5,30,'从眼位到重点面中心的水平距离上限。调大可纳入更远的视点，但不能穿透遮挡。'],
 angle:['可视半角','°',5,90,'视点相对重点面正前方允许偏离的最大水平角度。两侧各取此角度，调大可纳入侧向视点。'],
 eye:['视点眼高','m',.5,2.5,'模拟眼位离地高度。改变视线能否越过展台或隔板，不改变来访路径。'],
 minimum:['主品底线','次',0,1000,'主品可视访次低于此数，方案不可推荐。只改变准入，不改变可视量。'],
 loss:['保护净减上限','次',0,1000,'保护对象相对同条件原案可减少的可视访次上限。按净减判断，新增可以抵消失去。']
}

export function experiment({project},key,value){
 if(!Object.hasOwn(parameters,key)||!Number.isFinite(value))throw Error('请选择参数并填写有效数值。')
 if(project.site[key]===value)throw Error('请填写与当前值不同的实验值。')
 const site={...project.site,[key]:value}
 return {site,result:studySite(site)}
}

const esc=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const delta=n=>`<b class="${n<0?'minus':n>0?'plus':''}">${signed(n)}</b>`
const flag=(result,i)=>result.best===i?'推荐':result.rows[i].issues.length?'受限':'可行'
const verdict=result=>result.best<0?'无可行方案':esc(result.rows[result.best].label)
const bar=(n,max,base)=>`<span aria-hidden="true" class="track" style="--fill:${max?100*n/max:0}%">${base==null?'':`<i style="--base:${100*base/max}%"></i>`}</span>`
const pair=(label,a,b)=>`<tr><th scope="row">${label}</th><td>${a}</td><td>${b}</td><td>${delta(b-a)}</td></tr>`
const comparison=(body,a='原案',b='预览')=>`<table><thead><tr><th>指标（次）</th><th>${a}</th><th>${b}</th><th>净变</th></tr></thead><tbody>${body}</tbody></table>`
function metrics(a,b,n,...labels){
 return comparison(pair('主品可视',mainCount(a),mainCount(b))+pair('最弱款可视',a.metrics.weak,b.metrics.weak)+pair('多品可视',a.metrics.two,b.metrics.two)+pair('成功通行',n-a.metrics.fail,n-b.metrics.fail),...labels)
}

function comparePage({project:{site,cost},result,index,summary}){
 const {rows,batch,best,rejected}=result, n=batch.length, a=rows[0], b=rows[index]
 const main=itemBy(site,site.main), target=itemBy(site,site.protect)
 const diff=mainCount(b)-mainCount(a)
 const selectable=rows.map((row,i)=>`<option value="${i}" ${index===i?'selected':''}>${flag(result,i)} · ${esc(row.label)} · ${row.score} 次</option>`).join('')
 const chart=summary.rows[index].items.map(({id,total,gain,loss},i)=>{
  const base=a.metrics.counts[id].total
  return `<button type="button" class="item-row" data-product="${i}"><span>${esc(itemBy(site,id).name)}${id===site.main?' · 主品':id===site.protect?' · 保护':''}</span><strong>${base} → ${total}</strong>${delta(total-base)}${bar(total,n,base)}<small>新增 ${gain.length}　失去 ${loss.length}</small></button>`
 }).join('')
 return `<section><h3>${goals[site.goal]}<small>${rows.filter(r=>!r.issues.length).length} / ${rows.length} 可行</small></h3>
 <select aria-label="预览方案" data-preview>${selectable}</select>
 <div class="actions"><button type="button" data-candidate="0" aria-pressed="${index===0}">A　原案</button><button type="button" data-candidate="${best}" ${best<0?'disabled':''} aria-pressed="${index===best}">${best<0?'无可行方案':best===0?'推荐为原案':'B　推荐方案'}</button></div>
 ${b.issues.length?`<p class="minus">${esc(b.issues.join('；'))}</p>`:''}
 ${rejected.length?`<details><summary>未参与计算 · ${rejected.length} 项</summary>${rejected.map(r=>`<p>${esc(r.label)}：${esc(r.reason)}</p>`).join('')}</details>`:''}
 <p>主品 ${esc(main.name)} 至少 ${site.minimum} 次。${target?`${esc(target.name)} 最多净减 ${site.loss} 次。`:'未设置保护对象。'}通行不得为零或少于原案。</p></section>
 <section><h3>展品可视对照<small>同批 ${n} 访次</small></h3><div class="legend">原案刻线　<span>预览条形</span>　净变（次）</div>${chart}
 <p>沿途任一位置看得到重点面中心即计一次，含未通行访次作分母。选择展品可复核访次。</p></section>
 <section><h3>整体表现<small>预览得分 ${b.score} 次</small></h3>
 ${metrics(a,b,n)}
 <details><summary>指标口径与推荐规则</summary><p>最弱款取各展品可视量的最低值，两案可能不是同一件。多品指同次来访沿途能看到至少两件。成功通行指入口和出口之间存在路径。</p><p>按目标指标在可行方案中取最高值，同分取排在前面的方案，原案优先。每个候选只调整一个朝向或台高。可视不代表实际注视、停留或成交。</p></details></section>
 <section><h3>费用分摊</h3><form data-budget><label>项目费用（元）<input type="number" data-cost min="0" step="0.01" value="${cost??''}" placeholder="未填"></label><button>更新费用</button></form>
 <p>${cost==null?'未填不估算。':`每次主品可视 ${mainCount(b)?(cost/mainCount(b)).toFixed(2)+' 元':'—（无可视）'}。`}费用按预览主品可视访次均摊，不参与排序。${diff>0?`主品净增 ${diff} 次。`:''}</p></section>`
}

function trafficPage(ctx){
 const {result,index,summary,project:{site}}=ctx, row=summary.rows[index]
 const {peak,peakCell,passedBySide,meanLength}=flow(ctx), main=row.items.find(item=>item.id===site.main)
 const spot=peakCell===null?null:result.grid.positions[peakCell]
 return `<section><h3>来向与通行<small>模拟 ${row.entered} 访次</small></h3>
 <table><thead><tr><th>入口</th><th>权重</th><th>来访</th><th>通行</th><th>主品可视</th></tr></thead><tbody>${sides.map((s,i)=>`<tr><th>${s}</th><td>${site.edges[i].open?site.edges[i].weight:'封闭'}</td><td>${row.from[i]}</td><td>${passedBySide[i]}</td><td>${main.bySide[i]}</td></tr>`).join('')}</tbody></table>
 <p>权重决定从开放边进入的相对概率，零权重仍可离场。来访是实际抽样次数，含未通行 ${row.entered-row.passed} 次。</p>
 <h3>各入口主品可视率</h3>${sides.map((s,i)=>`<div class="direction">${s}${bar(main.bySide[i],row.from[i])}<strong>${row.from[i]?percent(main.bySide[i],row.from[i])+'%':'—'}</strong></div>`).join('')}
 <p>主品可视次数 ÷ 该入口来访次数。无来访不计算。</p></section>
 <section><h3>路径与空间</h3><dl><dt>平均路径长度</dt><dd>${meanLength===null?'—':meanLength.toFixed(2)+' m'}</dd><dt>最热网格</dt><dd>${spot?`${peak} 次`:'无通行'}</dd>${spot?`<dt>格心距西 / 北边</dt><dd>${spot.map(v=>v.toFixed(2)).join(' / ')} m</dd>`:''}</dl>
 <div class="actions"><button type="button" data-layer="heat">经过热图</button><button type="button" data-layer="paths">通行路径</button><button type="button" data-layer="solid">实体视图</button></div>
 <p>路径按通行访次的格心连线总长取平均。每次来访经过同一格只计一次，最热并列取网格顺序第一格。热度不表示同时在场人数。</p></section>`
}

function visitsPage(ctx,state){
 const {result,index,project:{site}}=ctx, id=state.id, groups=visitGroups(ctx,id)
 const keys={gain:'新增',loss:'失去',kept:'保留'}
 const group=state.group??Object.keys(keys).find(key=>groups[key].length)??'gain'
 const list=groups[group], visit=list.includes(state.visit)?state.visit:list[0]
 const evidence=visit&&visitEvidence(result,index,id,visit)
 const trip=result.batch[visit-1]
 return `<section><h3>逐访次复核<small>原案 → 预览</small></h3><select data-item aria-label="复核展品">${productsOf(site).map(item=>`<option value="${item.id}" ${item.id===id?'selected':''}>${esc(item.name)}</option>`).join('')}</select>
 <div class="actions">${Object.entries(keys).map(([key,title])=>`<button type="button" data-group="${key}" aria-pressed="${group===key}">${title} ${groups[key].length}</button>`).join('')}</div>
 ${!evidence?`<p>没有${keys[group]}的可视访次。可切换展品或预览方案。</p>`:`<label>模拟访次<select data-visit>${list.map(v=>`<option value="${v}" ${v===visit?'selected':''}>#${v}　${sides[result.batch[v-1].from]}入 → ${sides[result.batch[v-1].to]}出</option>`).join('')}</select></label>
 <p>第 ${trip.id} 次来访，取${evidence.source}首次可视格心，距西 ${evidence.position[0].toFixed(2)} m、距北 ${evidence.position[1].toFixed(2)} m。</p>
 ${evidence.observations.map((ob,i)=>`<p><strong>${i?'预览':'原案'}</strong>　${evidence.traversed[i]?'经过此点':'未经过此点'} · ${esc(ob)}</p>`).join('')}
 <div class="actions"><button type="button" data-witness="${visit}">定位访客眼位</button><button type="button" data-layer="sight">视线图层</button></div>`}
 <p>新增只在预览可见，失去只在原案可见，保留在两案都可见。按整条路径归类；单点可视不代表另一案经过该点。</p></section>`
}

function labPage({project:{site},result,index},{key,trial,value}){
 const [label,unit,min,max,hint]=parameters[key], current=result.rows[index]
 const after=trial?.result.rows[index]
 return `<section><h3>单变量实验</h3><p>固定预览：${esc(current.label)}。保持同批入口与出口，只改一个条件，重新评估所有方案。</p>
 <form data-lab><label>实验参数<select data-key>${Object.entries(parameters).filter(([k])=>k!=='loss'||site.protect!=='none').map(([k,[name]])=>`<option value="${k}" ${k===key?'selected':''}>${name}</option>`).join('')}</select></label>
 <p>${hint}</p><label>实验值（${unit}）<input type="number" data-value min="${min}" max="${max}" step="${unit==='次'?1:'any'}" required value="${esc(value??trial?.site[key]??site[key])}"></label><p>当前 ${site[key]} ${unit}　允许 ${min}–${max} ${unit}</p><button>复算实验</button></form>
 <div data-outcome aria-live="polite">${after?`<h3>${label}　${site[key]} → ${trial.site[key]} ${unit}</h3>${metrics(current,after,result.batch.length,'实验前','实验后')}
 <p>当前方案：${flag(result,index)} → ${flag(trial.result,index)}。${esc(after.issues.join('；'))}</p><p>推荐：${verdict(result)} → ${verdict(trial.result)}</p>
 <p>仅将${label}写入项目，保留原案摆位，旧结果失效。</p><button type="button" data-apply>应用实验参数</button>`:''}</div></section>
 <section><h3>当前参数与影响</h3>${Object.entries(parameters).map(([k,[name,u,,,description]])=>`<details><summary>${name}　${k==='loss'&&site.protect==='none'?'未保护':site[k]+' '+u}</summary><p>${description}</p></details>`).join('')}</section>`
}

const sessions=new WeakMap()
export function renderAnalysis(host,ctx){
 const prior=sessions.get(host), same=prior?.projectId===ctx.project.id&&prior!=null
 const root=host.ownerDocument.createElement('div')
 root.className='analytics'
 const state=same&&prior.result===ctx.result?prior.state:{page:'compare',key:'reach',id:ctx.project.site.main,scroll:{}}
 const top=same?prior.root.scrollTop:0
 if(same&&prior.index!==ctx.index)Object.assign(state,{trial:null,group:null,visit:null})
 const session={root,state,projectId:ctx.project.id,result:ctx.result,index:ctx.index}
 sessions.set(host,session)
 function draw(focus,scroll=root.scrollTop){
  root.innerHTML=panelMarkup(ctx,state)
  root.scrollTop=scroll
  if(focus)root.querySelector(focus)?.focus()
 }
 function navigate(page,focus){
  state.scroll[state.page]=root.scrollTop
  state.page=page
  draw(focus??`[data-page="${page}"]`,state.scroll[page]??0)
 }
 function choose(id){Object.assign(state,{id,group:null,visit:null})}
 function listen(type,handler){
  root.addEventListener(type,event=>{
   if(sessions.get(host)!==session||host.firstElementChild!==root)return
   handler(event)
  })
 }
 listen('click',event=>{
  const button=event.target.closest('button')
  if(!button)return
  const data=button.dataset
  if(data.page)navigate(data.page)
  if(data.candidate)ctx.onCandidate(Number(data.candidate))
  if(data.layer)ctx.onLayer(data.layer)
  if(data.witness)ctx.onWitness(state.id,Number(data.witness))
  if(data.product){
   choose(ctx.summary.rows[ctx.index].items[Number(data.product)].id)
   navigate('visits','[data-item]')
  }
  if(data.group){state.group=data.group;state.visit=null;draw(`[data-group="${data.group}"]`)}
  if('apply' in data&&state.trial)ctx.onChange(state.trial.site)
 })
 listen('change',({target})=>{
  const {dataset:data,value}=target
  if('preview' in data)ctx.onCandidate(Number(value))
  if('item' in data){choose(value);draw('[data-item]')}
  if('visit' in data){state.visit=Number(value);draw('[data-visit]')}
  if('key' in data){Object.assign(state,{key:value,trial:null,value:null});draw('[data-key]')}
 })
 listen('input',({target})=>{
  if('value' in target.dataset){
   state.trial=null
   state.value=target.value
   root.querySelector('[data-outcome]').replaceChildren()
  }
 })
 listen('submit',event=>{
  event.preventDefault()
  const form=event.target
  if('budget' in form.dataset){
   const field=form.querySelector('[data-cost]')
   ctx.onCost(field.value===''?null:field.valueAsNumber)
  }else if('lab' in form.dataset){
   try{
    state.trial=experiment(ctx,state.key,form.querySelector('[data-value]').valueAsNumber)
    draw('[data-apply]')
   }catch(error){ctx.notify(error.message)}
  }
 })
 const expanded=same&&state===prior.state?[...prior.root.querySelectorAll('details')].map(d=>d.open):[]
 const focused=same?prior.root.querySelector(':focus'):null
 host.replaceChildren(root)
 draw()
 root.querySelectorAll('details').forEach((d,i)=>{d.open=!!expanded[i]})
 root.scrollTop=top
 if(focused&&state===prior.state){
  const key=Object.keys(focused.dataset)[0]
  if(key)root.querySelector(`[data-${key}="${focused.dataset[key]}"]`)?.focus()
 }
}

const pages={compare:['方案对照',comparePage],traffic:['入口客流',trafficPage],visits:['访次复核',visitsPage],lab:['参数实验',labPage]}
export function panelMarkup(ctx,state){
 return `<div class="pages" role="group" aria-label="分析维度">${Object.entries(pages).map(([key,[title]])=>`<button type="button" data-page="${key}" aria-pressed="${key===state.page}">${title}</button>`).join('')}</div>${pages[state.page][1](ctx,state)}`
}
