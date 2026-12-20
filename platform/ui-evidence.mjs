import {specs} from './model-specs.mjs'
import {validateSite,surface} from '../decision/RD/site.mjs'
export const snapshot='2026-12-20'
const hk=(room,width,depth,height,area,stands,page)=>({name:'香港会议展览中心 · '+room,width,depth,height,area,note:`3 × 3 m 标准展位容量 ${stands} 个，不是人数。`,url:'https://www.hkcec.com/en/hall-'+page})
export const halls={
 hk1a:hk('1A',54,78,10.5,4212,255,'1'),hk1b:hk('1B',54,78,10.5,4212,260,'1'),hk1c:hk('1C',54,78,10.5,4212,255,'1'),hk1d:hk('1D',39,78,10.5,3042,166,'1'),hk1e:hk('1E',54,78,10.5,4212,245,'1'),
 hk3b:hk('3B',45,78,10.5,3510,212,'3b-3e'),hk3c:hk('3C',54,78,10.5,4218,252,'3b-3e'),hk3d:hk('3D',39,78,10.5,3042,166,'3b-3e'),hk3e:hk('3E',54,78,10.5,4212,229,'3b-3e'),hk5bc:hk('5BC',104,78,10.5,8410,498,'5bc'),hk5g:hk('5G',60,72.6,8.25,4456,264,'5g-0'),
 macau:{name:'澳门 JW 万豪 · Ballroom 1',width:37.3,depth:16.4,height:8.7,area:640,note:'公制表：剧院式 506 人、宴会式 444 人；非展览客流。',url:'https://www.marriott.com/en-us/hotels/mfmjw-jw-marriott-hotel-macau/events/'},
 asia:{name:'亚洲国际博览馆 · 6、8、10 号馆组合',height:10,note:'组合面积 11,360–17,040 m²，公布容量 2,800–8,400 人。',url:'https://www.asiaworld-expo.com/en-us/planning/venues/hall-6-8-n-10/'},
 sz20:{name:'深圳国际会展中心 · 20 号厅',width:67.6,depth:170,height:18,area:12000,note:'内场净面积约 1.2 万 m²，可操作高度 16 m，座位 7,346 个。',url:'https://www.shenzhen-world.com/upload/VtLJa_SZW%E6%8A%98%E9%A1%B5%E4%BC%9A%E8%AE%AE%E8%AE%BE%E6%96%BD.pdf'},
 fs1:{name:'佛山潭洲 · 1、4、5 号馆',area:10000,note:'地面承重 10 t/m²，展馆大门 6 × 9 m。层高最高点 23 m，非净高；模型高按设计值 10.5 m。',url:'https://gicec-china.com/facilities-zhanting.html'},
 fs2:{name:'佛山潭洲 · 2、3 号馆',area:10000,note:'地面承重 5 t/m²，展馆大门 6 × 9 m。层高最高点 23 m，非净高；模型高按设计值 10.5 m。',url:'https://gicec-china.com/facilities-zhanting.html'},
 fs6:{name:'佛山潭洲 · 6–10 号馆',area:10000,note:'单馆无柱展厅，电动物流大门 8.2 × 10 m，非访客入口；模型高按设计值 10.5 m。',url:'https://gicec-china.com/facilities-zhanting.html'}
}
export const dimensions=s=>[s.width,s.depth,s.height].join(' × ')+' m'
export function sourceOf(i){return specs.find(s=>s.id===i.specId&&s.kind===i.kind&&s.category===i.category&&s.width===i.width&&s.height===i.height&&s.depth===i.depth)}
export const countSources=s=>s.items.filter(sourceOf).length
export function specChange(s){return {width:s.width,depth:s.depth,height:s.height,specId:s.id}}
export function indoorProject(project,hallRef='hk1a'){
 const p=structuredClone(project),s=p.site
 p.hallRef=hallRef;p.indoor=true
 if(hallRef==='macau'){
  const {width,depth}=halls.macau
  for(const i of s.items){i.east+=(width-s.width)/2;i.south+=(depth-s.depth)/2}
  s.width=width;s.depth=depth
 }
 for(const [j,e] of s.edges.entries())e.doorWidth=Math.min(j%2?s.depth:s.width,[4,3,6,3][j])
 for(const i of s.items){
  const source=specs.find(r=>r.kind===i.kind&&i.category===r.category&&i.kind!=='table')
  if(!source)continue
  const backup={...i};Object.assign(i,specChange(source))
  try{validateSite(s)}catch{delete i.specId;Object.assign(i,backup)}
 }
 validateSite(s);return p
}
export const versionLabel=(p,dirty)=>dirty||!p.version?'未保存草稿':`V${p.version}`
export function exceeds(p){
 const h=p.indoor&&halls[p.hallRef],s=p.site
 return !!(h?.width&&(s.width>h.width||s.depth>h.depth))
}
export function scope(p){
 const h=halls[p.hallRef],s=p.site
 if(!p.indoor||!h)return '户外展示 · 场地自定'
 return `${h.name} · ${exceeds(p)?'超出参考厅，无法签发':h.width===s.width&&h.depth===s.depth?'长宽按公示值':'局部展区自定'} · ${h.height??10.5} m${h.height?' 参考厅高':' 设计厅高'}`
}
export function recordText(p,dirty=false){
 const s=p.site,h=p.indoor&&halls[p.hallRef]
 const lines=['数据依据 · '+snapshot,scope(p),'计算展区 '+s.width+' × '+s.depth+' m。开口、摆位、入场权重、眼高与距离为方案输入；千次访客为模拟，不是现场人数。']
 lines.unshift(`${p.name} · ${p.id} · ${versionLabel(p,dirty)}`)
 if(h)lines.push(`${h.area?'公示面积 '+h.area+' m²。':''}${h.note}`,h.url)
 lines.push(`外廓引用 ${countSources(s)}/${s.items.length} 件；其余按设计输入。品牌仅供尺寸参考，不代表外观复刻。`)
 const used=new Set()
 for(const i of s.items){const x=sourceOf(i);if(x&&!used.has(x.id)){used.add(x.id);lines.push(`${x.name} · ${x.raw} · ${x.url}`)}}
 for(const i of s.items)lines.push(`${i.name} [${i.id}]：${sourceOf(i)?.name??'自定'} · ${dimensions(i)}`)
 if(h&&s.items.some(i=>surface(s,i)+i.height>(h.height??10.5)-3))lines.push('存在接近顶部设备的物件，须复核吊装净空。')
 return lines.join('\n')
}
export function parseCounts(text){
 const [header,row,...extra]=text.trim().split(/\r?\n/)
 if(header!=='start,end,north,east,south,west'||extra.length||!row)throw Error('需要指定列头与一行数据，每次只导入一个时间窗。')
 const [start,end,...raw]=row.split(',').map(s=>s.trim())
 if(![start,end].every(t=>/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(t)&&Number.isFinite(Date.parse(t)))||end<=start||raw.length!==4||raw.some(t=>!/^\d+$/.test(t)||!Number.isSafeInteger(+t))||!raw.some(Number))throw Error('请核对时间与四个非负整数，缺失不能按零处理。')
 return {start,end,counts:raw.map(Number)}
}
