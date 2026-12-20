import {decisionText,directionRows,names,objectives,rankRound} from './planner.mjs'
import {fixtures,sides} from './engine.mjs'
import {facing,floorDiagram,survey,tablesFor} from './placement.mjs'
import {signed} from './decision.mjs'

const table=(heads,rows)=>`<div class="scroll"><table><thead><tr>${heads.map(label=>`<th>${label}</th>`).join('')}</tr></thead>
 <tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
export const choice=index=>index<0?'无可行方案':names[index]
export function cost(){ return '' }
export function evidence(entry){
 const {round,ranking}=entry,{plans,config}=round,{best,metric,candidates,rival,key,delta}=ranking
 const settings=config.wall<0?'四面开放':sides[config.wall]+'侧背墙'
 const result=decisionText(round,ranking)
 const rows=candidates.map(({index,value,fine,issues})=>[names[index],value,fine,issues.join('、')||(index===best?'建议':'通过')])
 const reasons=objectives.map(({metric,key},index)=>[metric,...plans.map(plan=>plan.all[key]),choice(rankRound(round,index).best)])
 const staticRows=round.staticPlans.map(plan=>[plan.yaw+'°',plan.all[0],plan.visible[0],plan.watch[0],plan.trial[0],plan.dwell[0],
  plan.all[0]?(plan.dwell[0]*100/plan.all[0]).toFixed(1)+'%':'无分母',plan.dwell[0]?(plan.duration[0]/plan.dwell[0]).toFixed(1)+' 秒':'无分母'])
 const records=directionRows(round,rival,key).map(row=>[...row.slice(0,5),signed(row[5])])
 const blockedAlt=candidates[rival].issues
 const desks=tablesFor(config)
 const distances=desks.map((desk,index)=>[`${index+1} · ${['RD280U','RD270Q','RD320U'][index]}`,desk.east.toFixed(2),desk.south.toFixed(2),facing(desk.turn),...survey(desk).margins.map(value=>value.toFixed(2)),desk.locked?'锁定':'可移'])
 const humanMethod=`四面都可以进出，桌子先保持现在的位置。我们让同一批 1,000 位模拟访客从四个方向经过，再分别看他们能不能连续看到正面和背面的灯环。${result.metricDefinition}`
 return `<h3>为什么这轮建议不加转盘</h3><p>${result.action}</p><p>${result.target}。${result.hardConstraint}</p><h3>我们这次是怎么判断的</h3><p>${humanMethod}</p>
 <p>版本和编号放在技术详情里。换一个目标，推荐方案也可能改变。</p>
 <details><summary>技术详情</summary><p class="muted">编号 ${entry.id} · ${entry.invalid?'位置已变，原单失效':entry.confirmed?'项目经理已确认试摆':entry.withdrawn?'已撤回，不执行':'草案，待确认'}${entry.source?' · 依据 '+entry.source:''}${entry.previous?' · 本次替代 '+entry.previous:''}${entry.replacedBy?' · 已由 '+entry.replacedBy+' 替代':''}</p>
 ${round.study?`<h3>Pi 辅助选址 · 朝南固定</h3>
 <p>以原桌位为基准，正面至少 ${round.study.minimum} 次，优先背环可视。先${['保留原位','西移 0.50 m','东移 0.50 m'][round.study.winner]}，再按下表位置固定展示。以下转盘对照均在选定位置计算。</p>
 ${table(['位置','桌心距西 m','正面','背环','未通行','判定'],round.study.results.map((row,index)=>[['原位','西移','东移'][index],row.east.toFixed(2),row.all?.front??'—',row.all?.rear??'—',row.fail??'—',row.issues.join('、')||(index===round.study.winner?'选定':'通过')]))}`:''}
 <h3>我们这次是怎么判断的</h3>
 <p>${settings}，${config.placement?'自定桌位':config.parallel?'三款并排':'三款错开'}，${config.parallel?'同屏内容':'三款分开摆放'}。北东南西入场权重 ${config.inflow.join(' / ')}，背墙剔除后重分。主屏正面连续看到 ${config.front} 秒算一次正面达标，背环连续看到 ${config.rear} 秒算一次背环达标。每案 1,000 次模拟入场，近主桌 ${plans[0].all.nearby} 次，失败 ${round.fail} 次，仍保留在入场分母。</p>
 <p>${config.lock?'当前限制不允许加装转盘。':`转盘只有在正面仍达到 ${config.minimum} 次时才会被采用。`}正面最低人数 ${config.minimum} 次，其他每款正面损失不超过 ${config.cap} 次。角度 ${config.initial}°，每圈 ${config.period} 秒，支架归零。只比较三种展示方案，同分优先固定，精度改变排名时保守处理。</p>
 ${table(['方案','达到条件的人数','复核结果','判定'],rows)}
 <h3>换一个目标后，答案也会变</h3>${table(['看到的机会',...names,'建议'],reasons)}
 ${table(['其他型号正面',...names],[['RD270Q',...plans.map(plan=>plan.all.second)],['RD320U',...plans.map(plan=>plan.all.third)]])}
 ${blockedAlt.length?`<h3>受限对照</h3><p>${names[rival]} 不满足本轮的硬约束：${blockedAlt.join('；')}。仅保留其原始计算供复核，不作为推荐的替代方案，不折算采用后的得失。</p>`:
 `<h3>${names[rival]} 相对 A · ${metric}</h3>
 <p>新增 ${delta.gains.length} 次，失去 ${delta.losses.length} 次，净变化 ${signed(delta.net)} 次。${delta.gains.length?'新增示例 #'+(delta.gains[0]+1)+'。':''}${delta.losses.length?'失去示例 #'+(delta.losses[0]+1)+'。':''}</p>
 ${table(['方向','入场','离场','A',names[rival],'净变'],records)}`}
 <h3>现场试摆单</h3>
 <p>12 × 8 米展位。以西北角为原点，向东和向南计米。三张桌各 1.40 × 0.80 米，桌面正向见表。主屏起始角相对桌面正向，0° 与桌同向。两款对照机为虚拟参照。</p>
 ${floorDiagram(desks,config.focusTable??0,fixtures(config))}
 ${table(['桌号及设备','心距西','心距北','桌朝向','边距北','边距东','边距南','边距西','锁位'],distances)}
 <p>单位米。图中标注第 ${(config.focusTable??0)+1} 桌。边距从该桌实际占地外缘至展位边界，沿途可能有物体，不能作为无障碍通道净宽。</p>
 <p>${entry.confirmed?best===0?`按表中桌位布置，RD280U 固定在 ${config.initial}°，不加转盘。`:`按表定位，主桌安装约 40 厘米直径、2.8 厘米高的转盘。移开键鼠。整机及底座从 ${config.initial}° 起${best===1?'顺时针':'逆时针'}旋转，${config.period} 秒一圈。`:'没有有效确认，请勿执行。'}</p>
 <p>现场复量展品、通道、转动包络和承重。确认供电、线缆防缠绕、急停、实物亮度和代码可读性。相近时段人工轮换复看，目标反向或有碰撞、堵口风险时停止试摆，回到固定方案重新评估。执行人 __________　复核 __________</p>
 <h3>独立参照 · 只转原装支架</h3>
 <p>同批来源和桌位，移除转盘，恢复键鼠。按 0.25 米网格统计近桌，启用兴趣抽样、减速与规则停留。观察或体验连续至少 5 秒才计，每款每访最多一次，停留率按该款近桌访次计算。</p>
 ${table(['支架','近桌','正面','观察','体验','停留','停留率','均时'],staticRows)}
 <p>原装支架实验与转盘匀速实验的时钟、摆放和采样不同，不能合并计数。均无真人反馈。</p>
 <h3>计算方法与边界</h3>
 <p>本地规则搜索，种子 507。直达、逛展、找款占 50%、25%、25%。同一轮共用来向、起终点、意图、入场时间和匀速路线。按全场时钟旋转，距桌心 2.25 米内、偏离区域法线不超过 70°、1.55 米眼高到区域中心无固定障碍遮挡时累计。按连续区间计，每访每项去重。扫描间隔上限 0.05 秒，另以 0.025 秒复核，检测到的边界二分细化。极短进出可能漏检。双面要求两面各达阈值，先背后正另要求顺序，同点两屏要求主屏与同一对照屏同时连续达标。</p>
 <p>几何机会不能证明注视、读懂代码、灯光照墙或成交。未建模人际遮挡与排队。模型按品牌公开图与标称尺寸自建，仅供试摆。未接摄像头、外部模型或设备。</p></details>`
}
export function documentFor(entry){
 const title=`${entry.confirmed?'确认试摆':entry.withdrawn?'已撤回':'待确认'} · ${decisionText(entry.round,entry.ranking).title} · ${entry.id}`
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${title}</title><style>body{font:16px/1.7 system-ui;color:#173e34;max-width:920px;margin:4% auto;padding:0 4%}h1{font-size:26px}h3{margin:25px 0 6px}p{margin:8px 0}table{width:100%;text-align:right;white-space:nowrap;border-collapse:collapse}th,td{padding:7px;border-bottom:1px solid #cbd9d1}th:first-child,td:first-child{text-align:left}.scroll{overflow:auto}@media print{table{font-size:10pt}body{font-size:11pt}h3{break-after:avoid}.scroll{overflow:visible;break-inside:avoid}}</style>
 <body>易场 ReSpace　/　明基开发者体验展位　·　模拟建议单<h1>${title}</h1>${evidence(entry)}</body></html>`
}
