import * as THREE from 'three'
import {finish,contact,detail} from '../../workbench/cinema.mjs'
import {RoundedBoxGeometry} from '../../workbench/vendor/addons/geometries/RoundedBoxGeometry.js'
import {catalog,deskHeight,tableSize,radians,validAngle,screenOffset,activeWidth} from './specs.mjs'

const geometry=new Map(),materials=new Map(),pictures=new Map()
export function material(color,roughness=.62,metalness=0){
 const key=[color,roughness,metalness].join('/')
 if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,roughness,metalness}))
 return materials.get(key)
}
export function part(parent,shape,finish,x=0,y=0,z=0){
 const mesh=new THREE.Mesh(shape,typeof finish==='string'?material(finish):finish)
 mesh.position.set(x,y,z)
 mesh.castShadow=mesh.receiveShadow=true
 parent.add(mesh)
 return mesh
}
export function box(parent,finish,x,y,z,w,h,d,radius=0){
 const key=radius?[w,h,d,radius].join('/'):'square'
 if(!geometry.has(key))geometry.set(key,radius?new RoundedBoxGeometry(w,h,d,3,radius):new THREE.BoxGeometry())
 const mesh=part(parent,geometry.get(key),finish,x,y,z)
 if(!radius)mesh.scale.set(w,h,d)
 return mesh
}
export function group(parent,x=0,y=0,z=0){
 const root=new THREE.Group()
 root.position.set(x,y,z)
 if(parent)parent.add(root)
 return root
}
export function canvasMat(key,width,height,draw){
 if(pictures.has(key))return pictures.get(key)
 const surface=document.createElement('canvas')
 surface.width=width
 surface.height=height
 draw(surface.getContext('2d'),width,height)
 const map=new THREE.CanvasTexture(surface)
 map.colorSpace=THREE.SRGBColorSpace
 map.anisotropy=8
 const result=new THREE.MeshBasicMaterial({map})
 pictures.set(key,result)
 return result
}
function face(parent,finish,x,y,z,width,height){
 const mesh=part(parent,new THREE.PlaneGeometry(width,height),finish,x,y,z)
 mesh.castShadow=mesh.receiveShadow=false
 return mesh
}
const frame=material('#292e35',.38,.25),silver=material('#85888d',.35,.66),steel=material('#555960',.38,.48)
const foot=material('#17191d')
function displayArt(index){
 const spec=catalog[index]
 const pixels=index===1?2560:3840
 return canvasMat(spec.name,pixels,pixels/spec.ratio,ctx=>{
  const width=1920,height=width/spec.ratio
  ctx.scale(pixels/width,pixels/width)
  const palettes=[['#111c2b','#1c2c3e','#69dfc3','#fca667'],['#292340','#373055','#c9a6ff','#ff9472'],['#0d2929','#153939','#91e1bb','#eac967']]
  const [base,panel,accent,warm]=palettes[index]
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  function text(x,y,value,size=24,color='#e7f2f3',font='Menlo,monospace'){
   ctx.font=`${size}px ${font}`
   ctx.fillStyle=color
   ctx.fillText(value,x,y)
  }
  rect(0,0,width,height,base)
  rect(0,0,width,64,panel)
  rect(0,64,298,height-64,panel)
  for(let button=0;button<3;button++){
   ctx.fillStyle=['#f67570','#f1b85a','#68d39f'][button]
   ctx.beginPath();ctx.arc(36+button*29,32,8,0,Math.PI*2);ctx.fill()
  }
  text(790,42,'ReSpace    /    studio',25,'#cadcdd')
  text(24,125,'EXPLORER',22,accent)
  const files=['⌄  respace','   ⌄  src','      scene.ts','      routes.ts','      display.ts','      ui.ts','   ⌄  assets','      RD.series','   package.json']
  files.forEach((name,row)=>{
   if(row===index+2)rect(0,159+row*48,297,44,'#49607a')
   text(19,190+row*48,name,22,row===index+2?'#fbffff':'#b6c6d7')
  })
  rect(298,64,230,61,'#354457')
  text(322,105,files[index+2].trim(),24,accent)
  const code=[
   'import { Scene, Camera } from \"studio\"','','const project = new Scene({','  name: \"ReSpace\",','  width: 12, depth: 8','})','','function displayAt(point, yaw) {','  const rig = project.add(\"monitor\")','  rig.setPosition(point)','  rig.rotateScreen(yaw)','  return rig','}','','const camera = new Camera()','camera.lookAt(project.center)','project.use(camera)','','for (const visit of audience) {','  const path = route(visit)','  project.follow(path)','}','','await project.render()'
  ]
  const lineHeight=index===0?40:34
  code.forEach((line,row)=>{
   const y=180+row*lineHeight
   text(323,y,String(row+1).padStart(2,' '),21,'#72889b')
   let offset=391
   for(const word of line.split(/(\s+|[(){}.,=]|"[^"]+")/g)){
    const color=word.startsWith('"')?warm:/^(const|from|import|function|return|for|of|new|await)$/.test(word)?'#e99ddb':/^(Scene|Camera|project|rig|visit|displayAt)$/.test(word)?accent:'#dae9f1'
    text(offset,y,word,25,color)
    offset+=ctx.measureText(word).width
   }
  })
  rect(1065,64,855,height-64,panel)
  text(1120,130,'PREVIEW    /    LOCAL',21,accent)
  const gradient=ctx.createLinearGradient(1120,200,1800,height)
  gradient.addColorStop(0,index===1?'#a8544f':'#00675e')
  gradient.addColorStop(1,base)
  ctx.fillStyle=gradient
  ctx.fillRect(1115,173,755,height-292)
  ctx.save()
  ctx.beginPath();ctx.rect(1115,173,755,height-292);ctx.clip()
  for(let step=0;step<30;step++){
   ctx.beginPath()
   ctx.ellipse(1660,820,138+step*10,220+step*16,.86,0,Math.PI*2)
   ctx.strokeStyle=step%3===0?accent:'#ffffff42'
   ctx.lineWidth=2.5
   ctx.stroke()
  }
  ctx.restore()
  text(1170,270,'易 场   /   RESPACE',29,'#f7efda','system-ui')
  text(1164,405,spec.name,105,'#fbf4dd','system-ui')
  text(1172,479,spec.resolution,34,accent)
  rect(0,height-48,width,48,accent)
  text(24,height-16,'◆  main      ReSpace   /   live preview',22,base)
  text(1530,height-16,'UTF-8    TypeScript',22,base)
 })
}
function stamp(label,background='#24292c',foreground='#eceeea'){
 return canvasMat(label+background,768,116,ctx=>{
  ctx.fillStyle=background;ctx.fillRect(0,0,768,116)
  ctx.font='600 72px system-ui';ctx.fillStyle=foreground;ctx.textAlign='center'
  ctx.fillText(label,384,83)
 })
}
function lettering(parent,span,center,height,depth,curve){
 const rear=!!curve
 const word=group(parent,center,height,depth)
 word.name=rear?'背壳浮标':'下沿字标'
 word.rotation.y=rear?Math.PI:0
 const outlines=[
  ['M0 0H15C23 0 25 7 21 11C27 15 24 24 16 24H0Z','M7 6H14C18 6 18 9 14 9H7Z','M7 14H15C19 14 19 18 15 18H7Z'],
  ['M49 14H33C34 19 40 20 48 16V22C37 27 25 23 25 12C25 -4 51 -5 49 14Z','M33 9H42C41 4 34 4 33 9Z'],
  ['M51 0H58V3C63 -3 74 0 74 9V24H67V11C67 4 61 5 58 10V24H51Z'],
  ['M87 24C71 23 71 0 87 0C101 0 104 16 94 22Q98 24 104 21L103 28Q94 29 87 24Z','M87 6C80 6 80 18 87 18C94 18 94 6 87 6Z']
 ]
 const art=canvasMat('logo'+rear,1040,300,ctx=>{
  ctx.scale(10,10)
  const gradient=ctx.createLinearGradient(0,0,0,29)
  gradient.addColorStop(0,rear?'#edeae5':'#242425')
  gradient.addColorStop(1,rear?'#898787':'#1c1c1c')
  ctx.fillStyle=gradient
  for(const paths of outlines)ctx.fill(new Path2D(paths.join('')),'evenodd')
 })
 art.transparent=true
 art.depthWrite=false
 if(rear){
  const relief=new THREE.MeshStandardMaterial({roughness:.38,metalness:.21})
  relief.map=art.map
  relief.alphaTest=.45
  relief.color.set('#ffffff')
  const shadow=relief.clone()
  shadow.color.set('#49474a')
  for(const finish of [shadow,relief]){
   const panel=new THREE.PlaneGeometry(span,span*30/104,28,14)
   const vertices=panel.attributes.position
   for(let vertex=0;vertex<vertices.count;vertex++){
    const vertical=vertices.getY(vertex)-(finish===shadow?.0008:0)
    vertices.setY(vertex,vertical)
    vertices.setZ(vertex,depth-curve(vertices.getX(vertex),height+vertical)+(finish===shadow?.00025:.00085))
   }
   panel.computeVertexNormals()
   part(word,panel,finish).castShadow=false
  }
 }else face(word,art,0,0,0,span,span*30/104)
}
function grooves(key,color,rings=false){
 const art=canvasMat(key,1024,1024,ctx=>{
  ctx.fillStyle=color
  ctx.fillRect(0,0,1024,1024)
  for(let offset=0;offset<1024;offset+=rings?10:6){
   ctx.strokeStyle='#00000066'
   ctx.lineWidth=2
   ctx.beginPath()
   if(rings)ctx.arc(512,512,offset,0,Math.PI*2)
   else{ctx.moveTo(0,offset);ctx.lineTo(1024,offset)}
   ctx.stroke()
   ctx.strokeStyle='#ffffff52'
   ctx.lineWidth=1.5
   ctx.beginPath()
   if(rings)ctx.arc(512,512,offset+2,0,Math.PI*2)
   else{ctx.moveTo(0,offset+2);ctx.lineTo(1024,offset+2)}
   ctx.stroke()
  }
 })
 return new THREE.MeshStandardMaterial({map:art.map,roughness:.47,metalness:.23})
}
function axial(parent,finish,radius,length,x,y,z){
 const mesh=part(parent,new THREE.CylinderGeometry(radius,radius,length,112),finish,x,y,z)
 mesh.rotation.x=Math.PI/2
 return mesh
}
function controls(head,spec,bottom){
 const compact=!spec.halo
 const chin=compact?.018:.021
 const trim=grooves('chin','#484646')
 trim.map.wrapT=THREE.RepeatWrapping
 trim.map.repeat.y=.103
 box(head,trim,0,bottom+chin/2,.0001,spec.width,chin,.003,.0013)
 lettering(head,compact?.020:.025,compact?-spec.width/2+.016:0,bottom+chin*.5,.00179)
 const width=compact?.061:.1633,high=compact?.011:.02012
 const middle=bottom+(compact?chin*.49:-high*.5)
 const glass=material('#101011',.22,.15)
 box(head,glass,0,middle,compact?.002:-.015,width,high,compact?.001:.034,.00045).name='功能条'
 const icons=canvasMat('icons'+compact,1296,160,ctx=>{
  const light=ctx.createLinearGradient(0,0,1296,120)
  light.addColorStop(0,'#393939')
  light.addColorStop(1,'#050506')
  ctx.fillStyle=light
  ctx.fillRect(0,0,1296,160)
  ctx.textAlign='center'
  ctx.fillStyle='#353535'
  ctx.lineWidth=11
  ctx.strokeStyle='#343434'
  ctx.stroke(new Path2D('M636 57L614 81L631 99L656 70M661 57L684 81L665 99'))
  ctx.font='50px system-ui'
  ctx.fillStyle='#f0f0ef'
  ctx.shadowColor='#f7f6ed'
  ctx.shadowBlur=10
  if(compact)ctx.fillText('▣',1160,94)
  else{
   ctx.lineWidth=4
   ctx.strokeStyle='#f0f0ef'
   ctx.stroke(new Path2D('M862 63H898V91H862ZM866 69L880 82L894 69M880 82V90 M983 72L999 63L1015 72V89L999 98L983 89ZM999 64V84L983 89M999 84L1015 89 M1113 88A15 15 0 1 1 1125 88V96H1113ZM1119 76V89M1127 90L1136 99'))
  }
 })
 face(head,icons,0,middle,compact?.0026:.0021,width-.002,high-.002)
 if(!compact){
  for(const offset of [-.026,0,.026])part(head,new THREE.CylinderGeometry(.004,.004,.002,24),offset===.026?silver:foot,offset,bottom-high-.0005,-.014)
  for(const offset of [.115,.135,.155])box(head,material('#224880'),offset,bottom-.0001,-.023,.013,.001,.005)
 }
}
function casing(head,spec,index){
 const {width,body,halo}=spec
 const low=-body/2
 const shell=grooves('rear', '#858381')
 const back=new THREE.PlaneGeometry(width,body-.0006,128,128)
 const points=back.attributes.position
 const slotY=low+.075
 const depthAt=(horizontal,vertical)=>{
  const edge=Math.abs(2*horizontal/width)
  const curve=Math.sqrt(Math.max(0,1-edge*edge))
  const top=Math.min(1,Math.max(0,(vertical/body-.12)/.38))
  const lower=Math.max(0,-vertical/body-.43)/.07
  const lip=Math.min(1,Math.max(0,(.020-Math.abs(vertical-slotY))/.006))
  const hollow=lip*Math.min(1,Math.max(0,(.2-Math.abs(horizontal))/.03))
  return -.0261-curve*((halo?.044:.037)-.022*top**3-.011*lower**2)+.015*hollow
 }
 for(let point=0;point<points.count;point++){
  const horizontal=points.getX(point),vertical=points.getY(point)
  points.setZ(point,depthAt(horizontal,vertical))
 }
 back.computeVertexNormals()
 shell.side=THREE.DoubleSide
 part(head,back,shell).name='弧形横纹背板'
 const vent=canvasMat('vents',64,1024,ctx=>{
  ctx.fillStyle='#171615';ctx.fillRect(0,0,64,1024)
  ctx.fillStyle='#555351'
  for(let row=0;row<1024;row+=12)ctx.fillRect(0,row,64,4)
 })
 for(const side of [-1,1]){
  box(head,material('#555453'),side*(width/2-.002),0,-.0233,.004,body-.0006,.0058,.0001).name='侧边接缝'
  face(head,vent,side*(width/2+.00004),0,-.018,.005,body-.006).rotation.y=side*Math.PI/2
  const cap=new THREE.PlaneGeometry(width-.0006,.04,128,1)
  const vertices=cap.attributes.position
  const level=side*(body/2-.0003)
  for(let point=0;point<vertices.count;point++){
   vertices.setZ(point,vertices.getY(point)>0?-.024:depthAt(vertices.getX(point),level))
   vertices.setY(point,level)
  }
  cap.computeVertexNormals()
  const end=material('#555352').clone()
  end.side=THREE.DoubleSide
  part(head,cap,end)
 }
 const brandY=body*.41
 lettering(head,index===0?.102:.106,0,brandY,depthAt(0,brandY),depthAt)
 const rear=group(head,0,slotY,0)
 rear.rotation.y=Math.PI
 const ports=halo?[[-.116,.007,.016],[-.098,.007,.016],[-.077,.012,.012],[-.058,.004,.01],[-.041,.004,.01],[.109,.03,.024]]:[[-.106,.016,.006],[-.078,.016,.006],[-.052,.01,.004],[.108,.03,.024]]
 for(const [offset,wide,tall] of ports){
  const lip=depthAt(offset,slotY)*-1
  box(rear,wide>.02?foot:silver,offset,0,lip,wide+.002,tall+.002,.003,.001)
  box(rear,wide===.012?material('#265495'):foot,offset,0,lip+.0017,wide,tall,.001,.00045)
  if(wide>.02)for(const pin of [-1,0,1])box(rear,steel,offset+.007*pin,pin?-.003:.003,lip+.0028,.0016,.005,.002)
 }
 box(rear,foot,width*.465,-.052,-depthAt(width*.465,slotY-.052),.009,.003,.003)
 const discY=body/2-(index===0?.2043:body*.465)
 const disc=group(head,0,discY,0)
 const edge=index===2?.0886:.0871
 if(halo){
  const light=axial(disc,new THREE.MeshBasicMaterial({color:'#fff0d8'}),.115,.021,0,0,-edge+.016)
  light.name='MoonHalo'
  axial(disc,silver,.1152,.0034,0,0,-edge+.0044)
  axial(disc,grooves('radial','#848281',true),.112,.003,0,0,-edge+.0015)
  for(const radius of [.045,.084,.111])part(disc,new THREE.TorusGeometry(radius,.00065,8,128),frame,0,0,-edge)
  const glow=canvasMat('glow',512,512,ctx=>{
   const fade=ctx.createRadialGradient(256,256,138,256,256,256)
   fade.addColorStop(0,'#fff3d9')
   fade.addColorStop(.12,'#ffe2ac90')
   fade.addColorStop(1,'#ffdeb200')
   ctx.fillStyle=fade;ctx.fillRect(0,0,512,512)
  })
  glow.transparent=true
  glow.depthWrite=false
  glow.blending=THREE.AdditiveBlending
  const shine=face(disc,glow,0,0,-edge+.0048,.394,.394)
  shine.rotation.y=Math.PI
  const band=part(disc,new THREE.TorusGeometry(.115,.0033,12,128),light.material,0,0,-edge+.0055)
  const off=material('#aba9a6')
  const on=light.material
  return enabled=>{
   light.material=enabled?on:off
   band.visible=shine.visible=enabled
  }
 }
 axial(disc,shell,.086,.012,0,0,-.059)
 for(const radius of [.041,.086])part(disc,new THREE.TorusGeometry(radius,.0007,8,96),frame,0,0,-.065)
 return ()=>{}
}
export function buildMonitor(index=0,angle=0){
 const spec=catalog[index]
 if(!spec||!validAngle(angle))throw RangeError('型号或水平转角超出范围')
 const root=group(),base=group(root),post=group(base),head=group(root,0,spec.high-spec.body/2,0)
 root.name=spec.name
 base.name='底座'
 post.name='升降支架'
 head.name='屏体'
 const {width,body,depth}=spec
 const baseWidth=spec.halo?.276:.236
 const alloy=finish('steel',spec.halo?'#bcbab8':'#777774')
 const baseZ=.07885-depth/2
 const slab=new RoundedBoxGeometry(baseWidth,.022,depth,6,.010)
 slab.scale(1,.42,1)
 box(base,foot,0,.0015,baseZ,baseWidth-.01,.003,depth-.01,.001)
 part(base,slab,alloy,0,.007,baseZ)
 const pivot=spec.high-(index===0?.2043:body*.465)
 const height=pivot+.012,lean=.131
 post.position.set(0,.01,spec.halo?-.105:-.081)
 post.rotation.x=-lean
 if(spec.halo){
  box(post,alloy,0,height/2,0,.04994,height,.050,.009)
  box(post,frame,0,height/2,.024,.047,height-.002,.004,.0018)
  const ruler=canvasMat('ruler',100,1200,ctx=>{
   ctx.fillStyle='#444343';ctx.fillRect(0,0,100,1200)
   ctx.fillStyle='#aaa8a6';ctx.font='22px monospace'
   for(let tick=0;tick<38;tick++){
    ctx.fillRect(0,1180-tick*31,tick%5?28:45,2)
    ctx.fillText(String(tick),49,1187-tick*31)
   }
  })
  face(post,ruler,-.017,.07,.0261,.009,.113)
  const strap=group(post,0,.058,-.034)
  const leather=material('#724e39',.86)
  const loop=part(strap,new THREE.CylinderGeometry(.017,.017,.022,48,1,true),leather)
  loop.scale.x=1.12
  leather.side=THREE.DoubleSide
  box(strap,leather,.008,0,-.016,.021,.022,.004,.0015)
  for(const high of [0,.021])axial(strap,steel,.005,.005,0,high,high?.008:-.019)
 }else part(post,new THREE.CylinderGeometry(.024,.024,height,64),alloy,0,height/2,0)
 axial(base,foot,.012,.066,0,pivot,spec.halo?-.113:-.092)
 box(head,material('#373737'),0,0,-.0128,width,body,.026,.0028)
 box(head,foot,0,0,-.0007,width-.004,body-.004,.002,.0009)
 const active=activeWidth[index]
 face(head,displayArt(index),0,body/2-.00711-active/spec.ratio/2,.00044,active,active/spec.ratio).name='显示面'
 const glass=new THREE.MeshPhysicalMaterial({color:0x10151b,transparent:true,opacity:.18,roughness:.19,clearcoat:1,clearcoatRoughness:.11,depthWrite:false})
 detail(face(head,glass,0,body/2-.00711-active/spec.ratio/2,.00052,active,active/spec.ratio))
 controls(head,spec,-body/2)
 const setHalo=casing(head,spec,index)
 setHalo(false)
 const swivel=value=>{
  if(!validAngle(value))throw RangeError('水平转角仅支持 −15° 至 +15°')
  head.rotation.y=radians(value)
  const [shift,retreat]=screenOffset(index,value)
  head.position.x=shift
  head.position.z=retreat
  root.userData.angle=value
 }
 swivel(angle)
 return {root,base,post,head,swivel,spec,setHalo}
}
export function buildStation(index=0,angle=0){
 const root=group(),table=group(root)
 const {name}=catalog[index]
 root.name=name+' 展位'
 table.name='固定展桌'
 const [width,depth]=tableSize
 const edge=finish('steel','#c9a67d')
 const wood=finish('wood','#b68c63')
 const dark=material('#163b38',.43,.29)
 const ivory=finish('stone','#ded9cd')
 contact(table,0,0,0,width-.13,depth-.105)
 box(table,dark,0,.033,0,width-.13,.066,depth-.105,.025)
 box(table,ivory,0,.435,0,width-.06,.775,depth-.06,.029)
 box(table,dark,0,.448,depth/2-.027,width-.12,.7,.018,.009)
 for(let bar=0;bar<24;bar++)box(table,wood,-.566+bar*.016,.45,depth/2-.015,.01,.68,.015,.004)
 box(table,edge,0,.83,0,width-.038,.021,depth-.034,.008)
 box(table,ivory,0,deskHeight-.021,0,width,.042,depth,.014)
 detail(box(table,new THREE.MeshBasicMaterial({color:0xffe6c6}),0,.822,depth/2-.016,width-.078,.005,.004))
 face(table,stamp(name,'#143c38'),.185,.446,depth/2-.016,.663,.10)
 const monitor=buildMonitor(index,angle)
 root.add(monitor.root)
 monitor.root.position.y=deskHeight
 box(table,frame,0,deskHeight+.009,.226,.36,.018,.128,.006)
 const keys=new THREE.InstancedMesh(new RoundedBoxGeometry(.016,.006,.016,1,.002),steel,90)
 const translation=new THREE.Matrix4()
 for(let key=0;key<90;key++)keys.setMatrixAt(key,translation.makeTranslation((key%18-8.5)*.019,deskHeight+.021,.187+Math.floor(key/18)*.019))
 table.add(keys)
 box(table,frame,.251,deskHeight+.016,.225,.059,.032,.102,.015)
 box(table,dark,-.476,deskHeight+.042,.208,.203,.084,.019,.005)
 face(table,stamp(name,'#153b38'),-.476,deskHeight+.046,.218,.186,.028)
 return {root,table,monitor,swivel:monitor.swivel}
}
