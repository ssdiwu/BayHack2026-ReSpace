import * as THREE from 'three'
import {box,group} from './displays.mjs'
import {installCinema,finish,contact} from '../../workbench/cinema.mjs'
import {itemPose,itemBy,isProduct,footprint,effectiveFace,surface,aim} from './site.mjs'
import {fmt} from './twin-ui-panel.mjs'
import {fixture} from './fixture.mjs'

function studio(canvas,toolbar){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true}),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,1,.005,500)
 scene.background=new THREE.Color(0xe1e7e4)
 const cinema=installCinema(renderer,scene,camera)
 toolbar.append(cinema.control)
 const floor=finish('stone',0xe4dccb),wood=finish('wood',0x995f38),fabric=finish('fabric',0x785547),glaze=finish('glaze',0x397662),steel=finish('steel',0x50707e)
 let root,current
 return (site,base,view,witness,width,height)=>{
  cinema.neutral(view==='measure')
  if(view==='measure'||view==='heat')return
  if(current!==site){
   root?.removeFromParent();root=group(scene);current=site
   box(root,floor,site.width/2,-.08,site.depth/2,site.width,.16,site.depth)
   site.edges.forEach(({open},i)=>{
    const edge=group(root,[.5,1,.5,0][i]*site.width,.002,[0,.5,1,.5][i]*site.depth)
    edge.rotation.y=i*Math.PI/2
    box(edge,open?'#277165':'#953a21',0,0,0,i%2?site.depth:site.width,.004,.045)
   })
   for(const item of site.items){
    const {size,center,yaw,point}=itemPose(site,item),node=group(root,...center)
    node.rotation.y=yaw
    const material=item.kind==='table'?wood:item.kind==='barrier'?fabric:item.id===site.main?glaze:steel
    const model=fixture(item)
    if(model)node.add(model)
    else box(node,material,0,0,0,...size,Math.min(.022,...size.map(v=>v/10)))
    contact(node,0,-item.height/2,0,item.width,item.depth)
    if(isProduct(item)){
     const face=group(root,...point)
     face.rotation.y=effectiveFace(item)*Math.PI/180
     const span=item.face%180?item.depth:item.width
     for(const sign of [-1,1]){
      box(face,'#ffcb70',0,sign*item.height*.41,.001,span*.85,item.height*.018,.002)
      box(face,'#ffcb70',sign*span*.42,0,.001,span*.017,item.height*.82,.002)
     }
    }
   }
  }
  renderer.setSize(width,height,false);camera.aspect=width/height
  const main=itemBy(base,base.main)
  if(view==='eye'&&witness){
   camera.position.set(witness.position[0],base.eye,witness.position[1]);camera.lookAt(...witness.point)
  }else if(view==='detail'&&main){
   const {normal:[x,z],point}=aim(base,main),distance=Math.max(main.width,main.height,main.depth)*1.65/Math.min(1,camera.aspect)
   camera.position.set(point[0]+distance*(x+.26*z),point[1]+distance*.4,point[2]+distance*(z-.26*x));camera.lookAt(...point)
  }else{
   const distance=Math.max(site.width/camera.aspect,site.depth)*1.3
   camera.position.set(site.width/2+distance*.48,distance*.82,site.depth/2-distance);camera.lookAt(site.width/2,0,site.depth/2)
  }
  camera.updateProjectionMatrix();renderer.render(scene,camera)
 }
}
function plot(canvas,site,grid,heat,peak,witness,width,height){
 const scale=Math.min((width-80)/site.width,(height-180)/site.depth),ratio=Math.min(devicePixelRatio,2)
 canvas.width=width*ratio;canvas.height=height*ratio
 const ctx=canvas.getContext('2d'),w=site.width*scale,h=site.depth*scale
 ctx.scale(ratio,ratio);ctx.translate((width-w)/2,(height-h)/2)
 ctx.fillStyle='#fcfbf6';ctx.fillRect(0,0,w,h)
 if(heat){
  const dx=w/grid.cols,dz=h/grid.rows
  heat.forEach((count,i)=>{
   if(!count)return
   ctx.fillStyle=`rgba(206,76,12,${Math.sqrt(count/peak)})`;ctx.fillRect(i%grid.cols*dx,Math.floor(i/grid.cols)*dz,dx+.3,dz+.3)
  })
 }
 ctx.fillStyle='#173d36';ctx.textAlign='center';ctx.font='14px sans-serif'
 ctx.fillText(`北 · ${fmt(site.width)} m`,w/2,-10)
 ctx.strokeStyle='#173d36';ctx.strokeRect(0,0,w,h)
 for(const item of site.items.toSorted((a,b)=>Number(!!a.parent)-Number(!!b.parent))){
  const area=footprint(site,item),x=area.left*scale,y=area.top*scale
  ctx.fillStyle=item.kind==='table'?'#987155':item.kind==='barrier'?'#59483e':'#185b50'
  ctx.fillRect(x,y,area.width*scale,area.depth*scale)
  if(!isProduct(item))continue
  const {point}=aim(site,item)
  ctx.fillStyle='#ffda88';ctx.beginPath();ctx.arc(point[0]*scale,point[2]*scale,4,0,Math.PI*2);ctx.fill()
  if(!heat&&item.id===site.main){
   ctx.fillStyle='#173d36';ctx.fillText(item.name,item.east*scale,y-8,Math.min(w,180))
   ctx.setLineDash([4,3]);ctx.beginPath()
   for(const [ax,ay,bx,by] of [[item.east,area.top,item.east,0],[area.right,item.south,site.width,item.south],[item.east,area.bottom,item.east,site.depth],[area.left,item.south,0,item.south]]){
    ctx.moveTo(ax*scale,ay*scale);ctx.lineTo(bx*scale,by*scale)
   }
   ctx.stroke();ctx.setLineDash([])
  }
 }
 if(witness){ctx.fillStyle='#71256c';ctx.beginPath();ctx.arc(witness.position[0]*scale,witness.position[1]*scale,5,0,Math.PI*2);ctx.fill()}
}
export function createStage(canvas,toolbar){
 const flat=document.createElement('canvas');flat.id='blankMap';flat.setAttribute('role','img');canvas.after(flat)
 let draw
 try{if(canvas.getContext('webgl2',{antialias:true}))draw=studio(canvas,toolbar)}catch{draw=null}
 canvas.addEventListener('webglcontextlost',()=>{draw=null;canvas.hidden=true;flat.hidden=false})
 return (site,base,view,witness,result,summary,index)=>{
  const {clientWidth:width,clientHeight:height}=canvas.parentElement
  if(!width||!height)return ''
  if(draw)try{draw(site,base,view,witness,width,height)}catch{draw=null}
  canvas.hidden=!draw||view==='measure'||view==='heat';flat.hidden=!canvas.hidden
  if(flat.hidden)return view==='eye'?'':'金框为展品重点面 · 绿边开放，棕边封闭'
  const heat=view==='heat'?summary?.rows[index].heat:null,peak=heat?Math.max(...heat,...summary.rows[0].heat):0
  plot(flat,site,result?.grid,heat,peak,witness,width,height)
  const main=itemBy(site,site.main)
  const legend=heat?`每格去重经过访次 · 白 0 至深橙 ${peak}（与原案共用色阶）`:main?`主品边距北 / 东 / 南 / 西 ${footprint(site,main).margins.map(fmt).join(' / ')} m`:'平面图 · 金点为重点面'
  flat.setAttribute('aria-label',legend)
  return (draw?'':'WebGL 2 不可用，已切换平面图。')+legend
 }
}
