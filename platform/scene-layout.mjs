import { itemBy, surface } from '../decision/RD/site.mjs'
import { sampleRoute } from './scene-math.mjs'

export function arrange(models,{site,hidden=[]},dragId,preview) {
  const source=itemBy(site,dragId)
  for (const item of site.items) {
    const node=models.get(item.id)
    const moved=source && preview && (item.id===dragId || item.parent===dragId)
    node.position.set(item.east+(moved?preview.east-source.east:0),surface(site,item),item.south+(moved?preview.south-source.south:0))
    node.rotation.y=item.turn*Math.PI/180
    node.visible=!hidden.includes(item.id)
  }
}

export function poseCrowd(actors,tracks,seconds) {
  const occupied=[]
  tracks.forEach(({grid,route,length},i)=>{
    const actor=actors[i]
    const distance=((seconds%60)*(1.02+.074*(i%6))+length*((.213+i*.618034)%1))%length
    const pose=sampleRoute(grid,route,distance)
    actor.visible=!!pose && !occupied.some(p=>Math.hypot(p.east-pose.east,p.south-pose.south)<.51)
    actor.userData.onRoute=actor.visible
    if(!actor.visible) return
    occupied.push(pose)
    actor.position.set(pose.east,0,pose.south)
    actor.rotation.y=pose.yaw
    actor.userData.walk?.(distance*4.7)
  })
}
