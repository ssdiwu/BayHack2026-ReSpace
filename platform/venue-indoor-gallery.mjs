import * as T from '../workbench/vendor/three.module.min.js'

const graphite=0x1b2029, silver=0x9ca8b6
const css = color=>'#'+color.toString(16).padStart(6,'0')

// A shared canvas per graphic, never one texture per repeated fascia.
export function graphics(theme) {
  const maps=new Map()
  return function graphic(layer,x,y,z,w,h,headline,subline,portrait=false) {
    if(typeof document==='undefined') return
    const id=headline+':'+subline+':'+portrait
    if(!maps.has(id)) {
      const canvas=document.createElement('canvas')
      canvas.width=portrait ? 384 : 1280
      canvas.height=portrait ? 960 : 272
      const ctx=canvas.getContext('2d')
      if(!ctx) return
      const W=canvas.width,H=canvas.height
      const gradient=ctx.createLinearGradient(0,0,W,H)
      gradient.addColorStop(0,css(theme.ink))
      gradient.addColorStop(.78,css(theme.panel))
      gradient.addColorStop(1,css(theme.ink))
      ctx.fillStyle=gradient
      ctx.fillRect(0,0,W,H)
      ctx.lineWidth=portrait?4:2
      for(let j=0;j<52;j++) {
        ctx.globalAlpha=.16+j/110
        ctx.strokeStyle=css(theme.light)
        ctx.beginPath()
        if(portrait) ctx.ellipse(329,626,95+j*6,151+j*5,j*.013,0,Math.PI*2)
        else ctx.ellipse(1154,324,84+j*4,186+j*4,.58+j*.009,0,Math.PI*2)
        ctx.stroke()
      }
      ctx.globalAlpha=1
      ctx.fillStyle=css(theme.light)
      ctx.fillRect(0,0,portrait?W:12,portrait?20:H)
      ctx.fillRect(42,portrait?356:194,portrait?84:52,7)
      ctx.fillStyle='#f7fbff'
      ctx.font=`700 ${portrait?154:121}px Arial, Microsoft YaHei, sans-serif`
      ctx.fillText(headline,38,portrait?219:151,portrait?311:941)
      ctx.fillStyle=css(theme.light)
      ctx.font=`600 ${portrait?37:43}px Arial, Microsoft YaHei, sans-serif`
      ctx.fillText(subline,portrait?42:116,portrait?304:214,portrait?300:870)
      const map=new T.CanvasTexture(canvas)
      map.colorSpace=T.SRGBColorSpace
      map.anisotropy=4
      maps.set(id,new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide}))
    }
    const face=new T.Mesh(new T.PlaneGeometry(w,h),maps.get(id))
    face.position.set(x,y,z)
    layer.add(face)
  }
}

// Door widths are clear dimensions. Even cover strips stay on the solid side
// of the jamb; all portal elements sit outside the simulation rectangle.
export function frontage({part},length,edge,theme,style,layer,graphic) {
  const opening=edge.open ? Math.min(length,edge.doorWidth??length) : 0
  const solid=(length-opening)/2
  if(!solid) return
  const top=4.45
  const segments=opening ? [[0,solid],[length-solid,length]] : [[0,length]]
  for(const [a,b] of segments) {
    const w=b-a, x=(a+b)/2
    part(x,top/2,-.25,w,top,.26,theme.panel)
    part(x,.14,-.095,w,.28,.05,graphite,'alloy')
    part(x,.31,-.085,w,.027,.04,theme.light,'luminous')
    const n=Math.ceil(w/(style==='tea'||style==='store'?.23:1.26))
    for(let i=0;i<n;i++) {
      const pitch=w/n
      part(a+pitch*(i+.5),2.29,-.098,pitch*.92,3.8,.044,style==='store'?theme.trim:theme.ink,'alloy')
    }
    if(w>3.5) {
      const span=Math.min(w*.79,7)
      graphic(layer,x,2.52,-.052,span,span*.216,theme.brand,theme.title+'    /    '+theme.label)
    }
  }
  if(opening) {
    part(length/2,4.14,-.25,opening,.62,.26,theme.ink)
    part(length/2,3.84,-.083,opening,.05,.07,theme.light,'luminous')
    for(const dir of [-1,1]) {
      const width=Math.min(solid,.12)
      part(length/2+dir*(opening+width)/2,1.94,-.08,width,3.88,.08,theme.trim,'alloy')
    }
  }
  part(length/2,4.48,-.25,length,.1,.4,theme.trim,'alloy')
}

function island({part},style,x,span,theme,k) {
  const light=theme.light
  const sx=span*.87
  part(x,.09,-6.76,sx,.18,4.23,theme.panel)
  part(x,.13,-4.63,sx,.038,.045,light,'luminous')
  if(style==='expo') {
    // Sculptural wheel & turbine display on a brushed circular plinth.
    part(x,.36,-6.52,2.45,.36,2.45,graphite,'alloy','rod')
    part(x,.55,-6.52,2.44,.038,2.44,light,'luminous','rod')
    for(const r of [.88,.76,.32]) part(x,1.47,-6.52,r,r,2.9,r===.76?light:silver,r===.76?'luminous':'alloy','ring')
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6
      part(x+.54*Math.cos(a),1.47+.54*Math.sin(a),-6.55,.47,.108,.19,silver,'alloy','box',a+.36)
    }
    part(x,1.47,-6.6,.38,.38,.43,graphite,'alloy','box',Math.PI/4)
    for(const offset of [-1,1]) {
      part(x+offset*sx*.39,.69,-5.22,.6,1.03,.54,graphite,'alloy')
      part(x+offset*sx*.39,1.24,-5.22,.61,.09,.55,light,'luminous')
    }
  } else if(style==='tech') {
    for(let i=0;i<9;i++) {
      const h=1.72+Math.sin(k+i*.72)*.82, u=x+(i-4)*sx*.095
      part(u,h/2+.18,-6.43,.22,h,.22,theme.trim,'alloy','rod')
      part(u,h+.32,-6.43,.24,.31,.24,light,'luminous','rod')
    }
    part(x,1.7,-6.87,1.51,1.51,1,light,'luminous','ring')
  } else if(style==='tea') {
    for(const dir of [-1,1]) {
      part(x+dir*sx*.41,2,-5.24,.15,3.8,.15,theme.panel,'stone','rod')
      part(x+dir*sx*.28,2.89,-5.24,.42,.67,.42,light,'luminous','rod')
      part(x+dir*sx*.28,3.5,-5.24,.04,.58,.04,graphite)
    }
    for(let j=0;j<8;j++) part(x,4.35-j*.072,-7+j*.32,sx+.3,.11,.41,0x333832)
    part(x,.92,-6.28,sx*.58,.15,1.25,theme.panel)
    for(let i=-1;i<=1;i++) {
      part(x+i*.65,.58,-6.28,.19,.7,.2,theme.ink)
      part(x+i*.65,1.21,-6.28,.34,.46,.34,0xd3c6a9,'stone','rod')
      part(x+i*.65,1.46,-6.28,.36,.04,.36,theme.trim,'alloy','rod')
    }
  } else if(style==='store') {
    for(let i=0;i<5;i++) {
      const y=.42+i*.61
      part(x,y,-6.91,sx*.78,.082,1.22,theme.panel)
      part(x,y,-6.29,sx*.77,.032,.04,light,'luminous')
      for(let j=-2;j<=2;j++) part(x+j*sx*.13,y+.22,-6.94,sx*.085,.36,.46,(j+i)%2?theme.trim:theme.ink)
    }
    part(x,1.7,-5.3,sx*.8,3.12,.06,0x97c7d2,'glass')
  } else if(style==='mall') {
    for(let i=0;i<14;i++) {
      const a=i*.34+k
      part(x+Math.cos(a)*.56,.42+i*.173,-6.53+Math.sin(a)*.57,1.15,.18,.76,i%3?theme.trim:light,i%3?'alloy':'luminous','box',a)
    }
  } else {
    for(let i=0;i<19;i++) {
      const h=.29+1.67*Math.abs(Math.sin(k+i*.37))
      part(x+(i-9)*sx/22,1.92,-7.12,sx/32,h,.08,i%4?light:0x9df6ff,'luminous')
    }
    for(let i=0;i<3;i++) {
      part(x,.35+i*.25,-5.2-i*.47,sx,.33,.51,graphite)
      part(x,.49+i*.25,-4.93-i*.47,sx,.036,.03,light,'luminous')
    }
  }
}

export function galleries(frame,l,height,side,theme,style,layer,graphic) {
  const {part,beam}=frame
  const cx=l/2, full=l+20.4
  // Solid rear shell extends into both corners; the clerestory is backed,
  // not a transparent window into the renderer background.
  part(cx,height/2,-10,full,height+.12,.28,theme.ink)
  const count=Math.ceil(full/2.5)
  for(let i=0;i<count;i++) {
    const x=cx-full/2+full*(i+.5)/count
    part(x,height*.72,-9.82,full/count-.05,height*.45,.09,theme.panel,'alloy')
    part(x,height*.73,-9.71,full/count-.12,height*.32,.045,0x97b7dc,'glass')
  }
  for(let i=0;i<3;i++) part(cx,height*(.61+i*.12),-9.62,full,.11,.22,silver,'alloy')
  const n=Math.max(2,Math.round((l+9)/6.7)), span=(l+9)/n
  const brands=['ASTERA','HELIO','NORD / 7','ORBIT','LUMEN','FORMA']
  for(let i=0;i<=n;i++) {
    const u=-4.5+i*span
    part(u,height/2,-8.51,.43,height,.58,theme.panel,'alloy')
    for(const dx of [-.23,.23]) part(u+dx,height/2,-8.51,.075,height,.81,silver,'alloy')
    if(i===n) continue
    const x=u+span/2
    beam([u,height*.6,-8.35],[x,height*.89,-8.35],.15,silver)
    beam([x,height*.89,-8.35],[u+span,height*.6,-8.35],.15,silver)
    part(x,2.47,-8.92,span-.19,4.94,.27,i%2?theme.ink:theme.panel)
    part(x,4.33,-6.85,span-.26,.22,4.1,theme.panel,'alloy')
    part(x,4.28,-4.76,span-.3,.066,.12,theme.light,'luminous')
    for(let j=0;j<4;j++) part(u+span*(j+.5)/4,4.18,-6.78,.09,.07,3.32,0xffeddb,'luminous')
    island(frame,style,x,span,theme,i)
    const name=brands[(i+side*2)%brands.length]
    const width=Math.min(span*.81,5.25)
    part(x,3.71,-4.98,width,1,.16,graphite,'alloy')
    graphic(layer,x,3.71,-4.889,width,.99,name,`PAVILION   ${side+1}     /     0${i+1}`)
  }
  if(style==='mall') {
    part(cx,5.06,-6.6,l+10,.41,6.35,theme.trim)
    part(cx,5.86,-3.69,l+10,1.22,.07,0xb7d8d8,'glass')
    part(cx,6.48,-3.69,l+10,.085,.085,theme.trim,'alloy')
    for(let x=-5;x<l+5;x+=1.13) part(x,5.85,-3.69,.041,1.24,.085,silver,'alloy')
  }
  const bannerY=height*.64, bannerW=Math.min(9,l*.84)
  part(cx,bannerY,-1.62,bannerW,bannerW*.217,.18,theme.ink,'alloy')
  graphic(layer,cx,bannerY,-1.52,bannerW,bannerW*.217,side===0?theme.brand:theme.label,side===0?theme.title+'    /    '+theme.label:['','EAST    /    东厅   →','SOUTH    /    南厅   →','WEST    /    西厅   →'][side])
  for(const dx of [-1,1]) {
    part(cx+dx*bannerW*.4,(height+bannerY)/2,-1.61,.026,height-bannerY,.026,silver,'alloy')
    if(l<8) continue
    const x=cx+dx*l*.39
    part(x,height*.72,-2.62,.055,height*.56,.055,graphite,'alloy')
    part(x,bannerY-.19,-2.62,1.44,3.59,.055,theme.ink)
    graphic(layer,x,bannerY-.19,-2.583,1.44,3.59,`0${side+1}`,'H A L L',true)
  }
}
