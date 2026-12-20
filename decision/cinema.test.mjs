import test from 'node:test'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import * as THREE from '../workbench/vendor/three.module.min.js'
import {installCinema,finish,contact,detail} from '../workbench/cinema.mjs'

test('电影、流畅、测距往返只改变渲染预算，不改变相机或物件',()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1.5,.02,80)
 const item=new THREE.Mesh(new THREE.BoxGeometry(2,1,3),finish('steel',0x886644))
 item.position.set(1,.5,-2);item.rotation.y=Math.PI/2
 scene.add(item)
 const trim=detail(new THREE.Mesh(new THREE.BoxGeometry(.2,.2,.1)))
 scene.add(trim)
 camera.position.set(1,1.55,3);camera.lookAt(item.position)
 const bounds=()=>new THREE.Box3().setFromObject(item).getSize(new THREE.Vector3()).toArray().map(x=>+x.toFixed(5))
 const renderer={shadowMap:{},setPixelRatio(value){this.ratio=value}}
 const cinema=installCinema(renderer,scene,camera)
 assert.ok(scene.environment.isDataTexture)
 assert.equal(scene.environment.mapping,THREE.EquirectangularReflectionMapping)
 assert.ok(scene.children.some(node=>node.isDirectionalLight&&node.castShadow))
 const before=camera.quaternion.clone(),ratio=renderer.ratio,env=scene.environment
 assert.equal(cinema.frameDue(14),false)
 assert.equal(cinema.frameDue(15),true)
 assert.equal(cinema.frameDue(1000/60),true)
 assert.equal(renderer.shadowMap.enabled,true)
 assert.equal(camera.layers.test(trim.layers),true)
 cinema.setQuality('smooth')
 assert.equal(cinema.frameDue(20),false)
 assert.equal(cinema.frameDue(1000/30),true)
 assert.ok(renderer.ratio<ratio)
 assert.equal(camera.layers.test(trim.layers),false)
 assert.equal(renderer.shadowMap.enabled,false)
 assert.deepEqual(bounds(),[3,1,2])
 cinema.neutral(true);cinema.setQuality('cinema')
 assert.equal(scene.environmentIntensity,0)
 assert.equal(renderer.toneMapping,THREE.NoToneMapping)
 cinema.neutral(false)
 assert.equal(renderer.ratio,ratio)
 assert.equal(scene.environment,env)
 assert.ok(scene.environmentIntensity>0)
 assert.equal(camera.layers.test(trim.layers),true)
 assert.equal(renderer.shadowMap.enabled,true)
 assert.equal(camera.fov,42);assert.deepEqual(camera.position.toArray(),[1,1.55,3])
 assert.ok(camera.quaternion.equals(before));assert.deepEqual(bounds(),[3,1,2])
 assert.throws(()=>cinema.setQuality('bogus'),RangeError)
 cinema.dispose();assert.equal(scene.environment,null)
})

test('访客衣料、特写配饰与脚底阴影跟随同一姿态，流畅档不减访客数',async()=>{
 const hook=registerHooks({resolve(name,context,next){return name==='three'?{url:new URL('../workbench/vendor/three.module.min.js',import.meta.url).href,shortCircuit:true}:next(name,context)}})
 try{
  const {makeVisitors}=await import('./RD/visitors.mjs')
  const scene=new THREE.Scene(),draw=makeVisitors(scene),camera=new THREE.PerspectiveCamera()
  const cinema=installCinema({setPixelRatio(){},shadowMap:{}},scene,camera)
  const entry={trip:{id:3,stature:1.735},pose:{walk:0,at:[24,16],dx:1,dy:0,seconds:0}}
  assert.equal(draw([entry],3,false,false),1)
  const actor=scene.children.find(o=>o.isGroup)
  const meshes=[];actor.traverse(o=>{if(o.isMesh)meshes.push(o)})
  assert.ok(meshes.some(m=>m.material.bumpMap&&m.geometry.attributes.uv))
  assert.ok(meshes.some(m=>m.userData.shade))
  cinema.setQuality('smooth')
  assert.equal(draw([entry],3,false,false),1)
  assert.ok(meshes.some(m=>!camera.layers.test(m.layers)))
  assert.deepEqual(actor.position.toArray(),[0,.013,0])
  assert.equal(draw([entry],3,true,false),0)
 }finally{hook.deregister()}
})

test('金属、釉、木、石和布各用离线纹理，接触阴影不响应拾取',()=>{
 const surfaces=['steel','glaze','wood','stone','fabric'].map(type=>finish(type,0xffffff))
 assert.equal(new Set(surfaces.map(m=>m.bumpMap)).size,5)
 for(const m of surfaces){
  assert.ok(m.bumpMap.isDataTexture);assert.ok(m.roughnessMap.isDataTexture)
  assert.ok(new Set(m.bumpMap.image.data).size>10)
 }
 assert.ok(surfaces[0].metalness>.6);assert.ok(surfaces[1].clearcoat>.5)
 const scene=new THREE.Scene(),shadow=contact(scene,0,0,0,1,1)
 scene.updateMatrixWorld()
 assert.equal(shadow.material.depthWrite,false)
 assert.equal(new THREE.Raycaster(new THREE.Vector3(0,1,0),new THREE.Vector3(0,-1,0)).intersectObject(scene).length,0)
})
