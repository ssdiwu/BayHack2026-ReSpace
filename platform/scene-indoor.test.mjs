import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from '../workbench/vendor/three.module.min.js'
import { preset } from './projects.mjs'
import { cameras } from './scene-camera.mjs'
import { lighting } from './scene-effects.mjs'
import { footprint, surface } from '../decision/RD/site.mjs'

import { hallKey, contactShadow, filterForeground } from './scene-hall.mjs'
import { Group } from '../workbench/vendor/three.module.min.js'

test('门宽开闭和净高触发换馆，权重变化不触发',()=>{
  const state=structuredClone(expo), key=hallKey(state)
  state.site.edges[0].weight++
  assert.equal(hallKey(state),key)
  for(const change of [s=>s.site.edges[0].doorWidth=4,s=>s.site.edges[1].open=false,s=>s.height++,s=>s.indoor=false]) {
    const next=structuredClone(state); change(next)
    assert.notEqual(hallKey(next),key)
  }
})
test('接触阴影中心浓边缘淡，前景过滤可还原且不影响原始模拟',()=>{
  const shadow=contactShadow(2,1)
  const {data,width}=shadow.material.map.image
  assert.ok(data[4*(width*width/2+width/2)+3]>data[3])
  const actor=new Group(), rig=cameras()
  rig.view(expo,'inside')
  actor.position.copy(rig.camera.position);actor.position.y=0
  filterForeground([actor],rig.camera,expo.site,true)
  assert.equal(actor.visible,false)
  filterForeground([actor],rig.camera,expo.site,false)
  assert.equal(actor.visible,true)
})

const expo={...preset('expo'),indoor:true,height:10.5}
test('从馆内南侧入场，中心车身与远端顶灯、展墙同框',()=>{
  const rig=cameras()
  rig.resize(1.35); rig.view(expo,'inside')
  assert.equal(rig.mode,'inside')
  const cam=rig.camera
  cam.updateMatrixWorld()
  assert.ok(cam.position.z>12 && cam.position.z<16 && cam.position.x>12 && cam.position.y<3)
  for(const p of [[9.7,.18,10],[14.3,.18,10],[12,3.8,2],[9,10.4,.1]]) {
    const v=new Vector3(...p).project(cam)
    assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<1,`${p} 超出画面`)
  }
  rig.view(expo,'eye',{position:[1.2,3],point:[12,.9,9]})
  assert.deepEqual(cam.position.toArray(),[1.2,expo.site.eye,3])
})
for(const venue of ['expo','stage','tea','store','mall','tech']) test(`${venue} 巡游留在馆内且避开碰撞盒`,()=>{
  const state={...preset(venue),indoor:true,height:7}, rig=cameras(), {site}=state
  rig.view(state,'tour')
  const initial=rig.camera.position.clone()
  for(let t=0;t<=60;t+=.25) {
    rig.time(t)
    const {x,y,z}=rig.camera.position
    assert.ok(x>0 && z>0 && x<site.width && z<site.depth && y>0 && y<5)
    for(const item of site.items) {
      const area=footprint(site,item)
      assert.ok(x<area.left || x>area.right || z<area.top || z>area.bottom || y>surface(site,item)+item.height)
    }
    if(t===15) assert.ok(initial.distanceTo(rig.camera.position)>1)
  }
  assert.ok(initial.distanceTo(rig.camera.position)<.001)
})
test('馆内重点光源低于屋顶，切换到室外后关灯',()=>{
  const scene=new Scene(), lights=lighting(scene)
  lights.set('expo',24,16,expo)
  const active=()=>scene.children.filter(n=>n.isSpotLight && n.visible && n.intensity>0)
  assert.equal(active().length,3)
  assert.ok(active().every(n=>n.position.y<10.5 && n.target.position.z===9))
  lights.set('expo',24,16)
  assert.equal(active().length,0)
  lights.dispose()
})
