import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from '../workbench/vendor/three.module.min.js'
import {sampleSite} from './RD/site.mjs'

test('音箱和灯具使用分类模型，改名后仍保留用户指定的三维包围盒',async()=>{
 const {fixture}=await import('./RD/fixture.mjs')
 for(const source of sampleSite().items.filter(i=>i.kind==='product')){
  const item={...source,id:'new',name:'物件',width:.41,height:.87,depth:.33}
  const model=fixture(item)
  assert.ok(model.children.length>3)
  const bounds=new Box3().setFromObject(model,true)
  assert.deepEqual(bounds.getSize(new Vector3()).toArray().map(n=>+n.toFixed(4)),[.41,.87,.33])
  assert.ok(bounds.getCenter(new Vector3()).length()<1e-5)
 }
 assert.equal(fixture({category:'其他'}),null)
})
