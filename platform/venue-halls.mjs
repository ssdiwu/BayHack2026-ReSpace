const steel = 0x435262, nickel = 0xb9c9cf, black = 0x1b2531, white = 0xf6fcff, gold = 0xe7bc81

function curtain({part},length,height,z) {
  const n = Math.ceil(length/1.65), span = length/n
  for (let i=0;i<=n;i++) {
    part(i*span,height/2,z,.085,height,.15,steel,'alloy')
    if (i<n) part((i+.5)*span,height/2,z,span-.06,height,.025,i%3 ? 0x78b5d2 : 0x9cd6db,'glass')
  }
  for (let y=.2;y<=height;y+=1.9) part(length/2,y,z,length,.06,.13,steel,'alloy')
}

function truss({part,beam},length,y,z,color) {
  for (const offset of [-.22,.22]) {
    for (const h of [y,y+.72]) beam([0,h,z+offset],[length,h,z+offset],.105,color)
    const n = Math.ceil(length/.75)
    for (let i=0;i<n;i++) beam([length*i/n,y+i%2*.72,z+offset],[length*(i+1)/n,y+(1-i%2)*.72,z+offset],.055,color)
  }
  for (let x=.4;x<length;x+=1.5) {
    part(x,y,z,.09,.09,.56,color,'alloy')
    part(x,y-.22,z,.23,.32,.23,black,'alloy','rod')
    part(x,y-.39,z,.21,.03,.21,white,'luminous','rod')
  }
}

function expo(frame,l,west) {
  const {part,beam,sign} = frame, bays = Math.max(1,Math.round(l/5)), span = l/bays
  curtain(frame,l,8.35,-3.75)
  truss(frame,l,7.27,-.88,nickel)
  part(l/2,8.21,-2.36,l,.18,4,steel,'alloy')
  part(l/2,8.31,-2.36,l,.045,4,nickel,'alloy')
  part(l/2,3.54,-2.47,l,.34,3.63,black,'alloy')
  part(l/2,3.62,-.63,l,.075,.09,white,'luminous')
  part(l/2,4.23,-.88,l,1.08,.025,0x78d5ed,'glass')
  part(l/2,4.78,-.88,l,.055,.065,nickel,'alloy')
  for (let x=.25;x<l;x+=1.2) part(x,4.2,-.89,.04,1.12,.06,steel,'alloy')
  for (let i=0;i<=bays;i++) {
    const x = span*i
    part(x,.21,-1.34,.83,.42,.83,0x7d898f)
    part(x,3.85,-1.34,.48,7.65,.45,steel,'alloy')
    for (const offset of [-.23,.23]) part(x+offset,3.82,-1.34,.07,7.6,.64,nickel,'alloy')
    for (const dir of [-1,1]) {
      if ((i===0 && dir<0) || (i===bays && dir>0)) continue
      beam([x,4.87,-1.35],[x+span*.43*dir,7.36,-1.35],.21,nickel)
    }
    if (i===bays) continue
    for (let k=0;k<6;k++) part(x+span*(k+.5)/6,7.99,-2.6,.085,.24,3.26,nickel,'alloy')
    part(x+span*.5,3.24,-2.53,span*.7,.07,.29,0xffefd7,'luminous')
    if (i%2===0) {
      part(x+span/2,1.45,-3.4,span*.7,2.9,.12,black,'alloy')
      for (const dir of [-1,1]) {
        part(x+span/2+dir*span*.17,1.34,-3.31,span*.32,2.64,.06,0x496575,'alloy')
        part(x+span/2+dir*.1,1.16,-3.21,.034,.59,.05,nickel,'alloy')
      }
      part(x+span*.5,2.85,-3.27,.55,.125,.11,0x70e8ba,'luminous')
    }
  }
  const w = Math.min(l*.84,west ? 5.2 : 10)
  sign(l*.5,west ? 4.65 : 5.66,-.42,w,w/6,west ? 'HALL   01' : 'M O T I O N     /     AUTO EXPO')
  if (!west) for (const x of [l/2-w*.4,l/2+w*.4]) part(x,6.53,-.51,.036,1.8,.036,steel,'alloy')
}

function tech(frame,l,west) {
  const {part} = frame
  curtain(frame,l,6,-3.65)
  const n = Math.max(1,Math.floor(l/4)), span=l/n
  for (let i=0;i<n;i++) {
    const x = (i+.5)*span
    part(x,3.1,-3.4,span-.08,6.2,.33,black,'alloy')
    const radius = Math.min(2.4,span*.44)
    for (let j=0;j<4;j++) {
      const r = radius*(1-j*.16)
      part(x,3.1,-2.9+j*.46,r,r,1,j===1 || j===3 ? 0x73faff : nickel,j===1 || j===3 ? 'luminous':'alloy','ring')
    }
    for (let k=0;k<16;k++) {
      const angle = k*Math.PI/8
      part(x+radius*Math.cos(angle),3.1+radius*Math.sin(angle),-2.78,.09,.12,.19,white,'luminous','box',angle)
    }
    part(x,5.91,-2,span-.05,.32,3.3,0xe5f0ff,'alloy')
    part(x,5.71,-.52,span*.88,.06,.08,0xa9ffff,'luminous')
  }
  if (west) frame.sign(l/2,1,-.58,Math.min(l,5),Math.min(l,5)/6,'N E X U S   /   LAB')
}

function tea({part,beam,sign},l,west) {
  const timber = 0x623620
  part(l/2,1.69,-3,l,3.44,.15,0xf5e4bd)
  for (let x=0;x<=l;x+=.29) part(x,1.73,-2.85,.044,3.42,.09,timber)
  for (let y=.14;y<3.42;y+=.6) part(l/2,y,-2.77,l,.052,.07,timber)
  for (let x=0;x<=l;x+=2.35) {
    part(x,1.75,-1.31,.24,3.5,.24,timber,'stone','rod')
    part(x,.18,-1.31,.37,.36,.37,steel,'stone','rod')
    part(x,3.43,-2,.25,.24,3,timber)
    beam([x,3.4,-3.5],[x,4.62,-2.35],.19,timber,'stone')
    if (x+.8<l) {
      part(x+.65,2.7,-1.25,.36,.61,.36,0xffcf80,'luminous','rod')
      for (let y=2.4;y<=3.02;y+=.1) part(x+.65,y,-1.25,.38,.014,.38,timber,'stone','rod')
      part(x+.65,3.22,-1.25,.023,.47,.023,timber)
    }
  }
  for (let j=0;j<13;j++) part(l/2,4.59-j*.079,-2.42+j*.16,l+.58,.105,.23,0x3c4748,'stone')
  part(l/2,3.43,-.44,l+.6,.18,.23,timber)
  if (!west) sign(l/2,3.35,-.26,Math.min(l,3.5),Math.min(l,3.5)/4,'松  风  茶  庭','#f2c37f')
}

function mall(frame,l,west) {
  const {part,sign} = frame
  for (let level=0;level<3;level++) {
    const base=level*3.85
    part(l/2,base+1.85,-5.7,l,3.72,.23,0x604d43)
    part(l/2,base+1.39,-5.3,l,2.78,.05,0xe1bb97,'glass')
    part(l/2,base+3.46,-3.19,l,.56,4.67,0xeee4d1)
    part(l/2,base+3.39,-.81,l,.055,.11,0xffdaa1,'luminous')
    part(l/2,base+4.25,-1.04,l,1,.04,0xa4ccd2,'glass')
    part(l/2,base+4.76,-1.04,l,.055,.09,gold,'alloy')
    for (let x=.1;x<l;x+=3.4) {
      part(x,base+1.77,-4.76,.39,3.67,.39,0xe2d6c6,'stone','rod')
      part(x,base+4.25,-1.04,.045,1,.06,gold,'alloy')
      part(x,base+2.85,-5.02,1.9,.13,.09,0xffdfb1,'luminous')
    }
  }
  if (west) sign(l/2,3.45,-.66,Math.min(l,6),Math.min(l,6)/7,'A T R I U M')
  else for (let j=0;j<2;j++) {
    const run=Math.min(l,8), n=24
    for (let i=0;i<n;i++) {
      const x=l/2+((i+.5)/n-.5)*run*(j===0?1:-1), y=3.85*(j+(i+1)/n)
      part(x,y-.15,-1.98,run/n,.3,1.36,steel,'alloy')
      part(x,y+.42,-1.28,run/n,1.27,.06,0x6a9caa,'glass')
      part(x,y+1.06,-1.28,run/n,.09,.095,black)
    }
  }
}

function store({part,sign},l,west) {
  const n=Math.max(1,Math.round(l/3.6)), span=l/n
  for (let i=0;i<n;i++) {
    const x=(i+.5)*span
    part(x,2,-2.19,span,4,.28,0xb38765)
    part(x,1.42,-.96,span-.09,2.85,.038,0xa4ccd2,'glass')
    part(x,1.44,-1.49,.18,2.88,1.09,0x70442f)
    for (let j=0;j<4;j++) {
      const y=.32+.57*j
      part(x,y,-1.57,span-.03,.09,.85,0xf3daaa)
      part(x,y-.06,-1.17,span-.1,.03,.04,0xffdaa1,'luminous')
      for (let k=0;k<5;k++) part(x+span*(k-2)/6,y+.205,-1.52,span*.095,.32,.3,[0xb5876a,0xd1bb93,0x744938][(k+j)%3])
    }
    for (let j=0;j<12;j++) part(x+span*((j+.5)/12-.5),3.12,-1.14,span/12,.23,1.82,j%2 ? 0xf6edda : 0x396254)
  }
  sign(l/2,3.64,-.97,Math.min(l,4),Math.min(l,4)/6,west ? 'A T E L I E R' : 'M A I S O N')
}

function stage(frame,l,west) {
  const {part} = frame
  truss(frame,l,6.55,-.75,steel)
  if (west) {
    for (let row=0;row<8;row++) {
      const y=(row+1)*.39,z=-1-row*.83
      part(l/2,y/2,z,l,y,.83,black)
      for (let x=.36;x<l;x+=.62) {
        if (x%5<.95) continue
        part(x,y+.34,z-.23,.52,.62,.13,0x80324a)
        part(x,y+.16,z,.5,.13,.42,0xb74a59)
      }
    }
  } else {
    part(l/2,3.36,-2.3,l,6.75,.28,0x171523)
    for (let i=0;i<96;i++) {
      const h=1.2+1.03*Math.sin(i*.15)+1.4*Math.abs(Math.cos(i*.56))
      part((i+.5)*l/96,3,-2.13,l/121,h,.09,i<48 ? 0xb39dfc : 0xff876a,'luminous')
    }
    for (let x=.5;x<l;x+=2.2) for (let j=0;j<4;j++) part(x,6.14-j*.29,-1.12,.64,.27,.54,black,'alloy')
  }
}

export const halls = {expo,tech,tea,mall,store,stage}
