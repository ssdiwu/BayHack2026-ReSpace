import * as THREE from './vendor/three.module.min.js'

// 原创经纬度灯棚：北向高窗、窗格、暖色条灯与低亮度地面反弹。
// 使用线性半浮点辐亮度；Three 在首次渲染时为标准/物理材质预滤波。
function daylight(){
 const width=512,height=256,data=new Uint16Array(width*height*4)
 const half=THREE.DataUtils.toHalfFloat
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=x/width,v=y/height,sky=Math.max(0,v-.5)
  const window=v>.46&&v<.73&&x>62&&x<186&&x%25>1&&y%34>1
  const strip=v>.68&&v<.91&&x>248&&x<451&&y%17<2
  const softbox=x>356&&x<371&&v>.44&&v<.74
  const cool=(window?4.8:0)+sky*.55
  const warm=(strip?9:0)+(softbox?5:0)
  const bounce=v<.46?.17+.28*(.46-v):.08
  const i=(y*width+x)*4
  data[i]=half(bounce*1.12+cool*.74+warm)
  data[i+1]=half(bounce+cool*.9+warm*.8)
  data[i+2]=half(bounce*.82+cool+warm*.55);data[i+3]=half(1)
 }
 const map=new THREE.DataTexture(data,width,height,THREE.RGBAFormat,THREE.HalfFloatType)
 map.mapping=THREE.EquirectangularReflectionMapping
 map.colorSpace=THREE.LinearSRGBColorSpace
 map.needsUpdate=true
 return map
}

const detailLayer=29
export function detail(mesh){
 mesh.layers.set(detailLayer)
 mesh.castShadow=false
 return mesh
}

export function installCinema(renderer,scene,camera,redraw=()=>renderer.render(scene,camera)){
 const previous=scene.environment,environment=daylight()
 scene.environment=environment
 const added=[]
 if(!scene.children.some(o=>o.isDirectionalLight)){
  const key=new THREE.DirectionalLight(0xffe6c6,2.45)
  key.position.set(-10,16,7)
  Object.assign(key.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.1,far:50})
  key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.009;key.shadow.bias=-.00015
  added.push(key)
 }
 if(!scene.children.some(o=>o.isHemisphereLight))added.push(new THREE.HemisphereLight(0xd5e7ff,0xd1ae8d,.8))
 if(added.length)scene.add(...added)
 const key=scene.children.find(o=>o.isDirectionalLight)
 key.castShadow=true
 key.color.set(0xffe3bf);key.intensity=2.65
 const sky=scene.children.find(o=>o.isHemisphereLight)
 sky.color.set(0xd2e6ff);sky.intensity=.78
 renderer.shadowMap.type=THREE.PCFShadowMap
 const control=globalThis.document?.createElement('select')
 let quality='cinema',flat=false
 if(control){
  control.setAttribute('aria-label','三维画质')
  control.className='cinema-quality'
  control.append(new Option('电影','cinema'),new Option('流畅','smooth'))
  control.onchange=()=>{setQuality(control.value);redraw()}
 }
 function apply(){
  const full=quality==='cinema'&&!flat
  camera.layers[full?'enable':'disable'](detailLayer)
  renderer.shadowMap.enabled=full
  renderer.toneMapping=flat?THREE.NoToneMapping:THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure=.98
  scene.environmentIntensity=flat?0:.62
  key.color.set(flat?0xffffff:0xffe3bf)
  sky.color.set(flat?0xffffff:0xd2e6ff)
  if(control)control.disabled=flat
 }
 function setQuality(next){
  if(!['cinema','smooth'].includes(next))throw RangeError('不支持的三维画质')
  quality=next
  if(control)control.value=quality
  const ratio=Math.min(1.6,globalThis.devicePixelRatio||1)
  renderer.setPixelRatio(quality==='cinema'?ratio:Math.min(.85,ratio*.75))
  apply()
 }
 setQuality(quality)
 const frameDue=elapsed=>elapsed>=(quality==='cinema'?15:32)
 return {control,setQuality,frameDue,neutral(value){if(flat!==value){flat=value;apply()}},dispose(){
  control?.remove();scene.environment=previous;environment.dispose()
  for(const light of added){light.removeFromParent();light.dispose()}
 }}
}

const textures=new Map()
const recipes={
 // 粗糙度、金属度、浮雕深度（米）
 wood:[.55,0,.0016],stone:[.68,0,.0012],fabric:[.98,0,.001],steel:[.37,.82,.00016],glaze:[.25,0,.00013]
}
function texture(kind){
 if(textures.has(kind))return textures.get(kind)
 const n=512,pixels=new Uint8Array(n*n*4),tau=Math.PI*2
 let seed=90317
 const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
 for(let y=0;y<n;y++){
  const brush=noise()
  for(let x=0;x<n;x++){
   const u=x/n*tau,v=y/n*tau,g=noise(),i=(y*n+x)*4
   let grain
   if(kind==='wood'){
    const vein=v*22+Math.sin(2*u+Math.sin(3*v))*1.4+Math.sin(v*5+u)*2
    grain=.25*Math.sin(vein)+.12*Math.sin(vein*4)+.18*Math.sin(v*89+Math.sin(u*3))+g*.26
   }else if(kind==='steel')grain=brush+.14*Math.sin(u*4+v*60)+g*.15
   else if(kind==='fabric')grain=.38*Math.cos(64*u)*Math.cos(64*v)+.19*Math.sin(128*v)+g*.3
   else if(kind==='stone')grain=g*.59+.16*Math.sin(7*u+Math.sin(6*v))+.14*Math.cos(v*9+u*5)
   else grain=g*.32+.11*Math.cos(v*42+Math.sin(4*u))+.18*Math.sin(5*u+Math.sin(v*6))
   const value=kind==='glaze'&&g>.489?117:213+grain*48
   pixels[i]=pixels[i+1]=pixels[i+2]=value;pixels[i+3]=255
  }
 }
 const map=new THREE.DataTexture(pixels,n,n)
 map.wrapS=map.wrapT=THREE.RepeatWrapping
 map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
 textures.set(kind,map)
 return map
}
export function finish(kind,color){
 const [roughness,metalness,bumpScale]=recipes[kind],map=texture(kind)
 const options={color,map,bumpMap:map,bumpScale,roughnessMap:map,metalness,roughness}
 return kind==='glaze'?new THREE.MeshPhysicalMaterial({...options,clearcoat:.87,clearcoatRoughness:.14}):new THREE.MeshStandardMaterial(options)
}

let penumbra
const plane=new THREE.PlaneGeometry(1,1)
export function contact(parent,x,y,z,width,depth){
 if(!penumbra){
  const data=new Uint8Array(128*128*4)
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   const d=((x-63.5)/64)**4+((y-63.5)/64)**4
   data[(y*128+x)*4+3]=Math.round(155*Math.exp(-d*6))
  }
  const map=new THREE.DataTexture(data,128,128)
  map.magFilter=map.minFilter=THREE.LinearFilter;map.needsUpdate=true
  penumbra=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false})
 }
 const mesh=new THREE.Mesh(plane,penumbra)
 mesh.rotation.x=-Math.PI/2;mesh.scale.set(width*1.65,depth*1.65,1)
 mesh.position.set(x,y+.001,z);mesh.raycast=()=>{};mesh.userData.shade=true
 parent.add(mesh)
 return mesh
}
