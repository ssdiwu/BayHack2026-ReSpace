import * as T from '../workbench/vendor/three.module.min.js'

export function generator(seed) {
  return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
}

// Four courses of terrazzo, decking or acoustic panels per repeat. The map is
// generated in memory so the district also works offline and without a DOM.
export function paving(width, depth, venue) {
  const wood = venue === 'tea' || venue === 'store'
  const [color, roughness, tile] = {
    expo: [0x707e87, .28, 1.5], tech: [0xb7c5cf, .28, 1.2], tea: [0xc49563, .58, 1.6],
    mall: [0xd6cdbd, .27, 1.25], store: [0xb89571, .47, 1.4], stage: [0x404552, .72, 1]
  }[venue]
  const random = generator(316), size = 512, pixels = new Uint8Array(size*size*4)
  const grain = Array.from({length:size}, () => random()*16)
  for (let y=0; y<size; y++) {
    const row = Math.floor(y / (wood ? 32 : 128))
    for (let x=0; x<size; x++) {
      const u = (x + (wood ? row*42 : 0))%128, v = y%(wood ? 32 : 128)
      const pattern = wood ? grain[y]+4*Math.sin(y+Math.sin(x*.05)) : 3*Math.sin(x*.049+y*.012)*Math.cos(.061*y)
      const luma = 228 + pattern + random()*10 + 3*Math.sin(row*7+Math.floor(x/128))
      const i = (y*size+x)*4
      pixels.fill(u===0 || v===0 ? 110 : u===1 || v===1 ? 250 : Math.min(255,luma), i, i+3)
      pixels[i+3] = 255
    }
  }
  const map = new T.DataTexture(pixels,size,size)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(width/(tile*4), depth/(tile*4))
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  const mesh = new T.Mesh(new T.PlaneGeometry(width,depth),new T.MeshStandardMaterial({color,map,roughness,metalness:.09}))
  mesh.name = 'floor'
  mesh.rotation.x = -Math.PI/2
  mesh.position.set(width/2,0,depth/2)
  mesh.receiveShadow = true
  return mesh
}

// Instance colours vary independently from the shared surface finish. Static
// fittings and distant buildings never enter the shadow caster pass.
export function kit(group) {
  const batches = new Map(), up = new T.Vector3(0,1,0)
  const materials = {
    stone: () => new T.MeshStandardMaterial({roughness:.72}),
    alloy: () => new T.MeshStandardMaterial({metalness:.72,roughness:.29}),
    glass: () => new T.MeshStandardMaterial({metalness:.47,roughness:.13,transparent:true,opacity:.36,depthWrite:false}),
    luminous: () => new T.MeshBasicMaterial({toneMapped:false}),
    skyline: () => new T.MeshLambertMaterial(),
    foliage: () => new T.MeshLambertMaterial({flatShading:true})
  }
  const geometry = {
    box: () => new T.BoxGeometry(),
    rod: () => new T.CylinderGeometry(.5,.5,1,12),
    crown: () => new T.DodecahedronGeometry(.5),
    ring: () => new T.TorusGeometry(1,.035,6,64)
  }
  function place(shape, finish, color, position, size, rotation = new T.Quaternion()) {
    const key = `${shape}:${finish}`
    if (!batches.has(key)) batches.set(key,{shape,finish,items:[]})
    batches.get(key).items.push([new T.Matrix4().compose(position,rotation,size),color])
  }
  function frame(west=false, depth=0) {
    const orientation = new T.Quaternion().setFromAxisAngle(up,west ? Math.PI/2 : 0)
    const point = (x,y,z) => west ? new T.Vector3(z,y,depth-x) : new T.Vector3(x,y,z)
    function part(x,y,z,w,h,d,color,finish='stone',shape='box',angle=0) {
      const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),angle).premultiply(orientation)
      place(shape,finish,color,point(x,y,z),new T.Vector3(w,h,d),q)
    }
    function beam(a,b,r,color,finish='alloy') {
      const start = point(...a), end = point(...b), axis = end.clone().sub(start)
      place('rod',finish,color,start.lerp(end,.5),new T.Vector3(r,axis.length(),r),new T.Quaternion().setFromUnitVectors(up,axis.normalize()))
    }
    function sign(x,y,z,w,h,text,accent='#9afce9') {
      part(x,y,z-.07,w,h,.12,0x111921,'alloy')
      if (typeof document === 'undefined') return
      const canvas = document.createElement('canvas')
      canvas.width = 1024
      canvas.height = Math.round(1024*h/w)
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const gradient = ctx.createLinearGradient(0,0,1024,canvas.height)
      gradient.addColorStop(0,'#1b303a')
      gradient.addColorStop(1,'#0c141c')
      ctx.fillStyle = gradient
      ctx.fillRect(0,0,1024,canvas.height)
      ctx.fillStyle = accent
      for (let i=0;i<3;i++) {
        ctx.beginPath()
        const left = 42+i*33
        ctx.moveTo(left,canvas.height*.8)
        ctx.lineTo(left+32,canvas.height*.2)
        ctx.lineTo(left+54,canvas.height*.2)
        ctx.lineTo(left+22,canvas.height*.8)
        ctx.fill()
      }
      ctx.textBaseline = 'middle'
      ctx.font = `600 ${Math.round(canvas.height*.56)}px Arial, 'Microsoft YaHei', sans-serif`
      ctx.fillStyle = '#f6ffff'
      ctx.fillText(text,190,canvas.height*.54,795)
      const map = new T.CanvasTexture(canvas)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 4
      const mesh = new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}))
      mesh.quaternion.copy(orientation)
      mesh.position.copy(point(x,y,z))
      group.add(mesh)
    }
    return {part,beam,sign}
  }
  function finish() {
    for (const [name,{shape,finish,items}] of batches) {
      const mesh = new T.InstancedMesh(geometry[shape](),materials[finish](),items.length)
      mesh.name = name
      mesh.castShadow = ['stone','alloy','foliage'].includes(finish)
      mesh.receiveShadow = mesh.castShadow
      items.forEach(([matrix,color],i) => {
        mesh.setMatrixAt(i,matrix)
        mesh.setColorAt(i,new T.Color(color))
      })
      group.add(mesh)
    }
  }
  return {frame,finish}
}
