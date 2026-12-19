import * as THREE from 'three'

const environments=new WeakMap()
const slabMaps=new Map()

function environment(renderer,key='hall'){
 if(environments.has(renderer))return environments.get(renderer)
 try{
  const art=document.createElement('canvas')
  art.width=1024;art.height=512
  const ctx=art.getContext('2d')
  const gradient=ctx.createLinearGradient(0,0,0,512)
  gradient.addColorStop(0,key==='ceramic'?'#718188':'#91aeb4')
  gradient.addColorStop(.42,key==='ceramic'?'#bfc8c5':'#d7ded9')
  gradient.addColorStop(.72,key==='ceramic'?'#eee6d6':'#eee8da')
  gradient.addColorStop(1,key==='ceramic'?'#7d8179':'#7d8b82')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,512)
  for(const [x,y,r,color] of [[175,112,170,'rgba(255,247,224,.76)'],[815,145,150,'rgba(255,207,155,.46)'],[520,390,240,'rgba(255,255,255,.24)']]){
   const glow=ctx.createRadialGradient(x,y,0,x,y,r)
   glow.addColorStop(0,color);glow.addColorStop(1,'rgba(255,255,255,0)')
   ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,r*2,r*2)
  }
  const source=new THREE.CanvasTexture(art)
  source.mapping=THREE.EquirectangularReflectionMapping
  source.colorSpace=THREE.SRGBColorSpace
  const pmrem=new THREE.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()
  const result=pmrem.fromEquirectangular(source).texture
  source.dispose();pmrem.dispose()
  environments.set(renderer,result)
  return result
 }catch{return null}
}

export function configureRenderer(renderer,scene,{background='#dce5e1',environmentKey='hall'}={}){
 renderer.outputColorSpace=THREE.SRGBColorSpace
 renderer.toneMapping=THREE.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.06
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=THREE.PCFSoftShadowMap
 scene.background=new THREE.Color(background)
 scene.environment=environment(renderer,environmentKey)
 scene.environmentIntensity=.72
 scene.fog=new THREE.FogExp2(background,.012)
 const cinematicCapable=!!renderer.capabilities?.isWebGL2&&!!scene.environment
 let mode=cinematicCapable?'cinematic':'decision'
 const setMode=next=>{
  mode=next==='cinematic'&&cinematicCapable?'cinematic':'decision'
  renderer.toneMappingExposure=mode==='cinematic'?1.02:.94
  scene.environmentIntensity=mode==='cinematic'?.72:.58
  if(scene.fog)scene.fog.density=mode==='cinematic'?.012:0
  return mode
 }
 return {setMode,mode:()=>mode,cinematicCapable}
}

export function physical(color,{roughness=.58,metalness=0,clearcoat=0.08,clearcoatRoughness=.55}={}){
 return new THREE.MeshPhysicalMaterial({color,roughness,metalness,clearcoat,clearcoatRoughness})
}

export function slabMaterial(key,base,vein){
 if(slabMaps.has(key))return slabMaps.get(key)
 const art=document.createElement('canvas');art.width=768;art.height=768
 const ctx=art.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,768,768)
 for(let pass=0;pass<9;pass++){
  ctx.beginPath();ctx.moveTo(-40,pass*104-100)
  for(let x=-40;x<=808;x+=32)ctx.lineTo(x,pass*104-100+Math.sin(x*.018+pass*1.7)*54+Math.cos(x*.009+pass)*24)
  ctx.strokeStyle=pass%3===0?`${vein}b0`:`${vein}58`;ctx.lineWidth=pass%3===0?7:2.4;ctx.stroke()
 }
 for(let index=0;index<100;index++){
  const x=(index*83)%768,y=(index*191)%768
  ctx.fillStyle=`${vein}22`;ctx.fillRect(x,y,1.5,42+index%17)
 }
 const map=new THREE.CanvasTexture(art)
 map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=8
 const material=physical(base,{roughness:.34,clearcoat:.32,clearcoatRoughness:.28});material.map=map;material.bumpMap=map;material.bumpScale=.002
 slabMaps.set(key,material)
 return material
}
