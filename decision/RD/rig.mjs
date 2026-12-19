import * as THREE from 'three'
import {group,part,material} from './displays.mjs'
import {deskHeight,radians,reachRadius,halfAngle} from './specs.mjs'
import {angleAt,plateHeight,baseShift,zones} from './rotation.mjs'

export function installDrive(stage){
 const main=stage.stations[0]
 const rotor=group(main.root,0,deskHeight,0)
 const platter=part(rotor,new THREE.CylinderGeometry(.20,.204,plateHeight,96),material('#4e5755',.31,.42),0,plateHeight/2,0)
 platter.name='独立转盘'
 rotor.add(main.monitor.root)
 main.monitor.root.position.set(0,0,baseShift)
 main.monitor.setHalo(true)
 const originalArt=stage.stations.map(station=>station.monitor.head.getObjectByName('显示面').material)
 const sharedArt=[1,32/27].map(ratio=>{
  const image=document.createElement('canvas')
  image.width=1920*ratio
  image.height=1280
  const paint=image.getContext('2d')
  paint.fillStyle='#0a1016'
  paint.fillRect(0,0,image.width,image.height)
  paint.translate((image.width-1920)/2,0)
  paint.drawImage(originalArt[0].map.image,0,0,1920,1280)
  paint.fillStyle='#124d4a'
  paint.fillRect(1115,173,755,340)
  paint.fillStyle='#fff9e8'
  paint.font='bold 92px system-ui'
  paint.fillText('ReSpace',1160,351)
  paint.font='36px monospace'
  paint.fillText('LIVE PREVIEW   /   01',1160,444)
  const map=new THREE.CanvasTexture(image)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=8
  return new THREE.MeshBasicMaterial({map})
 })
 for(const station of stage.stations){
  for(const mesh of station.table.children)if(mesh.position.y>=deskHeight||mesh.isInstancedMesh)mesh.visible=false
 }
 const markers=['#008568','#f5962e','#43709a','#43709a'].map(color=>{
  const sector=part(stage.scene,new THREE.CircleGeometry(reachRadius,96,radians(-halfAngle),radians(2*halfAngle)),
   new THREE.MeshBasicMaterial({color,transparent:true,opacity:.32,depthWrite:false,side:THREE.DoubleSide}))
  sector.castShadow=sector.receiveShadow=false
  sector.rotation.order='YXZ'
  sector.rotation.x=-Math.PI/2
  return sector
 })
 function content(parallel){
  stage.stations.forEach((station,index)=>{
   station.monitor.head.getObjectByName('显示面').material=parallel?sharedArt[index?1:0]:originalArt[index]
  })
 }
 function place(data,drive,stamp,show){
  const targets=zones(data,drive,stamp)
  main.swivel(drive.swivel)
  rotor.rotation.y=radians(angleAt(drive,stamp))
  platter.visible=!!drive.direction
  main.monitor.root.position.y=drive.direction?plateHeight:0
  markers.forEach((sector,index)=>{
   const [east,,south,horizontal,vertical]=targets[index]
   sector.position.set(east-6,.012,south-4)
   sector.rotation.y=Math.atan2(-vertical,horizontal)
   sector.visible=show
  })
 }
 return {rotor,place,content}
}
