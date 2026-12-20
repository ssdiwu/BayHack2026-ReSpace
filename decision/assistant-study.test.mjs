import test from 'node:test'
import assert from 'node:assert/strict'
import {baseline,trial,decide,atOffset,offsets,verifyProposal} from './assistant/study.mjs'
import {projectDefaults,projectVersion} from './RD/planner.mjs'
import {decisionText,rankRound,runRound} from './RD/planner.mjs'

const project={...projectDefaults}
const base=baseline(project)
const rows=offsets.map(offset=>trial(base,offset))
test('原位和东西半米使用同一批访次，实测三组对账数',()=>{
 assert.deepEqual(rows.map(row=>[row.east,row.fail]),[[2.5,0],[2,0],[3,0]])
 assert.deepEqual(rows.map(row=>row.all.front),[228,225,222])
 assert.deepEqual(rows.map(row=>row.all.rear),[150,154,173])
 assert.deepEqual(rows.map(row=>row.all.second),[165,168,166])
 assert.deepEqual(rows.map(row=>row.all.third),[206,206,206])
 assert.ok(rows.every(row=>row.fine.front===row.all.front&&row.fine.rear===row.all.rear))
})
test('改变正面保底可重排为东移、西移或全部拒绝',()=>{
 for(const [minimum,winner,east] of [[120,2,3],[225,1,2],[229,-1,null]]){
  const result=decide(base,rows,minimum)
  assert.equal(result.winner,winner)
  assert.equal(result.unstable,false)
  if(winner>=0)assert.equal(result.results[winner].east,east)
  else assert.ok(result.results.every(row=>row.issues.length))
 }
 assert.deepEqual(decide(base,rows,120).results.map(row=>row.rearChange),[0,4,23])
})
test('建议只读副本，版本变化或网格约束拒绝套用',()=>{
 const verified=verifyProposal(project,decide(base,rows,225))
 assert.equal(verified.next.placement[0].east,2)
 assert.equal(verified.next.minimum,225)
 assert.equal(base.placement[0].east,2.5)
 assert.notEqual(projectVersion(project),projectVersion(verified.next))
 assert.notEqual(projectVersion(project),projectVersion({...project,placement:atOffset(base,.5).placement}))
 assert.throws(()=>decide(base,[rows[0],rows[0],rows[2]],120))
 const stiff={...base,minimum:230}
 assert.equal(decide(stiff,rows,0).winner,2)
 const round=runRound({...verified.next,goal:1})
 const ranking=rankRound(round)
 assert.equal(ranking.best,0)
 assert.deepEqual(ranking.candidates.map(row=>row.eligible),[true,false,false])
 assert.match(decisionText(round,ranking).action,/正面阅读机会分别只有.*不建议加转盘/)
})
test('助手输入不合法或不满足布局时明确拒绝',()=>{
 for(const minimum of [-1,1001,1.5,'120',NaN])assert.throws(()=>decide(base,rows,minimum))
 assert.throws(()=>atOffset(base,.51))
 assert.throws(()=>baseline({...project,inflow:[0,0,0,0]}))
 assert.throws(()=>baseline({...project,minimum:2000}))
})
