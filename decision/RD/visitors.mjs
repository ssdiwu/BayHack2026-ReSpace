import * as THREE from 'three'
import {group,box,part,material} from './displays.mjs'
import {poseAt} from './engine.mjs'
import {deskHeight} from './specs.mjs'

const sphere=new THREE.SphereGeometry(1,16,12)
const vector=(...values)=>new THREE.Vector3(...values)
const palettes=[
 ['#a2492b','#30383c','#33201b','#cb875c'],
 ['#274f70','#ceb58f','#34271e','#c78d68'],
 ['#e7d6bd','#303d57','#281c19','#e9b58f'],
 ['#2d695d','#354045','#332929','#ae7857'],
 ['#865379','#332e45','#583723','#edb996'],
 ['#d79739','#263f48','#201917','#955a3f'],
 ['#6e8498','#e8ddca','#72665a','#d2956e'],
 ['#42404b','#85533c','#211c17','#e2a87b']
]
import {finish as surface,contact,detail} from '../../workbench/cinema.mjs'
const wardrobe=palettes.map(([jacket,pants])=>[surface('fabric',jacket),surface('fabric',pants)])
const cloths=new Map()
function fabric(parent,finish,profile,style){
 if(!cloths.has(style)){
  const vertices=[],faces=[],uv=[]
  for(const [row,[height,width,depth,offset=0]] of profile.entries()){
   for(let step=0;step<=20;step++){
    const angle=step*Math.PI/10
    const crease=1+.026*Math.sin(7*angle+height*4)+.012*Math.sin(4*angle-height*9)
    vertices.push(Math.cos(angle)*width*crease,height,Math.sin(angle)*depth*crease+offset)
    uv.push(step/20,row/(profile.length-1))
    if(row===0||step===20)continue
    const first=(row-1)*21+step,second=first+1
    faces.push(first,second,first+21,second,second+21,first+21)
   }
  }
  const shape=new THREE.BufferGeometry()
  shape.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  shape.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  shape.setIndex(faces)
  shape.computeVertexNormals()
  cloths.set(style,shape)
 }
 const mesh=part(parent,cloths.get(style),finish)
 mesh.material.side=THREE.DoubleSide
 return mesh
}
function oval(parent,finish,x,y,z,rx,ry,rz){
 const mesh=part(parent,sphere,finish,x,y,z)
 mesh.scale.set(rx,ry,rz)
 return mesh
}
function limb(parent,finish,upper,lower,length,key){
 const mesh=fabric(parent,finish,[[0,upper*.87,upper*.87],[-length*.15,upper,upper],[-length*.8,lower*1.04,lower*1.04],[-length,lower,lower]],key)
 return (from,to)=>{
  mesh.position.copy(from)
  const direction=to.clone().sub(from)
  mesh.scale.y=direction.length()/length
  mesh.quaternion.setFromUnitVectors(vector(0,-1,0),direction.normalize())
 }
}
function actor(style){
 const [jacket,,hair,skin]=palettes[style]
 const root=group(),hips=group(root),body=group(hips),head=group(body,0,.626,.019)
 const long=style%3===1,coat=style%2===0
 const width=[1.03,.92,.94,1.07,.91,1.08,1,.97][style]
 const [shirt,trousers]=wardrobe[style]
 contact(root,0,.001,0,.43,.45)
 const shoes=style%2?'#ede9db':'#2d2928'
 const build=group(body)
 build.scale.x=width
 fabric(build,shirt,[[.55,.072,.078],[.516,.161,.097],[.49,.201,.11],[.43,.203,.126],[.34,.178,.127],[.18,.15,.105],[.08,.162,.112],[-.035,.171,.126],[-.046,.15,.106]],'jacket')
 oval(build,trousers,0,.008,0,.157,.102,.112)
 oval(build,skin,0,.555,.006,.065,.083,.063)
 oval(build,coat?'#e9e5da':jacket,0,.528,0,.086,.035,.09)
 if(coat){
  box(build,'#eadfca',0,.37,.124,.069,.212,.012,.006)
  for(const height of [.09,.16,.23])detail(oval(build,material('#aa8452',.27,.54),0,height,.119,.006,.006,.004))
  detail(box(build,shirt,.104,.365,.108,.073,.064,.012,.005)).rotation.y=.38
  for(const side of [-1,1])box(build,shirt,side*.042,.391,.126,.043,.23,.014,.006).rotation.z=side*-.24
 }else{
  for(const side of [-1,1])box(build,'#4f4439',side*.049,.407,.134,.008,.235,.009).rotation.z=side*.37
  box(build,'#f6f0de',0,.29,.139,.068,.089,.008,.004)
  box(build,'#227766',0,.312,.144,.06,.014,.003)
 }
 if(style%4===1||style%4===3){
  box(build,'#283337',0,.245,-.154,.296,.396,.125,.052)
  box(build,'#45535a',0,.194,-.213,.237,.171,.036,.017)
  detail(box(build,'#9b7955',0,.249,-.232,.196,.007,.005))
  detail(box(build,'#c7ab7b',-.067,.237,-.237,.009,.025,.005)).rotation.z=-.42
  for(const side of [-1,1])box(build,'#293438',side*.132,.425,0,.034,.202,.235,.014).rotation.x=.4
 }
 oval(head,skin,0,.051,.013,.094,.127,.098)
 oval(head,skin,0,.017,.03,.081,.086,.084)
 oval(head,skin,0,.036,.119,.015,.02,.017)
 oval(head,hair,0,.112,-.004,.103,.086,.112)
 oval(head,hair,0,.066,-.041,.101,.093,.074)
 oval(head,hair,-.045,.121,.068,.063,.04,.05).rotation.z=.36
 if(long){
  oval(head,hair,0,-.003,-.073,.104,.161,.06)
  oval(head,hair,.083,.022,.004,.026,.14,.056)
 }else if(style%4===2)oval(head,hair,0,.149,-.103,.061,.061,.057)
 for(const side of [-1,1]){
  oval(head,skin,.094*side,.035,0,.015,.025,.015)
  oval(head,'#30251f',.038*side,.056,.107,.006,.005,.004)
  detail(oval(head,hair,.039*side,.073,.106,.021,.003,.003)).rotation.z=-side*.11
  if(style%3===0){
   box(head,material('#303637',.15,.42),.041*side,.057,.11,.07,.028,.006,.003)
   detail(box(head,'#393634',.085*side,.064,.061,.005,.006,.112)).rotation.y=-side*.16
  }
 }
 if(style%3===0)box(head,'#303637',0,.062,.113,.022,.005,.005)
 box(head,'#925545',0,.004,.111,.029,.003,.002)
 const parts=[-1,1].map(side=>{
  const thigh=limb(root,trousers,.086,.061,.42,'trouser')
  const shin=limb(root,trousers,.064,.047,.41,'shin')
  const arm=limb(body,shirt,.064,.049,.295,'sleeve')
  const forearm=limb(body,coat?shirt:skin,.047,.034,.25,'forearm')
  const shoulder=oval(body,shirt,side*.181*width,.457,0,.063,.068,.07)
  const elbow=oval(body,shirt,0,0,0,.05,.05,.05)
  const hand=oval(body,skin,0,0,0,.036,.065,.038)
  const knee=oval(root,trousers,0,0,0,.062,.065,.065)
  const boot=group(root)
  box(boot,shoes,0,.049,.044,.102,.079,.219,.032)
  box(boot,'#bfb7a7',0,.014,.044,.105,.026,.225,.012)
  detail(box(boot,shirt,0,.088,.082,.056,.005,.031,.002))
  return (phase,stopped,using,seconds,pose)=>{
   const cycle=(phase+(side===1?.5:0))%1
   const stride=.64,half=cycle<.5
   const progress=half?cycle*2:cycle*2-1
   const extent=stopped?.042*side:stride*(half?.5-progress:progress-.5)/2
   const lift=half||stopped?0:.087*Math.sin(progress*Math.PI)
   const ankle=vector(side*.087,.08+lift,extent)
   const socket=vector(side*.083,hips.position.y,0)
   const bend=Math.sqrt(Math.max(.0001,.424**2-socket.distanceToSquared(ankle)/4))
   knee.position.lerpVectors(socket,ankle,.5).addScaledVector(vector(0,extent,socket.y-ankle.y).normalize(),bend)
   thigh(socket,knee.position)
   shin(knee.position,ankle)
   boot.position.set(ankle.x,lift,extent)
   boot.rotation.x=lift*1.7
   const swing=stopped?.012*Math.sin(seconds*1.9+side):-extent*.86
   elbow.position.set(side*(using?.191:.211)*width,using?.23:.186,using?.143:swing)
   if(using){
    const angle=pose.stop.base
    hand.position.set(root.position.x+pose.dx+side*.104*Math.cos(angle)+.243*Math.sin(angle),
     deskHeight+.071+.006*Math.sin(seconds*8+side),root.position.z+pose.dy+.243*Math.cos(angle)-side*.104*Math.sin(angle))
    body.worldToLocal(hand.position)
    elbow.position.lerpVectors(shoulder.position,hand.position,.5)
    elbow.position.y-=.09
   }else hand.position.set(side*.214*width,-.039+Math.abs(swing)*.24,swing*1.64+.076)
   hand.rotation.x=using?-1.3:-.18
   arm(shoulder.position,elbow.position)
   forearm(elbow.position,hand.position)
  }
 })
 function position(trip,pose){
  const phase=pose.walk/1.28%1
  const stopped=!!pose.stop,using=pose.action==='体验'
  const scale=trip.stature/1.735
  root.scale.setScalar(scale)
  root.position.set(pose.at[0]/4-6,.013,pose.at[1]/4-4)
  root.rotation.y=Math.atan2(pose.dx,pose.dy)
  hips.position.y=.903+(stopped?.002*Math.sin(pose.seconds*1.9):.017*Math.cos(phase*4*Math.PI))
  body.rotation.x=using?.18:stopped?.046:.064
  body.rotation.y=stopped?0:.067*Math.sin(phase*Math.PI*2)
  head.rotation.x=stopped?.225+.02*Math.sin(pose.progress*2):.04
  head.rotation.y=pose.look&&!stopped?Math.atan2(Math.sin(Math.atan2(pose.look.dx,pose.look.dz)-root.rotation.y),Math.cos(Math.atan2(pose.look.dx,pose.look.dz)-root.rotation.y))*.33:.08*Math.sin(pose.seconds*1.5)
  parts.forEach(move=>move(phase,stopped,using,pose.seconds,pose))
 }
 return {root,position}
}
export function visibleGuests(data,index,seconds,side=-1){
 const current=data.trips[index]
 if(!current)return []
 const stamp=current.arrival+seconds
 const visible=[]
 for(const trip of data.trips){
  if(trip.arrival>stamp+.00001)break
  if(side>=0&&trip.from!==side)continue
  const pose=poseAt(trip,trip===current?seconds:stamp-trip.arrival)
  if(pose)visible.push({trip,pose})
 }
 const sample=[]
 visible.sort((left,right)=>Number(right.trip===current)-Number(left.trip===current))
 for(const entry of visible){
  const [east,south]=entry.pose.at
  if(sample.every(other=>Math.hypot(other.pose.at[0]-east,other.pose.at[1]-south)>=2.1))sample.push(entry)
 }
 return sample
}
export function makeVisitors(scene){
 const pool=palettes.map(()=>[])
 const ring=part(scene,new THREE.TorusGeometry(.34,.024,8,48),new THREE.MeshBasicMaterial({color:0xff7028}))
 ring.rotation.x=Math.PI/2
 ring.castShadow=false
 return (entries,selected,eye,solo)=>{
  const used=pool.map(()=>0)
  ring.visible=false
  let count=0
  for(const {trip,pose} of entries){
   const current=selected===trip.id
   if(current&&eye||!current&&solo)continue
   const style=trip.id%palettes.length,number=used[style]++
   if(!pool[style][number]){
    const person=actor(style)
    pool[style].push(person)
    scene.add(person.root)
   }
   const person=pool[style][number]
   person.root.visible=true
   person.position(trip,pose)
   if(current){
    ring.visible=true
    ring.position.copy(person.root.position)
    ring.position.y=.052
   }
   count++
  }
  pool.forEach((row,index)=>row.forEach((person,item)=>person.root.visible=item<used[index]))
  return count
 }
}
