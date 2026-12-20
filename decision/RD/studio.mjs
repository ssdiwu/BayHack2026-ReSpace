import * as THREE from 'three'
import {finish,detail} from '../../workbench/cinema.mjs'
import {createStage} from './walk.mjs'
import {box,part,material,canvasMat,group} from './displays.mjs'
import {installDrive} from './rig.mjs'
import {angleAt,plateHeight} from './rotation.mjs'
import {deskHeight,radians} from './specs.mjs'
import {poseAt} from './engine.mjs'

function pavilion(scene){
 const hall=group(scene)
 const surface=material('#a7a59c',.81)
 box(hall,surface,0,-.29,0,48,.32,46)
 const wood=finish('wood','#986a46')
 const trim=finish('steel','#868884')
 const graphite=material('#19423e',.58,.12)
 const light=new THREE.MeshBasicMaterial({color:'#fff4db'})
 const banner=canvasMat('studio-sign',2048,560,paint=>{
  paint.fillStyle='#153c39';paint.fillRect(0,0,2048,560)
  paint.strokeStyle='#97cfbb';paint.lineWidth=2
  for(let row=0;row<24;row++){
   paint.beginPath();paint.ellipse(1685,460,125+row*15,310+row*13,.88,0,2*Math.PI);paint.stroke()
  }
  paint.fillStyle='#e6efde';paint.font='600 45px system-ui';paint.fillText('PROGRAMMING  SERIES',105,119)
  paint.font='600 196px system-ui';paint.fillText('RD280U',89,365)
  paint.fillStyle='#aedaca';paint.font='46px system-ui';paint.fillText('3 : 2    /    3840 × 2560      +      MoonHalo',105,484)
 })
 for(const side of [-1,1]){
  const rear=group(hall,0,0,side*8.3)
  if(side>0)rear.rotation.y=Math.PI
  box(rear,'#e1d6c3',0,2,0,33,4.3,.27)
  for(const offset of [-9,0,9]){
   box(rear,graphite,offset,1.76,.21,7.1,3.77,.27,.03)
   part(rear,new THREE.PlaneGeometry(6.9,1.9),banner,offset,2,.36)
   for(let step=0;step<10;step++)box(rear,wood,offset+3.75+step*.14,1.89,.16,.075,3.98,.16)
   box(rear,light,offset,3.48,.365,6.88,.026,.03)
   box(rear,light,offset,.17,.365,6.88,.023,.03)
  }
  for(let column=-4;column<=4;column++){
   box(hall,trim,side*10,2.5,column*2.4,.55,5.3,2.31)
   for(const edge of [-1,1])detail(box(hall,graphite,side*9.68,2.5,column*2.4+edge*1.1,.08,5.3,.09))
   box(hall,light,side*9.7,2.5,column*2.4,.035,5.2,.05)
  }
  for(const offset of [-4.8,4.8]){
   box(hall,graphite,offset,3.78,side*3.5,2.4,.22,.18)
   for(const shift of [-.82,0,.82]){
    const housing=part(hall,new THREE.CylinderGeometry(.095,.13,.245,24),graphite,offset+shift,3.59,side*3.5)
    housing.rotation.x=.35*side
    part(housing,new THREE.CylinderGeometry(.115,.115,.015,24),light,0,-.123,0)
   }
  }
 }
 for(let column=-5;column<=5;column++){
  box(hall,'#424746',column*1.7,4.4,0,.13,.21,19)
  box(hall,light,column*1.7,4.28,0,.055,.015,16)
 }
 box(hall,'#494d4a',0,4.65,0,26,.24,22)
 hall.traverse(part=>{part.castShadow=false})
 return hall
}
export function createStudio(canvas){
 const stage=createStage(canvas,1440,960)
 const rig=installDrive(stage)
 const hall=pavilion(stage.scene)
 const ghost=rig.rotor.clone(true)
 const shade=new THREE.MeshBasicMaterial({color:'#fff6d5',opacity:.16,transparent:true,depthWrite:false})
 ghost.traverse(mesh=>{if(mesh.isMesh){mesh.material=shade;mesh.castShadow=false;mesh.receiveShadow=false}})
 stage.stations[0].root.add(ghost)
 const ghostModel=ghost.children[1]
 const setSize=()=>{
  const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight)
  stage.renderer.setSize(width,height,false)
  stage.camera.aspect=width/height
 }
 let lastParallel=null
 function draw(data,state,drive,previous,fade){
  const {stamp,visitor,view,heat,cones,partner}=state
  const trip=data.trips[visitor],elapsed=stamp-trip.arrival
  const pose=poseAt(trip,elapsed)
  const mode=view==='eye'&&!pose?'3d':view
  const [east,south]=data.centers[0]
  if(data.env.parallel!==lastParallel){
   rig.content(data.env.parallel)
   lastParallel=data.env.parallel
  }
  hall.visible=mode!=='3d'
  function frame(camera,stations){
   if(mode==='3d'){
    camera.fov=Math.min(79,Math.max(46,65/camera.aspect))
    return
   }
   if(mode==='eye'){
    if(!partner)camera.fov=Math.min(95,Math.max(48,55/camera.aspect))
    return
   }
   const center=stations[0].root.position
   const close=mode==='product'
   // 近景收窄视角，避免支架与屏体比例被广角拉伸；不随方案角度追拍。
   camera.fov=close?29:38
   const distance=Math.max(1,1.18/camera.aspect)
   const slide=close?.36:1.23
   camera.position.set(center.x+slide*distance,close?1.42:1.78,center.z+(close?1.76:3.18)*distance)
   camera.lookAt(center.x+(close?0:.12),close?1.17:1.025,center.z)
  }
  const filter=entry=>{
   if(mode!=='close')return true
   const horizontal=entry.pose.at[0]/4-east,depth=entry.pose.at[1]/4-south
   return depth<.4||Math.abs(horizontal-.43*depth)>.52
  }
  const arrange=()=>{
   rig.place(data,drive,stamp,cones)
   ghost.visible=!!previous&&fade>0
   if(ghost.visible){
    ghost.rotation.y=radians(angleAt(previous,stamp))
    ghost.children[0].visible=!!previous.direction
    ghostModel.position.y=previous.direction?plateHeight:0
    ghost.position.y=deskHeight
    shade.opacity=.13*fade
   }
  }
  return stage(data,visitor,elapsed,mode,{heat:heat?'traffic':'none',inspect:true,solo:mode==='eye',partner,
   labels:mode==='3d',cones:false,lines:mode==='3d'&&!!pose,filter,arrange,frame})
 }
 setSize()
 const overhead=new THREE.OrthographicCamera(-7,7,5,-5,.1,50)
 function edit(data,tables,scale){
  hall.visible=false
  ghost.visible=false
  rig.content(data.env.parallel)
  lastParallel=data.env.parallel
  const halfW=canvas.clientWidth/(2*scale),halfH=canvas.clientHeight/(2*scale)
  const frame=camera=>{
   Object.assign(camera,{left:-halfW,right:halfW,top:halfH,bottom:-halfH})
   camera.up.set(0,0,-1)
   camera.position.set(0,14,0)
   camera.lookAt(0,0,0)
  }
  const arrange=stations=>{
   rig.place(data,{direction:0,swivel:0,initial:0,period:30},0,false)
   stations.forEach((station,index)=>{
    const table=tables[index]
    station.root.position.set(table.east-6,0,table.south-4)
    station.root.rotation.y=radians(table.turn)
   })
  }
  stage(data,0,0,'3d',{camera:overhead,frame,arrange,heat:'none',cones:false,lines:false,labels:false,filter:()=>false})
 }
 return {draw,setSize,edit,cinema:stage.cinema}
}
