import {galleryItems,gallerySizes,gallerySlotNames,envOf,galleryAngle,galleryReach} from './gallery.mjs'
import {floorDiagram,survey,facing,cardinal} from './placement.mjs'

const table=(headers,rows)=>`<div class="tableFrame"><table><thead><tr>${headers.map(header=>`<th>${header}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(value=>`<td>${value}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
const fmt=value=>value.toFixed(2)
export const titleOf=display=>galleryItems[display.item].name
export function measures(setup){
 const {placement,stationSize,fixtures}=envOf(setup),focus=setup.primary
 const area=survey(placement[focus],stationSize[focus])
 return {diagram:floorDiagram(placement,focus,fixtures,stationSize),margins:area.margins.map(fmt),placement,stationSize}
}
export function galleryEvidence(result){
 const {best,baseline,primary,candidates,goalLabel,eligibleCount}=result
 const original=candidates[0].setup,setup=best?.setup??original
 const {diagram,placement,stationSize}=measures(setup)
 const main=titleOf(setup.exhibits[primary])
 const details=setup.exhibits.map((item,index)=>{
  const desk=placement[index],area=survey(desk,stationSize[index])
  return [index+1,titleOf(item),gallerySizes[item.size].map(fmt).join(' × '),fmt(item.height),facing(item.turn),fmt(desk.east),fmt(desk.south),...area.margins.map(fmt)]
 })
 const deltas=setup.exhibits.map((item,index)=>{
  const previous=baseline.seen[index],next=best?.metrics.seen[index]
  return [titleOf(item),baseline.near[index],best?.metrics.near[index]??'—',baseline.visible[index],best?.metrics.visible[index]??'—',
   next?next.filter((hit,visit)=>hit&&!previous[visit]).length:'—',next?previous.filter((hit,visit)=>hit&&!next[visit]).length:'—']
 })
 const sideRows=baseline.bySide.map((side,index)=>[cardinal[index],side.incoming,side.outgoing,best?.metrics.bySide[index].outgoing??'—',side.visible[primary],best?.metrics.bySide[index].visible[primary]??'—'])
 const source=original.exhibits[primary]
 return `<h2>${main} · ${best?.changed??'没有合格方案，暂停采用'}</h2>
 <p>${goalLabel}。原案 ${candidates[0].score} 次，建议 ${best?best.score+' 次':'待定'}。主展品可视保底 ${setup.minimum} 次，其他每件最多损失 ${setup.cap} 次。${source.locked?'锁定主展台，仅验原案':setup.heightOnly?'仅比较三个台高':'比较空闲点位、四个朝向和三个台高'}，其余两台不动。${candidates.length} 案中 ${eligibleCount} 案合格，同分优先原案，其次少改动，同位置同朝向仍并列时优先低台。</p>
 <p>${setup.wall<0?'四面开放':cardinal[setup.wall]+'侧背墙'}，北东南西来向权重 ${setup.inflow.join(' / ')}，背墙不进出。眼高 ${fmt(setup.eyeHeight)} m，原案主台位于${gallerySlotNames[source.slot]}，朝${facing(source.turn)}，高 ${fmt(source.height)} m。至少两件可视 ${baseline.two} → ${best?.metrics.two??'—'} 次。未通行 ${baseline.fail} → ${best?.metrics.fail??'—'} 次。</p>
 ${table(['展品','近区 A','近区 B','可视 A','可视 B','新增','失去'],deltas)}
 ${table(['来向','入场','离场 A','离场 B','主款可视 A','主款可视 B'],sideRows)}
 <h3>${best?'建议位置':'原案位置'} · 12 × 8 m</h3>${diagram}
 ${table(['台号','器物','宽 × 深','台高','朝向','心距西','心距北','北','东','南','西'],details)}
 <p>西北角为原点，向东、南计米，图示第 ${primary+1} 台，展示面以台签朝向为准。台边至展位边界的投影距离按厘米取整，不代表通道净宽。现场复量 1.25 m 隔屏、视线、台面稳定和消防通道，费用待询价。尺寸不符、遮挡加重或通行受阻时暂停试摆，记录偏差并请负责人重算。已下载副本无法自动撤回，执行前向负责人核对编号。</p>
 <h3>候选与限制</h3>
 ${table(['点位','朝向','台高','目标值','主款可视','未通行','判定'],candidates.map(candidate=>{
  const display=candidate.setup.exhibits[primary]
  return [gallerySlotNames[display.slot],facing(display.turn),fmt(display.height),candidate.score,candidate.metrics.visible[primary],candidate.metrics.fail,candidate.issues.join('、')||(candidate===best?'建议':'通过')]
 }))}
 <p>本地规则仿真。每案 1,000 次合成入场，含未通行访次，种子 507。逐人固定起终点、来向、意图和速度。移动或转向会重新寻路，找款者前往展示面前方。0.25 m 网格，同长优先直行，换路线偏好可能改变排序。距台心 ${galleryReach} m 内计近区，另需展示面左右 ${galleryAngle}° 内、眼位至器物中心连线未被其他展台、器物或固定设施包围盒遮住才计可视，每访每件最多一次。自制器物，尺寸为假设。未模拟人际遮挡、注视、停留或成交，没有现场实测。</p>`
}
export function galleryDocument(result,id){
 if(!result.best||!/^TEA-[A-Z0-9-]+$/.test(id))throw Error('没有可导出的有效确认。')
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>茶器试摆 · ${id}</title><style>body{max-width:990px;margin:4% auto;padding:0 4%;font:16px/1.65 system-ui;color:#193c34}table{width:100%;border-collapse:collapse;font-size:14px}td,th{padding:7px;border-bottom:1px solid #cedbd5;white-space:nowrap;text-align:right}.tableFrame{overflow:auto}svg,tr{break-inside:avoid}@media print{table{font-size:10pt}td,th{padding:3px}.tableFrame{overflow:visible}}</style><body>ReSpace 易场　/　山月集 · 茶器展陈　/　已确认试摆 ${id}${galleryEvidence(result)}</body></html>`
}
