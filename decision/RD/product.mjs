import * as THREE from 'three'
import {installCinema,finish} from '../../workbench/cinema.mjs'
import {buildStation,box} from './displays.mjs'
import {catalog,deskHeight,radians} from './specs.mjs'
export {buildMonitor,buildStation} from './displays.mjs'
export {catalog,deskHeight,tableSize} from './specs.mjs'
export function studio(canvas,width=1600,height=900){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
 renderer.setSize(width,height,false)
 const scene=new THREE.Scene()
 const perspective=new THREE.PerspectiveCamera(32,width/height,.01,45)
 const half=.34,span=half*width/height
 const orthographic=new THREE.OrthographicCamera(-span,span,half,-half,.01,45)
 let camera=perspective
 const key=new THREE.DirectionalLight(0xffeedb,2.35)
 key.position.set(-1.7,3.2,1.8)
 key.castShadow=true
 Object.assign(key.shadow.camera,{left:-1.35,right:1.35,bottom:-1.35,top:1.35,near:.1,far:8})
 key.shadow.mapSize.set(2048,2048)
 key.shadow.bias=-.00012
 key.shadow.normalBias=.001
 const rim=new THREE.DirectionalLight(0xe0edff,2.1)
 rim.position.set(.18,1.1,-1.6)
 const fill=new THREE.DirectionalLight(0xfff8ed,1.1)
 fill.position.set(3,.45,0)
 scene.add(key,rim,fill,new THREE.HemisphereLight(0xe7f3ff,0xdfd7ca,1.6))
 scene.background=new THREE.Color('#e6e9e7')
 const cinema=installCinema(renderer,scene,perspective,()=>renderer.render(scene,camera))
 canvas.parentElement?.querySelector('nav')?.append(cinema.control)
 const floor=box(scene,finish('stone','#ced4cf'),0,-.03,0,20,.06,20)
 const stations=catalog.map((_,index)=>buildStation(index))
 stations.forEach(station=>scene.add(station.root))
 function draw(index=0,yaw=0,orbit=21,range=1.24,elevation=10,ortho=false,lit=false,desk=false){
  camera=ortho?orthographic:perspective
  cinema.neutral(ortho)
  camera.zoom=ortho?1.24/range:1
  camera.updateProjectionMatrix()
  stations.forEach((station,item)=>station.root.visible=index===item)
  stations[index].swivel(yaw)
  stations[index].monitor.setHalo(lit)
  stations[index].table.visible=desk
  floor.visible=desk
  const target=desk?.75:deskHeight+catalog[index].high/2
  const scale=ortho?2:range
  const distance=scale*Math.cos(radians(elevation))
  camera.position.set(Math.sin(radians(orbit))*distance,target+scale*Math.sin(radians(elevation)),Math.cos(radians(orbit))*distance)
  camera.lookAt(0,target,0)
  renderer.render(scene,camera)
 }
 draw()
 return {renderer,scene,get camera(){return camera},stations,draw,cinema}
}
