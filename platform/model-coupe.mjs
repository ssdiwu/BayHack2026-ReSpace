const orange = 0xff4b16, ember = 0xc52a0a, carbon = 0x13171e, black = 0x080c11
const silver = 0xd4d8d9, glass = 0x1a2938, ice = 0xd9faff
const axles = [-1.43,1.39], halfPi = Math.PI/2

function wheel(k,x,s) {
  const center = z=>[x,.372,s*z], angle = [halfPi,0,0]
  k.disc(center(.82),.362,.19,black,'rubber',angle)
  k.ring(center(.89),.323,.049,0x22252a,'rubber')
  k.ring(center(.934),.308,.004,0x323439,'rubber')
  k.disc(center(.93),.275,.013,carbon,'alloy',angle)
  k.disc(center(.94),.218,.008,0x797e81,'alloy',angle)
  k.ring(center(.945),.264,.017,0x343b46,'alloy')
  k.ring(center(.958),.273,.006,silver,'alloy')
  k.box([x-.157,.38,s*.946],[.067,.205,.019],0xf44614,'paint',[0,0,.1])
  const radial = (r,a,z)=>[x+r*Math.cos(a),.372+r*Math.sin(a),s*z]
  for (let j=0;j<5;j++) {
    const a = j*Math.PI*.4
    for (const sign of [-1,1]) {
      const tip = a+sign*.183+.09
      k.patch([[radial(.051,a-.22,.967),radial(.051,a+.22,.967)],
        [radial(.15,a+sign*.085-.103,.955),radial(.15,a+sign*.085+.103,.955)],
        [radial(.268,tip-.05,.96),radial(.268,tip+.05,.96)]],silver,'alloy')
      k.rod(radial(.05,a,.956),radial(.263,tip,.953),.017,carbon,'alloy',.011,5)
    }
    k.rod(radial(.038,a,.967),radial(.038,a,.975),.006,silver,'alloy',.006,6)
  }
  k.disc(center(.959),.057,.02,0x343843,'alloy',angle)
  k.disc(center(.972),.024,.006,orange,'paint',angle)
}

// Longitudinal stations: deck height and half beam. Cut real semicircular wheel wells
// into both side skins, retaining separate shoulder and hood creases above the cut.
const stations = [
  [-2.29,.78,.67],[-2.24,.856,.797],[-2.12,.892,.88],[-1.86,.934,.921],
  [-1.45,.964,.948],[-.96,.941,.915],[-.38,.923,.895],[.37,.899,.89],
  [.91,.883,.913],[1.4,.857,.937],[1.76,.802,.919],[2.03,.74,.88],
  [2.18,.69,.808],[2.27,.65,.701],[2.3,.62,.584]
]
function section(x) {
  const i = stations.findIndex(([u])=>x<=u)
  if (i<=0) return stations[i===0?0:stations.length-1].slice(1)
  const a = stations[i-1], b = stations[i]
  const t = (x-a[0])/(b[0]-a[0])
  return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
}
function skin(k,s) {
  const xs = stations.map(([x])=>x)
  for (const x of axles) {
    xs.push(x-.412,x+.412)
    for (let j=0;j<=24;j++) xs.push(x+.409*Math.cos(j*Math.PI/24))
    wheel(k,x,s)
    const arch = []
    for (let j=0;j<=24;j++) {
      const a = j*Math.PI/24, u = x+.411*Math.cos(a)
      arch.push([u,.37+.411*Math.sin(a),s*(section(u)[1]+.012)])
    }
    k.path(arch,.012,orange,'paint',32)
    k.patch(arch.map(([u,y,z])=>[[u,y,z],[u,y,s*.69]]),black,'rubber')
  }
  const body = [], top = []
  for (const x of xs.sort((a,b)=>a-b)) {
    const [h,w] = section(x), dist = Math.min(...axles.map(u=>Math.abs(x-u)))
    const bottom = dist<=.40901 ? .37+Math.sqrt(Math.max(0,.409**2-dist**2)) : .158
    const bulge = Math.max(0,1-dist/.71)
    const belt = Math.max(bottom+.052,h-.091+.066*bulge)
    const point = (y,z)=>[x,y,z*s]
    body.push([point(bottom,w-(bottom>.2?-.012:.061)),point(bottom+(belt-bottom)*.21,w-.015),
      point(bottom+(belt-bottom)*.78,w+.004),point(belt,w+.01),point(belt+.036,w-.005),
      point(h+.035*bulge,w-.068),point(h+.042*bulge,w-.135)])
    top.push([point(h+.042*bulge,w-.135),point(h+.024*bulge,w-.204),point(h-.015,w*.6),point(h+.004,w*.48),point(h+.022,0)])
  }
  k.patch(body,orange,'paint')
  k.patch(top,orange,'paint')
  k.box([-.02,.159,s*.86],[1.97,.073,.124],carbon,'alloy')
  k.path([[-1,.22,s*.904],[-.57,.187,s*.923],[.66,.189,s*.924],[.98,.225,s*.909]],.018,ember,'paint')
  k.path([[-.62,.89,s*.908],[-.68,.61,s*.906],[-.69,.34,s*.895],[-.54,.268,s*.894],[.72,.25,s*.897],[.92,.34,s*.904],[.94,.84,s*.93]],.004,carbon)
  k.box([-.425,.756,s*.907],[.19,.023,.012],black,'alloy',[0,0,-.042])
  k.box([-.425,.762,s*.917],[.153,.008,.008],silver,'alloy')
  k.patch([[[-1.005,.32,s*.919],[-.93,.292,s*.925]],[[-.952,.662,s*.934],[-.738,.71,s*.918]]],carbon,'alloy')
  k.rod([.681,.946,s*.756],[.71,1.015,s*.953],.027,carbon,'alloy')
  k.orb([.696,1.044,s*.961],[.121,.05,.078],orange,'paint')
  k.orb([.675,1.027,s*.968],[.138,.032,.078],black,'glass')
  k.path([[.78,1.037,s*1.015],[.707,1.042,s*1.039],[.65,1.043,s*1.033]],.005,ice,'lit')
}

function canopy(k,s) {
  // x, crown, roof edge, shoulder width; one continuous fastback glasshouse.
  const roof = [[-1.81,.945,.67,.75],[-1.52,1.043,.652,.783],[-1.18,1.209,.633,.804],
    [-.844,1.356,.617,.812],[-.604,1.421,.607,.82],[-.284,1.45,.608,.82],
    [.04,1.435,.608,.818],[.271,1.375,.616,.816],[.492,1.241,.64,.809],
    [.747,1.066,.69,.805],[.968,.872,.752,.798]]
  const pane = [], side = [], rails = [], sill = []
  for (const [x,y,a,b] of roof) {
    const h = section(x)[0]-.022, edge = Math.max(h,y-.069)
    pane.push([[x,y,0],[x,y-.013,s*a*.64],[x,y-.034,s*a*.91],[x,edge,s*a]])
    const upper = [x,edge,s*a], lower = [x,h,s*b]
    side.push([upper,[x,h+(edge-h)*.53,s*((a+b)*.5+.019)],lower])
    rails.push(upper); sill.push(lower)
  }
  k.patch(pane,glass,'glass')
  k.patch(side.slice(3),0x13202a,'glass')
  k.patch(side.slice(0,4),orange,'paint')
  k.path(rails,.023,orange,'paint',44)
  k.path(sill,.016,carbon,'alloy',36)
  k.path(sill.map(([x,y,z])=>[x,y+.011,z+s*.009]),.005,silver,'alloy',32)
  k.path([[-.406,1.39,s*.613],[-.477,1.17,s*.738],[-.547,.907,s*.822]],.024,carbon,'alloy')
  k.path([[-.839,1.284,s*.619],[-.998,1.112,s*.738],[-1.229,.932,s*.815]],.034,orange,'paint')
  k.path([[.949,.901,s*.707],[1.423,.886,s*.642],[1.773,.817,s*.589],[2.094,.732,s*.49]],.006,ember,'paint')
}

export function coupe(k) {
  k.box([0,.273,0],[4.31,.26,1.36],black,'rubber')
  for (const s of [-1,1]) {
    skin(k,s)
    canopy(k,s)
    for (const front of [true,false]) {
      const x = front?2.3:-2.29, h = front?.62:.78, w = front?.584:.67
      k.patch([[[x,.158,0],[x,h+.022,0]],[[x,.158,w*s],[x,h,w*s]]],orange,'paint')
    }
    const lamp = [[2.305,.519,s*.358],[2.296,.546,s*.587],[2.247,.568,s*.743],[2.14,.611,s*.843],[1.959,.677,s*.904]]
    k.path(lamp,.045,black,'glass')
    k.path(lamp.map(([x,y,z])=>[x+.026,y+.026,z+s*.031]),.013,ice,'lit')
    for (let j=0;j<3;j++) k.box([2.346,.512,s*(.424+j*.057)],[.009,.018,.032],ice,'lit')
    k.patch([[[2.306,.21,0],[2.306,.428,0]],[[2.306,.21,s*.476],[2.306,.428,s*.341]]],black,'rubber')
    for (let j=0;j<5;j++) k.box([2.31,.24+j*.037,s*(.199-j*.009)],[.009,.01,.398-j*.018],0x313842,'alloy')
    k.patch([[[2.31,.222,s*.518],[2.31,.448,s*.45]],[[2.206,.222,s*.796],[2.222,.448,s*.778]]],carbon,'alloy')
    k.path([[2.315,.166,0],[2.319,.166,s*.557],[2.207,.16,s*.819],[1.889,.152,s*.924]],.032,carbon,'alloy')
    k.path([[-2.306,.686,0],[-2.305,.686,s*.67],[-2.224,.682,s*.839],[-1.962,.706,s*.929]],.044,black,'glass')
    k.path([[-2.349,.697,0],[-2.349,.697,s*.675],[-2.25,.7,s*.871],[-1.983,.72,s*.967]],.015,0xff2438,'lit')
    k.box([-2.292,.261,s*.328],[.045,.174,.665],carbon,'alloy')
    k.disc([-2.334,.253,s*.522],.071,.094,silver,'alloy',[0,0,halfPi])
    k.disc([-2.384,.253,s*.522],.059,.006,black,'rubber',[0,0,halfPi])
  }
  k.box([-2.303,.475,0],[.033,.133,.49],black,'alloy')
  k.box([2.314,.533,0],[.017,.049,.049],silver,'alloy',[Math.PI/4,0,0])
}
