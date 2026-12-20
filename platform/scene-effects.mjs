import * as T from '../workbench/vendor/three.module.min.js'
import { aim, itemBy, isProduct } from '../decision/RD/site.mjs'
import { density } from './scene-math.mjs'

// Linear radiance, not a backdrop. Three prefilters it for roughness-dependent reflections.
function studio() {
  const w=512, h=256, data=new Float32Array(w*h*4)
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const sky = Math.max(0, (y-129)/127)
    const panel = y>133 && y<157 && x%64<38 && x%8<7
    const strip = y>162 && y<223 && y%17<3 && x%128<99
    const warm = x>288 && x<370 && y>147 && y<181
    const base = .075 + sky*.6 + (panel ? 1.5 : 0) + (strip ? 7 : 0)
    const i=(y*w+x)*4
    data[i]=base*.89+(warm?3:0); data[i+1]=base+(warm?2.1:0); data[i+2]=base*1.18+(warm?1.1:0); data[i+3]=1
  }
  const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  map.mapping=T.EquirectangularReflectionMapping
  map.needsUpdate=true
  return map
}

export function lighting(scene) {
  const sun=new T.DirectionalLight(0xffe2bd,2.15)
  const rim=new T.DirectionalLight(0x97caff,1.1)
  const ambient=new T.HemisphereLight(0xdeefff,0xffd2ab,.75)
  rim.position.set(-.6,.55,-1)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.00014
  sun.shadow.normalBias=.018
  scene.add(sun,sun.target,rim,ambient)
  scene.environment=studio()
  scene.background=new T.Color(0xb3c9d6)
  scene.fog=new T.Fog(scene.background,28,105)
  const spots=[0xfff0d7,0xd4eaff,0xaccdff].map(color=>{
    const light=new T.SpotLight(color,0,0,.54,.72,2)
    scene.add(light,light.target)
    return light
  })
  return {
    set(venue,w,d,state) {
      const inside=!!state?.indoor
      const subject=inside && itemBy(state.site,state.site.main)
      const x=subject?.east??w/2,z=subject?.south??d/2,h=(state?.height??10.5)*.81
      const radiusScale=Math.min(h,w/2,d/2)
      spots.forEach((lamp,i)=>{
        lamp.visible=inside
        const offset=[[.44,.32],[-.46,.06],[.24,-.56]][i]
        lamp.position.set(T.MathUtils.clamp(x+offset[0]*radiusScale,.2,w-.2),h,T.MathUtils.clamp(z+offset[1]*radiusScale,.2,d-.2))
        lamp.target.position.set(x,0,z)
        lamp.intensity=inside?[1.85,1.05,1.45][i]*h*h:0
      })
      const warm=venue==='tea'||venue==='store', dark=venue==='stage'||venue==='tech'
      scene.environmentIntensity=dark?.48:.58
      sun.color.set(warm?0xffd59f:dark?0xb4dfff:0xffe2bd)
      sun.intensity=dark?1.05:2.9
      rim.color.set(dark?0xa18aff:0xa6d4ff)
      rim.intensity=dark?1.4:.94
      ambient.intensity=dark?.34:.46
      const radius=Math.hypot(w,d)/2+3
      sun.target.position.set(w/2,0,d/2)
      sun.position.set(w/2+48,30,d/2+17)
      if(inside) {
        sun.position.set(w/2+18,51,d/2+14)
        sun.color.set(warm?0xffdbac:0xe9f3ff)
        sun.intensity=dark?.68:1.04
        rim.intensity=.63
        ambient.intensity=dark?.24:.4
        scene.environmentIntensity=dark?.38:.5
      }
      Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.5,far:130})
      sun.shadow.camera.updateProjectionMatrix()
    },
    dispose() { sun.shadow.dispose(); scene.environment.dispose() }
  }
}

export function release(root) {
  const resources=new Set()
  root.traverse(node=>{
    if(node.isInstancedMesh) resources.add(node)
    if(node.geometry) resources.add(node.geometry)
    for(const material of [node.material].flat()) if(material) {
      resources.add(material)
      for(const value of Object.values(material)) if(value?.isTexture) resources.add(value)
    }
  })
  root.removeFromParent()
  for(const resource of resources) resource.dispose()
}

function heat(site,grid,routes) {
  const {cols,rows,positions}=grid, values=density(positions.length,routes)
  const peak=Math.max(1,...values), data=new Uint8Array(values.length*4)
  values.forEach((n,i)=>{
    if(!n) return
    const t=Math.sqrt(n/peak), row=rows-1-Math.floor(i/cols)
    data.set([255,Math.round(218-170*t),45,Math.round(49+177*t)],(row*cols+i%cols)*4)
  })
  const map=new T.DataTexture(data,cols,rows)
  map.colorSpace=T.SRGBColorSpace
  map.needsUpdate=true
  const floor=new T.Mesh(new T.PlaneGeometry(site.width,site.depth),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
  floor.rotation.x=-Math.PI/2
  floor.position.set(site.width/2,.019,site.depth/2)
  return floor
}

function lines(points,color,opacity) {
  const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3))
  return new T.LineSegments(geometry,new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false}))
}

export function analysisLayer({site,result,index=0,layer,selected}) {
  const group=new T.Group(), row=result?.rows[index]
  if(!row || !layer || layer==='solid') return group
  const grid=result.grid, points=[]
  if(layer==='heat') group.add(heat(site,grid,row.routes))
  if(layer==='paths') {
    for(const route of row.routes) {
      for(let i=1;i<route.length;i++) {
        const [x,z]=grid.positions[route[i-1]], [u,v]=grid.positions[route[i]]
        points.push(x,.029,z,u,.029,v)
      }
    }
    if(points.length) group.add(lines(points,0xffaf42,.13))
  }
  if(layer==='sight') {
    const chosen=itemBy(site,selected)
    const item=chosen && isProduct(chosen)?chosen:itemBy(site,site.main)
    if(!item) return group
    const {point}=aim(site,item)
    for(const cell of new Set(row.metrics.counts[item.id]?.hits)) {
      if(cell<0) continue
      const [x,z]=grid.positions[cell]
      points.push(x,site.eye,z,...point)
    }
    if(points.length) group.add(lines(points,0x52ffda,.47))
  }
  return group
}

export function visitors({site,result,index=0,quality}) {
  const row=result?.rows[index]
  if(!row) return []
  const grid=result.grid.positions, routes=row.routes.filter(path=>path.length>1)
  const count=Math.min(routes.length,Math.ceil(site.width*site.depth/13),quality==='smooth'?12:30)
  return Array.from({length:count},(_,i)=>{
    const route=routes[Math.floor((i+.5)*routes.length/count)]
    let length=0
    for(let j=1;j<route.length;j++) {
      const [x,z]=grid[route[j-1]], [u,v]=grid[route[j]]
      length+=Math.hypot(u-x,v-z)
    }
    return {route,length,grid}
  })
}
