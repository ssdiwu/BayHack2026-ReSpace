import * as T from '../workbench/vendor/three.module.min.js'
import { itemBy } from '../decision/RD/site.mjs'
import { objectModel, personModel } from './models.mjs'
import { district } from './venues.mjs'
import { interior } from './venue-interior.mjs'
import { hallKey, contactShadow, filterForeground } from './scene-hall.mjs'
import { cameras } from './scene-camera.mjs'
import { analysisLayer, lighting, release, visitors } from './scene-effects.mjs'
import { arrange, poseCrowd } from './scene-layout.mjs'
import { dragPosition } from './scene-math.mjs'

function marker() {
  const points=[]
  for(const x of [-1,1]) for(const z of [-1,1]) {
    points.push(.32*x,0,.5*z,.5*x,0,.5*z,.5*x,0,.5*z,.5*x,0,.32*z)
  }
  points.push(-.07,0,.54,0,0,.61,0,0,.61,.07,0,.54)
  const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3))
  const frame=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0x56ffd1,depthTest:false,depthWrite:false,transparent:true,toneMapped:false}))
  frame.renderOrder=100
  return frame
}

export function createScene(canvas,{onSelect,onMove}) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.05
  const scene=new T.Scene(), light=lighting(scene), rig=cameras()
  const models=new Map(), crowd=new T.Group(), frame=marker(), caster=new T.Raycaster()
  scene.add(crowd,frame)
  const events=new AbortController()
  const listen=(name,fn,opts={})=>canvas.addEventListener(name,fn,{...opts,signal:events.signal})
  const oldTouch=canvas.style.touchAction
  canvas.style.touchAction='none'
  let state,hall,hallSignature,analysis,drag,tracks=[],seconds=0,request=0,disposed=false

  function draw() {
    if(request || disposed || !state || !canvas.clientWidth || !canvas.clientHeight) return
    request=requestAnimationFrame(()=>{
      request=0
      hall.userData.cut?.(rig.camera,rig.mode)
      crowd.visible=rig.mode!=='eye' && rig.mode!=='plan'
      filterForeground(crowd.children,rig.camera,state.site,state.indoor && ['inside','tour','detail'].includes(rig.mode))
      frame.visible=!!models.get(state.selected)?.visible && rig.mode!=='eye'
      scene.fog.near=Math.max(20,rig.camera.position.y*1.75)
      scene.fog.far=scene.fog.near+86
      renderer.render(scene,rig.camera)
    })
  }
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h||disposed) return
    renderer.setSize(w,h,false)
    rig.resize(w/h)
    draw()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  function layout() {
    arrange(models,state,drag?.item?.id,drag?.preview)
    const item=itemBy(state.site,state.selected)
    if(item) {
      const root=models.get(item.id)
      frame.position.copy(root.position); frame.position.y+=.025
      frame.scale.set(item.width+.22,1,item.depth+.22)
      frame.rotation.y=root.rotation.y+item.face*Math.PI/180
      if(item.face%180) frame.scale.set(item.depth+.22,1,item.width+.22)
    }
  }
  function update(next) {
    const prev=state, {site,venue,quality}=next
    const signature=hallKey(next), rebuild=signature!==hallSignature
    const reset=!prev || prev.venue!==venue || prev.site.width!==site.width || prev.site.depth!==site.depth || !!prev.indoor!==!!next.indoor
    state=next
    if(!prev || quality!==prev.quality) {
      const cinema=quality!=='smooth'
      renderer.shadowMap.enabled=cinema
      renderer.setPixelRatio(cinema?Math.min(2,Math.max(1.3,devicePixelRatio)):Math.min(1,devicePixelRatio))
      resize()
    }
    if(rebuild) {
      if(hall) release(hall)
      hall=next.indoor?interior(venue,site,next.height??10.5):district(venue,site.width,site.depth)
      hallSignature=signature
      scene.add(hall)
    }
    light.set(venue,site.width,site.depth,state)
    if(reset) rig.view(state,next.indoor?'inside':'overview')
    else if(next.indoor && (prev.site!==site || prev.height!==next.height) && rig.mode==='tour') view('tour')
    for(const [id,node] of models) if(!itemBy(site,id)) {
      release(node); models.delete(id)
    }
    for(const item of site.items) {
      const key=JSON.stringify([item.kind,item.name,item.category,item.width,item.height,item.depth])
      const previous=models.get(item.id)
      if(previous?.userData.shapeKey===key) continue
      if(previous) release(previous)
      const model=new T.Group()
      model.add(objectModel(item),contactShadow(item.width,item.depth))
      model.userData.shapeKey=key
      model.userData.sceneItem=item.id
      models.set(item.id,model)
      scene.add(model)
    }
    layout()
    const changed=!prev || prev.result!==next.result || prev.index!==next.index
    if(changed || prev.layer!==next.layer || prev.selected!==next.selected) {
      if(analysis) release(analysis)
      analysis=analysisLayer(state)
      scene.add(analysis)
    }
    if(changed || prev.quality!==quality) {
      tracks=visitors(state)
      while(crowd.children.length<tracks.length) {
        const actor=personModel(crowd.children.length+1)
        actor.add(contactShadow(.68,.48))
        crowd.add(actor)
      }
      crowd.children.forEach((actor,i)=>{actor.userData.onRoute=i<tracks.length})
      poseCrowd(crowd.children,tracks,seconds)
    }
    draw()
  }
  function view(mode,witness) {
    if(!state) return
    rig.view(state,mode,witness)
    rig.time(seconds)
    draw()
  }
  function time(value) {
    if(seconds===value) return
    seconds=value
    rig.time(seconds)
    poseCrowd(crowd.children,tracks,seconds)
    if(tracks.length || rig.mode==='tour') draw()
  }
  function ray(event) {
    const rect=canvas.getBoundingClientRect()
    rig.camera.updateMatrixWorld()
    caster.setFromCamera({x:2*(event.clientX-rect.left)/rect.width-1,y:1-2*(event.clientY-rect.top)/rect.height},rig.camera)
    return caster.ray
  }
  listen('pointerdown',e=>{
    if(!state || drag || !e.isPrimary) return
    const pan=e.button!==0 || e.shiftKey
    scene.updateMatrixWorld()
    ray(e)
    const hit=!pan && caster.intersectObjects([...models.values()].filter(m=>m.visible),true)[0]
    let node=hit?.object
    while(node && !node.userData.sceneItem) node=node.parent
    const item=itemBy(state.site,node?.userData.sceneItem)
    const plane=new T.Plane(new T.Vector3(0,1,0),-(hit?.point.y||0))
    drag={pointer:e.pointerId,item,pan,plane,start:hit?.point,x:e.clientX,y:e.clientY,moved:false}
    canvas.setPointerCapture(e.pointerId)
  })
  listen('pointermove',e=>{
    if(drag?.pointer!==e.pointerId) return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved && Math.hypot(dx,dy)<4) return
    drag.moved=true
    drag.x=e.clientX; drag.y=e.clientY
    if(drag.item) {
      if(drag.item.locked || rig.mode==='eye') return
      const end=ray(e).intersectPlane(drag.plane,new T.Vector3())
      if(end) {
        drag.preview=dragPosition(drag.item,drag.start,end)
        layout()
      }
    } else rig.move(dx/canvas.clientHeight,dy/canvas.clientHeight,drag.pan)
    draw()
  })
  function finish(e) {
    if(drag?.pointer!==e.pointerId) return
    const {item,preview,moved,pan}=drag
    drag=null
    layout(); draw()
    if(e.type!=='pointerup' || pan) return
    if(preview) onMove(item.id,preview.east,preview.south)
    else if(!moved || item) onSelect(item?.id||'')
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture']) listen(name,finish)
  listen('wheel',e=>{
    e.preventDefault()
    rig.zoom(Math.exp(-Math.sign(e.deltaY)*.11))
    draw()
  },{passive:false})
  listen('contextmenu',e=>e.preventDefault())
  listen('webglcontextrestored',draw)
  function dispose() {
    if(disposed) return
    disposed=true
    cancelAnimationFrame(request)
    observer.disconnect()
    events.abort()
    canvas.style.touchAction=oldTouch
    light.dispose()
    release(scene)
    renderer.dispose()
  }
  return {update,view,time,dispose}
}
