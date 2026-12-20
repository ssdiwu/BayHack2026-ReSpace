import test from 'node:test'
import assert from 'node:assert/strict'
import { sampleSite } from '../decision/RD/site.mjs'
import { copyProject, changeArchive, assetPayload, deliveryBlock, deliveryPayload, printable } from './office-rules.mjs'

const site = sampleSite()
const project = {id:'p', version:3, name:site.name, site, archived:false, venue:'tech', owner:'林', cost:0}
const ctx = {project, dirty:false, result:{best:0}, index:0}

test('副本有独立的场地、编号和版本，不继承归档状态', () => {
 const copy = copyProject({...project, archived:true}, ' 展厅副本 ')
 assert.notEqual(copy.id, project.id)
 assert.deepEqual([copy.version,copy.archived,copy.name,copy.site.name,copy.cost],[0,false,'展厅副本','展厅副本',0])
 copy.site.items[0].name = '新展台'
 assert.equal(site.items[0].name,'橡木展台')
})

test('归档与恢复保留 CAS 版本；不允许归档正在编辑的项目', () => {
 assert.throws(()=>changeArchive(project,'p'), /当前/)
 const archived = changeArchive(project,'q')
 assert.equal(archived.version,3)
 assert.equal(archived.archived,true)
 assert.deepEqual(changeArchive(archived,'q'),project)
})

test('物料尺寸转数字，非自定义展品不携带品类', () => {
 const input = {name:' 木台 ',kind:'table',category:'汽车',width:'0.7',height:'1.05',depth:'1'}
 assert.deepEqual(assetPayload(input),{name:'木台',kind:'table',width:.7,height:1.05,depth:1})
 assert.equal(assetPayload({...input,kind:'product'}).category,'汽车')
})

test('推荐原案 0 可交付；草稿、无解、未分析、归档和非推荐均不可发单', () => {
 assert.equal(deliveryBlock(ctx),'')
 assert.deepEqual(deliveryPayload(ctx,' 叶 '),{projectId:'p',version:3,index:0,reviewer:'叶'})
 for (const patch of [{dirty:true},{project:{...project,version:0}},{project:{...project,archived:true}},{result:null},{result:{best:-1}},{index:1}]) {
  assert.throws(()=>deliveryPayload({...ctx,...patch},'叶'))
 }
 assert.throws(()=>deliveryPayload(ctx,'   '))
})

test('打印前以单号、项目和版本复核在线状态，不打印撤销单或同名项目的单据', () => {
 const record = {id:'a',projectId:'p',version:3,status:'active',name:'项目'}
 assert.equal(printable(record,[{...record}]).id,'a')
 for (const patch of [{status:'revoked'},{id:'b'},{projectId:'q'},{version:4}]) {
  assert.throws(()=>printable(record,[{...record,...patch}]))
 }
})
