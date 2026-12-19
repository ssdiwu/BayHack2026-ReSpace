import * as THREE from 'three'
import {RoundedBoxGeometry} from './vendor/addons/geometries/RoundedBoxGeometry.js'

const {PI,sin,cos,abs,pow,sign}=Math
const full=PI*2
const curve=(value,exponent)=>sign(value)*pow(abs(value),exponent)
const vector=(...xyz)=>new THREE.Vector3(...xyz)
const paint=options=>new THREE.MeshStandardMaterial(options)
let seed=16321
function noise() {
  seed=(seed*16807)%2147483647
  return seed/2147483647
}
export function texture(width,height,draw) {
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  draw(canvas.getContext('2d'),width,height)
  const map=new THREE.CanvasTexture(canvas)
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=8
  return map
}
function grain(wood) {
  return texture(1024,1024,(ctx,width,height)=>{
    const pixels=ctx.createImageData(width,height)
    const bands=Array.from({length:width},noise)
    for(let row=0;row<height;row++)for(let col=0;col<width;col++) {
      const index=(row*width+col)*4
      const angle=full*row/height
      let shade
      if(wood) {
        const phase=col+4*sin(angle+col*.012)+1.9*sin(angle*2-col*.027)+.6*sin(angle*3+col*.08)
        shade=168+11*sin(phase*.16)+6*cos(phase*.37)+17*bands[Math.floor(phase+width)%width]+noise()*13
        shade-=18*pow(.5+.5*cos(phase*.83),9)
      } else {
        const warp=cos((col+.55*sin(row*.16))*PI/3)
        const weft=cos((row+.4*cos(col*.13))*PI/3)
        const yarn=(Math.floor(col/6)+Math.floor(row/6))%2?warp:weft
        shade=176+32*yarn+13*(warp+weft)+58*(noise()-.38)+23*bands[col]
        if(noise()<.035)shade-=noise()*93
      }
      pixels.data.set([shade,shade,shade,255],index)
    }
    ctx.putImageData(pixels,0,0)
  })
}
const weave=grain(false), timber=grain(true)
weave.repeat.set(3.4,3.4)
timber.repeat.set(1,1.25)
export const walnut=paint({map:timber,bumpMap:timber,bumpScale:.00055,color:0x9a613d,roughness:.49})
const upholstery=new THREE.MeshPhysicalMaterial({map:weave,color:0xef793d,bumpMap:weave,bumpScale:.0019,
  sheen:1,sheenRoughness:.75,sheenColor:0xffad72,roughness:.92})
const cord=paint({color:0x9b4422,roughness:.8})
const thread=paint({color:0xffca93,roughness:.82})
const bronze=paint({color:0xd99d55,metalness:.72,roughness:.29})
const feet=paint({color:0x23211e,roughness:.8})
const linen=paint({color:0xeaddc2,map:weave,bumpMap:weave,bumpScale:.002,roughness:.93})
function part(root,geometry,material) {
  const mesh=new THREE.Mesh(geometry,material)
  mesh.castShadow=mesh.receiveShadow=true
  root.add(mesh)
  return mesh
}
function surface(root,material,around,across,point,uv) {
  const positions=[],indices=[],coords=[]
  for(let row=0;row<=across;row++)for(let col=0;col<=around;col++) {
    const along=col/around,latitude=row/across
    const pos=point(along,latitude)
    positions.push(...pos.toArray())
    coords.push(...uv(pos,along,latitude))
    if(row===across||col===around)continue
    const first=row*(around+1)+col,below=first+around+1
    indices.push(first,below,first+1,first+1,below,below+1)
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const normals=geometry.attributes.normal
  for(let row=0;row<=across;row++) {
    const first=row*(around+1),last=first+around
    const normal=vector().fromBufferAttribute(normals,first).add(vector().fromBufferAttribute(normals,last)).normalize()
    normals.setXYZ(first,...normal.toArray())
    normals.setXYZ(last,...normal.toArray())
  }
  return part(root,geometry,material)
}
function rounded(root,material,dimensions,position,radius=.012) {
  const mesh=part(root,new RoundedBoxGeometry(...dimensions,4,radius),material)
  if(material===walnut) {
    const {position:vertices,uv}=mesh.geometry.attributes
    for(let index=0;index<uv.count;index++)
      uv.setXY(index,(vertices.getY(index)+vertices.getZ(index))*.95,vertices.getX(index))
  }
  mesh.position.set(...position)
  return mesh
}
function rail(root,points,radius,material=walnut) {
  const path=new THREE.CatmullRomCurve3(points.map(entry=>vector(...entry)))
  const geometry=new THREE.TubeGeometry(path,40,radius,18,false)
  const mesh=part(root,geometry,material)
  const uv=geometry.attributes.uv
  for(let index=0;index<uv.count;index++)uv.setXY(index,uv.getY(index)*.25,uv.getX(index))
  return mesh
}
function foot(root,start,end,lower,upper,material) {
  const from=vector(...start),to=vector(...end)
  const direction=to.clone().sub(from)
  const mesh=part(root,new THREE.CylinderGeometry(upper,lower,direction.length(),32),material)
  mesh.position.lerpVectors(from,to,.5)
  mesh.quaternion.setFromUnitVectors(vector(0,1,0),direction.normalize())
}
function seam(root,point,radius,material,stitches=false) {
  const path=new THREE.CatmullRomCurve3(Array.from({length:192},(_,index)=>point(index/192)),true)
  path.arcLengthDivisions=1024
  part(root,new THREE.TubeGeometry(path,600,radius,8,true),material)
  if(!stitches)return
  const count=Math.floor(path.getLength()/.008)
  const mesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.00048,.00048,.004,5),thread,count)
  const dummy=new THREE.Object3D()
  for(let index=0;index<count;index++) {
    dummy.position.copy(path.getPointAt(index/count))
    dummy.quaternion.setFromUnitVectors(vector(0,1,0),path.getTangentAt(index/count))
    dummy.updateMatrix()
    mesh.setMatrixAt(index,dummy.matrix)
  }
  root.add(mesh)
}
function cushion(root,back,width,material) {
  const shape=(along,latitude)=>{
    const angle=full*along,arc=PI*(latitude-.5)
    const band=curve(cos(arc),back?.48:.56)
    const side=curve(cos(angle),.53)*band
    const front=curve(sin(angle),.53)*band
    const altitude=curve(sin(arc),.60)
    const ripple=.0016*sin(68*side+front*6)*pow(abs(front),8)*(1-abs(altitude))
    if(back) {
      const depth=-.247+.121*side*side+.086*front-.051*altitude+.012*cos(PI*altitude)
      return vector(width*side*(1-.052*altitude),.637+.213*altitude-.022*side*side,depth+ripple)
    }
    return vector(width*side*(1+.04*front),.389+.087*altitude+.022*front-.012*altitude*(1-side*side)*(1-front*front)+ripple,.045+.308*front)
  }
  const cushion=surface(root,material,160,80,shape,(pos,along,latitude)=>{
    if(back)return [pos.x+pos.z*.19,pos.y+.6*pos.z]
    return [pos.x+pos.y*.32,pos.z+pos.y*.52]
  })
  cushion.material.side=THREE.DoubleSide
  const edging=material===upholstery?cord:linen
  seam(root,along=>shape(along,back?.79:.78),.0026,edging)
  seam(root,along=>shape(along,back?.763:.755),.0007,edging,true)
  seam(root,along=>shape(along,.24),.002,edging)
  if(back) {
    for(const side of [-1,1]) {
      const line=Array.from({length:40},(_,index)=>{
        const latitude=.30+index/39*.49
        const altitude=curve(sin(PI*(latitude-.5)),.60)
        const horizontal=.66+.055*altitude
        const angle=Math.acos(curve(side*horizontal/pow(cos(PI*(latitude-.5)),.48),1/.53))
        const pos=shape(angle/full,latitude)
        pos.z+=.0006
        return pos.toArray()
      })
      rail(root,line,.00125,edging)
    }
  }
}
function bentArm(root,side) {
  const path=new THREE.CatmullRomCurve3([
    [.323,.557,.266],[.34,.579,.205],[.354,.591,.06],[.357,.608,-.097],
    [.334,.644,-.196],[.275,.677,-.264],[.21,.691,-.311]
  ].map(([x,y,z])=>vector(side*x,y,z)))
  surface(root,walnut,36,84,(around,along)=>{
    const tangent=path.getTangentAt(along),outward=vector(0,1,0).cross(tangent).normalize()
    const vertical=tangent.clone().cross(outward).normalize()
    const tip=Math.min(1,along*22,(1-along)*20)
    const scale=Math.sqrt(1-(1-tip)**2)
    return path.getPointAt(along)
      .addScaledVector(outward,curve(cos(around*full),.65)*.037*scale)
      .addScaledVector(vertical,curve(sin(around*full),.65)*.019*scale)
  },(pos,around,along)=>[around*.34,along])
}
function buildChair() {
  const root=new THREE.Group()
  walnut.side=THREE.DoubleSide
  cushion(root,false,.31,upholstery)
  cushion(root,true,.307,upholstery)
  for(const side of [-1,1]) {
    bentArm(root,side)
    const front=[side*.315,.008,.313],back=[side*.316,.008,-.322]
    foot(root,front,[side*.335,.568,.186],.017,.027,walnut)
    foot(root,back,[side*.312,.638,-.196],.018,.028,walnut)
    for(const pos of [front,back]) {
      foot(root,[pos[0],0,pos[2]],pos,.015,.017,feet)
      foot(root,pos,[pos[0],.021,pos[2]],.0176,.018,bronze)
    }
    rail(root,[[side*.317,.31,.25],[side*.315,.282,.07],[side*.308,.275,-.123],[side*.306,.30,-.255]],.026)
    rail(root,[[side*.267,.28,-.17],[side*.266,.392,-.241],[side*.259,.548,-.277],[side*.224,.69,-.306]],.021)
    for(const [depth,height] of [[.237,.312],[-.27,.282]]) {
      const offset=side*(depth>0?.326:.314)
      foot(root,[offset,height,depth],[offset+side*.028,height,depth],.009,.009,bronze)
      foot(root,[offset+side*.028,height,depth],[offset+side*.029,height,depth],.0035,.0035,feet)
    }
  }
  for(const depth of [-.21,.02,.235]) {
    const level=.29+depth*.06
    rounded(root,walnut,[.642,.043,.065],[0,level,depth],.013)
  }
  rail(root,[[-.26,.684,-.277],[-.154,.686,-.335],[0,.69,-.365],[.154,.686,-.335],[.26,.684,-.277]],.025)
  rounded(root,bronze,[.042,.018,.003],[.211,.307,.269],.001)
  return root
}
const shadowTexture=texture(256,256,ctx=>{
  const gradient=ctx.createRadialGradient(128,128,0,128,128,127)
  gradient.addColorStop(0,'#150c07d5')
  gradient.addColorStop(.48,'#24170f78')
  gradient.addColorStop(1,'#2b1e1400')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,256,256)
})
export function contact(parent,x,y,z,width,depth,opacity=.55) {
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(width,depth),new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,opacity,depthWrite:false}))
  shade.userData.shade=true
  shade.rotation.x=-PI/2
  shade.position.set(x,y,z)
  parent.add(shade)
}
const master=buildChair()
export function lounge(parent,level=0,rotation=0) {
  const base=new THREE.Group()
  base.add(master.clone())
  base.position.y=level
  base.rotation.y=rotation
  contact(base,0,.002,0,1.2,1.03,.5)
  for(const side of [-1,1])for(const end of [-1,1])contact(base,side*.315,.003,end*.318,.124,.105,.84)
  parent.add(base)
  return base
}
export function sofa(parent) {
  rounded(parent,walnut,[2.21,.1,.84],[0,.17,0],.032)
  for(const side of [-1,1]) {
    for(const end of [-1,1])foot(parent,[side*1.035,.012,end*.41],[side*.97,.18,end*.35],.026,.039,walnut)
    const half=new THREE.Group()
    cushion(half,false,.49,linen)
    cushion(half,true,.49,linen)
    half.scale.set(1,1.07,1.2)
    half.position.set(side*.493,-.058,.008)
    parent.add(half)
    rounded(parent,linen,[.184,.417,.895],[side*1.058,.404,0],.086)
  }
  rounded(parent,linen,[2.25,.174,.925],[0,.254,0],.074)
  contact(parent,0,.028,0,2.8,1.48)
}
