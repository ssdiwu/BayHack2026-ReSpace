import { test } from 'node:test'
import { arrange, poseCrowd } from './scene-layout.mjs'
import { Group } from '../workbench/vendor/three.module.min.js'

test('拖桌预览同步子件、取消复位且不改原数据；隐藏不影响计算', () => {
  const site=sampleSite(), models=new Map(site.items.map(item=>[item.id,new Group()]))
  arrange(models,{site,hidden:['lamp']},'desk',{east:4,south:2})
  assert.deepEqual(models.get('speaker').position.toArray(),[4,.85,2])
  assert.equal(models.get('lamp').visible,false)
  arrange(models,{site})
  assert.deepEqual(models.get('speaker').position.toArray(),[3,.85,3])
  assert.equal(models.get('lamp').visible,true)
})
test('人群时间可回放，访客脚底不离开实算路线', () => {
  const actor=new Group(), tracks=[{grid:[[0,1],[3,1]],route:[0,1],length:3}]
  poseCrowd([actor],tracks,0)
  const start=actor.position.clone()
  poseCrowd([actor],tracks,1)
  assert.equal(actor.position.z,1)
  assert.ok(actor.position.distanceTo(start)>.25)
  poseCrowd([actor],tracks,60)
  assert.ok(actor.position.distanceTo(start)<1e-6)
})
import { cameras } from './scene-camera.mjs'

test('正交平面、真实眼高、特写及60秒巡游回环', () => {
  const site=sampleSite(), rig=cameras(), state={site,selected:'speaker'}
  rig.resize(1.4)
  rig.view(state,'plan')
  assert.equal(rig.camera.isOrthographicCamera,true)
  rig.view(state,'eye',{position:[1,2],point:[3,1,3]})
  assert.deepEqual(rig.camera.position.toArray(), [1,1.55,2])
  rig.view(state,'detail')
  assert.ok(rig.camera.position.distanceTo(new Vector3(3,1.31,3))<4)
  rig.view(state,'tour')
  rig.time(0)
  const start=rig.camera.position.clone()
  rig.time(15)
  assert.ok(start.distanceTo(rig.camera.position)>1)
  rig.time(60)
  assert.ok(start.distanceTo(rig.camera.position)<1e-6)
})
import { analysisLayer, lighting, visitors } from './scene-effects.mjs'
import { Scene } from '../workbench/vendor/three.module.min.js'
import { sampleSite, studySite } from '../decision/RD/site.mjs'

test('结果图层读取当前候选路线和首见位置；无结果无访客', () => {
  const site = sampleSite(), result = studySite(site)
  const state = {site,result,index:0,selected:'speaker'}
  assert.equal(analysisLayer({...state,layer:'heat'}).children[0].material.map.image.width, result.grid.cols)
  assert.ok(analysisLayer({...state,layer:'paths'}).children[0].geometry.attributes.position.count > 2)
  assert.ok(analysisLayer({...state,layer:'sight'}).children[0].geometry.attributes.position.count > 0)
  assert.deepEqual(visitors({...state,result:null}), [])
  const tracks = visitors(state)
  assert.ok(tracks.length > 0 && tracks.every(t => result.rows[0].routes.includes(t.route)))
})
test('环境提供条形高光和覆盖场地的定向阴影', () => {
  const scene = new Scene(), lamp = lighting(scene)
  lamp.set('expo',24,16)
  assert.ok(scene.environment.image.data.some(v=>v>2))
  assert.ok(scene.children.some(n=>n.isDirectionalLight && n.castShadow && n.shadow.camera.right>=14.5))
  lamp.dispose()
})
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from '../workbench/vendor/three.module.min.js'
import { overview, density, sampleRoute, dragPosition } from './scene-math.mjs'

for (const aspect of [.65, 1.35, 2.2]) test(`东南机位完整呈现建筑及地坪 ${aspect}`, () => {
  const camera = new PerspectiveCamera(40, aspect, .05, 400)
  const target = overview(camera, 24, 16, 8.5)
  assert.ok(camera.position.x > target.x && camera.position.z > target.z)
  camera.updateMatrixWorld()
  const corners = [[0,0],[24,0],[0,16],[24,16]].flatMap(([x,z]) =>
    (x && z ? [0] : [0,8.5]).map(y => new Vector3(x,y,z).project(camera)))
  assert.ok(corners.every(p => Math.abs(p.x) < .96 && Math.abs(p.y) < .96 && Math.abs(p.z) < 1))
  const span = key => (Math.max(...corners.map(p=>p[key])) - Math.min(...corners.map(p=>p[key]))) / 2
  assert.ok(Math.max(span('x'),span('y')) >= .85)
})
test('访次按格去重，空路径不计', () => {
  assert.deepEqual([...density(4, [[0,1,0], [], [1,2]])], [1,2,1,0])
})
test('按实际路径距离插值且不切角', () => {
  const grid = [[1,1],[1,3],[4,3]]
  assert.deepEqual(sampleRoute(grid,[0,1,2],3.5), {east:2.5,south:3,yaw:Math.PI/2})
  assert.equal(sampleRoute(grid,[],1), null)
})
test('拖动展品保留拾取偏移并将吸附交给主工作台', () => {
  assert.deepEqual(dragPosition({east:3,south:2},{x:3.5,z:2.2},{x:4.09,z:1.71}), {east:3.59,south:1.51})
})
