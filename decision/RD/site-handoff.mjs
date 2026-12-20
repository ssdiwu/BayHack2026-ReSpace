import {goals,footprint,itemBy,productsOf} from './site.mjs'

const directions=['北','东','南','西']
const orientations=['南','东','北','西']
const faces=['正面','右面','背面','左面']
const modes={fixed:'固定',turn:'单向旋转 / 四向对照',level:'固定台高比较',pingpong:'往复停转',lift:'升降展示',light:'灯光联动'}
const shapeLabel=site=>site.shape==='L'?`L 形单层，缺口起点距西 ${number(site.notch.east)} m、缺口深度 ${number(site.notch.south)} m`:site.shape==='U'?`U 形单层，两侧臂宽 ${number(site.notch.east)} m、开口深度 ${number(site.notch.south)} m`:'矩形单层'
const oneLine=value=>String(value??'').replace(/[\r\n\t]+/g,' ').trim()
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))
const number=value=>Number(value).toFixed(2)
const strategyNote=item=>{
 const p=item.presentation
 if(!p)return ''
 if(p.mode==='turn')return `，方向 ${p.direction===1?'顺时针':'逆时针'}、起始角度 ${number(p.initial)}°、周期 ${number(p.period)} 秒`
 if(p.mode==='pingpong')return `，中心角 ${number(p.center)}°、摆幅 ${number(p.maxAngle)}°、周期 ${number(p.period)} 秒、停驻 ${number(p.pause)} 秒、连续阈值 ${number(p.threshold)} 秒`
 if(p.mode==='lift')return `，${number(p.low)}–${number(p.high)} m、上升 ${number(p.rise)} 秒、高位 ${number(p.dwell)} 秒、下降 ${number(p.fall)} 秒、低位 ${number(p.wait)} 秒、连续阈值 ${number(p.threshold)} 秒`
 if(p.mode==='light')return `，目标距西/北 ${number(item.targetEast)} / ${number(item.targetSouth)} m、${p.stops.map(stop=>`${number(stop.angle)}°/${number(stop.seconds)} 秒`).join('、')}、光束 ${number(p.beam)}°、强度 ${number(p.intensity)}%`
 return ''
}

function collectData(site,result,id){
 if(!result||result.best<0||!/^SITE-[A-Z0-9-]{1,32}$/.test(id))throw Error('没有可确认的自建项目方案。')
 const best=result.rows[result.best],chosenSite=best.config
 const products=productsOf(chosenSite),protect=itemBy(chosenSite,chosenSite.protect)
 const traffic=chosenSite.edges.map((_,side)=>result.batch.reduce((counts,trip)=>({
  arrivals:counts.arrivals+Number(trip.from===side),
  exits:counts.exits+Number(trip.to===side)
 }),{arrivals:0,exits:0}))
 const heat=new Uint32Array(result.grid.positions.length)
 for(const route of best.routes??[])for(const node of route)heat[node]++
 return {id,best,chosenSite,products,protect,traffic,heat,grid:result.grid,routes:best.routes??[],result}
}

function itemText(item,site){
 const area=footprint(site,item),parent=itemBy(site,item.parent)
 return `${oneLine(item.name)} [${item.id}] · ${item.kind}\n  尺寸 ${number(item.width)} × ${number(item.depth)} × ${number(item.height)} m；中心距西 ${number(item.east)} m、距北 ${number(item.south)} m；朝${orientations[item.turn/90]}；重点面${faces[item.face/90]}；展示方式${modes[item.mode]}${item.mode==='level'?`，备选固定台高 ${number(item.alt)} m`:''}${strategyNote(item)}；承载展具 ${parent?oneLine(parent.name):'落地'}；锁定 ${item.locked?'是':'否'}\n  占地 ${number(area.width)} × ${number(area.depth)} m；四边距北/东/南/西到矩形场地边界 ${area.margins.map(number).join(' / ')} m`
}

function makePlanSvg(data){
 const {chosenSite,best,grid,heat,routes}=data
 const cellWidth=chosenSite.width/grid.cols,cellDepth=chosenSite.depth/grid.rows
 const maximumHeat=Math.max(1,...heat)
 const heatCells=Array.from(heat,(value,index)=>{
  if(!value)return ''
  const column=index%grid.cols,row=Math.floor(index/grid.cols)
  const opacity=(.08+.72*value/maximumHeat).toFixed(3)
  return `<rect x="${number(column*cellWidth)}" y="${number(row*cellDepth)}" width="${number(cellWidth)}" height="${number(cellDepth)}" fill="#e36b30" opacity="${opacity}"/>`
 }).join('')
 const pathStep=Math.max(1,Math.ceil(routes.length/120))
 const paths=routes.filter((_,index)=>index%pathStep===0).map(route=>{
  const points=route.map(node=>grid.positions[node]).filter(Boolean).map(([east,south])=>`${number(east)},${number(south)}`).join(' ')
  return points?`<polyline points="${points}" fill="none" stroke="#176d61" stroke-width="${number(Math.max(.018,Math.min(.055,Math.max(chosenSite.width,chosenSite.depth)/180)))}" opacity=".28"/>`:''
 }).join('')
 const floor=chosenSite.shape==='L'?`<path d="M0 0H${number(chosenSite.notch.east)}V${number(chosenSite.notch.south)}H${number(chosenSite.width)}V${number(chosenSite.depth)}H0Z" fill="#f2eee3"/>`:chosenSite.shape==='U'?`<rect x="0" y="0" width="${number(chosenSite.notch.east)}" height="${number(chosenSite.depth)}" fill="#f2eee3"/><rect x="${number(chosenSite.width-chosenSite.notch.east)}" y="0" width="${number(chosenSite.notch.east)}" height="${number(chosenSite.depth)}" fill="#f2eee3"/><rect x="0" y="${number(chosenSite.notch.south)}" width="${number(chosenSite.width)}" height="${number(chosenSite.depth-chosenSite.notch.south)}" fill="#f2eee3"/>`:`<rect width="${chosenSite.width}" height="${chosenSite.depth}" fill="#f2eee3"/>`
 const objects=chosenSite.items.map(item=>{
  const area=footprint(chosenSite,item),color=item.kind==='barrier'?'#7f6858':item.kind==='table'?'#76513c':'#4d8b77'
  return `<rect x="${number(area.left)}" y="${number(area.top)}" width="${number(area.width)}" height="${number(area.depth)}" fill="${color}" stroke="#173d36" stroke-width=".025"><title>${escapeHtml(item.name)}</title></rect><text x="${number(item.east)}" y="${number(item.south)}" text-anchor="middle" dominant-baseline="middle" font-size="${number(Math.max(.12,Math.min(.28,Math.min(cellWidth,cellDepth)*.7)))}" fill="#fffdf7">${escapeHtml(oneLine(item.name).slice(0,12))}</text>`
 }).join('')
 const edges=chosenSite.edges.map((edge,index)=>{
  const [startEast,startSouth,endEast,endSouth]=[[0,0,chosenSite.width,0],[chosenSite.width,0,chosenSite.width,chosenSite.depth],[chosenSite.width,chosenSite.depth,0,chosenSite.depth],[0,chosenSite.depth,0,0]][index]
  return `<line x1="${startEast}" y1="${startSouth}" x2="${endEast}" y2="${endSouth}" stroke="${edge.open?'#16463d':'#9b3e26'}" stroke-width=".06"/><text x="${number((startEast+endEast)/2)}" y="${number((startSouth+endSouth)/2+(index===0?-.12:index===2?.28:.18))}" text-anchor="middle" font-size=".2" fill="${edge.open?'#16463d':'#9b3e26'}">${directions[index]} ${edge.open?'开放':'封闭'}</text>`
 }).join('')
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${number(chosenSite.width)} ${number(chosenSite.depth+.55)}" role="img" aria-label="当前推荐候选俯视布局、动线和经过热力">${floor}${heatCells}${paths}${objects}${edges}</svg>`
}

function buildText(data){
 const {id,best,chosenSite,protect,traffic,result}=data
 const edgeSummary=chosenSite.edges.map((edge,index)=>`${directions[index]}${edge.open?'开放':'封闭'}·来向权重 ${edge.weight}`).join('；')
 const directionsRows=chosenSite.edges.map((edge,index)=>`${directions[index]} · ${edge.open?'开放':'封闭'} · 权重 ${edge.weight} · 入场 ${traffic[index].arrivals} · 离场 ${traffic[index].exits}`).join('\n')
 const itemRows=chosenSite.items.map(item=>itemText(item,chosenSite)).join('\n')
 const metric=chosenSite.visibilityMetric==='continuous'?'连续可视机会':'瞬时可视机会',threshold=number(chosenSite.visibilityThreshold??2)
 const tradeoffs=data.products.map(item=>{
  const before=result.rows[0].metrics.counts[item.id],after=best.metrics.counts[item.id]
  const gained=after.hits.reduce((count,node,index)=>count+Number(node>=0&&before.hits[index]<0),0)
  const lost=after.hits.reduce((count,node,index)=>count+Number(node<0&&before.hits[index]>=0),0)
  return `${oneLine(item.name)} [${item.id}] · ${before.total} → ${after.total}，新增 ${gained}，失去 ${lost}`
 }).join('\n')
 return `${oneLine(chosenSite.name)} · ${id}\n已确认用户自建项目建议单\n\n场地 ${number(chosenSite.width)} × ${number(chosenSite.depth)} m；${shapeLabel(chosenSite)}；${edgeSummary}\n目标 ${goals[chosenSite.goal]}；主品 ${oneLine(itemBy(chosenSite,chosenSite.main)?.name)} [${chosenSite.main}]；保护对象 ${protect?oneLine(protect.name):'不保护'}；保护对象损失上限 ${chosenSite.loss} 次\n主品可视保底 ${chosenSite.minimum} 次；眼高 ${number(chosenSite.eye)} m；观察距离 ${number(chosenSite.reach)} m；重点面夹角 ±${number(chosenSite.angle)}°。每千次合成来访。\n\n建议 ${oneLine(best.label)}，${result.rows[0].score} → ${best.score} 次。候选 ${result.rows.length} 个，${metric}，连续达标阈值 ${threshold} 秒，未通行 ${best.metrics.fail} 次。受限原因 ${best.issues.length?best.issues.map(oneLine).join('；'):'无'}。\n\n来向基线\n${directionsRows}\n\n本项目物料与四边距\n${itemRows}\n\n展品得失\n${tradeoffs}\n\n动线与指标口径\n俯视图路径来自本轮固定 1,000 次合成来访，橙色代表路径格网经过次数，青绿色线代表抽样动线。停留率、停留时长、停留热力和成交未计算。当前同时保留瞬时可视机会和连续可视机会，候选排序采用${metric}，每访每件展品最多一次。\n\n现场复核\n手动复量场地、物料占地、固定设施与通行空间。检查重点面、遮挡和承载条件。任何尺寸、视点或路径与实地不符时暂停试摆，记录偏差并重算。L 形场地的四边距仍按外接矩形投影计算，不代表缺口边缘距离或通道净宽。`
}

export function siteHandoff(site,result,id){
 return buildText(collectData(site,result,id))
}

export function siteHandoffHtml(site,result,id,visual=''){
 const data=collectData(site,result,id),{id:version,best,chosenSite,protect,traffic,result:round}=data
 const edgeSummary=chosenSite.edges.map((edge,index)=>`${directions[index]}${edge.open?'开放':'封闭'}·来向权重 ${edge.weight}`).join('；')
 const planSvg=makePlanSvg(data)
 const tableRows=chosenSite.items.map(item=>{
  const area=footprint(chosenSite,item),parent=itemBy(chosenSite,item.parent)
  return `<tr><td>${escapeHtml(oneLine(item.name))}</td><td>${number(item.width)} × ${number(item.depth)} × ${number(item.height)}</td><td>${number(item.east)} / ${number(item.south)}</td><td>朝${orientations[item.turn/90]} / ${faces[item.face/90]}</td><td>${escapeHtml(modes[item.mode])}${escapeHtml(strategyNote(item))}</td><td>${escapeHtml(parent?oneLine(parent.name):'落地')}</td><td>${area.margins.map(number).join(' / ')}</td></tr>`
 }).join('')
 const directionsRows=chosenSite.edges.map((edge,index)=>`${directions[index]} · ${edge.open?'开放':'封闭'} · 权重 ${edge.weight} · 入场 ${traffic[index].arrivals} · 离场 ${traffic[index].exits}`).join('<br>')
 const metric=chosenSite.visibilityMetric==='continuous'?'连续可视机会':'瞬时可视机会',threshold=number(chosenSite.visibilityThreshold??2)
 const image=visual.startsWith('data:image/')?`<img class="scene" src="${visual}" alt="当前推荐候选的三维画面快照">`:'<p class="muted">当前版本没有可嵌入的三维快照。</p>'
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(oneLine(chosenSite.name))} · ${escapeHtml(version)} · 易场建议单</title><style>body{margin:0 auto;max-width:1180px;padding:34px 4%;font:15px/1.65 system-ui,-apple-system,"PingFang SC",sans-serif;color:#183d35;background:#fbfaf5}h1{font-size:28px;margin:5px 0 12px}h2{font-size:19px;margin:28px 0 8px}p{margin:8px 0}.muted{color:#64766f}.stamp{display:inline-block;padding:5px 10px;border-radius:7px;background:#e0f0e8;color:#175749}.scene{display:block;width:100%;max-height:600px;object-fit:contain;background:#dfe5df;border-radius:10px;border:1px solid #d1ded7}svg{display:block;width:100%;max-height:540px;border:1px solid #d1ded7;background:#f2eee3;border-radius:10px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #d4ded7;padding:7px;text-align:left;vertical-align:top}th{background:#eff5f0}.scroll{overflow:auto}.legend{display:flex;gap:18px;color:#526963}.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px}.heat{background:#e36b30}.path{background:#176d61}@media print{body{font-size:11pt}h2{break-after:avoid}.scene{max-height:390px}svg{max-height:420px}table{font-size:9pt}}</style><body><div class="stamp">已确认用户自建项目建议单 · ${escapeHtml(version)}</div><h1>${escapeHtml(oneLine(chosenSite.name))}</h1><p>${number(chosenSite.width)} × ${number(chosenSite.depth)} m · ${escapeHtml(shapeLabel(chosenSite))} · ${escapeHtml(edgeSummary)}</p><p>目标 ${escapeHtml(goals[chosenSite.goal])} · 主品 ${escapeHtml(oneLine(itemBy(chosenSite,chosenSite.main)?.name))} · 保护对象 ${escapeHtml(protect?oneLine(protect.name):'不保护')} · 保底 ${chosenSite.minimum} 次 · 损失上限 ${chosenSite.loss} 次</p><h2>当前推荐三维画面</h2>${image}<h2>俯视布局、动线与经过热力</h2>${planSvg}<p class="legend"><span><i class="dot heat"></i>橙色是路径格网经过次数</span><span><i class="dot path"></i>青绿色是抽样动线</span></p><h2>物料、尺寸、承载与四边距</h2><div class="scroll"><table><thead><tr><th>物料</th><th>尺寸 m</th><th>中心距西 / 北 m</th><th>朝向 / 重点面</th><th>展示方式</th><th>承载</th><th>北 / 东 / 南 / 西边距 m</th></tr></thead><tbody>${tableRows}</tbody></table></div><h2>来向、得失与计算口径</h2><p>${directionsRows}</p><p>建议 ${escapeHtml(oneLine(best.label))}，原案 ${round.rows[0].score} → 建议 ${best.score} 次，${metric}，连续达标阈值 ${threshold} 秒，未通行 ${best.metrics.fail} 次。每千次合成来访，路径按本轮场地和物料重新计算。橙色经过热力按路径格网计数。停留率、停留时长、停留热力和成交未计算。当前同时保留瞬时可视机会和连续可视机会，候选排序采用${metric}，每访每件展品最多一次。</p><p>现场复核时请手动复量场地、物料占地、固定设施、重点面、遮挡和承载条件。尺寸、视点或路径与实地不符时暂停试摆，记录偏差并重算。${chosenSite.shape==='L'?'L 形场地的四边距按外接矩形投影计算，不代表缺口边缘距离或通道净宽。':'矩形边距是投影距离，不代表通道净宽。'}</p></body></html>`
}
