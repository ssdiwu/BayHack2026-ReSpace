export const catalog=[
 {name:'RD280U',width:.6104,depth:.2445,low:.4743,high:.5873,body:.4278,ratio:3/2,resolution:'3840 × 2560',halo:true},
 {name:'RD270Q',width:.6136,depth:.2157,low:.3988,high:.5288,body:.3644,ratio:16/9,resolution:'2560 × 1440',halo:false},
 {name:'RD320U',width:.7146,depth:.2631,low:.4686,high:.5816,body:.425,ratio:16/9,resolution:'3840 × 2160',halo:true}
]
export const tableSize=[1.4,.8],deskHeight=.88
export const originalAngles=[-15,0,0],trialAngles=[15,0,0]
export const reachRadius=2.25,halfAngle=70
export const radians=angle=>angle*Math.PI/180
export const activeWidth=[.59616,.5967,.6973]
export const panelCenter=index=>deskHeight+catalog[index].high-.00711-activeWidth[index]/catalog[index].ratio/2
export const pivotDepth=[.0871,.0656,.0886]
export function screenOffset(index,angle){
 const yaw=radians(angle)
 return [pivotDepth[index]*Math.sin(yaw),pivotDepth[index]*(Math.cos(yaw)-1)]
}
export const validAngle=angle=>Number.isFinite(angle)&&Math.abs(angle)<=15
