import { Vector3 } from '../workbench/vendor/three.module.min.js'

// Fit both open floor and the two tall cutaway walls to a perspective frustum.
// For each corner in camera space, |x - offset| <= slope * (distance - z).
export function overview(camera, width, depth, height) {
  const back = new Vector3(.52, .93, 1).normalize()
  const right = new Vector3(back.z, 0, -back.x).normalize()
  const up = new Vector3().crossVectors(back, right)
  const points = [[0,0],[width,0],[0,depth],[width,depth]].flatMap(([x,z]) =>
    (x && z ? [0] : [0,height]).map(y => new Vector3(x,y,z)))
  const slope = Math.tan(camera.fov * Math.PI / 360) * .89
  function fit(axis, scale) {
    const a = Math.max(...points.map(p => p.dot(back) * scale + p.dot(axis)))
    const b = Math.max(...points.map(p => p.dot(back) * scale - p.dot(axis)))
    return { distance:(a+b) / (2*scale), offset:(a-b) / 2 }
  }
  const x = fit(right, slope * camera.aspect), y = fit(up, slope)
  const center = new Vector3(width/2, height*.3, depth/2)
  const target = right.multiplyScalar(x.offset).addScaledVector(up,y.offset).addScaledVector(back,center.dot(back))
  camera.position.copy(target).addScaledVector(back,Math.max(x.distance,y.distance) - center.dot(back))
  camera.lookAt(target)
  return target
}

export function density(size, routes) {
  const cells = new Uint32Array(size)
  for (const route of routes) for (const node of new Set(route)) cells[node]++
  return cells
}

export function sampleRoute(grid, route, distance) {
  for (let i=1; i<route.length; i++) {
    const [x,z] = grid[route[i-1]], [u,v] = grid[route[i]]
    const length = Math.hypot(u-x,v-z)
    if (!length) continue
    if (distance <= length || i === route.length-1) {
      const t = Math.min(1,Math.max(0,distance/length))
      return {east:x+(u-x)*t,south:z+(v-z)*t,yaw:Math.atan2(u-x,v-z)}
    }
    distance -= length
  }
  return null
}

export function dragPosition(item, start, end) {
  const snap = n => Math.round(n*1000)/1000
  return {east:snap(item.east+end.x-start.x),south:snap(item.south+end.z-start.z)}
}
