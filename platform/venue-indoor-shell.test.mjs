import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Raycaster, Vector3 } from '../workbench/vendor/three.module.min.js'
import { interior } from './venue-interior.mjs'

const site = {width:24,depth:16,edges:[{open:true,doorWidth:4},{open:true},{open:false},{open:true,doorWidth:2}]}
function room(theme='expo',plan=site,height) {
  const hall=interior(theme,plan,height)
  assert.ok(hall.isGroup)
  hall.updateMatrixWorld(true)
  const camera = new PerspectiveCamera()
  function cut(mode,x,y,z) {
    camera.position.set(x,y,z)
    hall.userData.cut(camera,mode)
  }
  function distance(origin,direction) {
    const ray=new Raycaster(new Vector3(...origin),new Vector3(...direction).normalize())
    const meshes=[]
    hall.traverseVisible(node=>{if(node.isMesh) meshes.push(node)})
    return ray.intersectObjects(meshes,false)[0]?.distance ?? Infinity
  }
  return {cut,distance,hall}
}

test('开放边按米取中心门洞、未设宽度整边贯通，封闭边无门，门后有室内回廊',()=>{
  const {distance}=room()
  const n=x=>distance([x,1.6,.2],[0,0,-1])
  for(const x of [10.01,12,13.99]) assert.ok(n(x)>3 && n(x)<12)
  for(const x of [.1,9.99,14.01,23.9]) assert.ok(n(x)<.6)
  for(const z of [.05,8,15.95]) assert.ok(distance([23.8,1.6,z],[1,0,0])>3)
  assert.ok(distance([.2,1.6,6.99],[-1,0,0])<.6)
  assert.ok(distance([.2,1.6,7.01],[-1,0,0])>3)
  for(const x of [.1,12,23.9]) assert.ok(distance([x,1.6,15.8],[0,0,1])<.6)
})

test('俯视剖开近侧与顶棚，反方向切换并回到室内，全周恢复',()=>{
  const {cut,distance}=room()
  const north=()=>distance([1,1.6,.2],[0,0,-1])
  const south=()=>distance([12,1.6,15.8],[0,0,1])
  const up=()=>distance([12,1.6,8],[0,1,0])
  cut('overview',34,24,31)
  assert.equal(up(),Infinity); assert.equal(south(),Infinity); assert.ok(north()<.6)
  cut('overview',-10,23,-6)
  assert.equal(north(),Infinity); assert.ok(south()<.6)
  for (const mode of ['eye','tour','inside']) {
    cut(mode,12,1.6,8)
    assert.ok(up()<10); assert.ok(south()<.6); assert.ok(north()<.6)
  }
  cut('plan',12,25,8)
  assert.equal(up(),Infinity)
})

test('平面剖视保留独立门槛，居中宽四米，不标记南侧封闭边',()=>{
  const {cut,hall}=room()
  cut('plan',12,25,8)
  const marks=hall.getObjectByName('thresholds')
  assert.ok(marks?.visible)
  assert.equal(marks.children.length,3)
  const door=marks.children[0]
  assert.equal(door.position.x,12)
  assert.equal(door.geometry.parameters.width,4)
  assert.ok(door.position.z<0)
  cut('inside',12,2,14)
  assert.equal(marks.visible,false)
})

test('六种室内主题在最小与常规场地均有完整外墙、顶和地，场内眼高净空，控制网格批数',()=>{
  const counts=new Set()
  for (const theme of ['expo','tech','tea','store','mall','stage']) {
    for (const [width,depth] of [[2,2],[24,16]]) {
      const {hall,distance}=room(theme,{width,depth,edges:Array.from({length:4},()=>({open:true}))},11)
      let parts=0,meshes=0
      hall.traverse(node=>{if(node.isMesh){parts+=node.count??1;meshes++}})
      if(width===24) counts.add(parts)
      assert.ok(meshes<90)
      const eye=[width/2,1.6,depth/2]
      assert.ok(Math.abs(distance(eye,[0,-1,0])-1.6)<.0001)
      for(let i=0;i<16;i++) {
        const a=i*Math.PI/8,x=Math.sin(a),z=Math.cos(a)
        const hit=distance(eye,[x,0,z])
        assert.ok(hit>Math.min(width/2/Math.abs(x),depth/2/Math.abs(z)) && hit<40)
      }
      for(const x of [-3,width/2,width+3]) for(const z of [-3,depth/2,depth+3]) {
        const hit=distance([x,1.6,z],[0,1,0])
        assert.ok(hit>0 && hit<9.5)
      }
    }
  }
  assert.equal(counts.size,6)
})
