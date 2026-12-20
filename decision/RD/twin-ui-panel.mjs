import {goals,itemBy,footprint,categoryOf,strategies,faces,effectiveFace,surface} from './site.mjs'
import {sides} from './twin-ui-state.mjs'

export const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))
export const fmt=value=>Number(value).toFixed(2)
const direction=degrees=>['南','东','北','西'][degrees/90]
const signed=value=>value>0?'+'+value:value
export function measures(site){
 return site.items.map(item=>{
  const area=footprint(site,item),parent=itemBy(site,item.parent)
  return `<div class="itemRow"><span><b>${esc(item.name)}</b> · ${esc(categoryOf(item))}<small>占地 ${fmt(area.width)} × ${fmt(area.depth)} m，高 ${fmt(item.height)} m，朝${direction(item.turn)}<br>中心距西 / 北 ${fmt(item.east)} / ${fmt(item.south)} m<br>边距北 / 东 / 南 / 西 ${area.margins.map(fmt).join(' / ')} m</small><small>${parent?`承载 ${esc(parent.name)} · 台高 ${fmt(surface(site,item))} m`:'落地'} · ${strategies[item.mode]} · 重点面${faces[item.face/90]}朝${direction(effectiveFace(item))}</small></span></div>`
 }).join('')
}
function table(title,columns,rows){
 return `<div class="scroll"><table><caption>${esc(title)}</caption><thead><tr>${columns.map(label=>`<th scope="col">${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows.map(([label,...values])=>`<tr><th scope="row">${esc(label)}</th>${values.map(value=>`<td>${esc(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}
function visits(item,key,label){
 const ids=item[key]
 if(!ids.length)return `<p>${label} 0 次</p>`
 return `<label>${label} ${ids.length} 次<select data-visit="${item.id}" aria-label="${label}访次"><option value="">选择眼位</option>${ids.map(id=>`<option value="${id}">#${id}</option>`).join('')}</select></label>`
}
export function analysisPanel(result,rows,index,confirmation,busy=false,conflict=false){
 const {best}=result,site=result.rows[index].config,base=rows[0],row=rows[index],change=row.score-base.score
 const maximum=Math.max(1,...rows.map(r=>r.score)),protect=itemBy(site,site.protect)
 const candidates=rows.map((r,i)=>`<button class="compare" aria-pressed="${index===i}" data-row="${i}"><span>${esc(r.label)}</span><span class="track"><i style="width:${100*r.score/maximum}%"></i></span><b>${r.score}</b><em>${r.issues.length?'受限':i===best?'建议':'通过'}</em></button>${r.issues.length?`<p class="warn">${esc(r.issues.join('；'))}</p>`:''}`).join('')
 const products=row.items.map((item,i)=>{
  const original=base.items[i],obj=itemBy(site,item.id)
  return `<details ${item.id===site.main?'open':''}><summary>${esc(obj.name)}${item.id===site.main?' · 主品':item.id===site.protect?' · 保护':''}　${original.total} → ${item.total}（${signed(item.total-original.total)}）</summary>
  ${table('重点面可视访次',['入口','入场','原案','预览','变化'],sides.map((side,j)=>[side,row.from[j],original.bySide[j],item.bySide[j],signed(item.bySide[j]-original.bySide[j])]))}
  <div class="fields">${visits(item,'gain','新增')}${visits(item,'loss','失去')}</div></details>`
 }).join('')
 const confirm=conflict?'<p class="warn">版本冲突，旧单已失效。请读取最新版或另存副本后重算。</p>':confirmation?`<div class="stamp">已确认 ${esc(rows[best].label)} · ${esc(confirmation)}</div><button class="ghost" data-action="withdraw">撤回确认</button>`:best===index&&!row.issues.length?`<button data-action="approve" class="primary" ${busy?'disabled':''}>确认建议并导出</button>`:best>=0?'<p>切回建议方案后可确认并导出。</p>':''
 return `<h1>${best<0?'没有满足限制的方案':`建议：${esc(rows[best].label)}`}</h1>
 <p>${goals[site.goal]} · 同批 ${row.entered} 次模拟入场</p>
 <p>原案 ${base.score} → 预览 ${row.score}　<strong class="delta">${change<0?'净减':'净增'} ${Math.abs(change)}</strong></p>
 <p>通行 ${base.passed} → ${row.passed}，预览未通行 ${row.entered-row.passed} 次</p>
 ${candidates}${result.rejected.map(r=>`<p class="warn">${esc(r.label)}：${esc(r.reason)}</p>`).join('')}
 <p>主品至少 ${site.minimum} 次；${protect?`${esc(protect.name)} 最多净减 ${site.loss} 次`:'不保护其他展品'}。眼高 ${site.eye} m，距离 ≤ ${site.reach} m，夹角 ±${site.angle}°。</p>
 <div class="acts"><button data-action="edit">修改项目</button><button data-action="witness">看模拟视点</button></div>
 <h2>逐品可视机会</h2>${products}
 <p>按访次去重，未通行计入分母。几何可视不代表注视、停留或购买。</p>${confirm}`
}
export function historyPanel({site,run,observations}){
 return `<h3>${esc(site.name)} · 第 ${esc(run.revision)} 版（只读）</h3>${table(goals[site.goal],['方案','可视 / 入场','资格'],run.rows.map((row,i)=>[row.label,`${row.score} / ${row.entered}`,row.issues.join('；')||(run.best===i?'建议':'通过')]))}
 <h3>现场入场 · 北 / 东 / 南 / 西</h3>${observations.map(record=>`<p>${esc(run.rows[record.candidateId].label)} · ${esc(new Date(record.start).toLocaleString())} 至 ${esc(new Date(record.end).toLocaleString())}：${esc(record.counts.join(' / '))}</p>`).join('')||'<p>暂无现场记录。</p>'}`
}
export function recordsPanel(records,rows){
 return records.map((record,i)=>{
  const row=rows[record.candidateId]
  return `<section><h3>${esc(row.label)} · 现场入场</h3><p>${esc(new Date(record.start).toLocaleString())} 至 ${esc(new Date(record.end).toLocaleString())}</p>
  ${table('现场占比减模拟占比',['入口','现场','模拟','百分点'],sides.map((side,j)=>[side,record.counts[j],row.from[j],signed(fmt(record.deltaPP[j]))]))}
  <button class="ghost" data-use="${i}">采用此来向并重算</button></section>`
 }).join('')
}
