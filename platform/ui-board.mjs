import {sides,esc} from './ui.mjs'
export function balance(site,batch,routes){
 const area=site.width*site.depth,used=site.items.reduce((a,i)=>a+(i.parent?0:i.width*i.depth),0)
 const matrix=sides.map(()=>[0,0,0,0])
 batch.forEach((v,i)=>{if(routes[i].length)matrix[v.from][v.to]++})
 return {area,used,free:area-used,matrix}
}
export function explain({project,result,summary,index}){
 const other=index||result.rows.map((r,i)=>({i,score:r.score})).slice(1).sort((a,b)=>b.score-a.score)[0]?.i
 if(!other)return '本轮只有原案。为展品指定朝向或台高比较，再运行仿真。'
 const main=i=>summary.rows[i].items.find(o=>o.id===project.site.main)
 const base=main(0),next=main(other),delta=next.total-base.total
 const shifts=next.bySide.map((value,j)=>value-base.bySide[j])
 const j=shifts.map(Math.abs).indexOf(Math.max(...shifts.map(Math.abs)))
 const wording=n=>n===0?'持平':`${n>0?'增加':'减少'} ${Math.abs(n)} 次`
 return `${result.rows[other].label} 相对原案，主品可视${wording(delta)}。新增 ${next.gain.length} 次，失去 ${next.loss.length} 次。${shifts[j]?`变化最大的是${sides[j]}侧入口，${wording(shifts[j])}。`:'各入口的净变化均为零。'}${result.rows[other].issues.join('；')}`
}
export function overview({result,summary,index,project}){
 const {config:site,routes}=result.rows[index],row=summary.rows[index]
 const {area,used,free,matrix}=balance(site,result.batch,routes),max=Math.max(...matrix.flat(),1)
 const main=row.items.find(i=>i.id===site.main)
 const ratio=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—'
 return `<header class="panelHead"><h2>空间效能</h2><small>${row.entered} 模拟访次</small></header>
 <section class="inspect"><h3>方案解读</h3><p>${esc(explain({project,result,summary,index}))}</p></section>
 <section class="inspect"><h3>场地占用　<strong>${ratio(used,area)}</strong></h3><meter aria-label="占地比例" min="0" max="${area}" value="${used}"></meter><dl><dt>场地面积</dt><dd>${area.toFixed(1)} m²</dd><dt>落地占用</dt><dd>${used.toFixed(1)} m²</dd><dt>未占地</dt><dd>${free.toFixed(1)} m²</dd></dl><p>台上展品不重复计入。未占地包含不可达角落，不等于通行净面积。</p></section>
 <section class="inspect"><h3>入口 → 出口</h3><table><thead><tr><th>入 / 出</th>${sides.map(n=>`<th>${n}</th>`).join('')}</tr></thead><tbody>${matrix.map((r,j)=>`<tr><th>${sides[j]}</th>${r.map(n=>`<td style="background:rgb(40 165 136 / ${.06+.6*n/max})">${n}</td>`).join('')}</tr>`).join('')}</tbody></table><p>仅 ${row.passed} 次成功通行。对角线为同侧进出。</p><button data-board-layer="paths">查看流向</button></section>
 <section class="inspect"><h3>主品可视率 · 分入口</h3>${sides.map((n,j)=>`<div class="rate">${n}<meter aria-label="${n}侧可视" max="${row.from[j]||1}" value="${main.bySide[j]}"></meter>${ratio(main.bySide[j],row.from[j])}</div>`).join('')}<p>同向可视访次 ÷ 该侧入场。零入场不提供比例。</p></section>
 <section class="inspect"><h3>候选得分</h3>${result.rows.map((r,i)=>`<button data-compare="${i}" aria-pressed="${i===index}">${esc(r.label)} · ${r.score}${r.issues.length?' 受限':''}</button>`).join('')}</section>`
}
