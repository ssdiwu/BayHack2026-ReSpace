import * as THREE from 'three'
import {installCinema,finish,detail} from './cinema.mjs'
import {OrbitControls} from './vendor/addons/controls/OrbitControls.js'
import {GLTFLoader} from './vendor/addons/loaders/GLTFLoader.js'
import {RoundedBoxGeometry} from './vendor/addons/geometries/RoundedBoxGeometry.js'
import {eye,aim} from './geometry.js'
import {lens,target} from './data.js'
import {lounge,sofa,texture,walnut,contact} from './atelier.js'

const canvas=document.querySelector('canvas')
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
const alloy=finish('steel','#6e7775'),tile=finish('stone','#837a70')
const oak=finish('wood','#dcb589'),rug=finish('fabric','#e8d8b8')
const dayPane=new THREE.MeshPhysicalMaterial({color:0xb8dbef,roughness:.16,clearcoat:.76,emissive:0xd9f4ff,emissiveIntensity:1.04})
let pair=null
const portrait=()=>canvas.clientWidth<canvas.clientHeight*.96
export const aspect=()=>canvas.clientWidth/Math.max(canvas.clientHeight,1)*(pair?(portrait()?2:.5):1)
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(lens.fov,aspect(),lens.near,lens.far)
const controls=new OrbitControls(camera,canvas)
controls.maxPolarAngle=1.51
controls.maxDistance=32
const vector=(...values)=>new THREE.Vector3(...values)
function render() {
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(!pair) {
    renderer.setViewport(0,0,width,height)
    renderer.render(scene,camera)
    return
  }
  const stacked=portrait()
  const paneWidth=stacked?width:width/2,paneHeight=stacked?height/2:height
  renderer.setScissorTest(true)
  for(const [index,seat] of pair.places.entries()) {
    const rect=[stacked?0:index*paneWidth,stacked?(1-index)*paneHeight:0,paneWidth,paneHeight]
    renderer.setViewport(...rect)
    renderer.setScissor(...rect)
    const model=models.get(seat.id)
    if(model)model.visible=false
    aim(camera,{x:seat.x,y:eye(pair.height),z:seat.z})
    renderer.render(scene,camera)
    if(model)model.visible=true
  }
  renderer.setScissorTest(false)
}
controls.addEventListener('change',render)
new ResizeObserver(()=>{
  camera.aspect=aspect()
  camera.updateProjectionMatrix()
  renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
  render()
}).observe(canvas)
const models=new Map(), cache=new Map()
function officeChair() {
  const model=new THREE.Group()
  const frame='#263c39',fabric=finish('fabric','#428567')
  for(const side of [-1,1]){
    detail(box(model,side*.233,.46,.033,.005,.006,.382,alloy,.002))
    detail(box(model,side*.202,.825,-.205,.005,.53,.005,'#8ab399',.002)).rotation.x=-.11
    detail(box(model,side*.29,.637,0,.025,.02,.28,alloy,.009))
  }
  box(model,0,.46,0,.55,.10,.52,fabric,.047)
  box(model,0,.83,-.25,.51,.62,.085,fabric,.04).rotation.x=-.11
  box(model,0,.59,-.28,.08,.38,.055,frame,.02)
  for(const side of [-1,1]) {
    box(model,side*.29,.536,0,.04,.24,.07,frame,.014)
    box(model,side*.29,.67,0,.074,.045,.35,frame,.02)
  }
  drum(model,.04,.34,.27,new THREE.MeshStandardMaterial({color:frame}))
  for(let index=0;index<5;index++) {
    const spoke=new THREE.Group()
    spoke.rotation.y=index*2*Math.PI/5
    box(spoke,0,.106,.16,.055,.05,.35,frame,.02).rotation.x=.11
    box(spoke,0,.044,.318,.07,.088,.09,frame,.032)
    model.add(spoke)
  }
  return model
}
const localChair=new URLSearchParams(location.search).get('chair')==='local'
let chair
if(localChair){
  const source=document.getElementById('chairSource')
  try{
    const model=(await new GLTFLoader().loadAsync('./assets/chair-02-hybrid.glb')).scene
    const extent=new THREE.Box3().setFromObject(model).getSize(vector())
    if(!extent.toArray().every(n=>Number.isFinite(n)&&n>0))throw RangeError('空模型')
    chair=model
    source.textContent='本机实拍模型，人工修正椅身并重建底座'
  }catch{source.textContent='本机模型不可用，已改用程序生成的绿椅'}
}
chair??=officeChair()
const bounds=new THREE.Box3().setFromObject(chair), center=bounds.getCenter(vector())
chair.position.set(-center.x,-bounds.min.y,-center.z)
const unit=new THREE.Group()
unit.add(chair)
const size=bounds.getSize(vector())
const floor=new THREE.Group(), cable=new THREE.Group(), ghosts=new THREE.Group()
const sun=new THREE.DirectionalLight(0xffe9cb,2.05)
sun.position.set(-4,7,3)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9})
sun.shadow.mapSize.set(2048,2048)
sun.shadow.normalBias=.009
sun.shadow.bias=-.00016
const ambient=new THREE.HemisphereLight(0xe0edff,0xbba28a,1.02)
const edge=new THREE.DirectionalLight(0xffd6a4,2.1)
edge.position.set(3,2,-5)
const spotlight=new THREE.SpotLight(0xffead5,6,5,.61,.7)
spotlight.position.set(-.89,3.2,-2.7)
spotlight.target.position.set(0,1.2,target.z)
spotlight.castShadow=true
spotlight.shadow.mapSize.set(1536,1536)
spotlight.shadow.normalBias=.002
spotlight.shadow.bias=-.00005
spotlight.shadow.camera.near=.18
scene.add(sun,ambient,edge,spotlight,spotlight.target,floor,cable,ghosts)
scene.background=new THREE.Color('#e5e9e4')
const cinema=installCinema(renderer,scene,camera,render)
document.querySelector('.bar').append(cinema.control)
function box(parent,x,y,z,width,height,depth,color,radius=0) {
  const key=radius?[width,height,depth,radius].join():'unit-box'
  if (!cache.has(key)) cache.set(key,radius?new RoundedBoxGeometry(width,height,depth,3,radius):new THREE.BoxGeometry())
  if (typeof color==='string' && !cache.has(color)) cache.set(color,new THREE.MeshStandardMaterial({color}))
  const mesh=new THREE.Mesh(cache.get(key),typeof color==='string'?cache.get(color):color)
  if(!radius)mesh.scale.set(width,height,depth)
  mesh.position.set(x,y,z)
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
  return mesh
}
function graphic(sign) {
  const art=document.createElement('canvas')
  art.width=sign?600:1800
  art.height=sign?1075:870
  const ctx=art.getContext('2d')
  ctx.fillStyle=sign?'#dc562c':'#063f38'
  ctx.fillRect(0,0,art.width,art.height)
  ctx.strokeStyle=sign?'#ffba78':'#36776b'
  ctx.lineWidth=3
  for(let step=0;step<18;step++) {
    ctx.beginPath()
    ctx.arc(art.width,art.height,step*27+180,0,2*Math.PI)
    ctx.stroke()
  }
  function text(value,x,y,font,color='#fff1d6') {
    ctx.font=font
    ctx.fillStyle=color
    ctx.fillText(value,x,y)
  }
  if (sign) {
    text('●',52,155,'110px system-ui')
    text('栖屿',42,490,'bold 186px system-ui')
    text('Q I Y U',56,586,'64px system-ui')
    text('新品体验区  ↗',50,982,'bold 54px system-ui')
  } else {
    const backdrop=ctx.createRadialGradient(885,431,10,886,433,1020)
    backdrop.addColorStop(0,'#3e5c53')
    backdrop.addColorStop(.46,'#19312d')
    backdrop.addColorStop(1,'#071715')
    ctx.fillStyle=backdrop
    ctx.fillRect(0,0,1800,870)
    for(let ring=0;ring<28;ring++) {
      ctx.beginPath()
      ctx.strokeStyle=`rgba(222,181,123,${.44-ring*.014})`
      ctx.lineWidth=ring===0?3:1
      ctx.ellipse(931,518,402+ring*11,380+ring*9,-.48,0,Math.PI*2)
      ctx.stroke()
    }
    text('栖 屿     /     Q I Y U',95,122,'500 36px system-ui')
    text('弦 月',92,434,'500 115px "Songti SC",serif')
    text('Crescent',94,511,'italic 65px Georgia')
    text('2026     COLLECTION',1432,112,'22px system-ui')
  }
  const map=new THREE.CanvasTexture(art)
  map.colorSpace=THREE.SRGBColorSpace
  return new THREE.MeshBasicMaterial({map})
}
const screen=graphic(false), brand=graphic(true)
const brass=new THREE.MeshStandardMaterial({color:0xb98a53,roughness:.32,metalness:.42})
const glow=new THREE.MeshBasicMaterial({color:0xffe7bb})
const stoneMap=texture(1024,512,(ctx,width,height)=>{
  ctx.fillStyle='#c3aa8f'
  ctx.fillRect(0,0,width,height)
  for(let index=0;index<75000;index++) {
    const factor=Math.sin(index*17.33)
    ctx.fillStyle=factor>.31?'#fff1d322':'#562c1018'
    ctx.fillRect((index*137.71)%width,Math.abs(Math.sin(index*4.03))*height,1+factor*2,.8)
  }
})
const limestone=new THREE.MeshStandardMaterial({map:stoneMap,bumpMap:stoneMap,bumpScale:.0015,roughness:.63})
function drum(parent,radius,height,level,material) {
  const key=`drum${radius},${height}`
  if(!cache.has(key))cache.set(key,new THREE.CylinderGeometry(radius,radius,height,128))
  const mesh=new THREE.Mesh(cache.get(key),material)
  mesh.position.y=level
  parent.add(mesh)
  return mesh
}
function make(item) {
  const root=new THREE.Group()
  const {type,w,d,h}=item
  const timber='#c69264',dark='#233d39',cream='#eadac2'
  if(type==='product') {
    drum(root,.71,.05,.025,brass)
    drum(root,.68,.87,.485,limestone)
    drum(root,.702,.018,.929,glow)
    drum(root,.73,.052,.964,limestone)
    for(let index=0;index<108;index++) {
      const angle=index*Math.PI/54
      detail(box(root,.677*Math.sin(angle),.485,.677*Math.cos(angle),.021,.867,.019,walnut,.006)).rotation.y=angle
    }
    lounge(root,target.y1,.32)
  } else if(type==='crescent'||type==='armchair') {
    lounge(root,.02)
  } else if(type==='green-chair') {
    const model=unit.clone()
    model.scale.set(.72/size.x,1.14/size.y,.75/size.z)
    if (item.row!=null) model.rotation.y=Math.PI
    root.add(model)
  } else if (type==='lightbox'||type==='screen') {
    box(root,0,h/2,0,w,h,d-.012,alloy,.009)
    box(root,0,h/2,d/2-.003,w-.014,h-.014,.004,type==='screen'?screen:brand)
    for(const side of [-1,1]){
      detail(box(root,side*(w/2-.012),h/2,d/2-.002,.009,h-.02,.004,glow))
      detail(box(root,0,h/2+side*(h/2-.012),d/2-.002,w-.02,.009,.004,glow))
    }
    if(type==='lightbox')detail(box(root,0,h/2,-d/2+.001,w-.02,h-.02,.002,brand)).rotation.y=Math.PI
  } else if (type==='sofa') {
    sofa(root)
  } else if(type==='plant') {
    box(root,0,.25,0,.45,.5,.45,cream,.1)
    box(root,0,.8,0,.045,1,.045,dark)
    for(let index=0;index<9;index++) {
      const leaf=box(root,.17*Math.sin(index*2),.64+index*.105,.17*Math.cos(index*2),.20,.42,.12,index%2?'#38674b':'#63935a',.06)
      leaf.rotation.z=Math.sin(index*2)*.64
    }
  } else if(type==='coffee-table') {
    if(!cache.has('round-top'))cache.set('round-top',new THREE.CylinderGeometry(w/2,w/2,.07,48))
    if(!cache.has(timber))cache.set(timber,finish('wood',timber))
    const top=new THREE.Mesh(cache.get('round-top'),cache.get(timber))
    top.position.y=h-.035
    root.add(top)
    box(root,0,h/2,0,.32,h-.06,.32,dark,.1)
  } else {
    box(root,0,h-.05,0,w,.1,d,timber,.03)
    if(type==='counter') box(root,0,(h-.1)/2,0,w-.08,h-.1,d-.08,'#2e6b60',.035)
    else for(const side of [-1,1]) box(root,side*(w/2-.07),(h-.1)/2,0,.08,h-.1,d-.05,dark)
  }
  root.traverse(part=>{if(part.isMesh&&!part.userData.shade&&part.layers.isEnabled(0)) part.castShadow=part.receiveShadow=true})
  if(type!=='screen')contact(root,0,.013,0,w*1.52,d*1.48,.62)
  root.userData={id:item.id,type}
  return root
}
export function build(venue) {
  floor.clear()
  const {width,depth,height,aisle}=venue
  ambient.intensity=aisle?.78:1.04
  edge.intensity=aisle?1.38:.6
  spotlight.visible=!!aisle
  sun.position.set(...(aisle?[-4,7,3]:[4,6,-3]))
  box(floor,0,-.105,0,width,.21,depth,aisle?tile:oak,.05)
  box(floor,0,height/2,-depth/2-.08,width,height,.16,'#e9e5da')
  box(floor,-width/2-.08,height/2,0,.16,height,depth,'#e4e2d8')
  if(aisle) {
    for(let index=-width/2+1;index<width/2;index++) box(floor,index,.001,0,.008,.002,depth,'#bcbcb1')
    for(let index=-depth/2+1;index<depth/2;index++) box(floor,0,.001,index,width,.002,.008,'#bcbcb1')
    box(floor,0,.005,(aisle.z1+aisle.z2)/2,aisle.x2-aisle.x1,.007,aisle.z2-aisle.z1,'#99bbae')
    for(const side of [-1,1]) for(let index=0;index<7;index++) box(floor,side*(3.35+.14*index),height/2,-depth/2+.06,.07,height,.12,'#b38460')
  } else {
    box(floor,0,.008,0,3.8,.015,2.9,rug,.01)
    const back=-depth/2
    box(floor,1.95,1.8,back+.03,2,1.8,.045,dayPane)
    for(const pos of [.95,1.95,2.95]) box(floor,pos,1.8,back+.07,.06,1.9,.08,'#fff1de')
    for(const y of [.89,2.18,2.71])detail(box(floor,1.95,y,back+.085,2.08,.055,.14,'#fff1de'))
    for(let i=0;i<14;i++)detail(box(floor,1.95,2.68-i*.05,back+.13,2.04,.014,.078,oak)).rotation.x=.38
    for(const x of [1.32,2.58])detail(box(floor,x,2.26,back+.178,.004,.88,.006,brass))
    for(const side of [-1,1])detail(box(floor,0,.017,side*1.37,3.68,.002,.025,walnut))
  }
}
const marker=new THREE.Box3Helper(new THREE.Box3(),0x00886c)
scene.add(marker)
const ghostMaterial=new THREE.MeshBasicMaterial({color:'#ee7840',transparent:true,opacity:.27,depthWrite:false})
export function draw(items,selected,hidden,route,previous=[]) {
  for(const [id,model] of models) if (!items.some(item=>item.id===id && item.type===model.userData.type)) {
    scene.remove(model)
    models.delete(id)
  }
  ghosts.clear()
  marker.visible=false
  for(const item of items) {
    if (!models.has(item.id)) {
      const model=make(item)
      models.set(item.id,model)
      scene.add(model)
    }
    const model=models.get(item.id)
    model.position.set(item.x,0,item.z)
    model.rotation.y=(item.rot||0)*Math.PI/180
    model.visible=item.id!==hidden
    if(item.id===selected) {
      marker.box.setFromObject(model).expandByScalar(.04)
      marker.visible=true
    }
    const old=previous.find(other=>other.id===item.id)
    if(old && (old.x!==item.x || old.z!==item.z)) {
      const ghost=model.clone()
      ghost.position.set(old.x,0,old.z)
      ghost.traverse(part=>{if(part.isMesh) {part.material=ghostMaterial;part.castShadow=false}})
      ghosts.add(ghost)
    }
  }
  cable.clear()
  if (route) {
    const {plug}=route
    box(cable,plug.x,.1,plug.z,.45,.2,.45,'#153e38')
    box(cable,plug.x,.21,plug.z,.25,.025,.25,'#ffc31b')
    route.points.slice(1).forEach((point,index)=>{
      const start=route.points[index]
      box(cable,(point.x+start.x)/2,.038,(point.z+start.z)/2,Math.abs(point.x-start.x)+.05,.05,Math.abs(point.z-start.z)+.05,'#e44f16')
    })
    for(const span of route.crossings) {
      box(cable,span.x,.066,span.z,span.w,.09,span.d,'#292e2c')
      box(cable,span.x,.114,span.z,span.w*.89,.01,span.d*.75,'#ffbc18')
    }
  }
  render()
}
export function view(mode,venue,seat,height,places) {
  pair=mode==='pair'?{places,height}:null
  camera.aspect=aspect()
  controls.enabled=mode==='edit'
  camera.fov=mode==='edit'?43:mode==='product'?39:mode==='walk'||mode==='entry'?52:lens.fov
  camera.updateProjectionMatrix()
  if (mode==='edit') {
    const scale=venue.width/12*Math.max(1,1.25/camera.aspect)
    camera.position.set(7*scale,9*scale,13*scale)
    controls.target.set(0,.8,0)
    controls.update()
  } else if(mode==='product') {
    camera.position.set(-.56,1.82,target.z+1.83)
    camera.lookAt(0,1.36,target.z)
  } else if(mode==='entry') {
    aim(camera,{x:0,y:1.55,z:venue.depth/2})
  } else {
    aim(camera,{x:seat.x,y:eye(height,mode==='sit'),z:seat.z})
  }
  render()
}
export function bind(api) {
  const ray=new THREE.Raycaster(), plane=new THREE.Plane(vector(0,1,0),0)
  function project(event) {
    const bounds=canvas.getBoundingClientRect()
    ray.setFromCamera({x:2*(event.clientX-bounds.left)/bounds.width-1,y:1-2*(event.clientY-bounds.top)/bounds.height},camera)
    return ray.ray.intersectPlane(plane,vector())
  }
  let drag
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||!event.isPrimary||api.busy())return
    const start=project(event)
    let model=ray.intersectObjects([...models.values()].filter(entry=>entry.visible)).find(hit=>!hit.object.userData.shade)?.object
    while(model && model.parent!==scene) model=model.parent
    if(!model && controls.enabled)return
    drag={start,id:model?.userData.id,x:event.clientX,y:event.clientY,pointer:event.pointerId}
    controls.enabled=false
    event.stopImmediatePropagation()
    canvas.setPointerCapture(event.pointerId)
    api.start(drag.id)
  },true)
  canvas.onpointermove=event=>{
    if(!drag||drag.pointer!==event.pointerId||api.busy())return
    const deltaX=event.clientX-drag.x,deltaY=event.clientY-drag.y
    if(!drag.moved && Math.hypot(deltaX,deltaY)<4)return
    drag.moved=true
    if(api.edit()) {
      const pos=project(event)
      if(pos&&drag.start) api.move(pos.x-drag.start.x,pos.z-drag.start.z)
    } else if(api.walk()) {
      camera.rotation.order='YXZ'
      camera.rotation.y-=event.movementX*.005
      camera.rotation.x=THREE.MathUtils.clamp(camera.rotation.x-event.movementY*.005,-1,1)
      render()
    }
  }
  function end(event) {
    if(!drag||drag.pointer!==event.pointerId)return
    const previous=drag
    drag=null
    if(!api.busy()) api.end(previous.id,previous.moved,event.type!=='pointerup')
    controls.enabled=api.edit()&&!api.busy()
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=end
}
export function walk(forward,side,venue) {
  const direction=camera.getWorldDirection(vector())
  direction.y=0
  direction.normalize()
  const next=camera.position.clone().addScaledVector(direction,forward).addScaledVector(vector(-direction.z,0,direction.x),side)
  camera.position.x=THREE.MathUtils.clamp(next.x,-venue.width/2+.25,venue.width/2-.25)
  camera.position.z=THREE.MathUtils.clamp(next.z,-venue.depth/2+.25,venue.depth/2-.25)
  render()
}
export function setEyeHeight(height) {
  camera.position.y=eye(height,false)
  render()
}
