export function ceramicCase(){
 return {
  name:'佛山建筑陶瓷展位 / 高端岩板案例',
  width:12,
  depth:8,
  edges:[{open:true,weight:40},{open:true,weight:20},{open:true,weight:20},{open:true,weight:20}],
  items:[
   {id:'tile-wall',name:'连纹岩板展示墙',kind:'tile-wall',east:6,south:6.9,width:7.4,depth:.25,height:2.8,turn:0,face:180,mode:'fixed',alt:2.8,parent:'',locked:true},
   {id:'tile-island',name:'岩板中岛展陈',kind:'tile-island',east:6,south:4.05,width:2.8,depth:1.6,height:.95,turn:0,face:0,mode:'fixed',alt:.95,parent:'',locked:false},
   {id:'tile-selection',name:'选材台',kind:'selection-desk',east:9.65,south:2.1,width:1.6,depth:.7,height:1.05,turn:0,face:0,mode:'fixed',alt:1.05,parent:'',locked:false},
   {id:'tile-meeting',name:'洽谈区',kind:'meeting-table',east:2.25,south:5.85,width:1.8,depth:.9,height:.75,turn:0,face:0,mode:'fixed',alt:.75,parent:'',locked:false},
   {id:'tile-main',name:'高端连纹岩板样板',kind:'tile-slab',east:5.15,south:6.55,width:.82,depth:.12,height:1.82,turn:0,face:180,mode:'turn',alt:1.82,parent:'',locked:false},
   {id:'tile-protect',name:'浅色岩板样板',kind:'tile-slab',east:6.85,south:6.55,width:.82,depth:.12,height:1.82,turn:0,face:180,mode:'fixed',alt:1.82,parent:'',locked:false}
  ],
  main:'tile-main',
  protect:'tile-protect',
  goal:0,
  minimum:0,
  loss:0,
  eye:1.62,
  reach:3.6,
  angle:70,
  caseNote:'案例结构已接入。真实瓷砖模型、品牌素材和现场数据待复核。视频客流与商业结果属于外部叙事参考。'
 }
}
