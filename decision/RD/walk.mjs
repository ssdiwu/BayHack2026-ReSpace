import * as THREE from 'three'
import {installCinema,finish,detail,contact} from '../../workbench/cinema.mjs'
import {stationAt,point,products,fixtures,service,scenarioKey,sides,poseAt} from './engine.mjs'
import {overlay} from './floor.mjs'
import {makeVisitors,visibleGuests} from './visitors.mjs'
import {buildStation,material,box,group,part} from './displays.mjs'
import {panelCenter} from './specs.mjs'

function label(parent,text,x,y,z,width,height,background){
 const art=document.createElement('canvas')
 art.width=768
 art.height=150
 const ctx=art.getContext('2d')
 ctx.fillStyle=background
 ctx.fillRect(0,0,768,150)
 ctx.fillStyle='#fff9ee'
 ctx.font='600 78px system-ui'
 ctx.textAlign='center'
 ctx.textBaseline='middle'
 ctx.fillText(text,384,75,710)
 const map=new THREE.CanvasTexture(art)
 map.colorSpace=THREE.SRGBColorSpace
 const mesh=part(parent,new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}),x,y,z)
 mesh.castShadow=mesh.receiveShadow=false
 mesh.userData.label=true
 return mesh
}
export function createStage(canvas,width=1440,height=960){
 const gl=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
 gl.setSize(width,height,false)
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(49,width/height,.035,100)
 scene.background=new THREE.Color('#dae2dd')
 const light=new THREE.DirectionalLight(0xfff1e1,2.16)
 light.position.set(-6,10,5)
 light.castShadow=true
 Object.assign(light.shadow.camera,{left:-9,right:9,top:9,bottom:-9})
 light.shadow.normalBias=.004
 light.shadow.bias=-.00015
 light.shadow.mapSize.set(2048,2048)
 const edge=new THREE.DirectionalLight(0xd6e8ff,1.25)
 edge.position.set(3,3,-4)
 scene.add(light,edge,new THREE.HemisphereLight(0xfffaf0,0xb7b3a8,1.25))
 const cinema=installCinema(gl,scene,camera)
 const toolbar=canvas.closest('.piView')??canvas.parentElement?.querySelector('.camera')??canvas.closest('.simstage')?.querySelector('.labbar')??canvas.parentElement?.querySelector('nav')
 toolbar?.append(cinema.control)
 const dark=material('#16473f'),walnut=finish('wood','#9d6746')
 const strip=new THREE.MeshBasicMaterial({color:0xffe6c6})
 const floor=finish('stone','#d8cebc')
 box(scene,floor,0,-.11,0,12,.2,8,.04)
 const grid=new THREE.GridHelper(12,12,'#ada89b','#bcb4a8')
 grid.scale.z=2/3
 grid.position.y=.002
 scene.add(grid)
 const layer=document.createElement('canvas')
 layer.width=1344
 layer.height=896
 const floorMap=new THREE.CanvasTexture(layer)
 floorMap.colorSpace=THREE.SRGBColorSpace
 floorMap.anisotropy=8
 const tint=part(scene,new THREE.PlaneGeometry(12,8),new THREE.MeshBasicMaterial({map:floorMap,transparent:true,depthWrite:false}),0,.007,0)
 tint.rotation.x=-Math.PI/2
 tint.castShadow=tint.receiveShadow=false
 let boundary=''
 const shell=group(scene),endLabels=[]
 function build(data){
  const id=scenarioKey(data.env)
  if(boundary===id)return
  boundary=id
  shell.traverse(mesh=>{
   if(!mesh.userData.label)return
   mesh.geometry.dispose()
   mesh.material.map.dispose()
   mesh.material.dispose()
  })
  shell.clear()
  endLabels.length=0
  const {wall}=data.env
  if(wall>=0){
   const back=group(shell)
   back.rotation.y=-wall*Math.PI/2
   const length=wall%2?8:12,offset=wall%2?6:4
   box(back,'#efe6d5',0,1.49,-offset-.08,length,3,.16)
   box(back,dark,0,1.47,-offset+.03,5,2.94,.06)
   for(const level of [.09,2.84])detail(box(back,strip,0,level,-offset+.064,4.94,.019,.008))
   for(let index=0;index<8;index++)for(const sign of [-1,1])
    box(back,walnut,sign*(2.65+index*.16),1.47,-offset+.035,.046,2.94,.07)
   label(back,'BenQ   /   RD SERIES',0,1.87,-offset+.075,4.7,.76,'#123e36')
  }
  for(const [cx,cz,extent,depth] of fixtures(data.env)){
   const high=depth===32?1.65:.83
   box(shell,depth===32?walnut:dark,cx/4-6,high/2,cz/4-4,extent/4,high,depth/4,.015)
   contact(shell,cx/4-6,0,cz/4-4,extent/4,depth/4)
  }
  const [sx,sz]=service(data.env)
  label(shell,'服 务 点',sx/4-6,.02,sz/4-4,1.04,.3,'#164e42').rotation.x=-Math.PI/2
  sides.forEach((side,index)=>{
   if(index===wall)return
   const [cx,cz]=[[0,-4.3],[6.35,0],[0,4.3],[-6.35,0]][index]
   const plate=label(shell,side+'  进 '+data.origins[index]+' / 出 '+data.out[index],cx,.04,cz,2.65,.46,'#164e42')
   plate.renderOrder=2
   plate.material.depthTest=plate.material.depthWrite=false
   plate.material.transparent=true
   endLabels.push(plate)
   for(const cell of data.ports[index]){
    const [x,z]=point(cell)
    box(shell,dark,index%2?(index===1?5.97:-5.97):x/4-6,.013,index%2?z/4-4:(index===0?-3.97:3.97),index%2?.045:.215,.023,index%2?.215:.045)
   }
  })
 }
 const labels=[]
 const stations=products.map((name,index)=>{
  const station=buildStation(index)
  scene.add(station.root)
  const plate=label(station.root,name,0,1.84,0,1.54,.32,['#ad4216','#006752','#345485'][index])
  labels.push(plate)
  return station
 })
 let route=null,old=null,previous=null,lastOverlay=''
 const visitors=makeVisitors(scene)
 const line=new THREE.MeshBasicMaterial({color:'#07534b'})
 function render(data,index,seconds,which='3d',options={}){
  const cam=options.camera||camera
  cinema.neutral(!!cam.isOrthographicCamera)
  const {heat='traffic',cones=true,side=-1,solo=false,lines=true}=options
  build(data)
  const trip=data.trips[index],pose=poseAt(trip,seconds)
  const entries=visibleGuests(data,index,seconds,side)
  const audience=options.filter?entries.filter(options.filter):entries
  const eye=which==='eye'&&!!pose
  const count=visitors(which==='product'?[]:audience,trip?.id,eye,solo)
  const layerKey=[heat,cones,side].join()
  if(previous!==data||lastOverlay!==layerKey){
   overlay(layer.getContext('2d'),data,heat,side,cones)
   floorMap.needsUpdate=true
   lastOverlay=layerKey
  }
  if(old!==trip||data!==previous){
   stations.forEach((station,product)=>{
    const [x,z]=stationAt(data.env,data.layout[product])
    station.root.position.set(x/4-6,0,z/4-4)
    station.root.rotation.y=(data.env.placement?.[data.layout[product]].turn??0)*Math.PI/180
    station.swivel(data.env.angles[product])
   })
   if(route){scene.remove(route);route.geometry.dispose()}
   route=null
   if(trip?.path.length>1){
    const path=new THREE.CurvePath()
    const nodes=trip.path.map(node=>{const [x,z]=point(node);return new THREE.Vector3(x/4-6,.034,z/4-4)})
    nodes.slice(1).forEach((next,offset)=>path.add(new THREE.LineCurve3(nodes[offset],next)))
    route=new THREE.Mesh(new THREE.TubeGeometry(path,trip.path.length*5,.023,6,false),line)
    scene.add(route)
   }
   old=trip
   previous=data
  }
  if(route)route.visible=lines&&!eye
  if(options.arrange)options.arrange(stations)
  if(eye){
   const x=pose.at[0]/4-6,z=pose.at[1]/4-4
   cam.fov=options.inspect?34:65
   cam.position.set(x,1.55,z)
   if(options.partner){
    const targets=[0,options.partner].map(item=>{
     const center=stations[item].root.position
     return new THREE.Vector3(center.x,panelCenter(item),center.z).sub(cam.position).normalize()
    })
    const angle=targets[0].angleTo(targets[1])
    cam.fov=Math.min(115,2*Math.atan(Math.tan(Math.min(1.42,angle/2+.32))/cam.aspect)*180/Math.PI+8)
    cam.lookAt(targets[0].add(targets[1]).add(cam.position))
   }else if(options.inspect)cam.lookAt(stations[0].root.position.x,panelCenter(0),stations[0].root.position.z)
   else if(pose.stop)cam.lookAt(stations[pose.stop.index].root.position.x,panelCenter(pose.stop.index),stations[pose.stop.index].root.position.z)
   else cam.lookAt(x+pose.dx/4,1.55-Math.hypot(pose.dx,pose.dy)*.064,z+pose.dy/4)
  }else if(which==='product'){
   const center=stations[0].root.position
   cam.fov=30
   cam.position.set(center.x+.4,1.46,center.z+1.78)
   cam.lookAt(center.x,1.18,center.z)
  }else if(which==='close'){
   const center=stations[0].root.position
   cam.fov=39
   cam.position.set(center.x+3.1,2.78,center.z+3.65)
   cam.lookAt(center.x+.74,1.04,center.z)
  }else{
   const angle=-Math.max(0,data.env.wall)*Math.PI/2
   const distance=data.env.wall%2===1?13:10
   cam.fov=48
   cam.position.set(Math.sin(angle)*distance,10.4,Math.cos(angle)*distance)
   cam.lookAt(0,.25,0)
  }
  if(options.frame)options.frame(cam,stations)
  for(const plate of [...endLabels,...labels]){
   plate.visible=(!eye&&which!=='close'&&options.labels!==false)
   plate.quaternion.copy(cam.quaternion)
  }
  cam.updateProjectionMatrix()
  gl.render(scene,cam)
  return {count,pose}
 }
 Object.assign(render,{scene,camera,renderer:gl,stations,cinema})
 return render
}
