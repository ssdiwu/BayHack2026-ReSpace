import {room, powerPoint, target, lens} from './data.js'
import {PerspectiveCamera,Vector3} from './vendor/three.module.min.js'

export const eye = (cm, sitting = true) => sitting ? .46 + cm * .00425 : cm / 100 - .11
export const seats = items => items.filter(item => item.row != null)
export const distance = (first, second) => Math.hypot(first.x-second.x, first.z-second.z)
export function footprint(item) {
  const radians = (item.rot || 0) * Math.PI / 180
  const cos = Math.abs(Math.cos(radians)), sin = Math.abs(Math.sin(radians))
  return {...item, w:item.w*cos+item.d*sin, d:item.d*cos+item.w*sin}
}
function overlap(first,second) {
  return Math.abs(first.x-second.x)<(first.w+second.w)/2-1e-7 && Math.abs(first.z-second.z)<(first.d+second.d)/2-1e-7
}
export function conflicts(items, venue) {
  const boxes = items.map(footprint), problems = []
  const aisle = venue.aisle
  boxes.forEach((box,index)=>{
    if (Math.abs(box.x)+box.w/2>venue.width/2 || Math.abs(box.z)+box.d/2>venue.depth/2 || box.h>venue.height) problems.push(box.name+' 越界')
    if (aisle && overlap(box,{x:(aisle.x1+aisle.x2)/2,z:(aisle.z1+aisle.z2)/2,w:aisle.x2-aisle.x1,d:aisle.z2-aisle.z1})) problems.push(box.name+' 占用通道')
    for (const other of boxes.slice(index+1)) if (overlap(box,other)) problems.push(box.name+' 碰到 '+other.name)
  })
  return problems
}
const clearance=.16
function crossing(start,end,aisle) {
  const horizontal=start.z===end.z
  const axis=horizontal?'x':'z', fixed=horizontal?'z':'x'
  if(start[fixed]<aisle[fixed+'1'] || start[fixed]>aisle[fixed+'2'])return null
  const low=Math.max(Math.min(start[axis],end[axis]),aisle[axis+'1'])
  const high=Math.min(Math.max(start[axis],end[axis]),aisle[axis+'2'])
  if(high-low<1e-7)return null
  return horizontal?{x:(low+high)/2,z:start.z,w:high-low,d:.28}
    :{x:start.x,z:(low+high)/2,w:.28,d:high-low}
}
function cableObstacle(start,end,boxes) {
  const segment={x:(start.x+end.x)/2,z:(start.z+end.z)/2,
    w:Math.abs(start.x-end.x)+2*clearance,d:Math.abs(start.z-end.z)+2*clearance}
  return boxes.find(box=>overlap(segment,box))
}
function detour(start,plug,boxes,venue) {
  function coordinates(axis,size,limit) {
    const values=new Set([start[axis],plug[axis]])
    for(const box of boxes)for(const side of [-1,1]) {
      const value=box[axis]+side*(box[size]/2+clearance)
      if(Math.abs(value)<=limit/2-clearance)values.add(value)
    }
    return [...values].sort((first,second)=>first-second)
  }
  const columns=coordinates('x','w',venue.width),rows=coordinates('z','d',venue.depth)
  const grid=rows.map((z,row)=>columns.map((x,col)=>({x,z,row,col})))
  const origin=grid[rows.indexOf(start.z)][columns.indexOf(start.x)]
  const destination=grid[rows.indexOf(plug.z)][columns.indexOf(plug.x)]
  const pending=new Set()
  function enqueue(point,axis,cost,previous) {
    if(point[axis]?.cost<=cost)return
    pending.delete(point[axis])
    point[axis]={point,axis,cost,previous,estimate:cost+Math.abs(point.x-plug.x)+Math.abs(point.z-plug.z)}
    pending.add(point[axis])
  }
  enqueue(origin,'start',0,null)
  while(pending.size) {
    let current
    for(const entry of pending)if(!current || entry.estimate<current.estimate)current=entry
    pending.delete(current)
    const {point,axis,cost}=current
    if(point===destination) {
      const path=[]
      let outgoing
      for(let step=current;step;step=step.previous) {
        if(step.axis!==outgoing)path.push({x:step.point.x,z:step.point.z})
        outgoing=step.axis
      }
      return path.reverse()
    }
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const next=grid[point.row+dz]?.[point.col+dx]
      if(!next || cableObstacle(point,next,boxes))continue
      const direction=dx?'across':'along'
      const bend=axis==='start'||direction===axis?0:.25
      const span=crossing(point,next,venue.aisle)
      const penalty=span?(dx?span.w:span.d)*2:0
      enqueue(next,direction,cost+distance(point,next)+bend+penalty,current)
    }
  }
  return null
}
export function routeCable(items,venue=room) {
  const source=items.find(item=>item.power)
  const plug=venue.plug||powerPoint
  const boxes=items.filter(item=>item!==source).map(footprint)
  const failure=error=>({error,plug,points:[],crossings:[],length:null})
  const blocked=items.map(footprint).find(box=>overlap(box,{...plug,w:.45,d:.45}))
  if(blocked)return failure(`${blocked.name} 占用固定接电点，请移开物料`)
  const start={x:source.x,z:source.z}
  const bend={x:start.x,z:Math.max(.25,start.z)}
  const turn={x:plug.x,z:bend.z}
  let points=[start,bend,turn,plug].filter((point,index,all)=>!index || distance(point,all[index-1])>1e-7)
  const obstructions=new Set()
  for(let index=1;index<points.length;index++) {
    const obstacle=cableObstacle(points[index-1],points[index],boxes)
    if(obstacle)obstructions.add(obstacle.name)
  }
  if(obstructions.size)points=detour(start,plug,boxes,venue)
  if(!points)return failure('物料阻断走线，当前间距下未找到通路，请调整布局')
  const crossings=[]
  let length=0
  for(let index=1;index<points.length;index++) {
    const from=points[index-1],to=points[index]
    const span=crossing(from,to,venue.aisle)
    if(span)crossings.push(span)
    length+=distance(from,to)
  }
  return {points,plug,crossings,length,avoided:[...obstructions]}
}
function hit(origin,end,box) {
  let near=0, far=1
  for (const axis of ['x','z','y']) {
    const center = axis==='y'?box.h/2:box[axis]
    const half = (axis==='x'?box.w:axis==='z'?box.d:box.h)/2
    const delta=end[axis]-origin[axis], offset=center-origin[axis]
    if (Math.abs(delta)<1e-8) {
      if (Math.abs(offset)>half) return false
    } else {
      const middle=offset/delta, spread=Math.abs(half/delta)
      near=Math.max(near,middle-spread)
      far=Math.min(far,middle+spread)
      if (near>far) return false
    }
  }
  return true
}
const samples=Array.from({length:288},(_,index)=>({
  x:target.x1+(index%24+.5)*(target.x2-target.x1)/24,
  y:target.y1+(Math.floor(index/24)+.5)*(target.y2-target.y1)/12,z:target.z
}))
export function aim(camera,origin) {
  camera.position.copy(origin)
  camera.lookAt(lens.aim.x,lens.aim.y,lens.aim.z)
  camera.updateMatrixWorld()
}
export function sight(items,seat,height,aspect=1.5) {
  const origin={x:seat.x,y:eye(height),z:seat.z}
  if(seat.z<=target.z)return {percent:0,blockers:['位于展椅后方']}
  const camera=new PerspectiveCamera(lens.fov,aspect,lens.near,lens.far)
  aim(camera,origin)
  const projected=new Vector3()
  const boxes=items.filter(item=>item.id!==seat.id && item.type!=='product').map(footprint)
    .filter(box=>box.z-box.d/2<=seat.z && box.h>=Math.min(origin.y,target.y1))
  const blockers=new Set()
  let count=0
  for (const end of samples) {
    projected.copy(end).project(camera)
    if(Math.max(Math.abs(projected.x),Math.abs(projected.y),Math.abs(projected.z))>1) {
      blockers.add('超出画面')
      continue
    }
    const block=boxes.find(box=>hit(origin,end,box))
    if (block) blockers.add(block.name)
    else count++
  }
  return {percent:Math.round(count*1000/samples.length)/10, blockers:[...blockers]}
}
export function brandVisible(items,venue) {
  const box=items.find(item=>item.id==='lightbox')
  const entrance={x:0,y:1.55,z:venue.depth/2}
  const angle=(box.rot||0)*Math.PI/180
  const face={x:box.x+Math.sin(angle)*box.d/2,y:1.55,z:box.z+Math.cos(angle)*box.d/2}
  const facing=(entrance.x-face.x)*Math.sin(angle)+(entrance.z-face.z)*Math.cos(angle)
  return facing>0 && !items.some(item=>item.id!==box.id && hit(entrance,face,footprint(item)))
}
export function solve(base,seatId,height,lockRows,venue,aspect=1.5) {
  const seat=base.find(item=>item.id===seatId)
  const offsets=(id,values)=>base.find(item=>item.id===id).locked?[0]:values
  const boxes=offsets('lightbox',[0,.4,-.4,.8,-.8,1.2,-1.2,1.6,-1.6,2,-2,2.4,-2.4,2.8,-2.8,3.2,-3.2,3.6,-3.6])
  const counters=offsets('counter',[0,.8,-.8,1.6,-1.6])
  const rows=lockRows || seats(base).some(item=>item.row!==seat.row && item.locked)?[0]:[0,-.35,.35]
  const frames=[], reasons=new Set()
  let best=null, tested=0, feasible=0
  for (const dx of boxes) for (const shift of counters) for (const dz of rows) {
    tested++
    const items=base.map(item=>{
      if (item.id==='lightbox') return {...item,x:item.x+dx}
      if (item.id==='counter') return {...item,x:item.x+shift}
      if (item.row!=null && item.row!==seat.row) return {...item,z:item.z+dz}
      return item
    })
    const issues=conflicts(items,venue)
    if (issues.length) {reasons.add(issues[0]);continue}
    const view=sight(items,seat,height,aspect)
    if (view.percent<99.99) {
      for(const blocker of view.blockers)reasons.add(blocker==='超出画面'?'新品超出画面':blocker==='位于展椅后方'?'座位位于展椅后方':blocker+' 挡住新品')
      if (shift===0 && dz===0 && dx!==0) frames.push({items,...view})
      continue
    }
    const route=routeCable(items,venue)
    if(route.error) {reasons.add(route.error);continue}
    const brand=Number(brandVisible(items,venue))
    const cost=Math.abs(dx)+Math.abs(shift)+Math.abs(dz)*4+2*(1-brand)
    feasible++
    if (!best || cost<best.cost) best={items,cost,brand,...view}
  }
  return {best,tested,feasible,frames:frames.slice(0,4),reasons:[...reasons],range:`灯箱 ±${Math.max(...boxes)} m · 展台 ±${Math.max(...counters)} m · 另一排 ±${Math.max(...rows)} m`}
}
export function candidate(items,venue,changes) {
  const next=items.map(item=>changes[item.id]?{...item,...changes[item.id]}:item)
  const issues=conflicts(next,venue)
  if(issues.length)throw Error(issues[0])
  const route=routeCable(next,venue)
  if(route.error)throw Error(route.error)
  return {items:next,route}
}
