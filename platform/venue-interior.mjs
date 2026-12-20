import * as T from '../workbench/vendor/three.module.min.js'
import { kit } from './venue-kit.mjs'
import { floor, finishes, ceiling } from './venue-indoor-light.mjs'
import { graphics, frontage, galleries } from './venue-indoor-gallery.mjs'

// Each removable facade owns its instance batches. Moving the camera only
// toggles visibility; it does not allocate geometry or rebuild the textures.
function section(parent,name,draw) {
  const layer=new T.Group(), builder=kit(layer)
  layer.name=name
  draw(builder.frame(),layer)
  builder.finish()
  for(const mesh of layer.children) mesh.castShadow=false
  parent.add(layer)
  return layer
}

function concourse({part},w,d,theme) {
  const x=w/2,z=d/2
  part(x,-.115,z,w+20.4,.21,d+20.4,0x353c47)
  for(const dir of [-1,1]) {
    const east=x+dir*(x+1.94), north=z+dir*(z+1.94)
    part(x,-.008,north,w+7.64,.006,3.8,theme.ink)
    part(east,-.008,z,3.8,.006,d+.08,theme.ink)
    for(const delta of [.09,3.74]) {
      part(x,-.003,z+dir*(z+delta),w+2*delta,.004,.047,theme.light,'luminous')
      part(x+dir*(x+delta),-.003,z,.047,.004,d+2*delta,theme.light,'luminous')
    }
    for(let i=0;i<w;i+=1.2) part(i,-.003,north,.018,.002,3.52,theme.panel)
    for(let i=0;i<d;i+=1.2) part(east,-.003,i,3.52,.002,.018,theme.panel)
  }
}

export function interior(venue,site,height=10.5) {
  const {width:w,depth:d,edges}=site
  const style=Object.hasOwn(finishes,venue)?venue:'expo'
  const theme=finishes[style], graphic=graphics(theme)
  const hall=new T.Group()
  hall.name=`indoor:${style}`
  hall.add(floor(style,w,d,height-1.93))
  section(hall,'concourse',frame=>concourse(frame,w,d,theme))
  const roof=section(hall,'ceiling',frame=>ceiling(frame,w,d,height,theme,style))
  const marks=new T.Group()
  marks.name='thresholds'
  marks.visible=false
  hall.add(marks)
  const sides=[[0,0,w],[w,0,d],[w,d,w],[0,d,d]].map(([x,z,l],i)=>{
    if(edges[i].open) {
      const marker=new T.Mesh(new T.BoxGeometry(edges[i].doorWidth??l,.014,.24),new T.MeshBasicMaterial({color:0x48d6b0,toneMapped:false}))
      marker.rotation.y=-i*Math.PI/2
      marker.position.set(l/2,.014,-.15).applyQuaternion(marker.quaternion).add(new T.Vector3(x,0,z))
      marks.add(marker)
    }
    const side=section(hall,['north','east','south','west'][i],(frame,layer)=>{
      frontage(frame,l,edges[i],theme,style,layer,graphic)
      galleries(frame,l,height,i,theme,style,layer,graphic)
    })
    side.position.set(x,0,z)
    side.rotation.y=-i*Math.PI/2
    return side
  })
  hall.userData.cut=(camera,mode)=>{
    const {x,y,z}=camera.position
    const plan=mode==='plan'
    const sectioned=plan || mode==='overview' || y>height*.72 || x < -9 || x>w+9 || z < -9 || z>d+9
    marks.visible=plan
    roof.visible=!sectioned
    sides[0].visible=!sectioned || (!plan && z>=0)
    sides[1].visible=!sectioned || (!plan && x<=w)
    sides[2].visible=!sectioned || (!plan && z<=d)
    sides[3].visible=!sectioned || (!plan && x>=0)
  }
  return hall
}
