import * as T from '../workbench/vendor/three.module.min.js'

const finishes = {
  satin: {roughness:.48,metalness:.14},
  fabric: {roughness:.87},
  rubber: {roughness:.78},
  alloy: {metalness:.82,roughness:.24},
  glass: {metalness:.48,roughness:.13,envMapIntensity:1.6},
  paint: {metalness:.35,roughness:.23,clearcoat:1,clearcoatRoughness:.13},
  display: {transparent:true,opacity:.16,roughness:.12,depthWrite:false}
}
const axis = new T.Vector3(0,1,0)
const cube = new T.BoxGeometry()
const ball = new T.SphereGeometry(1,12,8)
const disk = new T.CylinderGeometry(1,1,1,32)
const origin = [0,0,0]

// Bake component transforms and linear vertex colours together: one draw per finish.
export function kit() {
  const buckets = new Map()
  function add(g,color,type='satin',offset=origin,scale=[1,1,1],rot=origin) {
    if (!buckets.has(type)) buckets.set(type,{p:[],n:[],c:[],idx:[]})
    const {p,n,c,idx} = buckets.get(type)
    const {position,normal} = g.attributes
    const start = p.length/3
    const rgb = new T.Color(color)
    const q = rot.isQuaternion ? rot : new T.Quaternion().setFromEuler(new T.Euler(...rot))
    const matrix = new T.Matrix4().compose(new T.Vector3(...offset),q,new T.Vector3(...scale))
    const normals = new T.Matrix3().getNormalMatrix(matrix), v = new T.Vector3()
    for (let i=0;i<position.count;i++) {
      v.fromBufferAttribute(position,i).applyMatrix4(matrix)
      p.push(v.x,v.y,v.z)
      v.fromBufferAttribute(normal,i).applyNormalMatrix(normals)
      n.push(v.x,v.y,v.z)
      c.push(rgb.r,rgb.g,rgb.b)
    }
    if (g.index) for (const i of g.index.array) idx.push(start+i)
    else for (let i=0;i<position.count;i++) idx.push(start+i)
  }
  function mesh() {
    const group = new T.Group()
    for (const [type,{p,n,c,idx}] of buckets) {
      const g = new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(p,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
      g.setAttribute('color',new T.Float32BufferAttribute(c,3))
      g.setIndex(idx)
      const Material = type==='lit' ? T.MeshBasicMaterial : type==='paint' ? T.MeshPhysicalMaterial : T.MeshStandardMaterial
      const m = new T.Mesh(g,new Material({vertexColors:true,side:T.DoubleSide,...finishes[type]}))
      m.name = type
      m.castShadow = m.receiveShadow = type!=='lit' && type!=='display'
      group.add(m)
    }
    return group
  }
  function rod(a,b,r,color,type,top=r,segments=10) {
    const dir = new T.Vector3(...b).sub(new T.Vector3(...a))
    const center = new T.Vector3(...a).addScaledVector(dir,.5)
    const g = new T.CylinderGeometry(top,r,dir.length(),segments)
    add(g,color,type,center.toArray(),undefined,new T.Quaternion().setFromUnitVectors(axis,dir.normalize()))
  }
  function path(points,r,color,type,segments=points.length*2) {
    const curve = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    add(new T.TubeGeometry(curve,segments,r,6),color,type)
  }
  function patch(rows,color,type) {
    const geo = new T.BufferGeometry(), indices = [], w = rows[0].length
    geo.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3))
    for (let i=0;i<rows.length-1;i++) for (let j=0;j<w-1;j++) {
      const a = i*w+j, b = a+w
      indices.push(a,b,a+1,b,b+1,a+1)
    }
    geo.setIndex(indices)
    geo.computeVertexNormals()
    add(geo,color,type)
  }
  return {add,mesh,path,patch,rod,
    box:(p,size,color,type,rot)=>add(cube,color,type,p,size,rot),
    orb:(p,radii,color,type,rot)=>add(ball,color,type,p,radii,rot),
    disc:(p,r,h,color,type,rot)=>add(disk,color,type,p,[r,h,r],rot),
    ring:(p,r,t,color,type,rot)=>add(new T.TorusGeometry(r,t,8,36),color,type,p,undefined,rot),
    lathe:(profile,color,type,p)=>add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),40),color,type,p)
  }
}

// Preserve the parent's untouched local transform for site placement and turning.
export function fit(group,{width,height,depth}) {
  const bounds = new T.Box3().setFromObject(group,true)
  const size = bounds.getSize(new T.Vector3())
  const center = bounds.getCenter(new T.Vector3())
  group.scale.set(width/size.x,height/size.y,depth/size.z)
  group.position.set(-center.x,-bounds.min.y,-center.z).multiply(group.scale)
  const root = new T.Group()
  root.add(group)
  return root
}
