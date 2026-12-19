import {simulate,cohort,weight,profiles,products,slots,names,size,moves,key,start,score,limits,delta,metric,focus,sides,patterns,preferences,exitRatios,service} from './engine.mjs'

export const signed=value=>value>0?'+'+value:value<0?'−'+(-value):'0'
export const tone=value=>value>0?'sfup':value<0?'sfdown':''
export const short=products
export const intents=['直达','逛展','找其他款']
export const goals=short.map(name=>name+' 可视机会').concat(['最弱款可视机会','可视至少两款'],...['近桌经过','达标停留','顺路经过'].map(label=>short.map(name=>name+' '+label)))
export const each=layout=>layout.map((slot,index)=>short[index]+names[slot]).join('、')
export const meter=value=>value==null?'无成功路线':value.toFixed(2)+' m'
export const coord=pos=>'('+pos.map(num=>(num/4).toFixed(2)).join(', ')+')'
export const settingName=env=>env.wall<0?'四面开放':`三面开放 · ${sides[env.wall]}侧背墙`
export const kind=goal=>({visible:'可视机会',all:'近桌经过',dwell:'达标停留',reach:'顺路经过'})[metric(goal)]
export const appliedWeights=env=>env.inflow.map((value,index)=>env.wall===index?'封':value).join(' / ')
export const origins=['预设示例','手填假设','历史汇总设定的假设']
export const rounds=['A1','B1','B2','A2']
export const roundLabels=['入场',...short,...['顺路','可视','停留'].flatMap(label=>short.map(name=>name+label)),'可视≥两款']
export const version=(layout,env)=>[
 'RD5',key(start),key(layout),env.angles.join('_'),env.threshold,+env.turnOnly,env.wall<0?'I':'W'+env.wall,env.inflow.join('.'),env.pattern,env.preference,
 Number(env.partition),env.mix.join('.'),env.origin,env.goal,env.cap,env.limit,env.locks.map(Number).join('')
].join('-')
export function table(head,rows){
 return '<div class="sfscroll"><table class="sftable"><thead><tr>'+head.map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(row=>'<tr>'+row.map(value=>'<td>'+value+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
export function flowRows(result){
 return sides.map((name,index)=>{
  const stats=result.bySide[index]
  return [name+(index===result.env.wall?' · 背墙':''),stats.count,result.out[index],...stats.out,stats.fail]
 })
}
export const flowHead=['方向','入场','离场','去北','去东','去南','去西','失败']
export function failures(result){
 return Object.entries(result.reasons).map(([reason,count])=>reason+' '+count+' 次').join('、')||'无'
}
export function contribution(a,b,goal){
 return sides.map((side,index)=>{
  const first=a.bySide[index],second=b.bySide[index]
  const from=first[metric(goal)],to=second[metric(goal)]
  const values=from.map((count,product)=>first.count?
   `${count} → ${to[product]}（${signed(to[product]-count)}）`:'无样本')
  return [side+(a.env.wall===index?' · 封闭':''),first.count,...values]
 })
}
export function describe(a,b,config){
 const {goal,mix}=config,loss=delta(a,b,goal),issues=limits(a,b,config)
 const move=b.layout.flatMap((slot,index)=>slot===a.layout[index]?[]:[
  `${short[index]} ${names[a.layout[index]]} → ${names[slot]}`])
 b.env.angles.forEach((angle,index)=>{
  if(angle!==a.env.angles[index])move.push(`${short[index]} 转屏 ${a.env.angles[index]}° → ${angle}°`)
 })
 const diff=score(b,goal)-score(a,goal)
 const checks=[]
 function check(label,changes){
  const env={...config,...changes},batch=cohort(env)
  const first=simulate(a.layout,{...env,angles:a.env.angles},false,batch),second=simulate(b.layout,env,false,batch)
  const problems=limits(first,second,env)
  const change=score(second,goal)-score(first,goal)
  checks.push({label,a:score(first,goal),b:score(second,goal),change,problems,flip:diff*change<0})
 }
 check(preferences[1-config.preference],{preference:1-config.preference})
 const peak=config.wall===2?0:2
 const options=[['基准来向',[40,20,15,25]],[sides[peak]+'侧散场',sides.map((_,side)=>side===peak?85:5)]]
 for(const [label,inflow] of options){
  const open=inflow.map((value,index)=>index===config.wall?0:value)
  const sum=open.reduce((total,num)=>total+num,0)
  if(open.some((value,side)=>Math.abs(value*1000/sum-a.origins[side])>=1))
   check(label+' · '+appliedWeights({...config,inflow}),{inflow})
 }
 weight.forEach((values,index)=>{
  if(values.join()!==mix.join())check(profiles[index]+' · '+values.join('/'),{mix:values})
 })
 const risks=checks.filter(row=>row.flip||row.problems.length||row.change<=0&&diff>0)
 const n=move.length
 const title=issues.length?'保留 A，约束未通过':!n||diff<=0?'保留原案 A':risks.length?'先试摆，再决定是否采用 B':'建议小范围试摆 B'
 const risk=!n?'本轮没有更换位置。':risks.map(row=>
  row.label+'，'+(row.flip?'结论反转，':'')+'目标 '+signed(row.change)+(row.problems.length?'，'+row.problems.join('、'):'')+'。'
 ).join('')||(diff>0?'其他示例条件也有改善，现场仍需复核。':'其余示例条件未推翻保留 A 的判断。')
 const worst=products.map((_,product)=>{
  const bySide=sides.map((name,side)=>({name,side,value:delta(a.bySide[side],b.bySide[side],goal)[product]}))
  return bySide.filter(row=>row.value<0).sort((first,second)=>first.value-second.value)[0]
 })
 const hardest=loss.indexOf(Math.min(...loss))
 const downside=loss[hardest]<0?`受损最大的是${short[hardest]}，少 ${-loss[hardest]} 次。${worst[hardest].name}侧贡献 ${signed(worst[hardest].value)} 次。`:'各款全场合计均未下降，仍需分来向看局部损失。'
 const target=focus(goal)
 let why
 if(target>=0){
  const parts=sides.map((name,side)=>({name,diff:delta(a.bySide[side],b.bySide[side],goal)[target],count:a.bySide[side].count}))
  const gain=parts.filter(item=>item.count).sort((first,second)=>second.diff-first.diff)[0]
  const dominant=gain.diff>0?`增量最多来自${gain.name}侧，增加 ${gain.diff} 次。`:'各来向均没有净增加。'
  const groups=b.groups[target].map((count,index)=>count-a.groups[target][index])
  why=dominant+(['visible','dwell'].includes(metric(goal))?
   `近桌 ${signed(b.all[target]-a.all[target])}，正面可视 ${signed(b.visible[target]-a.visible[target])}，规则停留 ${signed(b.dwell[target]-a.dwell[target])}。`:
   intents.map((name,index)=>name+' '+signed(groups[index])).join('、')+
   (metric(goal)==='all'?'、专程找本款 '+signed(b.direct[target]-a.direct[target]):'')+'。')
 }else if(goal===3){
  const weakest=result=>short.filter((_,index)=>result.visible[index]===Math.min(...result.visible)).join('和')
  why=`最弱款从${weakest(a)}变为${weakest(b)}，按全场各款的最小值比较。`
 }else why='同一访次至少两款达到几何可视才计入，包含找款者。三款数量不能相加当作人数。'
 return {title,action:move.join('，')||'三款保持原位',n,diff,loss,why,checks,risk,downside,worst,issues}
}
export const exitLabels=sides.map(name=>'去'+name)
export const fieldNames=directional=>directional?roundLabels.concat(exitLabels):roundLabels
export const fieldRows=directional=>directional?rounds.flatMap(round=>sides.map(name=>round+' '+name)):rounds
export const emptyRecord=(directional=false)=>({directional,rows:fieldRows(directional).map(()=>fieldNames(directional).map(()=>'')),blocked:false})
function summarize(lines){
 if(!lines.length)return null
 const totals=roundLabels.map((_,index)=>lines.some(line=>line[index]==null)?null:lines.reduce((sum,line)=>sum+line[index],0))
 return totals.map((value,index)=>value==null||index===0?value:value*1000/totals[0])
}
export function compareField(input,a,b,config){
 const invalid=html=>({ok:false,html})
 if(!input||typeof input.blocked!=='boolean'||typeof input.directional!=='boolean'||!Array.isArray(input.rows))return invalid('记录格式无效，请重新录入。')
 const {directional}=input
 const labels=fieldRows(directional),headers=fieldNames(directional)
 if(input.rows.length!==labels.length)return invalid('现场记录行数或模式有误。')
 const groups=[[],[]]
 const stratified=[sides.map(()=>[]),sides.map(()=>[])]
 for(const [index,line] of input.rows.entries()){
  if(!Array.isArray(line)||line.length!==headers.length||!line.every(value=>typeof value==='string'&&/^\d{0,6}$/.test(value)))return invalid('仅可填入 0 至 100,000 的整数。')
  if(line.every(value=>value===''))continue
  const values=line.map(value=>value===''?null:Number(value))
  if(values.slice(0,4).includes(null)||values[0]<1||values[0]>100000||values.slice(1).some(num=>num>values[0]))return invalid(labels[index]+' 请补全入场和三款总经过，单项不得超过入场。')
  if(values.slice(4,7).some((num,product)=>num>values[product+1]))return invalid('顺路经过不能多于对应款的总经过。')
  const direct=values.slice(4,7).reduce((total,num,product)=>total+(num==null?0:values[product+1]-num),0)
  if(direct>values[0])return invalid(labels[index]+' 每访次最多一个专程目标，专程总数不能多于入场。')
  for(let item=0;item<3;item++){
   if(values[7+item]>values[1+item]||values[10+item]>(values[7+item]??values[1+item]))return invalid('停留不能超过可视，可视不能超过近桌经过。')
  }
  const joint=values[13]
  if(joint!=null&&values.slice(7,10).includes(null))return invalid('填写联合可视访次时，请补全逐款可视。')
  const sum=values[7]+values[8]+values[9]
  const overlap=sum-values[0]
  const largest=Math.max(...values.slice(7,10))
  const smallest=Math.min(...values.slice(7,10))
  if(joint!=null&&(2*joint>sum||joint>sum-largest||overlap>joint+Math.min(joint,smallest)))return invalid('至少两款的联合访次与入场数或逐款总数矛盾。')
  const round=directional?Math.floor(index/4):index
  const group=round===0||round===3?0:1
  if(directional){
   if(index%4===config.wall)return invalid('封闭边不能录入入场。')
   const exits=values.slice(roundLabels.length)
   if(exits[config.wall]>0)return invalid('封闭边不能录入离场。')
   if(exits.some(num=>num!=null)&&(exits.some((num,side)=>num==null&&side!==config.wall)||exits.reduce((total,num)=>total+num,0)!==values[0]))return invalid(labels[index]+' 请补全开放面的去向，合计应等于入场，或全部留空。')
   stratified[group][index%4].push(values)
  }
  groups[group].push(values)
 }
 const raw=groups.map(summarize)
 const empty=!input.blocked&&!raw.some(Boolean)
 if(empty)return {ok:true,empty,html:'暂无已应用的现场记录。',paused:false}
 const reasons=input.blocked?['记录到现场堵口']:[]
 const formatted=num=>num==null?'未验证':Number(num.toFixed(1))
 const missingSides=[]
 const perSide=stratified.map(group=>group.map(summarize))
 const weights=a.origins
 const adjusted=perSide.map((group,index)=>{
  const gaps=sides.filter((_,side)=>weights[side]>0&&!group[side])
  if(gaps.length){
   missingSides.push((index?'B':'A')+' 缺 '+gaps.join('、')+'侧')
   return null
  }
  return roundLabels.map((_,column)=>{
   if(!column)return raw[index][0]
   if(group.some((row,side)=>weights[side]>0&&row[column]==null))return null
   return group.reduce((sum,row,side)=>sum+(weights[side]?row[column]*weights[side]/a.count:0),0)
  })
 })
 const summary=directional?adjusted:raw
 const available=summary.every(Boolean)
 const change=column=>available&&summary.every(row=>row[column]!=null)?summary[1][column]-summary[0][column]:null
 const target=focus(config.goal),offset={all:1,reach:4,visible:7,dwell:10}[metric(config.goal)]
 const weakest=row=>Math.min(...row.slice(7,10))
 const diff=config.goal===4?change(13):config.goal===3?
  (available&&summary.every(row=>!row.slice(7,10).includes(null))?weakest(summary[1])-weakest(summary[0]):null):change(offset+target)
 const tolerance=1e-8
 if(diff!=null&&(diff< -tolerance||diff<=tolerance&&score(b,config.goal)>score(a,config.goal)))reasons.push(diff< -tolerance?'主目标实测反向':'实测主目标未改善')
 if(target>=0&&change(1+target)!=null&&change(1+target)< -tolerance&&b.all[target]>a.all[target]&&offset===4)
  reasons.push('主推款总经过与预测反向，顺路量须单独核查')
 const protectedItems=short.map((_,index)=>index).filter(index=>index!==target)
 const missing=protectedItems.filter(index=>change(offset+index)==null)
 for(const index of protectedItems)if(change(offset+index)!=null&&change(offset+index)< -config.cap-tolerance)reasons.push(short[index]+'的'+kind(config.goal)+'损失超限')
 const rows=raw.flatMap((row,index)=>row?[[index?'B 原始':'A 原始',...row.map(formatted)]]:[])
 if(directional)adjusted.forEach((row,index)=>{if(row)rows.push([index?'B 同权':'A 同权',...row.map(formatted)])})
 const status=diff==null?'主目标未验证':`主目标实测变化 ${signed(formatted(diff))} 次 / 千访`
 const protection=missing.length?'损失上限未验证（'+missing.map(index=>short[index]).join('、')+'）':'已按同口径核对损失上限'
 const gaps=[!raw.every(Boolean)?'两版记录不全，无法作现场 A/B 比较。':'',
  [4,5,6].some(column=>change(column)==null)?'缺少意图记录的顺路经过未验证。':'',
  change(13)==null?'缺少联合记录，可视至少两款未验证。':''].join('')
 const verdict=reasons.length?'暂停采用 B。'+reasons.join('，')+'。':''
 const byDirection=directional?table(['入场面','模拟权重','实际 A / B',...short.map(name=>name+'总经过率 A → B')],sides.map((name,side)=>{
  const first=perSide[0][side],second=perSide[1][side]
  const rate=(row,column)=>row?(row[column]/10).toFixed(1)+'%':'无样本'
  return [name+(side===config.wall?' · 背墙':''),weights[side]+' / '+a.count,`${first?.[0]??'—'} / ${second?.[0]??'—'}`,
   ...short.map((_,product)=>`${rate(first,product+1)} → ${rate(second,product+1)}`)]
 })):''
 const note=directional?
  (missingSides.length?'来向缺样，'+missingSides.join('，')+'。缺口保留，不按其他方向补齐。':'按本轮模拟来向同权折算，零权重方向不参与。'):
  '只填逐轮汇总，未按来向校正。来向不同需改用分面记录。'
 const html=`<p><b>${verdict}${status}。${protection}。</b>${gaps}</p>`+
  (rows.length?table(['版本',...roundLabels],rows):'')+
  byDirection+`<p>入场列为原始访次，经过量为每千入场折算。${note}现场小样本不能证明因果。</p>`
 return {ok:true,empty:false,paused:!!reasons.length,reasons,unverified:diff==null||missing.length>0,html}
}
export function verdict(decision,field){
 if(field.paused)return '暂停采用 B'
 if(field.unverified&&decision.n)return '待复核，暂不确认 B'
 return decision.title
}
export function checkTable(decision){
 return table(['仅改变一项假设','A','B','目标变化','约束'],decision.checks.map(row=>[
  row.label,row.a,row.b,signed(row.change)+(row.flip?' · 反转':''),row.problems.join('，')||'通过'
 ]))
}
export function directionTable(a,b,goal){
 return table(['入场面','访次',...short],contribution(a,b,goal))+
  '<p>每格为 A → B（净变化），各方向按实际访次相加。'+short.map((name,index)=>{
   const values=sides.map((side,pos)=>({side,v:delta(a.bySide[pos],b.bySide[pos],goal)[index]})).sort((first,second)=>first.v-second.v)
   return name+(values[0].v<0?'损失最大来自'+values[0].side+'侧 '+signed(values[0].v):'各面均未减少')
  }).join('，')+'。</p>'
}
export function movementText(a,b){
 return products.flatMap((name,index)=>{
  const from=slots[a.layout[index]],to=slots[b.layout[index]]
  if(from===to)return []
  const dx=(to[0]-from[0])/4,dz=(to[1]-from[1])/4
  return [name+'向'+(dx?(dx>0?'东':'西')+Math.abs(dx)+' 米':'')+(dx&&dz?'、向':'')+(dz?(dz>0?'南':'北')+Math.abs(dz)+' 米':'')]
 }).join('，')||'三款保持原位'
}
export function reportName(layout,config,field){
 return '易场-摆位建议-'+version(layout,config)+'-'+(field.paused?'暂停采用B':field.empty?'模拟':'含复核')+'.html'
}
export function outcomes(first,second){
 const format=(row,index)=>{
  const count=row.dwell[index]
  const rate=row.all[index]?(100*count/row.all[index]).toFixed(1)+'%':'—'
  return [row.all[index],row.visible[index],count,rate,count?(row.duration[index]/count).toFixed(1)+' s':'—',row.watch[index]+' / '+row.trial[index],row.blocked[index]]
 }
 return table(['模拟 A → B','近桌','可视','停留','停留率','平均时长','观察 / 体验','遮挡损失'],products.map((name,index)=>{
  const before=format(first,index),after=format(second,index)
  return [name,...before.map((value,column)=>value+' → '+after[column])]
 }))
}
export const rules=threshold=>`虚线圈为距桌心 2.25 米内经过。扇区为其中面向屏幕正面、偏离法线不超过 70° 的区域，用 1.55 米眼高到屏心检查固定设施遮挡。可视机会不能证明注视。遮挡损失指原本可能可视、全程都没获得该款可视机会的受挡访次。观察或体验连续 ≥ ${threshold} 秒计停留，同访同款最多一次，停留率以该款近桌经过为分母，平均时长只计达标者。无分母显示 —。行为由预设兴趣和时长抽样，未建模人际遮挡、排队或被迫等待。`
export function writeReport(a,b,config,decision,images,field,input,source){
 const {goal,limit,cap,mix,locks}=config
 const title=verdict(decision,field),id=version(b.layout,config)
 const entries=products.map((name,index)=>[name,size[index].join(' × '),names[a.layout[index]]+' '+coord(slots[a.layout[index]]),
  names[b.layout[index]]+' '+coord(slots[b.layout[index]]),a.reach[index]+' → '+b.reach[index],a.all[index]+' → '+b.all[index],signed(decision.loss[index])])
 return `<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${title} · 易场客户建议单 ${id}</title>
 <style>*{box-sizing:border-box}body{background:#fcfbf7;color:#19342d;font:16px/1.65 system-ui,sans-serif;max-width:1100px;padding:3% 4%;margin:auto}small{color:#45625b;overflow-wrap:anywhere}h1{font-size:30px;line-height:1.35;color:${field.paused?'#a33918':'#12493e'}}h2{font-size:19px;margin:25px 0 6px}p{margin:7px 0}main{display:grid;grid-template-columns:1fr 1fr;gap:15px}figure{margin:0}img{display:block;width:100%;height:auto}table{width:100%;border-collapse:collapse;font-size:14px;text-align:left}th,td{padding:9px 5px;border-bottom:1px solid #c4d6ca;white-space:nowrap}.sfscroll{overflow:auto}strong{color:#964320}footer{border-top:1px solid #bbc7bc;padding:12px 0;margin-top:24px;font-size:13px}@media(max-width:640px){main{grid-template-columns:1fr}body{padding:20px}h1{font-size:24px}}@media print{body{font-size:10pt;padding:0}table{font-size:8pt}main,table,figure{break-inside:avoid}h2{break-after:avoid}.sfscroll{overflow:visible}}</style>
 <body><small>易场　/　RD 系列展区　·　${new Date().toLocaleString('zh-CN')}　·　${id}</small>
 <h1>${title}</h1><p>${field.paused?'发现现场反证，先撤回到 A，并核对现场干扰。':field.unverified?'关键指标缺少同口径证据，交负责人确认。':'两案仅作进场前推演。'}</p>
 <h2>原预测　/　${goals[goal]}</h2>
 <p>${decision.title}。${decision.action}。${movementText(a,b)}。${decision.issues.join('，')}</p>
 ${outcomes(a,b)}<p>${rules(config.threshold)}</p>
 <p>按 RD280U、RD270Q、RD320U 顺序，转屏角度 A ${a.env.angles.join(' / ')}°，B ${b.env.angles.join(' / ')}°。${config.turnOnly?'锁桌，只调整 RD280U 朝向。':'固定 B 角度搜索桌位。'}可视至少两款 ${a.visibleTwo} → ${b.visibleTwo} 次。</p>
 <p>两案各 ${a.count} 次模拟入场，目标从 ${score(a,goal)} 变为 ${score(b,goal)}，变化 ${signed(decision.diff)} 次。${decision.why}${decision.downside}</p>
 <p><strong>${decision.risk}</strong> 经过机会不代表注视、咨询或成交。</p>
 <h2>交接图　/　${source}</h2>
 <main>${images.map((src,index)=>'<figure><img alt="'+(index?'试排 B':'原案 A')+' 俯视图" src="'+src+'"><figcaption>'+(index?'B　':'A　')+each(index?b.layout:a.layout)+'</figcaption></figure>').join('')}</main>
 <p>12 × 8 米。西北角为原点，向东、向南为正。坐标和占地单位为米，零度朝南，正角朝东偏转。图上数字和末列变化均为${kind(goal)}。</p>
 ${table(['展品','占地','A 中心','B 中心','顺路 A → B','近桌 A → B',kind(goal)+'变化'],entries)}
 <p>最多搬 ${limit} 件，方案搬 ${moves(b.layout,a.layout)} 件。锁桌${short.filter((_,index)=>locks[index]).join('、')||'无'}。${focus(goal)<0?'每款':'其他每款'}${kind(goal)}最多损失 ${cap} 次 / 千访。经过至少两款 ${a.two} → ${b.two} 次。成功路线平均 ${meter(a.meters)} → ${meter(b.meters)}，失败 ${a.fail} → ${b.fail} 次，均留在分母。A 失败原因为${failures(a)}，B 为${failures(b)}。</p>
 <h2>${settingName(config)}　/　分来向${kind(goal)}</h2>
 ${directionTable(a,b,goal)}
 <p>北、东、南、西的入场权重依次为 ${appliedWeights(config)}。${patterns[config.pattern]}，下表显示实际成功去向。${config.partition?'启用纵向隔断。':''}服务点在 ${coord(service(config))} 米。</p>
 ${[a,b].map((result,index)=>`<b>${index?'B':'A'} 进出访次</b>`+table(flowHead,flowRows(result))).join('')}
 <h2>不换位置，改变假设</h2>${checkTable(decision)}
 <h2>自愿提供的人工复核</h2>${field.html}
 ${field.empty?'':table(['原始轮次',...fieldNames(input.directional)],input.rows.flatMap((line,index)=>line.some(Boolean)?[[fieldRows(input.directional)[index],...line.map(value=>value===''?'—':Number(value))]]:[]))}
 <p>现场复量展品、柱位、边界、电源和通行净空，再用胶带标位。按相近时段交替 A、B、B、A。每轮连续记录入场和离场方向、逐款经过、找款意图、同访次经过几款和堵口。每轮十次只用于排查明显偏差。主目标反向、已核实的保护款越限或出现堵口时暂停采用 B，回到 A 复查。</p>
 <h2>使用的假设</h2><p>直达、逛展、找款占 ${mix.join('% / ')}%，来自${origins[config.origin]}。种子 507，固定同一访次的出入面、沿边起终点、来访目的和兴趣抽样。各入场面对应北东南西的出口权重为 ${sides.map((name,index)=>name+' '+exitRatios(config,index).join('/')).join('，')}。关闭面无进出，无出口不补抽。逛展者去服务点，专程者追随商品。每格 0.25 米，按八方向静态最短路避开外扩 0.30 米的占地，不斜切障碍，${preferences[config.preference]}。顺路排除专程找本款者。现场需另记逐款可视、联合可视、符合阈值的观察或体验，空白不作零。无摄像头，不预测留资或成交。三款按明基公开图及规格自建，后两款为对照，未校准实机。</p>
 <footer>负责人确认 __________　 品牌方确认 __________</footer></body></html>`
}
