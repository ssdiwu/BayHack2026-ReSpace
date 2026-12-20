import { Group } from '../workbench/vendor/three.module.min.js'
import { kit, generator, paving } from './venue-kit.mjs'
import { halls } from './venue-halls.mjs'

function skyline({part},width,depth,random) {
  const facades = [0x52667c,0x72899a,0x738898,0x647787,0x819ba7,0xb0aaa2]
  for (let ring=0;ring<2;ring++) {
    const count = ring ? 30 : 19
    for (let i=0;i<count;i++) {
      const angle = (i+ring*.5)*Math.PI*2/count
      const distance = (ring ? 73 : 39)+random()*9
      const x = width/2+Math.cos(angle)*(distance+width/2)
      const z = depth/2+Math.sin(angle)*(distance+depth/2)
      const h = 9+random()*(ring ? 59 : 23), w = 6+random()*5, d = 7+random()*5
      const color = facades[Math.floor(random()*facades.length)]
      part(x,h/2,z,w,h,d,color,'skyline')
      part(x,h+.78,z,w*.63,1.56,d*.67,0x495663,'skyline')
      if (i%3===0) part(x,h+3,z,.14,6,.14,0x596875,'skyline')
      for (let y=2;y<h;y+=2.9) {
        part(x,y,z,w+.14,.26,d+.14,0x354752,'skyline')
        if (random()>.56) {
          const light = random()>.4 ? 0xfadcb2 : 0xb9dcec
          part(x+w*(random()-.5)*.51,y-.73,z,w*.32,.75,d+.07,light,'luminous')
          part(x,y-.73,z+d*(random()-.5)*.51,w+.07,.75,d*.31,light,'luminous')
        }
      }
      for (let j=1;j<6;j++) part(x+w*(j/6-.5),h/2,z,.085,h,d+.09,0xb0bec7,'skyline')
    }
  }
}

function gardens({part,beam},width,depth,random,tea) {
  function tree(x,z,h) {
    const bark = 0x574230
    beam([x,-.15,z],[x,h*.72,z],.17,bark,'stone')
    for (let j=0;j<7;j++) {
      const a=j*2.4, r=h*(.04+random()*.2)
      const tx=x+Math.sin(a)*r, tz=z+Math.cos(a)*r, ty=h-r*.72
      beam([x,h*(.41+random()*.23),z],[tx,ty,tz],.074,bark,'stone')
      for (let k=0;k<4;k++) {
        const s=h*(.14+.16*random())
        const color = (tea ? [0x496445,0x70834a,0x9cad52,0xc0ad57] : [0x294838,0x3e6644,0x557848,0x748e55])[k]
        part(tx+random()*.84-.42,ty+k*.17,tz+random()*.84-.42,s,s*.8,s*.85,color,'foliage','crown',random()*3)
      }
    }
  }
  for (let x=-14;x<width+15;x+=4.5) tree(x,-9-random()*4,3.8+random()*3.8)
  for (let z=0;z<depth+12;z+=4.5) tree(-9-random()*4,z,4+random()*3.5)
  for (let x=-8;x<width+12;x+=5) tree(x,depth+15+random()*2,3.2+random()*2.2)
  for (let z=-6;z<depth+10;z+=5) tree(width+15+random()*2,z,3.1+random()*2)
  for (let i=0;i<4;i++) {
    const east = i%2===1, far=i>=2
    const x = east ? width+4.4 : far ? width-1 : 1
    const z = east ? far ? depth-1 : 1 : depth+4.4
    const w = east ? 1.12 : 3.6, d = east ? 3.6 : 1.12
    part(x,.04,z,w,.48,d,0x7d8584)
    part(x,.31,z,w+.08,.075,d+.08,0xb2b7ae)
    for (let j=0;j<28;j++) {
      const s=.26+random()*.34
      part(x+(random()-.5)*(w-.32),.39+random()*.15,z+(random()-.5)*(d-.32),s,s,s,random()>.5 ? 0x63814d : 0x365b3c,'foliage','crown')
    }
    if (!far) tree(x,z,2.7)
  }
}

// The south/east cutaway is intentionally low. All positive-height elements
// are outside the study rectangle, including truss braces and light fittings.
function apron({part},w,d,venue) {
  part(w/2,-.37,d/2,300,.25,300,0x333e46,'skyline')
  part(w/2,-.18,d/2,w+18,.3,d+18,0x333f49)
  for(let x=-8;x<w+9;x+=1.5)part(x,-.027,d/2,.016,.004,d+18,0x17232b)
  for(let z=-8;z<d+9;z+=1.5)part(w/2,-.027,z,w+18,.004,.016,0x17232b)
  for(let j=0;j<w+22;j+=2.8){
    part(j-10,-.238,-15,1.4,.01,.12,0xdbe0cb,'skyline')
    part(-15,-.238,j-10,.12,.01,1.4,0xdbe0cb,'skyline')
  }
  for(let j=0;j<w;j+=3){
    part(j+1,-.018,d+1.5,1.5,.008,.038,0xffe6bb,'luminous')
    part(j+1,-.018,d+3.7,1.5,.008,.038,0xffe6bb,'luminous')
  }
  part(w/2,-.12,d/2,w+.35,.22,d+.35,0x313b46,'alloy')
  const light = venue==='tea' || venue==='store' ? 0xffc882 : 0xbcf6ff
  for (const z of [-.055,d+.055]) part(w/2,-.005,z,w+.11,.01,.055,light,'luminous')
  for (const x of [-.055,w+.055]) part(x,-.005,d/2,.055,.01,d+.11,light,'luminous')
  for (let j=0;j<3;j++) {
    const edge = 1.5+j*1.1
    part(w/2,-.028,d+edge,w+14,.004,.046,0x36404b,'skyline')
    part(w+edge,-.028,d/2,.046,.004,d+14,0x36404b,'skyline')
  }
  for (let j=-12;j<Math.max(w,d)+12;j+=3) {
    part(j,-.236,d+11.5,1.4,.01,.1,0xc4c4bf,'skyline')
    part(w+11.5,-.236,j,.1,.01,1.4,0xc4c4bf,'skyline')
  }
}

export function district(venue,width,depth) {
  const style = Object.hasOwn(halls,venue) ? venue : 'expo'
  const group = new Group(), build = kit(group), north = build.frame()
  group.name = `district:${style}`
  group.add(paving(width,depth,style))
  apron(north,width,depth,style)
  skyline(north,width,depth,generator(311))
  gardens(north,width,depth,generator(713),style==='tea')
  halls[style](north,width,false)
  halls[style](build.frame(true,depth),depth,true)
  build.finish()
  return group
}
