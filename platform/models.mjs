import * as T from '../workbench/vendor/three.module.min.js'
import {kit,fit} from './model-kit.mjs'
import {coupe} from './model-coupe.mjs'
export {personModel} from './model-person.mjs'

const ink=0x182125, carbon=0x090f12, steel=0xadb5b3, brass=0xd09a5b, oak=0xb87e52
const porcelain=0xf2efde, jade=0x7aaca0, mint=0x54edc9, amber=0xffcf87, sides=[-1,1]
const forward=[Math.PI/2,0,0]

function island(k) {
  k.box([0,.007,0],[.96,.014,.96],ink,'alloy')
  k.box([0,.013,0],[.983,.003,.983],mint,'lit')
  k.box([0,.021,0],[1,.013,1],0x657175,'alloy')
  k.box([0,.028,0],[.997,.002,.997],0x384349)
  k.disc([0,.0295,0],.473,.0015,0x637074,'alloy')
  k.disc([0,.0305,0],.452,.001,0x30383f,'paint')
  k.ring([0,.031,0],.451,.0016,porcelain,'lit',forward)
  k.ring([0,.031,0],.468,.0009,mint,'lit',forward)
  for(let i=0;i<48;i++) {
    const a=i*Math.PI/24
    k.box([.46*Math.sin(a),.031,.46*Math.cos(a)],[.0017,.0008,i%6?.005:.012],i%6?steel:mint,i%6?'alloy':'lit',[0,a,0])
  }
}

function table(k) {
  k.box([0,.065,0],[.9,.13,.88],ink,'alloy')
  k.box([0,.141,0],[.891,.026,.875],amber,'lit')
  k.box([0,.521,0],[.941,.752,.932],0x3e3029)
  for(let i=0;i<35;i++) k.box([(i-17)*.0267,.52,0],[.022,.737,.946],[oak,0xc98e61,0x99623f,0xac7149][i%4])
  for(const s of sides) for(let i=0;i<16;i++) k.box([s*.47,.52,(i-7.5)*.058],[.019,.74,.048],oak)
  k.box([0,.891,0],[.965,.024,.968],brass,'alloy')
  k.box([0,.954,0],[1,.092,1],porcelain,'paint')
  k.box([.288,.63,.484],[.249,.148,.018],ink,'alloy')
  mark(k,.218,.631,.498,.07)
  for(let i=0;i<3;i++) k.box([.317,.656-.023*i,.497],[.102-.016*i,.005,.006],steel)
}

function mark(k,x,y,z,size) {
  for (let i=-1;i<=1;i++) k.box([x+i*size*.295,y,z],[.18*size,(i===0?1:.64)*size,.008],mint,'lit',[0,0,-.35])
}
function wall(k) {
  k.box([0,.49,0],[.984,.98,.7],0x212c30)
  for (const s of sides) {
    k.box([s*.492,.5,0],[.016,1,1],steel,'alloy')
    k.box([s*.476,.5,0],[.005,.98,.82],mint,'lit')
  }
  for(let i=0;i<13;i++) k.box([.2+i*.021,.5,0],[.014,.986,.81],i%3===0?steel:0x657074,'alloy')
  k.box([-.141,.487,.37],[.569,.735,.078],ink,'alloy')
  mark(k,-.15,.602,.42,.211)
  k.box([-.145,.385,.42],[.31,.009,.018],porcelain,'lit')
  for(let i=0;i<8;i++) k.box([-.278+.038*i,.332,.42],[.024,.014,.018],steel)
  k.box([0,.988,0],[1,.024,.953],ink,'alloy')
  k.box([0,.959,0],[.934,.01,.917],porcelain,'lit')
}

function vessel(k,kind) {
  const cup=kind==='cup', pot=kind==='pot', burner=kind==='burner'
  const glaze=cup?porcelain:pot?jade:burner?0x426864:0x922c1e
  const profile=cup?[[0,.1],[.24,.1],[.32,.19],[.416,.6],[.46,.88],[.454,.9],[.416,.892],[.313,.38],[.25,.21],[0,.21]]:
    pot?[[0,.05],[.26,.05],[.409,.175],[.458,.335],[.417,.531],[.284,.702],[.287,.74],[0,.74]]:
    burner?[[0,.1],[.359,.1],[.468,.24],[.503,.42],[.448,.614],[.381,.678],[0,.678]]:
    [[0,.04],[.371,.04],[.429,.091],[.429,.723],[.4,.791],[0,.8]]
  k.lathe(profile,glaze,'paint')
  k.disc([0,.06,0],.256,.12,glaze,'paint')
  if (cup) {
    k.disc([0,.649,0],.372,.009,0x9d561c,'glass')
    k.ring([0,.893,0],.442,.011,brass,'alloy',forward)
    return
  }
  if(pot) {
    k.path([[-.346,.195,0],[-.628,.348,0],[-.732,.69,0],[-.58,.792,0],[-.302,.65,0]],.05,jade,'paint',27)
    k.path([[.291,.327,0],[.555,.451,0],[.684,.71,0],[.794,.8,0]],.076,jade,'paint',18)
    k.rod([.79,.8,0],[.8,.806,0],.058,ink)
  }
  const r=pot?.287:burner?.398:.443, h=pot?.746:burner?.691:.797
  k.lathe([[0,0],[r,0],[r,.047],[r*.8,.104],[r*.43,.137],[0,.143]],burner?brass:glaze,burner?'alloy':'paint',[0,h,0])
  k.ring([0,h,0],r,.013,brass,'alloy',forward)
  k.orb([0,h+.168,0],[.082,.077,.082],brass,'alloy')
  if(burner) for(let i=0;i<16;i++) k.orb([.295*Math.cos(i*.3927),.793,.295*Math.sin(i*.3927)],[.033,.018,.033],ink)
}

function screen(k,poster=false) {
  k.box([0,.034,0],[.61,.068,.68],ink,'alloy')
  k.box([0,.39,-.09],[.1,.71,.077],steel,'alloy')
  k.box([0,.599,0],[1,.802,.08],ink,'alloy')
  k.box([0,.607,.042],[.975,.753,.009],poster?0x10454b:0x142642,'lit')
  for(let i=0;i<23;i++) {
    const t=i/22, y=.518+.112*Math.sin(t*6.28+.6)
    k.box([-.441+.04*i,y,.05],[.031,.09+.246*t,.004],new T.Color(mint).lerp(new T.Color(poster?amber:0x6851eb),t),'lit')
  }
  mark(k,-.35,.86,.056,.095)
  if(poster) for(let i=0;i<3;i++) k.box([-.23,.345-.03*i,.06],[.352-i*.048,.009,.005],porcelain,'lit')
}

function cabinet(k,showcase=false) {
  k.box([0,.132,0],[1,.264,1],showcase?ink:oak)
  k.box([0,.284,0],[.994,.04,.994],brass,'alloy')
  k.box([0,.652,0],[.969,.696,.969],0x8ac9ce,'display')
  for(const x of sides) for(const z of sides) k.box([x*.481,.649,z*.481],[.023,.702,.023],steel,'alloy')
  k.box([0,.979,0],[1,.042,1],carbon,'alloy')
  k.box([0,.949,0],[.933,.018,.933],porcelain,'lit')
  if(showcase) {
    k.disc([0,.359,0],.32,.112,ink,'alloy')
    k.add(new T.OctahedronGeometry(.231),brass,'alloy',[0,.635,0])
  } else k.box([0,.615,0],[.942,.019,.942],steel,'alloy')
}
function speaker(k) {
  k.box([0,.5,0],[.985,1,.88],oak)
  k.box([0,.5,.443],[.957,.984,.084],ink)
  for(const [y,r] of [[.321,.286],[.77,.159]]) {
    k.disc([0,y,.496],r,.04,carbon,'rubber',forward)
    k.ring([0,y,.529],r*.977,.009,brass,'alloy')
    k.ring([0,y,.521],r*.76,r*.099,0x343a41,'rubber')
    k.orb([0,y,.512],[r*.352,r*.352,.054],y>.6?brass:0x34393b,'alloy')
  }
}
function lamp(k) {
  k.disc([0,.022,0],.371,.044,ink,'alloy')
  k.disc([0,.381,0],.027,.73,brass,'alloy')
  k.orb([0,.825,0],[.419,.131,.419],amber,'lit')
  k.lathe([[.491,.803],[.473,.867],[.392,.931],[.277,.97],[.108,.984],[0,.984]],0xe28950,'paint')
  k.disc([0,.99,0],.072,.02,brass,'alloy')
}
function drone(k) {
  k.orb([0,.409,0],[.235,.181,.342],porcelain,'paint')
  k.orb([0,.264,.248],[.117,.111,.131],ink,'alloy')
  k.disc([0,.23,.374],.076,.042,0x344569,'glass',forward)
  for(const x of sides) for(const z of sides) {
    const u=x*.404,v=z*.391
    k.rod([0,.4,0],[u,.482,v],.062,ink,'alloy',.033)
    k.rod([u,.446,v],[u,.604,v],.067,steel,'alloy')
    k.orb([u,.611,v],[.282,.012,.043],carbon,'alloy',[0,x*z*.71,0])
    k.disc([u,.54,v],.069,.018,z>0?mint:0xff4f28,'lit')
    k.rod([u,.456,v],[u,.24,v],.018,carbon)
  }
}
function seat(k,sofa=false) {
  const cloth=sofa?0x39706a:0xd37737
  for(const x of sides) for(const z of sides) k.rod([x*.442,0,z*.413],[x*.332,.382,z*.332],.024,brass,'alloy',.039)
  k.box([0,.335,0],[.943,.126,.876],oak)
  for(const x of sides) {
    k.orb([x*.45,.537,.014],[.094,.189,.453],cloth,'fabric')
    if (sofa) {
      k.orb([x*.191,.439,.057],[.252,.119,.454],cloth,'fabric')
      k.orb([x*.207,.693,-.346],[.258,.326,.126],cloth,'fabric',[-.17,0,0])
    }
  }
  if (!sofa) {
    k.orb([0,.431,.035],[.48,.105,.48],cloth,'fabric')
    k.orb([0,.704,-.339],[.511,.338,.148],cloth,'fabric',[-.215,0,0])
    k.path([[-.49,.718,-.173],[-.352,.799,-.433],[0,.836,-.5],[.352,.799,-.433],[.49,.718,-.173]],.029,oak)
  }
}
function stage(k) {
  k.box([0,.423,0],[1,.846,1],ink)
  k.box([0,.846,0],[.999,.073,.999],mint,'lit')
  k.box([0,.941,0],[1,.118,1],0x505b61,'alloy')
  for(let i=0;i<9;i++) k.box([-.452+i*.113,.399,.502],[.013,.761,.013],steel,'alloy')
}
function art(k,sculpture=false) {
  k.disc([0,.055,0],.398,.11,ink,'alloy')
  if(sculpture) k.add(new T.TorusKnotGeometry(.253,.076,104,10,2,3),brass,'alloy',[0,.528,0],[1,1.38,1])
  else for(let i=0;i<9;i++) k.ring([0,.512,0],.421,.02,i%3?steel:mint,i%3?'alloy':'lit',[0,i*.35,0])
}
const products = new Map([['汽车',coupe],['无人机',drone],['音响',speaker],['照明',lamp],['座椅',seat],['展牌',k=>screen(k,true)],['装置',k=>art(k)],['橱窗',k=>cabinet(k,true)],['舞台',stage],['沙发',k=>seat(k,true)],['雕塑',k=>art(k,true)]])
export function objectModel(item) {
  const k = kit()
  switch(item.kind) {
    case 'table':
      if(item.height<.12*Math.min(item.width,item.depth)) island(k)
      else table(k)
      break
    case 'barrier': wall(k); break
    case 'monitor': screen(k); break
    case 'cabinet': cabinet(k); break
    case 'pot': case 'cup': case 'burner': case 'caddy': vessel(k,item.kind); break
    default: {
      const draw = products.get(item.category?.trim())
      if(draw) draw(k)
      else {
        k.box([0,.5,0],[1,1,1],0x62858b)
        mark(k,0,.5,.507,.231)
      }
    }
  }
  return fit(k.mesh(),item)
}
