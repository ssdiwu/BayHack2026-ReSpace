import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3, Vector3} from '../workbench/vendor/three.module.min.js'
import {insert,preset} from './projects.mjs'
import {objectModel} from './models.mjs'
import {specs} from './model-specs.mjs'

test('原始量纲与场地坐标：车长沿 x、含镜；机长沿 z；显示器带底座',()=>{
  const size=id=>{
    const {width,depth,height}=specs.find(s=>s.id===id)
    return [width,depth,height]
  }
  assert.deepEqual(size('car-01'),[5,2.12,1.549])
  assert.deepEqual(size('car-02'),[4.233,2.032,1.55])
  assert.deepEqual(size('drone-01'),[.373,.298,.101])
  assert.deepEqual(size('drone-02'),[.2908,.3475,.1077])
  assert.deepEqual(size('monitor-01'),[.6104,.2445,.5873])
  assert.deepEqual(size('chair-01'),[.38,.485,.79])
  assert.deepEqual(size('sofa-01'),[1.99,.93,.82])
  assert.deepEqual(size('speaker-01'),[.121,.115,.195])
  assert.deepEqual(size('lamp-01'),[.22,.22,.55])
  assert.deepEqual(size('table-01'),[1.1,.67,.75])
  assert.deepEqual(size('pot-01'),[.155,.118,.095])
  assert.deepEqual(size('cup-01'),[.06,.06,.06])
  assert.deepEqual(size('cabinet-01'),[.35,.32,1.51])
})

test('每个选项有唯一编号和厂商链接，带单位与摆放条件',()=>{
  assert.equal(new Set(specs.map(s=>s.id)).size,specs.length)
  const sources=new Set(['www.volvocars.com','www.dji.com','www.benq.com','support.apple.com','uk.muji.eu','www.ikea.com','www.genelec.com','global.hario.com'])
  for(const s of specs){
    const url=new URL(s.url)
    assert.ok(sources.has(url.hostname)&&url.protocol==='https:'&&url.pathname!=='/')
    assert.match(s.id,/^[a-z]+-\d{2}$/)
    assert.match(s.raw,/mm|cm|毫米/)
    assert.ok(s.note.trim()&&s.publisher.trim())
    assert.equal('category' in s,s.kind==='product')
  }
})

test('空白场地按物料插入后，三维尺寸不舍入、不带入参考来源字段',()=>{
  const site=preset('blank').site
  for(const spec of specs){
    const [item]=insert(site,spec).items
    assert.equal(item.kind,spec.kind)
    assert.equal(item.category,spec.category)
    assert.ok(!('url' in item)&&!('raw' in item))
    const size=new Box3().setFromObject(objectModel(item),true).getSize(new Vector3())
    assert.ok(size.distanceTo(new Vector3(spec.width,spec.height,spec.depth))<1e-6,spec.id)
  }
})
