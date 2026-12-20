import test from 'node:test'
import assert from 'node:assert/strict'
import {balance,explain} from './ui-board.mjs'
import {preset} from './projects.mjs'
import {studySite} from '../decision/RD/site.mjs'
import {summarize} from '../decision/twin/analysis.mjs'
test('建议依据解释可视得失并明确同批来访的比较对象',()=>{
 const project=preset('expo'),result=studySite(project.site),summary=summarize(project.site,result)
 const note=explain({project,result,summary,index:2})
 assert.match(note,/减少 234 次/);assert.match(note,/朝北/);assert.match(note,/入口/)
})
test('叠放展品不重复计面积，失败访次不进入流向表',()=>{
 const s={width:10,depth:8,items:[{width:3,depth:2},{width:1,depth:1,parent:'base'}]}
 const data=balance(s,[{from:0,to:2},{from:1,to:0}],[[0,1],[]])
 assert.equal(data.free,74);assert.equal(data.used,6);assert.equal(data.matrix[0][2],1);assert.equal(data.matrix[1][0],0)
})
