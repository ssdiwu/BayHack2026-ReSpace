import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../workbench/vendor/three.module.min.js'
import { library } from '../decision/RD/site.mjs'
import { objectModel, personModel } from './models.mjs'

function inspect(group) {
  assert.ok(group.isGroup)
  const meshes = []
  group.traverse(node => { if (node.isMesh) meshes.push(node) })
  assert.ok(meshes.length > 0 && meshes.length <= 10)
  for (const {geometry} of meshes) {
    assert.ok(geometry.attributes.position.array.every(Number.isFinite))
    assert.ok(geometry.attributes.normal.array.every(Number.isFinite))
  }
  return meshes
}
function check(item) {
  const model = objectModel(Object.freeze(item))
  const bounds = new T.Box3().setFromObject(model, true)
  const {width:w, height:h, depth:d} = item
  assert.ok(bounds.min.distanceTo(new T.Vector3(-w/2,0,-d/2)) < 1e-5, item.category ?? item.kind)
  assert.ok(bounds.max.distanceTo(new T.Vector3(w/2,h,d/2)) < 1e-5, item.category ?? item.kind)
  return inspect(model)
}
test('轿跑车保留原始尺寸和本地朝向，含高光清漆、灯组和轮胎', () => {
  const meshes = check({kind:'product',category:'汽车',width:4.6,depth:1.95,height:1.45,turn:90})
  assert.ok(meshes.some(m => m.material.clearcoat > .5))
  assert.ok(meshes.some(m => m.material.isMeshBasicMaterial))
  const rubber = meshes.find(m => m.name === 'rubber')
  const feet = new Set()
  const pos = rubber.geometry.attributes.position
  for (let i=0;i<pos.count;i++) if (pos.getY(i)<.01) feet.add([Math.sign(pos.getX(i)), Math.sign(pos.getZ(i))].join())
  assert.equal(feet.size,4)
})
test('内置物件和各自定义品类保持占地、互有区别，极小物件可缩放', () => {
  const shapes = new Set()
  const entries = library.map(([kind,name,width,depth,height]) => ({kind,name,width,depth,height}))
  for (const category of '音响 照明 无人机 座椅 展牌 装置 橱窗 舞台 沙发 雕塑'.split(' '))
    entries.push({kind:'product',category,width:1.12,depth:.79,height:1.7})
  for (const item of entries) shapes.add(check(item).map(m => m.geometry.attributes.position.count).join())
  assert.equal(shapes.size,entries.length)
  check({kind:'product',category:'未分类',width:.01,depth:.01,height:.01})
})
test('访客落地、不同体型、确定性步态，可反复回到初始姿势', () => {
  const p = personModel(1), other = personModel(2)
  const bounds = new T.Box3().setFromObject(p,true)
  assert.ok(Math.abs(bounds.min.y)<1e-4 && bounds.max.y>1.5 && bounds.max.y<2)
  assert.notEqual(bounds.max.y,new T.Box3().setFromObject(other,true).max.y)
  const meshes = inspect(p)
  const sample = phase => { p.userData.walk(phase); p.updateMatrixWorld(); return meshes.map(m => m.matrixWorld.toArray()) }
  const start = sample(0)
  assert.notDeepEqual(sample(Math.PI/2),start)
  assert.deepEqual(sample(0),start)
  for(let i=1;i<=32;i++) {
    sample(i*Math.PI/16)
    assert.ok(Math.abs(new T.Box3().setFromObject(p,true).min.y) < .003, `脚底相位 ${i}`)
  }
})
test('超低展岛的台面与边缘灯带不挤压常规展台纹理', () => {
  const base = check({kind:'table',width:5.9,depth:5.9,height:.18})
  const lit = base.find(m=>m.material.isMeshBasicMaterial)
  const points = lit.geometry.attributes.position
  const angles = new Set()
  for(let i=0;i<points.count;i++) angles.add(Math.round(10*Math.atan2(points.getX(i),points.getZ(i))))
  assert.ok(angles.size>=32, '环形导光带')
})
