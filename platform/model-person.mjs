import * as T from '../workbench/vendor/three.module.min.js'
import {kit} from './model-kit.mjs'

const coats=[0x263844,0xcd7952,0xe0d8bd,0x306557,0x516c8a,0x8d4251,0xb4956e,0x44435a]
const hair=[0x251a15,0x423027,0x141823,0x73503c,0xb3a398]
const skins=[0xbd7653,0xe1ad87,0x91563b,0xf2c9a8,0x774530]
const trousers=[0x233442,0x252327,0x43494e,0x80654c,0x1a202b]
const light=0xeee8da, dark=0x171a21

// Each rigid section is one batch. Walk is sampled, never integrated, for timeline scrubbing.
export function personModel(seed=0) {
  const n = Math.abs(Math.trunc(seed)) || 0
  const skin=skins[n%5], coat=coats[n%8], cap=hair[(n*3+1)%5], pants=trousers[(n*7+3)%5]
  const slender=n%3===1, long=n%4===1, bag=n%4===2
  const root=new T.Group(), body=kit(), arms=[], legs=[], shins=[]
  root.scale.set((slender?.89:1)+(n%7)*.01,.91+((n*7)%13)*.013,.96)
  const torso = new T.Group()
  root.add(torso)
  body.rod([0,.89,0],[0,1.4,0],.175,coat,undefined,.206,12)
  body.orb([0,1.386,0],[.234,.098,.174],coat)
  body.orb([0,.895,0],[.184,.127,.156],pants)
  body.rod([0,1.409,0],[0,1.562,0],.071,skin)
  body.orb([0,1.626,.023],[.111,.143,.139],skin)
  body.orb([0,1.686,.003],[.117,.108,.145],cap)
  body.orb([0,1.633,-.065],[.109,.133,.085],cap)
  body.orb([0,1.609,.155],[.017,.023,.021],skin)
  if(long) body.orb([0,1.519,-.127],[.131,.213,.068],cap)
  else if(n%6===3) body.orb([0,1.721,.085],[.132,.022,.145],coat)
  for(const s of [-1,1]) {
    body.orb([s*.108,1.601,.019],[.019,.035,.022],skin)
    body.orb([s*.045,1.636,.15],[.012,.008,.005],dark)
    if(n%3===0) body.orb([s*.049,1.642,.149],[.049,.029,.012],dark)
    body.rod([s*.079,1.435,.137],[0,1.204,.203],.008,bag?dark:light)
    const arm=kit(), thigh=kit(), calf=kit()
    arm.rod([0,0,0],[s*.041,-.302,-.033],.071,coat,undefined,.056)
    arm.orb([0,0,0],[.073,.081,.083],coat)
    arm.rod([s*.041,-.287,-.033],[s*.026,-.548,.074],.057,n%2?coat:skin,undefined,.037)
    arm.orb([s*.024,-.599,.086],[.041,.072,.046],skin)
    thigh.rod([0,0,0],[s*.012,-.405,.018],.094,pants,undefined,.071)
    calf.orb([0,0,0],[.072,.072,.072],pants)
    calf.rod([0,0,0],[0,-.379,-.02],.074,pants,undefined,.046)
    calf.orb([0,-.404,.041],[.069,.058,.137],n%3?dark:light)
    calf.box([0,-.443,.04],[.122,.048,.26],n%3===2?dark:light)
    const a=arm.mesh(), l=thigh.mesh(), c=calf.mesh()
    a.position.set(s*.202,1.375,0)
    l.position.set(s*.092,.867,0)
    c.position.set(s*.012,-.405,.018)
    torso.add(a); root.add(l); l.add(c)
    arms.push(a); legs.push(l); shins.push(c)
  }
  if(bag) {
    body.box([0,1.19,-.22],[.286,.399,.174],dark)
    body.box([0,1.108,-.306],[.232,.178,.06],0x665348)
  }
  body.box([0,1.155,.201],[.079,.108,.01],light)
  body.box([0,1.182,.21],[.068,.021,.004],0x387560)
  const trunk=body.mesh()
  trunk.scale.z=.84
  torso.add(trunk)
  root.userData.walk=phase=>{
    const stride=Math.sin(phase)
    let hip=0
    torso.rotation.y=.104*stride
    torso.rotation.z=.022*stride
    for(let i=0;i<2;i++) {
      const step=i?stride:-stride
      arms[i].rotation.x=.396*step
      legs[i].rotation.x=-.393*step
      shins[i].rotation.x=.30*Math.max(0,-step)
      // Project knee and the lower of toe/heel onto Y; move both hips as one.
      const thigh=legs[i].rotation.x, shin=thigh+shins[i].rotation.x
      const knee=.405*Math.cos(thigh)+.018*Math.sin(thigh)
      const sole=.467*Math.cos(shin)+(shin>0?.17:-.09)*Math.sin(shin)
      hip=Math.max(hip,knee+sole)
    }
    for(const leg of legs) leg.position.y=hip
    torso.position.y=hip-.872
  }
  root.userData.walk(0)
  return root
}
