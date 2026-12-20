import {Group,Mesh,BoxGeometry,CylinderGeometry} from '../../workbench/vendor/three.module.min.js'
import {finish} from '../../workbench/cinema.mjs'

// 仅替换展示网格。几何引擎始终使用用户声明的完整外包络。
const shapes=new Map(),templates=new Map()
function template(kind){
 const root=new Group()
 const brass=finish('steel',0xffc072),black=finish('steel',0x252931)
 function add(shape,material,x,y,z,w,h,d){
  if(!shapes.has(shape))shapes.set(shape,shape==='box'?new BoxGeometry():new CylinderGeometry(shape==='shade'?.32:.5,.5,1,64))
  const mesh=new Mesh(shapes.get(shape),material)
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
  if(shape==='disc')mesh.rotation.x=Math.PI/2
  mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)
 }
 if(kind==='音响'){
  const wood=finish('wood',0x995329),cloth=finish('fabric',0x22302f)
  add('box',wood,0,0,-.04,1,1,.92)
  add('box',cloth,0,0,.43,.93,.95,.02)
  for(const [y,r] of [[-.16,.64],[.29,.29]]){
   add('disc',brass,0,y,.45,r,.02,r*.8)
   add('disc',black,0,y,.47,r*.92,.02,r*.74)
   add('disc',cloth,0,y,.484,r*.75,.008,r*.6)
   add('disc',brass,0,y,.494,r*.34,.012,r*.27)
  }
  add('disc',black,0,.2,-.485,.25,.03,.20)
  add('box',black,0,-.27,-.48,.37,.19,.04)
  for(const x of [-.085,.085])add('disc',brass,x,-.27,-.49,.065,.02,.055)
 }else{
  const silk=finish('fabric',0xffeed2)
  silk.emissive.set(0xffb05c);silk.emissiveIntensity=.85
  add('round',black,0,-.481,0,.9,.038,.9)
  add('round',brass,0,-.458,0,.8,.008,.8)
  add('round',brass,0,-.09,0,.052,.74,.052)
  add('shade',silk,0,.365,0,1,.26,1)
  add('round',brass,0,.495,0,.65,.01,.65)
  add('round',brass,0,.234,0,1,.008,1)
 }
 return root
}
export function fixture(item){
 const kind=item.category?.trim()
 if(kind!=='音响'&&kind!=='照明')return null
 if(!templates.has(kind))templates.set(kind,template(kind))
 const model=templates.get(kind).clone()
 model.scale.set(item.width,item.height,item.depth)
 return model
}
