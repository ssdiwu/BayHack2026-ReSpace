import test from 'node:test'
import assert from 'node:assert/strict'
import {sampleSite,studySite} from '../decision/RD/site.mjs'
import {summarize} from '../decision/twin/analysis.mjs'
import {indicators,flow,experiment,visitGroups,panelMarkup,renderAnalysis} from './analytics.mjs'

test('分析四页使用真实访次、拒绝注入，实验前后显示约束变化',()=>{
 const site=sampleSite()
 site.items[1].name='<img src=x>'
 const ctx=context(site,1)
 const state={id:'speaker',key:'minimum',page:'compare'}
 const compare=panelMarkup(ctx,state)
 assert.match(compare,/&lt;img src=x&gt;/)
 assert.match(compare,/data-candidate="0"/)
 assert.match(compare,/data-cost/)
 assert.match(panelMarkup(ctx,{...state,page:'traffic'}),/data-layer="heat"/)
 const visits=panelMarkup(ctx,{...state,page:'visits'})
 assert.match(visits,/data-witness/)
 assert.match(visits,/失去/)
 const trial=experiment(ctx,'minimum',1000)
 const lab=panelMarkup(ctx,{...state,page:'lab',trial})
 assert.match(lab,/无可行方案/)
 assert.match(lab,/data-apply/)
 for(const html of [compare,visits,lab])assert.doesNotMatch(html,/<img|undefined|NaN/)
})

test('宿主重绘保留滚动位置，切换项目清除实验和旧滚动位置',()=>{
 const wrap={scrollTop:0,querySelectorAll:()=>[],querySelector:()=>null,addEventListener(){}}
 const host={ownerDocument:{createElement:()=>wrap},replaceChildren(root){this.firstElementChild=root}}
 const ctx=context()
 ctx.project.id='p1'
 renderAnalysis(host,ctx)
 assert.equal(wrap.className,'analytics')
 wrap.scrollTop=88
 renderAnalysis(host,{...ctx,index:1})
 assert.equal(wrap.scrollTop,88)
 renderAnalysis(host,{...ctx,project:{...ctx.project,id:'p2'}})
 assert.equal(wrap.scrollTop,0)
})

test('实验改值即取消旧应用，换项目后旧回调不再生效',()=>{
 const events={}, applied=[]
 const outcome={replaceChildren(){}}
 const wrap={scrollTop:0,querySelectorAll:()=>[],querySelector:s=>s==='[data-outcome]'?outcome:null,addEventListener(type,fn){events[type]=fn}}
 const host={ownerDocument:{createElement:()=>wrap},replaceChildren(root){this.firstElementChild=root}}
 const ctx=context()
 ctx.project.id='p1'
 ctx.onChange=site=>applied.push(site.reach)
 renderAnalysis(host,ctx)
 const click=dataset=>({target:{closest:()=>({dataset})}})
 events.click(click({page:'lab'}))
 const run=valueAsNumber=>events.submit({preventDefault(){},target:{dataset:{lab:''},querySelector:()=>({valueAsNumber})}})
 run(4)
 events.input({target:{dataset:{value:''},value:'5'}})
 events.click(click({apply:''}))
 run(5)
 events.click(click({apply:''}))
 const oldClick=events.click
 renderAnalysis(host,{...ctx,project:{...ctx.project,id:'p2'}})
 oldClick(click({apply:''}))
 assert.deepEqual(applied,[5])
})

function context(site=sampleSite(),index=0){
 const result=studySite(site)
 return {project:{site},index,result,summary:summarize(site,result)}
}

test('原案与预览同批，热区重复经过只计一次，按实际网格长度算路径',()=>{
 const site=sampleSite(), grid={positions:[[0,0],[.5,0],[.5,1]]}
 const batch=[{from:0},{from:1},{from:1},{from:2}]
 const counts={speaker:{total:2,bySide:[1,1,0,0],hits:[0,1,-1,-1]},lamp:{total:1,bySide:[1,0,0,0],hits:[0,-1,-1,-1]}}
 const routes=[[0,1,0],[1,2],[0,1,2],[]]
 const base={config:site,metrics:{counts,two:1,fail:1},routes}
 const speaker={total:1,bySide:[0,1,0,0],hits:[-1,-1,0,-1]}
 const result={batch,grid,rows:[base,{...base,metrics:{counts:{...counts,speaker},two:0,fail:1}}]}
 const ctx={result,index:1,project:{site},summary:summarize(site,result)}
 assert.deepEqual(indicators(ctx).map(x=>Number(x.value)),[1,-1,75,0])
 assert.deepEqual(visitGroups(ctx,'speaker'),{gain:[3],loss:[1,2],kept:[]})
 const stats=flow(ctx)
 assert.equal(stats.peak,3)
 assert.equal(stats.peakCell,1)
 assert.equal(stats.meanLength,3.5/3)
 assert.deepEqual(stats.passedBySide,[1,2,0,0])
})

test('全场封堵不虚构热点和平均路程，原案净增为零',()=>{
 const site=sampleSite()
 site.items=[{...site.items[1],parent:'',width:10,depth:7,east:5,south:3.5,mode:'fixed'}]
 site.protect='none'
 const ctx=context(site)
 assert.deepEqual(indicators(ctx).map(x=>Number(x.value)),[0,0,0,0])
 assert.equal(flow(ctx).meanLength,null)
 assert.equal(flow(ctx).peakCell,null)
})

test('缩短距离锁定预览朝向与访次，复算可视，不把预览写入原案',()=>{
 const ctx=context(sampleSite(),1)
 const trial=experiment(ctx,'reach',.5)
 assert.deepEqual(trial.site,{...sampleSite(),reach:.5})
 assert.equal(ctx.project.site.reach,3)
 assert.deepEqual(trial.result.batch,ctx.result.batch)
 assert.equal(trial.result.rows[1].config.items[1].turn,90)
 assert.ok(trial.result.rows[1].metrics.counts.speaker.total<ctx.result.rows[1].metrics.counts.speaker.total)
 assert.equal(trial.result.rows[1].metrics.fail,ctx.result.rows[1].metrics.fail)
})

test('约束只改变准入；拒绝未变、未知及越界参数',()=>{
 const ctx=context()
 const trial=experiment(ctx,'minimum',1000)
 assert.equal(trial.result.best,-1)
 assert.equal(trial.result.rows[0].metrics.counts.speaker.total,ctx.result.rows[0].metrics.counts.speaker.total)
 for(const [key,value] of [['eye',.2],['reach',3],['angle',91],['loss',1.1],['main',7],['toString',3]])assert.throws(()=>experiment(ctx,key,value))
})
