// 厂商公开外廓只供尺寸选型；不是实物扫描或授权外观。原文保留单位及轴序，场地用米。
const kyusu='https://global.hario.com/product/tea/kyusu/CHJMN.html'
const canister='https://global.hario.com/product/coffee/accessories/MCN.html'
const warmer='https://global.hario.com/product/tea/accessories/TWJ.html'
export const specs=[
  {
    id:'car-01',name:'Volvo ES90',kind:'product',category:'汽车',width:5,depth:2.12,height:1.549,
    publisher:'Volvo Cars UK',url:'https://www.volvocars.com/uk/cars/es90-electric/specifications/',
    raw:'Vehicle length 5 000 mm · Width (mirrors incl) 2 120 mm · Vehicle height at kerb weight with one person 1 549 mm',
    note:'车长沿横轴，含展开后视镜。高度按整备状态加一人；另留开门空间。'
  },
  {
    id:'car-02',name:'Volvo EX30',kind:'product',category:'汽车',width:4.233,depth:2.032,height:1.55,
    publisher:'Volvo Cars UK',url:'https://www.volvocars.com/uk/cars/ex30-electric/specifications/',
    raw:'Vehicle length 4 233 mm · Width (mirrors incl) 2 032 mm · Vehicle height at kerb weight with one person 1 550 mm',
    note:'车长沿横轴，含展开后视镜。高度按整备状态加一人；未计尾门开启范围。'
  },
  {
    id:'drone-01',name:'DJI Mini 4 Pro',kind:'product',category:'无人机',width:.373,depth:.298,height:.101,
    publisher:'大疆创新',url:'https://www.dji.com/cn/mini-4-pro/specs',
    raw:'展开（含桨叶）：长 298 毫米，宽 373 毫米，高 101 毫米',
    note:'机长沿纵深，机臂展开。仅供静态展示，不代表飞行安全范围。'
  },
  {
    id:'drone-02',name:'DJI Mavic 3 Pro · 不带桨',kind:'product',category:'无人机',width:.2908,depth:.3475,height:.1077,
    publisher:'大疆创新',url:'https://www.dji.com/cn/mavic-3-pro/specs',
    raw:'展开（不带桨）：长 347.5 毫米，宽 290.8 毫米，高 107.7 毫米',
    note:'机长沿纵深。模型桨叶为示意，装桨展出需另测外廓。'
  },
  {
    id:'monitor-01',name:'BenQ RD280U · 横屏',kind:'monitor',width:.6104,depth:.2445,height:.5873,
    publisher:'BenQ Canada',url:'https://www.benq.com/en-ca/monitor/programming/rd280u/spec.html',
    raw:'Dimensions (HxWxD) (Landscape) (mm) 587.3x610.4x244.5',
    note:'含底座，取横屏最高位；可调高范围 474.3–587.3 毫米。'
  },
  {
    id:'monitor-02',name:'Apple Studio Display 2022',kind:'monitor',width:.623,depth:.168,height:.478,
    publisher:'Apple Support AU',url:'https://support.apple.com/en-au/111890',
    raw:'Height: 47.8 cm · Width: 62.3 cm · Depth: 16.8 cm',
    note:'仅适用可调倾斜角度的支架，不适用升降支架或壁挂版。'
  },
  {
    id:'chair-01',name:'MUJI Oak Chair · 8263',kind:'product',category:'座椅',width:.38,depth:.485,height:.79,
    publisher:'MUJI UK',url:'https://uk.muji.eu/products/oak-chair-8263',
    raw:'Dimensions: W38 x D48.5 x H79cm',note:'取椅背总高，不是座面高；后方需另留拉椅空间。'
  },
  {
    id:'chair-02',name:'IKEA MARKUS · 办公椅',kind:'product',category:'座椅',width:.62,depth:.6,height:1.4,
    publisher:'IKEA UK',url:'https://www.ikea.com/gb/en/p/markus-office-chair-vissle-dark-grey-30261152/',
    raw:'Width 62 cm · Depth 60 cm · Min. height 129 cm · Max. height 140 cm',note:'302.611.52，取最大总高。未计转椅或后仰活动范围。'
  },
  {
    id:'sofa-01',name:'IKEA ÄPPLARYD · 双人沙发',kind:'product',category:'沙发',width:1.99,depth:.93,height:.82,
    publisher:'IKEA Australia',url:'https://www.ikea.com/au/en/p/aepplaryd-2-seat-sofa-gunnared-black-grey-40575067/',
    raw:'Depth 93 cm · Height including back cushions 82 cm · Width 199 cm',note:'405.750.67，含靠垫高度；取整件深度而非座深。'
  },
  {
    id:'sofa-02',name:'IKEA ÄPPLARYD · 三人沙发',kind:'product',category:'沙发',width:2.31,depth:.93,height:.82,
    publisher:'IKEA Australia',url:'https://www.ikea.com/au/en/p/aepplaryd-3-seat-sofa-lejde-grey-black-40506234/',
    raw:'Depth 93 cm · Height including back cushions 82 cm · Width 231 cm',note:'405.062.34，含靠垫高度；不含额外脚凳。'
  },
  {
    id:'lamp-01',name:'IKEA ÅRSTID · 台灯',kind:'product',category:'照明',width:.22,depth:.22,height:.55,
    publisher:'IKEA Australia',url:'https://www.ikea.com/au/en/p/arstid-table-lamp-nickel-plated-white-40280635/',
    raw:'Height 55 cm · Base diameter 15 cm · Shade diameter 22 cm',note:'402.806.35，宽深按灯罩直径取值，不含走线。'
  },
  {
    id:'lamp-02',name:'IKEA FADO · 玻璃台灯',kind:'product',category:'照明',width:.25,depth:.25,height:.24,
    publisher:'IKEA Australia',url:'https://www.ikea.com/au/en/p/fado-table-lamp-pink-glass-50592622/',
    raw:'Height 24.0 cm · Diameter 25.0 cm',note:'505.926.22，以球形灯体直径作为宽深，不含电源线。'
  },
  {
    id:'speaker-01',name:'Genelec 8010A · 单只',kind:'product',category:'音响',width:.121,depth:.115,height:.195,
    publisher:'Genelec',url:'https://www.genelec.com/8010a',
    raw:'H 195 x W 121 x D 115 mm, with Iso-Pod™',note:'含隔振底座，后部插头需另留空间。'
  },
  {
    id:'speaker-02',name:'Genelec 8030C · 单只',kind:'product',category:'音响',width:.189,depth:.178,height:.299,
    publisher:'Genelec',url:'https://www.genelec.com/8030c',
    raw:'H 299 x W 189 x D 178 mm, with Iso-Pod™',note:'含隔振底座，双声道展示需放置两只。'
  },
  {
    id:'table-01',name:'IKEA SANDSBERG · 餐桌',kind:'table',width:1.1,depth:.67,height:.75,
    publisher:'IKEA UK',url:'https://www.ikea.com/gb/en/p/sandsberg-table-black-s29420393/',
    raw:'Length 110 cm · Width 67 cm · Height 75 cm',note:'取组装后整桌外廓，长边沿横轴；承重需独立核实。'
  },
  {
    id:'table-02',name:'IKEA ÄMMARYD · 边桌',kind:'table',width:.59,depth:.4,height:.58,
    publisher:'IKEA Australia',url:'https://www.ikea.com/au/en/p/aemmaryd-side-table-white-60609127/',
    raw:'Height 58 cm · Length 59 cm · Width 40 cm',note:'606.091.27，长边沿横轴；厂家标注最大载荷 15 千克。'
  },
  {
    id:'table-03',name:'IKEA FEJAN · 户外桌',kind:'table',width:.5,depth:.44,height:.71,
    publisher:'IKEA UK',url:'https://www.ikea.com/gb/en/p/fejan-table-outdoor-white-40469019/',
    raw:'Length 50 cm · Width 44 cm · Height 71 cm',note:'404.690.19，长边沿横轴；取使用状态而非包装尺寸。'
  },
  {
    id:'cabinet-01',name:'IKEA BLÅLIDEN · 玻璃门柜',kind:'cabinet',width:.35,depth:.32,height:1.51,
    publisher:'IKEA Australia',url:'https://www.ikea.com/au/en/p/blaliden-glass-door-cabinet-white-40616690/',
    raw:'Depth 32 cm · Height 151 cm · Width 35 cm',note:'406.166.90，另留开门和固定空间；单层最大载荷 3 千克。'
  },
  {
    id:'pot-01',name:'HARIO CHJMN-45T · 450 mL',kind:'pot',width:.155,depth:.118,height:.095,
    publisher:'HARIO',url:kyusu,raw:'W155×D118×H95mm',note:'取整壶宽深高，不按壶口直径摆放。'
  },
  {
    id:'pot-02',name:'HARIO CHJMN-30T · 300 mL',kind:'pot',width:.143,depth:.098,height:.098,
    publisher:'HARIO',url:kyusu,raw:'W143×D98×H98mm',note:'取整壶宽深高，不含茶托。'
  },
  {
    id:'pot-03',name:'HARIO CHJMN-70T · 700 mL',kind:'pot',width:.173,depth:.132,height:.108,
    publisher:'HARIO',url:kyusu,raw:'W173×D132×H108mm',note:'取整壶宽深高，不含茶托。'
  },
  {
    id:'cup-01',name:'HARIO HAC-1 · 小杯',kind:'cup',width:.06,depth:.06,height:.06,
    publisher:'HARIO',url:'https://global.hario.com/product/drink/glassware/HAC.html',
    raw:'W60×D60×H60mm',note:'单杯外廓，满杯容量 100 毫升。'
  },
  {
    id:'caddy-01',name:'HARIO MCNR-200-B · 储罐',kind:'caddy',width:.099,depth:.099,height:.142,
    publisher:'HARIO',url:canister,raw:'W99×D99×H142mm',note:'咖啡储罐外廓，满容量 800 毫升；上方另留开盖空间。'
  },
  {
    id:'caddy-02',name:'HARIO MCNR-300-B · 储罐',kind:'caddy',width:.099,depth:.099,height:.189,
    publisher:'HARIO',url:canister,raw:'W99×D99×H189mm',note:'咖啡储罐外廓，满容量 1000 毫升；上方另留开盖空间。'
  },
  {
    id:'burner-01',name:'HARIO TWJ-S · 暖茶炉',kind:'burner',width:.125,depth:.125,height:.08,
    publisher:'HARIO',url:warmer,raw:'W 125× D 125× H 80mm',note:'仅静态炉体外廓，不含上置茶壶或防火间距。'
  },
  {
    id:'burner-02',name:'HARIO TWJ-M · 暖茶炉',kind:'burner',width:.152,depth:.152,height:.08,
    publisher:'HARIO',url:warmer,raw:'W 152× D 152× H 80mm',note:'仅静态炉体外廓，不含上置茶壶或防火间距。'
  }
]
