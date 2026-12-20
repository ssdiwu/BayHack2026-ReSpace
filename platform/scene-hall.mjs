import * as T from '../workbench/vendor/three.module.min.js'
import { itemBy } from '../decision/RD/site.mjs'

export function hallKey({venue,site,indoor,height}) {
  const openings=site.edges.map((e,i)=>e.open?(e.doorWidth??(i%2?site.depth:site.width)):0)
  return JSON.stringify([venue,site.width,site.depth,indoor?[height,openings]:null])
}

export function contactShadow(width,depth) {
  const n=48,data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const r=Math.hypot((x+.5)/24-1,(y+.5)/24-1)
    data[(y*n+x)*4+3]=Math.round(155*Math.max(0,1-r*r)**2)
  }
  const map=new T.DataTexture(data,n,n)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  const mesh=new T.Mesh(new T.PlaneGeometry(width*1.52,depth*1.58),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
  mesh.rotation.x=-Math.PI/2
  mesh.position.y=.008
  mesh.raycast=()=>{}
  return mesh
}

export function filterForeground(actors,camera,site,enabled) {
  const main=itemBy(site,site.main)
  const {x,z}=camera.position, dx=(main?.east??site.width/2)-x,dz=(main?.south??site.depth/2)-z
  const distance=Math.hypot(dx,dz)||1
  for(const actor of actors) {
    const ax=actor.position.x-x,az=actor.position.z-z
    const along=(ax*dx+az*dz)/distance
    const across=Math.abs(ax*dz-az*dx)/distance
    const blocked=Math.hypot(ax,az)<2 || (along>0 && along<distance && across<.45+along/distance*(main?.width??1)*.52)
    actor.visible=(actor.userData.onRoute??true) && !(enabled && blocked)
  }
}
