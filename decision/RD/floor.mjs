import {point,slots,names,products,size,sides,fixtures,service,poseAt} from './engine.mjs'
import {visibleGuests} from './visitors.mjs'
import {reachRadius,halfAngle,radians,screenOffset} from './specs.mjs'
const colors=['#c54c18','#156858','#495b94']
export const col=i=>colors[i]
export const pixel=([x,y])=>[48+28*x,32+28*y]
function rect(c,x,y,w,h,r,fill,stroke=''){
 c.beginPath();c.roundRect(x,y,w,h,r)
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.stroke()}
}
function write(c,message,x,y,sz,fill='#163a32',weight=600,al='center'){
 c.font=weight+' '+sz+'px -apple-system,"PingFang SC","Microsoft Yahei",sans-serif'
 c.fillStyle=fill;c.textAlign=al;c.textBaseline='middle';c.fillText(message,x,y)
}
function circle(c,x,y,r,fill,line){
 c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();if(line){c.strokeStyle=line;c.stroke()}
}
function station(c,i,x,y,angle){
 c.save();c.translate(x,y)
 rect(c,-77,-43,154,86,7,'#e8e2d7','#857d70')
 rect(c,-24,-16,48,32,4,'#596366')
 rect(c,-29,23,58,13,3,'#425457')
 rect(c,38,22,10,16,4,'#425457')
 c.translate(...screenOffset(i,angle).map(value=>value*112))
 c.rotate(-radians(angle))
 rect(c,-48,-7,96,12,3,'#152832')
 rect(c,-48,3,96,4,2,colors[i])
 c.restore()
}
export function overlay(ctx,data,heat,side,cones){
 ctx.clearRect(0,0,1344,896)
 if(heat!=='none'){
  const layer=document.createElement('canvas');layer.width=1344;layer.height=896
  const paint=layer.getContext('2d')
  const dwell=heat==='dwell'
  const density=dwell?(side<0?data.dwellHeat:data.sideDwell[side]):(side<0?data.heat:data.sideHeat[side])
  density.forEach((value,node)=>{
   if(!value)return
   const [x,z]=point(node)
   const opacity=Math.min(.95,Math.log1p(value)/Math.log1p(dwell?1200:1000))
   paint.fillStyle=dwell?`rgba(174,36,132,${opacity})`:`rgba(237,100,25,${opacity})`
   paint.fillRect(x*28-14,z*28-14,28,28)
  })
  ctx.save()
  ctx.filter='blur(12px)'
  ctx.drawImage(layer,0,0)
  ctx.restore()
 }
 if(cones)data.layout.forEach((slot,index)=>{
  const [x,z]=slots[slot]
  ctx.save()
  ctx.translate(x*28,z*28)
  ctx.strokeStyle=colors[index]
  ctx.lineWidth=3
  ctx.setLineDash([10,9])
  ctx.beginPath()
  ctx.arc(0,0,reachRadius*112,0,Math.PI*2)
  ctx.stroke()
  ctx.clip()
  ctx.setLineDash([])
  ctx.translate(...screenOffset(index,data.env.angles[index]).map(value=>value*112))
  ctx.rotate(-radians(data.env.angles[index]))
  ctx.beginPath();ctx.moveTo(0,0)
  ctx.arc(0,0,(reachRadius+.05)*112,radians(90-halfAngle),radians(90+halfAngle))
  ctx.closePath();ctx.fillStyle=colors[index]+'2e';ctx.fill();ctx.stroke()
  ctx.restore()
 })
}
export function drawPlan(r,heat,focus=-1,forPrint=false,measure='visible',side=-1,cones=true){
 const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=960
 const c=canvas.getContext('2d')
 c.fillStyle='#e7eee7';c.fillRect(0,0,1440,960);c.lineWidth=4
 rect(c,48,32,1344,896,9,'#fdfbf3','#34584d')
 c.lineWidth=1;c.strokeStyle='#e2e3d8'
 for(let i=1;i<=11;i++){c.beginPath();c.moveTo(i*112+48,32);c.lineTo(i*112+48,928);c.stroke()}
 for(let i=1;i<=7;i++){c.beginPath();c.moveTo(48,i*112+32);c.lineTo(1392,i*112+32);c.stroke()}
 const layer=document.createElement('canvas');layer.width=1344;layer.height=896
 overlay(layer.getContext('2d'),r,heat,side,cones)
 c.drawImage(layer,48,32)
 for(const [cx,cz,width,depth] of fixtures(r.env)){
  const [x,y]=pixel([cx,cz])
  rect(c,x-width*14,y-depth*14,width*28,depth*28,3,'#5d655e')
 }
 const [sx,sy]=pixel(service(r.env))
 circle(c,sx,sy,14,'#0d5750','#fefdf7')
 write(c,'服务点',sx+(r.env.wall===1?-68:r.env.wall===3?68:0),sy+([1,3].includes(r.env.wall)?0:r.env.wall===2?-30:30),22)
 sides.forEach((label,index)=>{
  const closed=r.env.wall===index
  c.save()
  c.translate(...[[720,32],[1392,480],[720,928],[48,480]][index])
  c.rotate([0,Math.PI/2,0,-Math.PI/2][index])
  if(closed)rect(c,index%2?-448:-672,-10,index%2?896:1344,20,0,'#273831')
  else {
   for(const port of r.ports[index]){
    const [x,z]=point(port)
    const along=index%2?(z-16)*28*(index===1?1:-1):(x-24)*28
    rect(c,along-13,-6,26,12,1,'#45917c')
   }
  }
  rect(c,-166,-25,332,50,8,closed?'#36413e':side===index?'#b6431b':'#075e51')
  write(c,closed?label+' · 背墙':label+'　进 '+r.origins[index]+'　出 '+r.out[index],0,1,27,'#fffdf5')
  c.restore()
 })
 const results=side<0?r:r.bySide[side]
 slots.forEach((slot,s)=>{
  const [x,y]=pixel(slot),i=r.layout.indexOf(s)
  if(i<0){
   c.lineWidth=3;c.setLineDash([12,10]);rect(c,x-113,y-66,226,132,13,'#fcfbf499','#94a49d');c.setLineDash([])
   write(c,names[s]+' 空位',x,y,35,'#667e70',500)
   return
  }
  const [w,h]=size[i].map(n=>n*112)
  c.lineWidth=2.5
  rect(c,x-w/2,y-h/2,w,h,9,'#45564719','#afbaaf')
  station(c,i,x,y,r.env.angles[i])
  const wide=forPrint?264:232
  rect(c,x-wide/2,y-121,wide,48,8,colors[i])
  write(c,names[s]+' '+products[i]+' '+r.env.angles[i]+'°',x,y-96,25,'#fffaf1')
  if(i===focus){c.strokeStyle='#e77136';c.lineWidth=4;rect(c,x-w/2-8,y-h/2-8,w+16,h+16,14,null,'#de733f')}
  write(c,results.count?results[measure][i]+' 次':'无样本',x,y+103,34,colors[i],700)
 })
 return canvas
}
export function paint(canvas,staticPlan,r,index,t,drag,side=-1,solo=false){
 const c=canvas.getContext('2d')
 c.drawImage(staticPlan,0,0)
 c.lineCap='round';c.lineJoin='round'
 for(const {pose,trip} of visibleGuests(r,index,t,side)){
  if(solo||trip.id===index+1)continue
  const [x,y]=pixel(pose.at)
  c.lineWidth=2;circle(c,x,y,9,pose.stop?'#c04d32':'#175b50b3','#fffcf3')
 }
 const trip=r.trips[index]
 if(!trip)return
 if(trip.path.length){
  c.beginPath()
  for(const n of trip.path)c.lineTo(...pixel(point(n)))
  c.strokeStyle='#fff8ed';c.lineWidth=13;c.stroke()
  c.strokeStyle='#0a564a';c.lineWidth=7;c.stroke()
  const p=poseAt(trip,t)
  if(!p)return
  const [x,y]=pixel(p.at)
  c.save();c.translate(x,y);c.rotate(Math.atan2(p.dy,p.dx))
  circle(c,0,0,23,'#154e46','#fff9ed')
  c.fillStyle='#fffaeb';c.beginPath();c.moveTo(15,0);c.lineTo(-9,11);c.lineTo(-5,0);c.lineTo(-9,-11);c.fill();c.restore()
  const endpoints=[pixel(point(trip.source)),pixel(point(trip.dest))]
  endpoints.forEach(([x,y],end)=>{
   circle(c,x,y,21,end?'#a7451d':'#0c5149','#fff7db')
   write(c,end?'出':'进',x,y,23,'#fffdf7')
  })
 }
 if(drag){
  c.globalAlpha=.8
  circle(c,drag.x,drag.y,99,'#fff9ed')
  station(c,drag.i,drag.x,drag.y,r.env.angles[drag.i]);c.globalAlpha=1
 }
}
