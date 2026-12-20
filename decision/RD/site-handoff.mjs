import {goals,footprint,itemBy,productsOf,categoryOf,effectiveFace,surface} from './site.mjs'

const directions=['北','东','南','西']
const orientations=['南','东','北','西']
const faces=['正面','右面','背面','左面']
const modes={fixed:'固定',turn:'四向换向比较',level:'固定台高比较'}
const oneLine=value=>String(value??'').replace(/[\r\n\t]+/g,' ').trim()
const number=value=>Number(value).toFixed(2)

export function siteHandoff(original,result,id,preview=result?.best){
 const best=result?.rows[result.best]
 if(!best||preview!==result.best||best.issues.length||!/^SITE-[A-Z0-9-]{1,32}$/.test(id))throw Error('请先预览满足限制的建议方案。')
 const site=best.config,products=productsOf(site)
 const protect=itemBy(site,site.protect)
 const edgeSummary=site.edges.map((edge,index)=>{
  const door=edge.open&&edge.doorWidth!==undefined?`·居中门宽 ${number(edge.doorWidth)} m`:''
  return `${directions[index]}${edge.open?'开放':'封闭'}${door}·来向权重 ${edge.weight}`
 }).join('；')
 const itemRows=site.items.map(item=>{
  const area=footprint(site,item),parent=itemBy(site,item.parent)
  return `${oneLine(item.name)} [${item.id}] · ${oneLine(categoryOf(item))}\n  尺寸 ${number(item.width)} × ${number(item.depth)} × ${number(item.height)} m；中心距西 ${number(item.east)} m、距北 ${number(item.south)} m；朝${orientations[item.turn/90]}；重点面${faces[item.face/90]}朝${orientations[effectiveFace(item)/90]}；底高 ${number(surface(site,item))} m；展示方式${modes[item.mode]}${item.mode==='level'?`，备选固定台高 ${number(item.alt)} m`:''}；承载展具 ${parent?oneLine(parent.name):'落地'}；锁定 ${item.locked?'是':'否'}\n  占地 ${number(area.width)} × ${number(area.depth)} m；四边距北/东/南/西到矩形场地边界 ${area.margins.map(number).join(' / ')} m`
 }).join('\n')
 const tradeoffs=products.map(item=>{
  const before=result.rows[0].metrics.counts[item.id],after=best.metrics.counts[item.id]
  const gained=after.hits.reduce((count,node,index)=>count+Number(node>=0&&before.hits[index]<0),0)
  const lost=after.hits.reduce((count,node,index)=>count+Number(node<0&&before.hits[index]>=0),0)
  return `${oneLine(item.name)} [${item.id}] · ${before.total} → ${after.total}，新增 ${gained}，失去 ${lost}`
 }).join('\n')
 const traffic=site.edges.map((_,index)=>result.batch.reduce((counts,trip)=>({arrivals:counts.arrivals+Number(trip.from===index),exits:counts.exits+Number(trip.to===index)}),{arrivals:0,exits:0}))
 const directionsRows=site.edges.map((edge,index)=>`${directions[index]} · ${edge.open?'开放':'封闭'} · 权重 ${edge.weight} · 入场 ${traffic[index].arrivals} · 离场 ${traffic[index].exits}`).join('\n')
 return `${oneLine(site.name)} · ${id}\n已确认用户自建项目建议单\n\n场地 ${number(site.width)} × ${number(site.depth)} m；矩形单层；${edgeSummary}\n目标 ${goals[site.goal]}；主品 ${oneLine(itemBy(site,site.main)?.name)} [${site.main}]；保护对象 ${protect?oneLine(protect.name):'不保护'}；保护对象损失上限 ${site.loss} 次\n主品可视保底 ${site.minimum} 次；眼高 ${number(site.eye)} m；观察距离 ${number(site.reach)} m；重点面夹角 ±${number(site.angle)}°。每千次合成来访。\n\n建议 ${oneLine(best.label)}，${result.rows[0].score} → ${best.score} 次。搜索 ${result.rows.length} 个候选，未通行 ${best.metrics.fail} 次。受限原因 ${best.issues.length?best.issues.map(oneLine).join('；'):'无'}。\n\n来向基线\n${directionsRows}\n\n本项目物料与四边距\n${itemRows}\n\n展品得失\n${tradeoffs}\n\n现场复核\n手动复量场地、物料占地、固定设施与通行空间。检查重点面、遮挡和承载条件。任何尺寸、视点或路径与实地不符时暂停试摆，记录偏差并重算。该单中的矩形边距是投影距离，不代表通道净宽。几何可视机会不代表注视、停留或成交。`
}
