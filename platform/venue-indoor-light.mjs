import * as T from '../workbench/vendor/three.module.min.js'
import { paving } from './venue-kit.mjs'

export const finishes = {
  expo:  {ink:0x142232, panel:0x384759, light:0xa0e7ff, trim:0xbac7d3, label:'MOTION   /   01', title:'未来出行展', brand:'VELORA'},
  tech:  {ink:0x151730, panel:0x393971, light:0x84ffeb, trim:0x948bce, label:'PHOTON   /   LAB', title:'光域体验馆', brand:'QUANTA'},
  tea:   {ink:0x293d32, panel:0x9c7044, light:0xffdd9b, trim:0xd9b481, label:'SHAN   JIAN', title:'山间茶器', brand:'松  风'},
  mall:  {ink:0x453533, panel:0xaa8769, light:0xffdda6, trim:0xe9dabd, label:'ATRIUM   /   L1', title:'夏季艺术展', brand:'SUMMERA'},
  store: {ink:0x352a26, panel:0x8c6448, light:0xffe1b5, trim:0xbd965d, label:'STUDIO   /   01', title:'序间旗舰店', brand:'ÉTAGE'},
  stage: {ink:0x1d152c, panel:0x433361, light:0xecabff, trim:0x827795, label:'PREMIERE', title:'新品发布会', brand:'APERTURE'}
}

// Analytic projection of the overhead strip array onto the polished surface.
// This reflects only the luminaires; the environment supplies broader highlights.
export function floor(style,w,d,lightY) {
  const mesh = paving(w,d,style), mat=mesh.material
  const gain = {expo:.24,tech:.29,mall:.18,tea:.045,store:.09,stage:.035}[style]
  mat.metalness = style==='expo' ? .27 : .12
  mat.onBeforeCompile = shader=>{
    shader.uniforms.hallLights={value:new T.Vector4(w/2,d/2,lightY,gain)}
    shader.uniforms.hallTint={value:new T.Color(finishes[style].light)}
    shader.vertexShader='varying vec3 hallPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nhallPosition=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader='varying vec3 hallPosition;\nuniform vec4 hallLights;\nuniform vec3 hallTint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eyeRay=normalize(cameraPosition-hallPosition);
      vec2 hallLocal=hallPosition.xz-hallLights.xy;
      vec2 lamp=hallLocal-eyeRay.xz*(hallLights.z/max(eyeRay.y,.02));
      vec2 q=abs(mod(lamp+vec2(1.5,2.),vec2(3.,4.))-vec2(1.5,2.));
      vec2 blur=vec2(.21,.22)+min(fwidth(lamp),vec2(.8));
      float line=(1.-smoothstep(.88,1.08+blur.x,q.x))*(1.-smoothstep(.0,blur.y,q.y));
      vec2 reach=abs(lamp)-hallLights.xy;
      float fade=1.-smoothstep(6.,10.,max(reach.x,reach.y));
      float edge=min(hallLights.x-abs(hallLocal.x),hallLights.y-abs(hallLocal.y));
      outgoingLight*=.79+.21*smoothstep(.0,1.35,edge);
      outgoingLight+=mix(hallTint,vec3(1.),.65)*hallLights.w*line*fade*(1.-.72*eyeRay.y);
      #include <opaque_fragment>`)
  }
  return mesh
}

const steel=0x6a7988, graphite=0x18202b
export function ceiling({part,beam},w,d,height,theme,style) {
  const x0=-10, x1=w+10, cx=w/2, cz=d/2, bottom=height-1.6
  part(cx,height+.1,cz,w+20.4,.2,d+20.4,theme.ink)
  for(let x=x0;x<x1;x+=.86) part(x,height-.055,cz,.095,.11,d+20,theme.panel,'alloy')
  // Longitudinal HVAC mains with inspection collars, vents and suspension straps.
  for(let i=-Math.floor((cx+8)/6);i<=Math.floor((cx+8)/6);i++) {
    const x=cx+i*6+1
    beam([x,height-.54,-10],[x,height-.54,d+10],.72,steel)
    for(let z=-9;z<d+9;z+=2) {
      beam([x,height-.54,z],[x,height-.54,z+.065],.78,theme.trim)
      if((z+9)%4) continue
      part(x,height-.91,z+.74,.56,.11,.73,graphite,'alloy')
      for(let j=0;j<7;j++) part(x,height-.98,z+.47+.09*j,.52,.028,.04,steel,'alloy')
    }
  }
  const bays=Math.ceil((w+20)/1.32), pitch=(w+20)/bays
  for(let row=-Math.floor((cz+9)/4);row<=Math.floor((cz+9)/4);row++) {
    const z=cz+4*row
    for(const dz of [-.32,.32]) {
      for(const y of [bottom,bottom+.62]) beam([x0,y,z+dz],[x1,y,z+dz],.097,steel)
      for(let j=0;j<bays;j++) beam([x0+j*pitch,bottom+.62*(j%2),z+dz],[x0+(j+1)*pitch,bottom+.62*(1-j%2),z+dz],.052,theme.trim)
    }
    for(let i=-Math.floor((cx+8)/3);i<=Math.floor((cx+8)/3);i++) {
      const x=cx+i*3
      part(x,bottom,z,.08,.08,.76,steel,'alloy')
      part(x,bottom-.2,z,2.46,.24,.53,graphite,'alloy')
      for(const dz of [-.14,.14]) part(x,bottom-.33,z+dz,2.35,.03,.16,0xf4faff,'luminous')
      part(x+1.49,bottom-.22,z,.29,.45,.29,graphite,'alloy','rod')
      part(x+1.49,bottom-.46,z,.23,.04,.23,theme.light,'luminous','rod')
    }
  }
  if(style==='expo'||style==='tech'||style==='mall') {
    const radius=Math.min(w*.37,d*.35,5.75)
    const n=48
    for(let i=0;i<n;i++) {
      const point=(k,y,r=radius)=>[cx+r*Math.cos(k*2*Math.PI/n),y,cz+r*.73*Math.sin(k*2*Math.PI/n)]
      const y=bottom-1.2
      beam(point(i,y),point(i+1,y),.25,theme.panel)
      beam(point(i,y-.11),point(i+1,y-.11),.116,theme.light,'luminous')
      beam(point(i,y+.05,radius*.89),point(i+1,y+.05,radius*.89),.079,0xf1fbff,'luminous')
      if(i%6===0) beam(point(i,y),point(i,height),.027,steel)
    }
  }
}
