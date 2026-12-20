import test from 'node:test'
import assert from 'node:assert/strict'
import {blankSite,studySite,validateSite,revise,applyProjectDraft,comparison,productsOf,footprint,pointInSite,selectionData,aim} from './RD/site.mjs'
import {siteHandoff,siteHandoffHtml} from './RD/site-handoff.mjs'
import {ceramicCase} from './RD/tile-case.mjs'

function blindSite(){
 const site=blankSite()
 site.name='春山器物'
 site.width=9
 site.depth=6
 site.edges=[{open:true,weight:35},{open:true,weight:25},{open:true,weight:20},{open:true,weight:20}]
 site.items=[
  {id:'table-a',name:'杉木台',kind:'table',east:2,south:2,width:1.5,depth:.85,height:.8,turn:0,face:0,mode:'fixed',alt:.8,parent:'',locked:false},
  {id:'pot-a',name:'蓝壶',kind:'product',east:2,south:2,width:.65,depth:.45,height:.7,turn:0,face:0,mode:'turn',alt:.7,parent:'table-a',locked:false},
  {id:'screen-a',name:'青屏',kind:'barrier',east:5,south:3,width:1.8,depth:.15,height:1.65,turn:0,face:0,mode:'fixed',alt:1.65,parent:'',locked:false}
 ]
 site.main='pot-a';site.protect='none'
 return site
}
test('U1 自定义场地、物料和朝向进入真实候选',()=>{
 const site=blindSite(),result=studySite(site)
 assert.deepEqual(result.rows.map(row=>row.score),[377,438,413,414])
 assert.equal(result.best,1)
 assert.equal(result.rows[result.best].config.items.find(item=>item.id==='pot-a').turn,90)
 const view=comparison(result,result.best)
 assert.ok(view.witness.visit>0)
 assert.notDeepEqual(view.witness.observations[0],view.witness.observations[1])
 assert.ok(Number.isFinite(view.witness.time))
 assert.ok(view.witness.states.before&&view.witness.states.after)
 assert.ok(Number.isFinite(view.witness.threshold))
 assert.ok(view.witness.reasons.before&&view.witness.reasons.after)
})
test('自定义项目修改尺寸、保护对象和目标后重新计算',()=>{
 const site=blindSite(),base=studySite(site)
 site.protect='screen-a'
 assert.throws(()=>validateSite(site,true))
 site.protect='none';site.minimum=999
 const impossible=studySite(site)
 assert.equal(impossible.best,-1)
 const moved=revise({...site,minimum:0},'screen-a',{east:3})
 const next=studySite(moved)
 assert.notDeepEqual(next.rows.map(row=>row.score),base.rows.map(row=>row.score))
})
test('删除物料处理关联和主品选择，避免旧身份残留',()=>{
 const site=blindSite()
 assert.throws(()=>revise(site,'table-a'))
 const removed=revise(site,'screen-a')
 assert.equal(removed.items.length,2)
 const product=productsOf(removed)[0]
 const cleared=revise({...removed,main:product.id},product.id)
 assert.equal(cleared.main,'')
 assert.equal(cleared.items.length,1)
})
test('封闭边与零来向保留离场分母',()=>{
 const site=blindSite()
 site.edges[0]={open:false,weight:0}
 site.edges[1].weight=0
 const result=studySite(site)
 assert.equal(result.batch.length,1000)
 assert.equal(result.batch.filter(trip=>trip.from===1).length,0)
 assert.ok(result.batch.some(trip=>trip.to===1))
})
test('L 形场地拒绝缺口物料并让通行结果真实变化',()=>{
 const site=blindSite()
 site.width=10;site.depth=7;site.shape='L';site.notch={east:6,south:3}
 site.items[2].east=2;site.items[2].south=5
 assert.equal(pointInSite(site,8,1),false)
 assert.equal(pointInSite(site,5,1),true)
 assert.doesNotThrow(()=>validateSite(site,true))
 const lResult=studySite(site)
 const rectangle=structuredClone(site);rectangle.shape='rectangle'
 const rectangleResult=studySite(rectangle)
 assert.ok(lResult.grid.edges[0].length<rectangleResult.grid.edges[0].length)
 assert.equal(lResult.rows[0].metrics.invalid,0)
 assert.ok(lResult.batch.every(trip=>pointInSite(site,...lResult.grid.positions[trip.source])&&pointInSite(site,...lResult.grid.positions[trip.dest])))
 const invalid=structuredClone(site);invalid.items[2].east=8;invalid.items[2].south=1
 assert.throws(()=>validateSite(invalid,true),/超出场地/)
 const report=siteHandoffHtml(site,lResult,'SITE-L-1')
 assert.match(report,/L 形单层/)
 assert.match(report,/缺口起点距西 6\.00 m、缺口深度 3\.00 m/)
 assert.match(report,/L 形场地的四边距/)
})
test('U 形场地限制中间开口并让通行结果真实变化',()=>{
 const site=blindSite()
 site.width=10;site.depth=7;site.shape='U';site.notch={east:2,south:2.2}
 site.items[0].east=1.2;site.items[1].east=1.2;site.items[2].east=5;site.items[2].south=4
 assert.equal(pointInSite(site,5,1),false)
 assert.equal(pointInSite(site,1,1),true)
 assert.doesNotThrow(()=>validateSite(site,true))
 const uResult=studySite(site)
 const rectangle=structuredClone(site);rectangle.shape='rectangle'
 const rectangleResult=studySite(rectangle)
 assert.ok(uResult.grid.edges[0].length<rectangleResult.grid.edges[0].length)
 assert.equal(uResult.rows[0].metrics.invalid,0)
 assert.ok(uResult.batch.every(trip=>pointInSite(site,...uResult.grid.positions[trip.source])&&pointInSite(site,...uResult.grid.positions[trip.dest])))
 const invalid=structuredClone(site);invalid.items[2].east=5;invalid.items[2].south=1
 assert.throws(()=>validateSite(invalid,true),/超出场地/)
 const report=siteHandoffHtml(site,uResult,'SITE-U-1')
 assert.match(report,/U 形单层/)
 assert.match(report,/两侧臂宽 2\.00 m、开口深度 2\.20 m/)
})
test('U 形缺口不进入入口分母，合法端点受阻单列为走不通',()=>{
 const site=blindSite()
 site.width=10;site.depth=7;site.shape='U';site.notch={east:2,south:2.2}
 site.items[0].east=1.2;site.items[1].east=1.2;site.items[2]={...site.items[2],east:5,south:3,width:9.5}
 const result=studySite(site),row=result.rows[0]
 assert.ok(result.grid.edges[0].every(node=>pointInSite(site,...result.grid.positions[node])))
 assert.ok(result.batch.every(trip=>trip.invalid===null))
 assert.ok(result.batch.every(trip=>site.edges[trip.from].open&&pointInSite(site,...result.grid.positions[trip.source])&&pointInSite(site,...result.grid.positions[trip.dest])))
 assert.equal(row.metrics.valid,1000)
 assert.equal(row.metrics.invalid,0)
 assert.ok(row.metrics.fail>0)
 assert.ok(row.metrics.fail<row.metrics.valid)
})
test('不承载在展台上的展品也可试排',()=>{
 const site=blindSite()
 site.items=site.items.filter(item=>item.kind==='product')
 site.items[0].parent=''
 const result=studySite(site)
 assert.equal(result.best,1)
 assert.equal(result.rows[0].metrics.counts['pot-a'].hits.length,1000)
})
test('共享现场单列出旋转后的四边距、限制、来向与全部物料信息',()=>{
 const site=blindSite()
 site.name='春山 <展馆> & "器物"'
 site.items[1].name='蓝壶 <壹> & "青"'
 site.items[1].turn=90
 const result=studySite(site),report=siteHandoff(site,result,'SITE-ROTATE-1')
 assert.match(report,/春山 <展馆> & "器物"/)
 assert.match(report,/蓝壶 <壹> & "青"/)
 assert.match(report,/尺寸 0\.65 × 0\.45 × 0\.70 m/)
 assert.match(report,/占地 0\.45 × 0\.65 m；四边距北\/东\/南\/西到矩形场地边界 1\.68 \/ 6\.78 \/ 3\.67 \/ 1\.77 m/)
 assert.match(report,/权重 35 · 入场/)
 assert.match(report,/主品可视保底 0 次/)
 assert.match(report,/保护对象损失上限 0 次/)
 assert.match(report,/眼高 1\.55 m；观察距离 3\.00 m；重点面夹角 ±65\.00°/)
 for(const name of ['杉木台','蓝壶 <壹> & "青"','青屏'])assert.ok(report.includes(name))
})
test('用户名称拒绝控制字符，保留引号和实体字符作为纯文本',()=>{
 const site=blindSite()
 site.name='铺面 & "甲" <北>'
 site.items[1].name='壶 & "乙" <青>'
 assert.doesNotThrow(()=>validateSite(site,true))
 site.items[1].name='壶\n<script>'
 assert.throws(()=>validateSite(site,true))
})
test('已锁定物件不能改字段，已锁定展品阻止承载展具移动或转向',()=>{
 const site=blindSite(),locked=structuredClone(site)
 locked.items[1].locked=true
 const changed=structuredClone(locked);changed.items[1].width+=.1
 assert.throws(()=>applyProjectDraft(locked,changed),/蓝壶 已锁定/)
 for(const property of ['east','south','turn','height']){
  const draft=structuredClone(locked)
  draft.items[0][property]=property==='turn'?90:draft.items[0][property]+.1
  assert.throws(()=>applyProjectDraft(locked,draft),/蓝壶 已锁定/)
 }
})
test('锁定物料的克隆策略按规范化值比较，原样保存不误拒绝',()=>{
 const site=blindSite(),locked=structuredClone(site)
 locked.items[1].locked=true
 const cloned=structuredClone(locked)
 assert.doesNotThrow(()=>applyProjectDraft(locked,cloned))
 const changed=structuredClone(locked);changed.items[1].presentation={mode:'turn',direction:-1,initial:30,period:60}
 assert.throws(()=>applyProjectDraft(locked,changed),/蓝壶 已锁定/)
})
test('承载展具移动或转向同步带动未锁定展品',()=>{
 const site=blindSite(),moved=structuredClone(site)
 moved.items[0].east+=.5
 const next=applyProjectDraft(site,moved)
 assert.equal(next.items[1].east,2.5)
 assert.equal(next.items[1].south,2)
 const turned=structuredClone(site)
 turned.items[0].turn=90
 const rotated=applyProjectDraft(site,turned)
 assert.equal(rotated.items[1].turn,90)
 assert.deepEqual([rotated.items[1].east,rotated.items[1].south],[2,2])
 assert.ok(footprint(rotated,rotated.items[1]).left>=footprint(rotated,rotated.items[0]).left)
})
test('现场单 HTML 与当前推荐候选同步，含三维快照、俯视图和停留口径',()=>{
 const site=blindSite(),result=studySite(site)
 const report=siteHandoffHtml(site,result,'SITE-HTML-1','data:image/png;base64,AAAA')
 assert.match(report,/当前推荐三维画面/)
 assert.match(report,/data:image\/png;base64,AAAA/)
 assert.match(report,/俯视布局、动线与经过热力/)
 assert.match(report,/物料、尺寸、承载与四边距/)
 assert.match(report,/停留率、停留时长、停留热力和成交未计算/)
 assert.match(report,/SITE-HTML-1/)
 assert.match(report,/蓝壶/)
})
test('佛山建筑陶瓷案例进入同一场地仿真工作流',()=>{
 const site=ceramicCase(),result=studySite(site)
 assert.equal(site.name,'佛山建筑陶瓷展位 / 高端岩板案例')
 assert.equal(site.width*site.depth,96)
 assert.equal(site.items.filter(item=>item.kind==='tile-slab').length,2)
 assert.match(site.caseNote,/真实瓷砖模型、品牌素材和现场数据待复核/)
 assert.ok(result.rows.length>=1)
 assert.ok(result.rows[0].metrics.counts[site.main].total>=0)
})
test('缺少主品或保护对象时不自动代选',()=>{
 const site=blindSite()
 site.main=''
 assert.throws(()=>validateSite(site,true),/明确选择主品及保护对象/)
 site.main='pot-a';site.protect=''
 assert.throws(()=>validateSite(site,true),/明确选择主品及保护对象/)
 site.protect='none'
 assert.doesNotThrow(()=>validateSite(site,true))
})
test('矩形占地跨过 L 或 U 缺口时完整相交检查会拒绝',()=>{
 const site=blindSite();site.width=10;site.depth=7;site.shape='U';site.notch={east:2,south:2.2}
 site.items[0].east=1.2;site.items[1].east=1.2
 const crossing=structuredClone(site);crossing.items[2]={...crossing.items[2],east:5,south:1.2,width:8.5,depth:.8}
 assert.throws(()=>validateSite(crossing,true),/青屏 超出场地/)
 const l=structuredClone(site);l.shape='L';l.notch={east:6,south:3};l.items[2]={...l.items[2],east:8,south:1.2,width:3.5,depth:.8}
 assert.throws(()=>validateSite(l,true),/青屏 超出场地/)
 const touching=structuredClone(site);touching.items[2]={...touching.items[2],east:5,south:2.6,width:1.8,depth:.8}
 assert.doesNotThrow(()=>validateSite(touching,true))
})
test('动态姿态保持连续角度，投影占地和重点面法线不四舍五入',()=>{
 const site=blindSite(),item=site.items[1],angled={...item,turn:30}
 const area=footprint(site,angled)
 assert.ok(Math.abs(area.width-(item.width*Math.cos(Math.PI/6)+item.depth*.5))<1e-9)
 assert.ok(Math.abs(area.depth-(item.width*.5+item.depth*Math.cos(Math.PI/6)))<1e-9)
 const pointed=aim(site,angled)
 assert.ok(Math.abs(pointed.normal[0]-.5)<1e-9)
 assert.ok(Math.abs(pointed.normal[1]-Math.cos(Math.PI/6))<1e-9)
 item.presentation={mode:'turn',direction:1,initial:30,period:60}
 const result=studySite(site),angles=result.rows[0].metrics.counts[item.id].witnesses.filter(Boolean).map(row=>row.state.angle).filter(Number.isFinite)
 assert.ok(angles.some(angle=>angle!==0&&angle!==90&&angle!==180&&angle!==270))
})
test('往复展示进入时间采样并与固定对照比较',()=>{
 const site=blindSite()
 site.items[1].mode='pingpong'
 site.items[1].presentation={mode:'pingpong',center:0,maxAngle:45,period:20,pause:2,threshold:.5}
 const result=studySite(site)
 assert.ok(result.rows.some(row=>row.label.includes('固定对照')))
 assert.ok(result.rows.some(row=>row.metrics.counts['pot-a'].continuous>=0))
 assert.ok(result.rows.every(row=>row.metrics.counts['pot-a'].hits.length===1000))
})
test('空白项目的单向旋转进入统一时间轴和真实可视计算',()=>{
 const site=blindSite()
 site.items[1].presentation={mode:'turn',direction:1,initial:0,period:20}
 const result=studySite(site)
 assert.ok(result.rows[0].metrics.counts['pot-a'].continuous>=0)
 assert.equal(result.rows[0].metrics.counts['pot-a'].hits.length,1000)
 assert.ok(result.rows.some(row=>row.label.includes('蓝壶 朝东')))
})
test('本轮明确选择连续口径后固定与动态都保留双指标并按连续机会排序',()=>{
 const site=blindSite();site.visibilityMetric='continuous';site.visibilityThreshold=1
 site.items[1].presentation={mode:'turn',direction:1,initial:0,period:20}
 const result=studySite(site),row=result.rows[0],metrics=row.metrics.counts['pot-a']
 assert.equal(row.metrics.metric,'continuous')
 assert.equal(metrics.metric,'continuous')
 assert.ok(metrics.instant>=metrics.continuousVisitors)
 assert.equal(metrics.total,metrics.continuousVisitors)
 assert.ok(Number.isFinite(metrics.threshold))
})
test('升降展示使用父级台高计算时间化可视机会',()=>{
 const site=blindSite()
 site.items[1].mode='lift'
 site.items[1].presentation={mode:'lift',low:.8,high:1.5,rise:4,dwell:3,fall:2,wait:1,threshold:.5}
 const result=studySite(site)
 assert.ok(result.rows.some(row=>row.label.includes('固定对照')))
 assert.ok(result.rows.some(row=>row.metrics.counts['pot-a'].continuous>=0))
})
test('灯光联动把光束覆盖纳入时间化可视判定',()=>{
 const site=blindSite()
 site.items[1].mode='light'
 site.items[1].presentation={mode:'light',stops:[{angle:0,seconds:3},{angle:180,seconds:3}],beam:20,intensity:70,color:'#fff1d6',threshold:.5}
 const result=studySite(site)
 assert.ok(result.rows.some(row=>row.label.includes('固定对照')))
 assert.ok(result.rows.every(row=>row.metrics.counts['pot-a'].hits.length===1000))
})
test('动态展示参数进入现场单',()=>{
 const site=blindSite()
 site.items[1].mode='pingpong'
 site.items[1].presentation={mode:'pingpong',center:0,maxAngle:45,period:20,pause:2,threshold:.5}
 const result=studySite(site),report=siteHandoff(site,result,'SITE-PINGPONG-1')
 assert.match(report,/往复停转/)
 assert.match(report,/周期 20\.00 秒/)
})
test('单向旋转现场单列出方向、起始角度与周期',()=>{
 const site=blindSite()
 site.items[1].presentation={mode:'turn',direction:-1,initial:30,period:60}
 const report=siteHandoff(site,studySite(site),'SITE-TURN-1')
 assert.match(report,/单向旋转 \/ 四向对照/)
 assert.match(report,/方向 逆时针、起始角度 30\.00°、周期 60\.00 秒/)
})
test('灯具作为场景物料保留目标点与时间参数',()=>{
 const site=blindSite()
 site.items.push({id:'light-a',name:'轨道灯',kind:'light',east:7,south:4,width:.18,depth:.18,height:2.4,turn:0,face:0,mode:'light',alt:2.4,parent:'',locked:false,targetEast:5,targetSouth:2,beam:35,intensity:70,color:'#fff1d6',presentation:{mode:'light',stops:[{angle:0,seconds:3}]}})
 assert.doesNotThrow(()=>validateSite(site,true))
 assert.equal(site.items.find(item=>item.id==='light-a').targetEast,5)
 const report=siteHandoff(site,studySite(site),'SITE-LIGHT-1')
 assert.match(report,/目标距西\/北 5\.00 \/ 2\.00 m/)
})
test('选中物料卡片复用真实尺寸、承载和四边距数据',()=>{
 const site=blindSite(),selected=selectionData(site,'pot-a')
 assert.equal(selected.item.name,'蓝壶')
 assert.equal(selected.strategy,'单向旋转 / 四向对照')
 assert.equal(selected.parent.name,'杉木台')
 assert.deepEqual(selected.area.margins,[1.775,6.675,3.775,1.675])
 assert.equal(selectionData(site,'missing'),null)
})
test('室内环境人物和动线复用同一批仿真路线与地面格网',()=>{
 const result=studySite(blindSite()),row=result.rows[0]
 assert.equal(row.routes.length,1000)
 assert.ok(row.routes.some(route=>route.length>1))
 assert.ok(result.grid.positions.length>100)
 assert.ok(row.routes.every(route=>route.every(node=>result.grid.positions[node])))
})
