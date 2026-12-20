import * as T from '../workbench/vendor/three.module.min.js'
import { itemBy, itemPose, effectiveFace, footprint, surface } from '../decision/RD/site.mjs'
import { overview } from './scene-math.mjs'

// Find a continuous dolly track. Subtract the footprints of all exhibits that
// reach the lowest camera height, including objects sitting on furniture.
function dolly({site,height=10.5}) {
  const {width:w,depth:d}=site
  const y=Math.min(2.18,height*.51)
  const boxes=site.items.filter(i=>surface(site,i)+i.height>y-.25).map(i=>footprint(site,i))
  const radius=Math.min(.36,w*.09,d*.09)
  let best
  for(let row=0;row<20;row++) {
    const z=(.94-.045*row)*d
    const blocked=boxes.filter(b=>z>=b.top-radius && z<=b.bottom+radius).sort((a,b)=>a.left-b.left)
    let x=radius
    for(const box of [...blocked,{left:w,right:w}]) {
      const left=Math.max(x,.15*w), right=Math.min(box.left-radius,.85*w)
      const score=right-left-row*.15*w
      if(right>left && (!best || score>best.score)) best={left,right,z,y,score}
      x=Math.max(x,box.right+radius)
    }
  }
  return best
}

export function cameras() {
  const lens=new T.PerspectiveCamera(40,1,.04,450)
  const plan=new T.OrthographicCamera(-1,1,1,-1,.05,450)
  plan.up.set(0,0,-1)
  const target=new T.Vector3(), offset=new T.Vector3(), orbit=new T.Spherical()
  let camera=lens, mode='overview', state, witness, manual=false, rail

  function resize(aspect) {
    lens.aspect=aspect
    lens.updateProjectionMatrix()
    if(!state) return
    if(camera===plan) {
      const h=Math.max(state.site.width/aspect,state.site.depth)/1.8
      Object.assign(plan,{left:-h*aspect,right:h*aspect,top:h,bottom:-h})
      plan.updateProjectionMatrix()
    } else if(!manual && mode!=='tour') view(state,mode,witness)
  }

  function view(next, requested, evidence) {
    state=next; witness=evidence; manual=false
    const {site,selected}=next, {width:w,depth:d}=site
    const item=itemBy(site,selected)||itemBy(site,site.main)||site.items[0]
    mode=requested
    camera=mode==='plan'?plan:lens
    camera.zoom=1
    lens.fov=40
    target.set(w/2,0,d/2)
    rail=next.indoor && (mode==='inside'||mode==='tour') ? dolly(next) : null
    if(rail) {
      const main=itemBy(site,site.main)
      target.set(main?.east??w/2,rail.y+.13,main?.south??d/2)
      lens.fov=T.MathUtils.clamp(66/Math.min(1,lens.aspect),66,89)
      lens.position.set(T.MathUtils.clamp(target.x+.11*w,rail.left,rail.right),rail.y,rail.z)
      if(mode==='tour') time(0)
    } else if(mode==='plan') {
      plan.position.set(w/2,25,d/2)
      resize(lens.aspect)
    } else if(mode==='eye' && evidence) {
      const [x,z]=evidence.position
      lens.position.set(x,site.eye,z)
      target.fromArray(evidence.point)
      lens.fov=68
    } else if(mode==='detail' && item) {
      target.fromArray(itemPose(site,item).center)
      const angle=effectiveFace(item)*Math.PI/180+.53
      const r=Math.max(.32,1.75*Math.max(item.height,item.width/Math.min(1.45,lens.aspect),item.depth))
      lens.position.set(Math.sin(angle)*r,r*.34,Math.cos(angle)*r).add(target)
    } else if(mode==='tour' && !next.indoor) {
      lens.fov=51
      if(item) target.fromArray(itemPose(site,item).center)
      else target.y=1.3
      time(0)
    } else {
      mode='overview'
      target.copy(overview(lens,w,d,next.indoor?(next.height??10.5):8.5))
    }
    camera.lookAt(target)
    camera.updateProjectionMatrix()
  }

  function time(seconds) {
    if(mode!=='tour'||manual) return
    const phase=seconds*Math.PI/30
    if(rail) {
      const x=T.MathUtils.lerp(rail.left,rail.right,.5+.46*Math.sin(phase))
      lens.position.set(x,rail.y+.17*Math.cos(phase),rail.z)
      lens.lookAt(target)
      return
    }
    const r=Math.max(state.site.width,state.site.depth)*(.4+.17*Math.cos(phase))
    // Keep the travelling camera on the open sides of the cutaway.
    const theta=.65+.76*Math.sin(phase)
    lens.position.set(r*Math.sin(theta),1+r*(.42+.29*Math.cos(phase)),r*Math.cos(theta)).add(target)
    lens.lookAt(target)
  }

  function move(dx,dy,pan) {
    manual=true
    offset.subVectors(camera.position,target)
    orbit.setFromVector3(offset)
    if(camera===plan || pan) {
      const scale=camera===plan?(plan.top-plan.bottom)/plan.zoom:2*orbit.radius*Math.tan(lens.fov*Math.PI/360)/lens.zoom
      const x=scale*(-dx*Math.cos(orbit.theta)+dy*Math.sin(orbit.theta))
      const z=scale*(dx*Math.sin(orbit.theta)+dy*Math.cos(orbit.theta))
      offset.set(x,0,z)
      camera.position.add(offset); target.add(offset)
    } else {
      orbit.theta-=dx*4
      orbit.phi=T.MathUtils.clamp(orbit.phi-dy*3,.04,mode==='eye'||rail?3.06:1.52)
      offset.setFromSpherical(orbit)
      if(mode==='eye'||rail) target.copy(camera.position).sub(offset)
      else camera.position.copy(target).add(offset)
      camera.lookAt(target)
    }
  }

  function zoom(factor) {
    manual=true
    camera.zoom=T.MathUtils.clamp(camera.zoom*factor,.58,12)
    camera.updateProjectionMatrix()
  }
  return {get camera(){return camera},get mode(){return mode},view,resize,time,move,zoom}
}
