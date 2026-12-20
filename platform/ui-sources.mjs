import {halls,snapshot,scope,dimensions,countSources,sourceOf,recordText,versionLabel} from './ui-evidence.mjs'
import {specs} from './model-specs.mjs'
import {esc} from './ui.mjs'
const link=(url,title)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`
const traffic=[['香港艺术馆','HKMA',[445139,475425,546480,296356,373896,356475,366362,284682,265128,470644,496593]],['香港科学馆','HKScM',[388618,273306,409824,420076,374143,264740,367547,201328,233042,284180,391305]],['茶具文物馆','MTW',[25853,22510,20434,27879,25432,24330,19409,30580,30372,26585,22150]]]
const csv='https://www.lcsd.gov.hk/datagovhk/stats/lcsd_museum_stats.csv'
const quarter=i=>`${2024+Math.floor(i/4)} Q${i%4+1}`
export function referenceBlock(project,item){
 const s=project.site,source=item&&sourceOf(item)
 return `<section class="inspect citation"><h3>${project.indoor?'室内展厅':'室外展区'} <button data-do="basis">数据依据 ↗</button></h3><p>${esc(scope(project))}</p>${item?source?`<strong>${link(source.url,source.name)}</strong><p>外廓引用 · ${dimensions(source)}<br>${esc(source.note)}</p>`:'<p>自定尺寸 · 未引用厂商外廓</p>':`<p>${countSources(s)} / ${s.items.length} 件物料引用公开尺寸</p>`}</section>`
}
function hallPanel(project){
 const key=project.hallRef??'hk1a',s=project.site
 return `<h3>场馆资料与计算展区</h3><label>参考场馆<select id="hallChoice">${Object.entries(halls).map(([k,h])=>`<option value="${k}" ${k===key?'selected':''}>${h.name}</option>`).join('')}</select></label><div id="hallDetail"></div><p>当前展区 ${s.width} × ${s.depth} m。开口宽度、布局和灯位为设计输入；未按实地扫描复原。公示面积可能与长宽乘积不同，计算使用当前展区的矩形投影。</p>`
}
function market(){
 return `<h3>公开入场统计 · 人次</h3><p>香港康乐及文化事务署　${link('https://data.gov.hk/en-data/dataset/hk-lcsd-stats-museum-stats','开放平台')} · ${link(csv,'原始 CSV')} · ${link(csv.replace('.csv','_data_dictionary.pdf'),'数据字典')}</p><p>仅作外部规模参考，不是本项目的客流。不同展馆开放日和展期不同，不能按比例分配到展位。</p><table><thead><tr><th>季度</th>${traffic.map(([name,code])=>`<th>${name}<br>${code}</th>`).join('')}</tr></thead><tbody>${traffic[0][2].map((_,i)=>`<tr><th>${quarter(i)}</th>${traffic.map(([,,v])=>`<td style="--pct:${v[i]/Math.max(...v)*100}%">${v[i].toLocaleString('zh-CN')}</td>`).join('')}</tr>`).join('')}</tbody></table><p>每列以该馆在所列季度的最高值为满幅。</p>`
}
export function sources(host,project,selected,applyHall,applyItem,dirty){
 const s=project.site
 const label=versionLabel(project,dirty)
 host.innerHTML=`<div class="sourceBook"><p>公开资料快照 ${snapshot}　·　${countSources(s)} / ${s.items.length} 件引用厂商外廓</p><nav><button data-tab="0">项目依据</button><button data-tab="1">场馆参考</button><button data-tab="2">规格库 · ${specs.length}</button><button data-tab="3">客流实录</button></nav><article></article></div>`
 const article=host.querySelector('article')
 function tab(n){
  host.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.tab===n))
  if(n===0){article.innerHTML=`<h3>${esc(project.name)} · ${esc(label)}</h3><p>${esc(scope(project))}。来向权重、眼高、观察距离和半角为假设；热力、可视机会和通行率基于 1,000 次模拟来访。现场计数需另行录入。</p><button id="downloadBasis">下载依据清单</button><table><thead><tr><th>物件</th><th>外廓 · 宽 × 深 × 高</th><th>依据</th></tr></thead><tbody>${s.items.map(i=>{const ref=sourceOf(i);return `<tr><th>${esc(i.name)}</th><td>${dimensions(i)}</td><td>${ref?link(ref.url,ref.name):'设计输入'}</td></tr>`}).join('')}</tbody></table>`
   article.querySelector('button').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([recordText(project,dirty)],{type:'text/plain;charset=utf-8'}));a.download=`易场-依据-${project.id}-${label}.txt`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
  }else if(n===1){article.innerHTML=hallPanel(project);const select=article.querySelector('select'),detail=article.querySelector('#hallDetail')
   select.onchange=()=>{const h=halls[select.value];detail.innerHTML=`<h3>${h.width?dimensions(h):h.height?`厅高 ${h.height} m`:'未公布完整长宽高'}　${h.area?h.area.toLocaleString('zh-CN')+' m²':''}</h3><p>${h.note} ${link(h.url,'查看官方原表')}</p><button class="primary">引用场馆并保留展区尺寸</button>${select.value==='macau'?'<button>按公示长宽新建车展</button>':''}`;detail.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>applyHall(select.value,!!j))};select.onchange()
  }else if(n===2){
   const item=s.items.find(i=>i.id===selected)
   article.innerHTML=`<p>选择同类尺寸替换已选物件，或添加为独立物料。展示外观为原创示意，非品牌复刻。</p><input id="filterSpecs" type="search" placeholder="查找型号或厂商" aria-label="查找型号或厂商">${specs.map(r=>`<section><h3>${esc(r.name)}　${link(r.url,r.publisher)}</h3><p>${esc(r.raw)}<br>${esc(r.note)}</p><strong>${dimensions(r)}</strong>　<button data-spec="${r.id}">新增</button>${item&&item.kind===r.kind&&item.category===r.category?`<button data-replace="${r.id}">替换 ${esc(item.name)} 尺寸</button>`:''}</section>`).join('')}`
   article.querySelector('input').oninput=e=>article.querySelectorAll('section').forEach(el=>el.hidden=!el.textContent.toLowerCase().includes(e.target.value.toLowerCase().trim()))
   article.querySelectorAll('button').forEach(b=>b.onclick=()=>applyItem(specs.find(r=>r.id===(b.dataset.spec||b.dataset.replace)),!!b.dataset.replace))
  }else article.innerHTML=market()
 }
 host.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(+b.dataset.tab));tab(0)
}
