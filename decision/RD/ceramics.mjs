import * as THREE from 'three'
import {installCinema,finish,contact,detail} from '../../workbench/cinema.mjs'
import {box,group,part,canvasMat} from './displays.mjs'
import {galleryItems,gallerySlots,gallerySizes,galleryFixtures,visibleMap,galleryTrips} from './gallery.mjs'
import {makeVisitors,visibleGuests} from './visitors.mjs'
import {cols,rows,point,poseAt,sides} from './engine.mjs'

const brass=finish('steel','#dfb36c')
const wood=finish('wood','#82553b')
const cream=finish('stone','#efdbba')
function vessel(item){
 const root=group(),glaze=finish(item.type==='burner'?'steel':'glaze',item.color),edge=finish('steel',item.accent)
 const lathe=(finish,profile)=>{
  const spline=new THREE.SplineCurve(profile.map(pair=>new THREE.Vector2(...pair)))
  const shape=new THREE.LatheGeometry(spline.getPoints(profile.length*7),96)
  const surface=finish.clone()
  surface.side=THREE.DoubleSide
  return part(root,shape,surface)
 }
 const trim=(radius,level,thickness=.002)=>part(root,new THREE.TorusGeometry(radius,thickness,10,96),edge,0,level,0).rotation.x=Math.PI/2
 const tube=(points,radius,finish)=>part(root,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(point=>new THREE.Vector3(...point))),48,radius,18),finish)
 if(item.type==='pot'){
  lathe(glaze,[[0,0],[.083,0],[.088,.014],[.129,.048],[.146,.113],[.132,.175],[.092,.206],[.077,.216],[.077,.225],[0,.225]])
  lathe(glaze,[[0,.223],[.083,.224],[.079,.237],[.024,.255],[.015,.262],[.022,.278],[0,.29]])
  trim(.08,.226);trim(.09,.017)
  const arch=side=>[side*.107,.188,0]
  tube([arch(-1),[-.133,.297,0],[-.105,.377,0],[0,.408,0],[.105,.377,0],[.133,.297,0],arch(1)],.009,wood)
  for(const side of [-1,1])part(root,new THREE.SphereGeometry(.019,24,12),edge,side*.11,.19,0)
  tube([[-.07,.394,0],[0,.408,0],[.07,.394,0]],.013,edge)
  const spine=new THREE.CatmullRomCurve3([[.105,.08,0],[.16,.117,0],[.19,.193,0],[.235,.22,0]].map(point=>new THREE.Vector3(...point)))
  const spout=new THREE.TubeGeometry(spine,36,1,32)
  const position=spout.attributes.position
  for(let index=0;index<position.count;index++){
   const along=Math.floor(index/33)/36,center=spine.getPointAt(along)
   const vertex=new THREE.Vector3().fromBufferAttribute(position,index).sub(center).multiplyScalar(.017+.038*(1-along)**2).add(center)
   position.setXYZ(index,vertex.x,vertex.y,vertex.z)
  }
  spout.computeVertexNormals()
  part(root,spout,glaze)
  const tip=spine.getPointAt(1),normal=spine.getTangentAt(1)
  for(const mesh of [part(root,new THREE.TorusGeometry(.017,.002,8,36),edge),part(root,new THREE.CircleGeometry(.016,36),wood)]){
   mesh.position.copy(tip);mesh.lookAt(tip.clone().add(normal))
  }
 }else if(item.type==='cup'){
  lathe(glaze,[[0,0],[.068,0],[.065,.03],[.119,.096],[.141,.22],[.149,.266],[.142,.266],[.13,.215],[.099,.097],[0,.054]])
  trim(.146,.267);trim(.066,.023)
 }else if(item.type==='burner'){
  lathe(glaze,[[0,.038],[.116,.035],[.177,.08],[.184,.143],[.16,.161],[0,.161]])
  lathe(edge,[[0,.159],[.16,.16],[.14,.18],[.031,.209],[.025,.228],[0,.238]])
  for(let index=0;index<3;index++){
   const angle=index*Math.PI*2/3
   part(root,new THREE.SphereGeometry(.032,24,16),brass,.105*Math.sin(angle),.032,.105*Math.cos(angle))
  }
  for(let step=0;step<24;step++){
   const angle=step*Math.PI/12
   part(root,new THREE.SphereGeometry(.008,12,8),wood,.106*Math.sin(angle),.189,.106*Math.cos(angle))
  }
  trim(.18,.084)
 }else{
  lathe(glaze,[[0,0],[.119,0],[.15,.035],[.152,.23],[.142,.259],[.146,.291],[.112,.314],[0,.316]])
  for(const level of [.04,.055,.242,.258])trim(.15,level)
 }
 const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3())
 const origin=bounds.getCenter(new THREE.Vector3())
 root.position.set(-origin.x,-bounds.min.y,-origin.z)
 const model=group()
 model.add(root);model.scale.set(item.width/size.x,item.height/size.y,item.depth/size.z)
 return model
}

function plaque(parent,key,text,width,height){
 const label=canvasMat('tea-'+key,1024,216,paint=>{
  paint.fillStyle='#293e37';paint.fillRect(0,0,1024,216)
  paint.fillStyle='#f6e6c1';paint.font='600 104px serif';paint.textAlign='center'
  paint.fillText(text,512,145,955)
 })
 return part(parent,new THREE.PlaneGeometry(width,height),label)
}
export function galleryStage(canvas){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(40,1,.015,70)
 scene.background=new THREE.Color('#e6e2d7')
 const sun=new THREE.DirectionalLight('#fff2e5',2.15),rim=new THREE.DirectionalLight('#f2fbff',1.5)
 sun.position.set(-4,9,5);rim.position.set(4,4,-5)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8})
 sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.003
 scene.add(sun,rim,new THREE.HemisphereLight('#fffdf3','#bcae9b',1.35))
 const cinema=installCinema(renderer,scene,camera)
 canvas.parentElement.querySelector('.camera')?.append(cinema.control)
 box(scene,finish('stone','#bbb6aa'),0,-.18,0,40,.2,40)
 box(scene,finish('wood','#e0cba9'),0,-.05,0,12,.1,8)
 // 只在场界之外搭设逆光格栅，供眼位与近景取景；俯视时让出所有入口。
 const court=group(scene)
 const silk=new THREE.MeshStandardMaterial({color:0xffefd7,emissive:0xffe2b9,emissiveIntensity:.67})
 for(let side=0;side<4;side++){
  const wing=group(court);wing.rotation.y=side*Math.PI/2
  const span=side%2?7:9,distance=side%2?9:7
  detail(box(wing,silk,0,1.9,-distance,span*2,4,.09))
  for(let i=-span;i<=span;i++){
   detail(box(wing,wood,i,1.9,-distance+.09,.07,4,.12))
   detail(box(wing,wood,i+.13,1.9,-distance+.09,.018,4,.12))
  }
  for(const high of [.28,.43,2.7,3.54])detail(box(wing,wood,0,high,-distance+.17,span*2,.045,.06))
 }
 for(let step=0;step<25;step++)box(scene,'#bca687',step/2-6,.001,0,.006,.002,8)
 for(const [cx,cz,width,depth,height] of galleryFixtures){
  const stand=group(scene,cx/4-6,0,cz/4-4)
  contact(stand,0,.002,0,width/4,depth/4)
  const coreHeight=width===10?height-.024:height
  box(stand,wood,0,coreHeight/2,0,width/4,coreHeight,width===10?.21:depth/4,.009)
  if(width===10){
   const slats=new THREE.InstancedMesh(new THREE.BoxGeometry(.028,height-.08,.03),finish('wood','#a87954'),102)
   const transform=new THREE.Matrix4()
   let slot=0
   for(const side of [-1,1])for(let index=-25;index<=25;index++)slats.setMatrixAt(slot++,transform.makeTranslation(index*.048,height/2,side*.11))
   stand.add(slats)
   box(stand,brass,0,height-.012,0,2.5,.024,.25)
   plaque(stand,'sign','茶 器   /   山 月 集',1.36,.29).position.set(0,.81,.129)
  }
 }
 const wall=box(scene,cream,0,1.3,0,12,2.6,.08)
 const signs=sides.map((side,index)=>{
  const sign=plaque(scene,side,side+'   进  /  出',1.52,.32)
  sign.position.set([0,6.28,0,-6.28][index],.018,[-4.28,0,4.28,0][index])
  sign.rotation.x=-Math.PI/2
  return sign
 })
 const stands=[0,1,2].map(index=>{
  const root=group(scene),body=box(root,cream,0,0,0,1,1,1),base=box(root,wood,0,.04,0,1,.08,1)
  const top=box(root,wood,0,0,0,1,.045,1),inlay=box(root,brass,0,0,0,1,.009,1)
  const mark=plaque(root,'n'+index,`0${index+1}   山 月 集`,.38,.085)
  const floorShadow=contact(root,0,.002,0,1,1),foot=contact(root,0,0,0,1,1)
  return {root,body,base,top,inlay,mark,floorShadow,foot}
 })
 const pieces=galleryItems.map(vessel)
 const layer=document.createElement('canvas')
 layer.width=1200;layer.height=800
 const map=new THREE.CanvasTexture(layer),paint=layer.getContext('2d')
 map.colorSpace=THREE.SRGBColorSpace
 const overlay=part(scene,new THREE.PlaneGeometry(12,8),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}),0,.012,0)
 overlay.rotation.x=-Math.PI/2;overlay.castShadow=false
 const guests=makeVisitors(scene)
 let data,current,layerKey,field,heat
 function prepare(setup){
  current=setup;layerKey=''
  data=galleryTrips(setup)
  field=visibleMap(setup)[setup.primary].map
  heat=new Uint16Array(rows*cols)
  for(const trip of data.trips)for(const node of new Set(trip.path))heat[node]++
  const side=setup.wall
  wall.visible=side!==-1
  if(wall.visible){
   wall.scale.x=side%2?8:12
   wall.rotation.y=side%2?Math.PI/2:0
   wall.position.set([0,6,0,-6][side],1.3,[-4,0,4,0][side])
  }
  signs.forEach((sign,index)=>sign.visible=index!==side)
  pieces.forEach(piece=>piece.removeFromParent())
  setup.exhibits.forEach(({item,size,slot,height,turn},index)=>{
   const {root,body,base,top,inlay,mark}=stands[index],[width,depth]=gallerySizes[size],[east,south]=gallerySlots[slot]
   const {floorShadow,foot}=stands[index],piece=galleryItems[item]
   floorShadow.scale.set(1.5*width,1.5*depth,1)
   foot.position.y=height+.0006;foot.scale.set(piece.width*1.13,piece.depth*1.15,1)
   root.position.set(east-6,0,south-4);root.rotation.y=turn*Math.PI/180
   body.scale.set(width-.04,height-.08,depth-.04);body.position.y=height/2
   top.scale.set(width,.045,depth);top.position.y=height-.0225
   base.scale.set(width-.09,.08,depth-.09)
   inlay.scale.set(width-.025,.009,depth-.025);inlay.position.y=height-.06
   mark.position.set(0,height-.18,depth/2-.018)
   pieces[item].position.y=height;root.add(pieces[item])
  })
 }
 function draw(setup,state){
  if(setup!==current)prepare(setup)
  const {view,stamp,visitor,zone,traffic}=state,trip=data.trips[visitor]
  const display=setup.exhibits[setup.primary],target=stands[setup.primary].root.position
  const pose=poseAt(trip,stamp-trip.arrival)
  const key=[zone,traffic,visitor,view].join('/')
  if(key!==layerKey){
   layerKey=key;paint.clearRect(0,0,1200,800)
   const max=Math.max(1,...heat)
   for(let node=0;node<field.length;node++){
    const [east,south]=point(node)
    if(traffic&&heat[node]){paint.fillStyle=`rgba(201,67,11,${Math.sqrt(heat[node]/max)*.95})`;paint.fillRect(east*25-13,south*25-13,26,26)}
    if(zone&&field[node]){paint.fillStyle='#00897785';paint.fillRect(east*25-12.5,south*25-12.5,25,25)}
   }
   paint.lineWidth=6;paint.strokeStyle='#123c36';paint.beginPath()
   for(const node of trip.path){const [east,south]=point(node);paint.lineTo(east*25,south*25)}
   paint.stroke();map.needsUpdate=true
  }
  const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight)
  const scale=renderer.getPixelRatio()
  if(canvas.width!==Math.floor(width*scale)||canvas.height!==Math.floor(height*scale))renderer.setSize(width,height,false)
  camera.aspect=width/height
  const overview=view==='hall'||view==='eye'&&!pose
  court.visible=!overview
  overlay.visible=overview
  wall.material=overview?transparentWall:cream
  const entries=overview?visibleGuests(data,visitor,stamp-trip.arrival):[]
  const count=guests(entries,visitor+1,false,false)
  if(overview){
   camera.fov=42
   const distance=Math.max(16.4,22.7/camera.aspect)
   camera.position.set(distance*.06,distance*.81,distance*.59);camera.lookAt(0,0,.65)
  }else if(view==='eye'){
   camera.fov=36
   camera.position.set(pose.at[0]/4-6,setup.eyeHeight,pose.at[1]/4-4)
   camera.lookAt(target.x,1.02,target.z)
  }else{
   camera.fov=30
   const radius=Math.max(1.05,1.21/camera.aspect),angle=display.turn*Math.PI/180+.48
   camera.position.set(target.x+Math.sin(angle)*radius,display.height+.46,target.z+Math.cos(angle)*radius)
   camera.lookAt(target.x,display.height+galleryItems[display.item].height*.45,target.z)
  }
  camera.updateProjectionMatrix();renderer.render(scene,camera)
  return {count,pose,trip,endTime:data.endTime}
 }
 const transparentWall=new THREE.MeshStandardMaterial({color:'#88644e',transparent:true,opacity:.42})
 return {draw,cinema,arrive:(setup,visitor)=>{if(current!==setup)prepare(setup);return data.trips[visitor]}}
}
