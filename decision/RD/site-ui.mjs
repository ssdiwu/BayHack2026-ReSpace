import * as THREE from 'three'
import {box,group,material,part} from './displays.mjs'
import {blankSite,library,strategies,faces,goals,isProduct,validateSite,applyProjectDraft,revise,studySite,rankSite,comparison,footprint,itemBy,productsOf,selectionData,normalizePresentation,presentationMissing} from './site.mjs'
import {siteHandoffHtml} from './site-handoff.mjs'
import {angleAt,heightAt,lightAt} from './presentation.mjs'
import {configureRenderer,physical,slabMaterial} from './visuals.mjs'
import {spotLightParameters} from './lighting.mjs'
import {blankVersion} from '../assistant/blank.mjs'

const get=id=>document.getElementById(id),fmt=value=>Number(value).toFixed(2)
const clone=value=>structuredClone(value)
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))
const optionSafe=(items,value)=>items.map(([key,label])=>`<option value="${escapeHtml(key)}" ${String(key)===String(value)?'selected':''}>${escapeHtml(label)}</option>`).join('')
const field=(name,label,html)=>`<label>${label}${html}</label>`
const input=(name,value,step='.01')=>`<input name="${name}" type="number" step="${step}" value="${value}" required>`
const freshItem=(kind,index)=>{const row=library.find(item=>item[0]===kind)||library[0];const light=kind==='light',product=isProduct({kind});return {id:`item-${Date.now().toString(36)}-${index}`,name:row[1],kind,east:2+index*.8,south:2+index*.65,width:row[2],depth:row[3],height:row[4],turn:0,face:0,mode:light?'light':product?'turn':'fixed',alt:row[4],parent:'',locked:false,...(light?{targetEast:5,targetSouth:3,beam:35,intensity:70,color:'#fff1d6',presentation:{mode:'light',stops:[{angle:0,seconds:3}]}}:product?{presentation:{mode:'turn',direction:1,initial:0,period:30}}:{})}}
const strategyInput=(item,key,label,value,step='.1')=>`<label>${label}<input data-item="${escapeHtml(item.id)}" data-key="presentation.${key}" type="number" step="${step}" value="${escapeHtml(value)}" required></label>`
const objectInput=(item,key,label,value,step='.1')=>`<label>${label}<input data-item="${escapeHtml(item.id)}" data-key="${key}" type="number" step="${step}" value="${escapeHtml(value)}" required></label>`
function presentationFields(item){
 const p=normalizePresentation(item),missing=presentationMissing(item)
 const note=missing?'<em class="warn">历史数据缺少动态参数，请补录后再保存</em>':''
 if(item.mode==='turn')return `<div class="strategyFields"><small>单向旋转参数</small>${note}<div class="fields">${strategyInput(item,'direction','方向 · 1 顺时针 / -1 逆时针',p.direction,'1')}${strategyInput(item,'initial','起始角度 / °',p.initial,'.1')}${strategyInput(item,'period','旋转周期 / 秒',p.period)}</div></div>`
 if(item.mode==='pingpong')return `<div class="strategyFields"><small>往复停转参数</small>${note}<div class="fields">${strategyInput(item,'center','中心角',p.center,'.1')}${strategyInput(item,'maxAngle','最大摆幅',p.maxAngle)}${strategyInput(item,'period','往复周期 / 秒',p.period)}${strategyInput(item,'pause','端点停驻 / 秒',p.pause)}${strategyInput(item,'threshold','连续可视阈值 / 秒',p.threshold??2)}</div></div>`
 if(item.mode==='lift')return `<div class="strategyFields"><small>升降展示参数</small>${note}<div class="fields">${strategyInput(item,'low','低位 / m',p.low)}${strategyInput(item,'high','高位 / m',p.high)}${strategyInput(item,'rise','上升 / 秒',p.rise)}${strategyInput(item,'dwell','高位停留 / 秒',p.dwell)}${strategyInput(item,'fall','下降 / 秒',p.fall)}${strategyInput(item,'wait','低位停留 / 秒',p.wait)}${strategyInput(item,'threshold','连续可视阈值 / 秒',p.threshold??2)}</div></div>`
 if(item.mode==='light')return `<div class="strategyFields"><small>灯光联动参数</small>${note}<div class="fields">${objectInput(item,'targetEast','目标距西 / m',item.targetEast??5)}${objectInput(item,'targetSouth','目标距北 / m',item.targetSouth??3)}${objectInput(item,'beam','光束范围 / °',item.beam??p.beam)}${objectInput(item,'intensity','强度 / %',item.intensity??p.intensity)}${strategyInput(item,'stops.0.angle','停驻角度',p.stops[0]?.angle??item.turn,'.1')}${strategyInput(item,'stops.0.seconds','停驻秒数',p.stops[0]?.seconds??3)}</div></div>`
 return ''
}
function renderer(canvas){
 const gl=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true}),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,1,.05,100),raycaster=new THREE.Raycaster(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),0)
 const quality=configureRenderer(gl,scene,{background:'#dfe5df',environmentKey:'ceramic'});quality.setMode('decision')
 const sun=new THREE.DirectionalLight('#fff4dc',2.3);sun.position.set(-5,10,6);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.008
 const fill=new THREE.DirectionalLight('#cbe3ff',.7);fill.position.set(7,6,-8)
 const ambient=new THREE.HemisphereLight('#f7fff9','#879a92',1.2)
 const floorMaterial=physical('#d8cfb8',{roughness:.82,clearcoat:.08})
 const wallMaterial=slabMaterial('ceramic-wall','#7f8884','#d7c8a4')
 const slabLight=slabMaterial('ceramic-light','#d9d5c9','#8d968f')
 const slabDark=slabMaterial('ceramic-dark','#566361','#c9b78d')
 const walnut=physical('#765039',{roughness:.47,clearcoat:.13})
 const cream=physical('#d8c6a5',{roughness:.64,clearcoat:.18})
 const personMats=['#d46b50','#5f8fc2','#d4a447','#7c6aa8'].map(color=>physical(color,{roughness:.76}))
 const skin=physical('#d79b76',{roughness:.82}),leaf=physical('#4a936a',{roughness:.84}),leafLight=physical('#75b57d',{roughness:.8}),trunk=physical('#765039',{roughness:.72}),pot=physical('#415954',{roughness:.76})
 scene.add(sun,fill,ambient)
 let root
 function person(parent,east,south,colorIndex=0,scale=1){
  const actor=group(parent,east,0,south),mat=personMats[colorIndex%personMats.length]
  const torso=new THREE.Mesh(new THREE.CylinderGeometry(.13*scale,.16*scale,.58*scale,10),mat);torso.position.y=.78*scale;torso.castShadow=true;actor.add(torso)
  const head=new THREE.Mesh(new THREE.SphereGeometry(.115*scale,12,8),skin);head.position.y=1.22*scale;head.castShadow=true;actor.add(head)
  for(const x of [-.07,.07]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.035*scale,.045*scale,.48*scale,8),mat);leg.position.set(x*scale,.3*scale,0);leg.castShadow=true;actor.add(leg)}
  const shoulder=new THREE.Mesh(new THREE.CylinderGeometry(.18*scale,.18*scale,.06*scale,10),mat);shoulder.rotation.z=Math.PI/2;shoulder.position.y=1.02*scale;actor.add(shoulder)
  actor.rotation.y=(colorIndex%2?-.14:.14)+Math.sin(east+south)*.08
 }
 function plant(parent,east,south,scale=1){
  const node=group(parent,east,0,south),base=box(node,pot,0,.16*scale,0,.46*scale,.32*scale,.46*scale,.04),stem=box(node,trunk,0,.74*scale,0,.09*scale,1.05*scale,.09*scale,.02);base.castShadow=stem.castShadow=true
  for(const [x,y,z,material] of [[-.2,.98,0,leaf],[.18,1.08,.02,leafLight],[0,1.3,.08,leaf],[.04,1.05,-.2,leafLight]]){const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.25*scale,1),material);crown.position.set(x*scale,y*scale,z*scale);crown.castShadow=true;node.add(crown)}
 }
 function environment(site,result,time,layers={}){
  if(layers.grid!==false&&site.shape==='rectangle'){
   const size=Math.max(site.width,site.depth),grid=new THREE.GridHelper(size,Math.max(2,Math.round(size)),0x8ca99c,0xb7c6bd);grid.position.set(site.width/2,.025,site.depth/2);grid.scale.z=site.depth/size;grid.material.transparent=true;grid.material.opacity=.42;root.add(grid)
  }
  for(const [index,open] of site.edges.map((edge,index)=>[index,edge.open])){if(open)continue;const wall=index===0?[site.width/2,1.5,0,site.width]:index===1?[site.width,1.5,site.depth/2,.12]:index===2?[site.width/2,1.5,site.depth,site.width]:[0,1.5,site.depth/2,.12];const width=index%2? .12:wall[3],depth=index%2?site.depth:.12;box(root,wallMaterial,wall[0],wall[1],wall[2],width,3,depth,.025)}
  if(site.shape==='rectangle'&&site.width>=6&&site.depth>=5){plant(root,.72,site.depth-.72,.85);plant(root,site.width-.72,site.depth-.72,.72)}
  if(!result?.grid||!Array.isArray(result.routes))return
  if(layers.traffic!==false){const lineMat=new THREE.LineBasicMaterial({color:'#1f6b5d',transparent:true,opacity:.62});for(const route of result.routes.slice(0,35)){if(route.length<2)continue;const points=route.map(node=>{const p=result.grid.positions[node];return new THREE.Vector3(p[0],.035,p[1])});root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),lineMat))}}
  if(layers.people!==false){result.routes.filter(route=>route.length>1).slice(0,18).forEach((route,index)=>{const node=route[Math.floor((time*2+index*3)%route.length)],p=result.grid.positions[node];person(root,p[0],p[1],index,index%3===0?1.05:.94)})}
 }
 function draw(site,result,view='plan',time=0){
  root?.removeFromParent();root=group(scene)
  const floors=site.shape==='L'?[box(root,floorMaterial,site.width/2,-.08,site.notch.south+(site.depth-site.notch.south)/2,site.width,.16,site.depth-site.notch.south,.05),box(root,floorMaterial,site.notch.east/2,-.08,site.notch.south/2,site.notch.east,.16,site.notch.south,.05)]:site.shape==='U'?[box(root,floorMaterial,site.notch.east/2,-.08,site.depth/2,site.notch.east,.16,site.depth,.05),box(root,floorMaterial,site.width-site.notch.east/2,-.08,site.depth/2,site.notch.east,.16,site.depth,.05),box(root,floorMaterial,site.width/2,-.08,site.notch.south+(site.depth-site.notch.south)/2,site.width,.16,site.depth-site.notch.south,.05)]:[box(root,floorMaterial,site.width/2,-.08,site.depth/2,site.width,.16,site.depth,.05)]
  floors.forEach(floor=>floor.receiveShadow=true)
  for(const item of site.items){
   const area=footprint(site,item),node=group(root,item.east,0,item.south),tone=item.kind==='tile-wall'?wallMaterial:item.kind==='tile-island'?slabDark:item.kind==='selection-desk'?cream:item.kind==='meeting-table'?walnut:item.kind==='light'?'#262f2f':item.kind==='barrier'?'#7e6655':item.kind==='table'?walnut:item.kind==='tile-slab'?(item.id==='tile-main'?slabDark:slabLight):'#5d8d7a'
   const presentation=item.presentation
   if((item.mode==='turn'||item.mode==='pingpong')&&presentation)node.rotation.y=angleAt(presentation,time)*Math.PI/180
   if(item.mode==='lift'&&presentation){const parent=itemBy(site,item.parent);node.position.y=heightAt(presentation,time)-(parent?.height??0)}
   const body=box(node,tone,0,item.height/2,0,area.width,item.height,area.depth,.045)
   body.castShadow=true
   if(item.kind==='light'){
   const beamAngle=spotLightParameters(item,site),lamp=new THREE.SpotLight(item.color||'#fff1d6',beamAngle.intensity,beamAngle.distance,beamAngle.angle,beamAngle.penumbra,beamAngle.decay)
   const target=new THREE.Vector3((item.targetEast??item.east)-item.east,-item.height,(item.targetSouth??item.south)-item.south),direction=target.clone().normalize(),distance=target.length(),targetObject=new THREE.Object3D()
   targetObject.position.copy(target);node.add(targetObject);lamp.position.set(0,item.height,0);lamp.target=targetObject;lamp.castShadow=true;lamp.userData={target:[item.targetEast,item.targetSouth],beam:item.beam};lamp.shadow.mapSize.set(512,512);node.add(lamp)
    const beam=new THREE.Mesh(new THREE.ConeGeometry(Math.tan(Number(item.beam||35)*Math.PI/360)*distance,.82*distance,24,1,true),new THREE.MeshBasicMaterial({color:item.color||'#fff1d6',transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide}))
    beam.position.set(0,item.height,0);beam.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),direction);node.add(beam)
    const targetMarker=new THREE.Mesh(new THREE.SphereGeometry(.14,16,10),new THREE.MeshBasicMaterial({color:'#f3c75f'}))
    targetMarker.position.set((item.targetEast??item.east)-item.east,.04,(item.targetSouth??item.south)-item.south);targetMarker.userData={lightTarget:true,itemId:item.id};node.add(targetMarker)
   }
   if(item.kind==='tile-wall'){
    const frame=physical('#293333',{roughness:.35,metalness:.2})
    for(const [x,finish] of [[-.31,slabDark],[0,slabLight],[.31,slabDark]]){box(node,finish,x*area.width,item.height*.54,area.depth/2+.026,area.width*.275,item.height*.76,.045,.025);box(node,frame,x*area.width-area.width*.145,item.height*.54,area.depth/2+.055,.025,item.height*.78,.055,.008);box(node,frame,x*area.width+area.width*.145,item.height*.54,area.depth/2+.055,.025,item.height*.78,.055,.008)}
    box(node,frame,0,item.height*.965,area.depth/2+.03,area.width*.96,.07,.055,.012)
    box(node,frame,0,.08,area.depth/2+.03,area.width*.96,.14,.055,.012)
   }
   if(item.kind==='tile-island'){
    box(node,slabLight,0,item.height+.03,0,area.width*.9,.08,area.depth*.9,.025)
    for(const x of [-1,1])for(const z of [-1,1])box(node,walnut,x*area.width*.34,.45,z*area.depth*.32,.12,.9,.12,.018)
    for(const x of [-.7,0,.7])box(node,x===0?slabDark:slabLight,x*area.width*.34,item.height+.26,0,area.width*.22,.44,area.depth*.48,.018)
   }
   if(item.kind==='selection-desk'){
    box(node,slabLight,0,item.height+.03,0,area.width*.9,.08,area.depth*.85,.025)
    for(const x of [-1,1])box(node,walnut,x*area.width*.36,.48,0,.12,.96,.12,.018)
    for(const x of [-.36,0,.36])box(node,x===0?slabDark:slabLight,x*area.width,item.height+.20,0,.23,.32,.08,.01)
   }
   if(item.kind==='meeting-table'){
    box(node,walnut,0,item.height+.025,0,area.width*.88,.08,area.depth*.78,.025)
    for(const x of [-1,1])for(const z of [-1,1])box(node,walnut,x*area.width*.34,.36,z*area.depth*.3,.10,.72,.10,.014)
    for(const x of [-.35,.35])box(node,physical('#4b6d60',{roughness:.76}),x*area.width*.82,.38,0,.32,.7,.32,.06)
   }
   if(item.mode==='light'&&presentation){
    const light=lightAt({...presentation,beam:item.beam,intensity:item.intensity},time),beam=new THREE.Mesh(new THREE.ConeGeometry(Math.max(.12,Math.min(area.width,area.depth)*.7),Math.max(.3,item.height*.9),32,1,true),new THREE.MeshBasicMaterial({color:light?.color??'#fff1d6',transparent:true,opacity:.18,depthWrite:false,side:THREE.DoubleSide}))
    beam.position.y=item.height*.52;beam.rotation.x=Math.PI;beam.rotation.y=(light?.angle??item.turn)*Math.PI/180;node.add(beam)
   }
   if(isProduct(item)){const marker=box(node,'#d9b667',0,item.height+.012,0,Math.min(.28,area.width*.5),.025,Math.min(.18,area.depth*.5),.01);marker.rotation.y=item.turn*Math.PI/180}
  }
  environment(site,result,time,result?.layers)
  const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight),scale=Math.min(1.6,devicePixelRatio||1)
  gl.setSize(width*scale,height*scale,false);camera.aspect=width/height
  if(view==='detail'){const item=itemBy(site,site.main)||site.items.find(isProduct)||site.items[0];camera.position.set(item.east+2.8,Math.max(1.8,item.height+1),item.south+2.8);camera.lookAt(item.east,item.height*.55,item.south)}
  else{const distance=Math.max(site.width,site.depth)*1.05;camera.position.set(site.width/2+distance*.72,distance*.78,site.depth/2+distance*.72);camera.lookAt(site.width/2,0,site.depth/2)}
  camera.updateProjectionMatrix();gl.render(scene,camera)
 }
 function groundPoint(event){
  const rect=canvas.getBoundingClientRect(),ndc=new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-((event.clientY-rect.top)/rect.height*2-1))
  raycaster.setFromCamera(ndc,camera)
  const point=new THREE.Vector3()
  return raycaster.ray.intersectPlane(ground,point)?[point.x,point.z]:null
 }
 return {draw,setQuality:quality.setMode,groundPoint}
}
export function installBlank({openHub}){
 const app=get('blankApp'),hub=get('hub'),panel=get('blankPanel'),dialog=get('blankDialog'),body=get('blankBody')
 const canvas=get('blankSpace')
 let site=blankSite(),stage=renderer(canvas),result=null,agentPreview=null,selectedId='',view='plan',saved=null,confirmation='',clock=0,playing=false,frame=0,drag=null,previewRow=null
 const previewStages=new WeakMap()
 const layers={traffic:true,people:true,grid:true}
 let qualityMode='decision'
 const duration=()=>Math.max(60,...site.items.map(item=>{const p=item.presentation;return p?.period??((p?.rise&&p.rise+p.dwell+p.fall+p.wait)||0)}))
 const candidateIndex=base=>base?.best>=0?(agentPreview?base.best:(previewRow??base.best)):0
 const play=enabled=>{playing=enabled;get('blankPlay').textContent=enabled?'暂停':'播放';if(enabled){cancelAnimationFrame(frame);frame=requestAnimationFrame(tick)}}
 const tick=now=>{if(!playing)return;clock=Math.min(duration(),clock+Math.min(.15,(now-(tick.last??now))/1000));tick.last=now;refresh();if(clock>=duration())play(false);else frame=requestAnimationFrame(tick)}
 const message=text=>get('blankMessage').textContent=text
 const show=(title,html)=>{get('blankHeading').textContent=title;body.innerHTML=html;if(!dialog.open)dialog.showModal()}
 const syncTimeline=(activeSite,time)=>{
  const durationValue=duration(),events=[],states=[]
  for(const item of activeSite.items){
   const p=item.presentation||{}
   if(item.mode==='turn'||item.mode==='pingpong'){
    const strategy=item.mode==='turn'?{mode:'turn',direction:p.direction??1,initial:p.initial??item.turn,period:p.period??30}:{mode:'pingpong',center:p.center??item.turn,maxAngle:p.maxAngle??45,period:p.period??30,pause:p.pause??2}
    const angle=Math.round(angleAt(strategy,time))%360
    states.push(`${item.name} 朝${['南','东','北','西'][Math.round(angle/90)%4]}`)
    for(const second of [0,p.period??30])events.push([second,`${item.name} · ${item.mode==='turn'?'旋转':'往复'}`])
   }else if(item.mode==='lift'){
    const strategy={mode:'lift',low:p.low??Math.max(.05,item.height*.7),high:p.high??item.height,rise:p.rise??4,dwell:p.dwell??3,fall:p.fall??2,wait:p.wait??1},height=heightAt(strategy,time);states.push(`${item.name} 台高 ${height.toFixed(2)} m`);events.push([0,`${item.name} · 升降`]);events.push([(strategy.rise),`${item.name} · 高位停留`])
   }else if(item.mode==='light'){
    const strategy={mode:'light',stops:p.stops?.length?p.stops:[{angle:item.turn,seconds:3}],beam:item.beam??35,intensity:item.intensity??70,color:item.color??'#fff1d6'},light=lightAt(strategy,time);states.push(`${item.name} ${Math.round(light?.angle??item.turn)}°`);let elapsed=0;for(const stop of strategy.stops){events.push([elapsed,`${item.name} · 停驻`]);elapsed+=stop.seconds}}
  }
  get('blankTimelineState').textContent=states.length?states.slice(0,2).join('　·　'):'固定展示'
  get('blankTimelineEvents').innerHTML=events.map(([second,label])=>`<i style="left:${Math.min(100,Math.max(0,second/durationValue*100))}%"><b>${escapeHtml(label)}</b></i>`).join('')
 }
 const refresh=()=>{const previewResult=agentPreview?.result,baseResult=previewResult??result,candidate=baseResult?.rows[candidateIndex(baseResult)],activeSite=candidate?.config??agentPreview?.site??site,main=itemBy(activeSite,activeSite.main),context=get('blankContext'),shapeLabel=activeSite.shape==='L'?'L 形单层':activeSite.shape==='U'?'U 形单层':'矩形单层';get('blankTitle').textContent=activeSite.name||'用户自建项目';get('blankNote').textContent=agentPreview?`Agent 候选预览 · ${main?.name||'未选主品'} · 点击带入后再确认`:(main?`${main.name} · ${activeSite.width} × ${activeSite.depth} m`:'输入场地与物料');get('blankProjectLabel').textContent=activeSite.caseNote?'佛山建筑陶瓷展位 / 高端岩板案例':'新建空白场地 / 用户自建项目';context.innerHTML=`<small>当前项目</small><strong>${escapeHtml(activeSite.name||'用户自建项目')}</strong><span>${agentPreview?'Agent 副本预览 · ':''}${activeSite.caseNote?'建筑陶瓷案例':'用户自建项目'} · ${shapeLabel}</span><div><b>${fmt(activeSite.width)} × ${fmt(activeSite.depth)} m</b><b>${activeSite.edges.filter(edge=>edge.open).length} 面开放</b></div><div><b>${activeSite.items.length}</b><b>件物料</b><b>${(activeSite.visibilityMetric??'instant')==='continuous'?'连续可视机会':'瞬时可视机会'} · 阈值 ${fmt(activeSite.visibilityThreshold??2)} s</b></div><p>主品　${escapeHtml(main?.name||'未选择')}<br>目标　${escapeHtml(goals[activeSite.goal]||'未设置')}<br>来源　${activeSite.caseNote?'程序化案例':'用户输入'}</p>`;get('blankTime').max=duration();get('blankTime').value=clock;get('blankClock').textContent=clock.toFixed(1)+' s';const status=get('blankWorkbenchStatus'),stateLabel=agentPreview?'副本预览':confirmation?'已确认':result?'已计算':'草案';status.innerHTML=`<b>${stateLabel}</b><span>${agentPreview?'待人工带入':confirmation?confirmation:result?'候选待确认':'未计算'}</span>`;const selected=selectionData(activeSite,selectedId),selection=get('blankSelection');selection.hidden=!selected;if(selected){const area=selected.area,item=selected.item;selection.innerHTML=`<small>选中物料 · ${escapeHtml(item.kind)}</small><strong>${escapeHtml(item.name)}</strong><span>尺寸 ${fmt(area.width)} × ${fmt(area.depth)} × ${fmt(item.height)} m</span><span>中心距西/北 ${fmt(item.east)} / ${fmt(item.south)} m · 朝${['南','东','北','西'][item.turn/90]}</span><p>展示方式　${escapeHtml(selected.strategy)}<br>${item.parent?`承载　${escapeHtml(selected.parent?.name||item.parent)}`:'落地'}<br>边距北 / 东 / 南 / 西　${area.margins.map(fmt).join(' / ')} m</p>`}syncTimeline(activeSite,clock);stage.draw(activeSite,baseResult&&candidate?{...baseResult,routes:candidate.routes,layers}:null,view,clock)}
 function editor(draft=clone(site)){
  const products=productsOf(draft),tables=draft.items.filter(item=>item.kind==='table')
  show('场地与物料',`<form id="blankForm">
   <div class="fields">${field('name','项目名称',`<input name="name" value="${escapeHtml(draft.name)}" maxlength="48" required>`)}${field('goal','本轮目标',`<select name="goal">${optionSafe(goals.map((label,index)=>[index,label]),draft.goal)}</select>`)}${field('visibilityMetric','可视口径',`<select name="visibilityMetric">${optionSafe([['instant','瞬时可视机会'],['continuous','连续可视机会']],draft.visibilityMetric||'instant')}</select>`)}${field('visibilityThreshold','连续达标阈值 / 秒',input('visibilityThreshold',draft.visibilityThreshold??2))}${field('main','主品',`<select name="main">${optionSafe([['',products.length?'请选择':'先添加展品'],...products.map(item=>[item.id,item.name])],draft.main)}</select>`)}${field('protect','保护对象',`<select name="protect">${optionSafe([['none','不保护'],...products.filter(item=>item.id!==draft.main).map(item=>[item.id,item.name])],draft.protect)}</select>`)}</div>
   <div class="fields">${field('width','场地宽 · m',input('width',draft.width))}${field('depth','场地深 · m',input('depth',draft.depth))}${field('shape','场地形状',`<select name="shape">${optionSafe([['rectangle','矩形单层'],['L','L 形场地'],['U','U 形场地']],draft.shape||'rectangle')}</select>`)}${draft.shape==='L'?field('notchEast','缺口起点距西 · m',input('notchEast',draft.notch.east)):''}${draft.shape==='L'?field('notchSouth','缺口深度 · m',input('notchSouth',draft.notch.south)):''}${draft.shape==='U'?field('notchEast','两侧臂宽 · m',input('notchEast',Math.min(draft.notch.east,draft.width/3))):''}${draft.shape==='U'?field('notchSouth','开口深度 · m',input('notchSouth',Math.min(draft.notch.south,draft.depth-1))):''}${field('eye','观察眼高 · m',input('eye',draft.eye))}${field('minimum','主品可视保底',input('minimum',draft.minimum,'1'))}${field('loss','保护对象最多损失',input('loss',draft.loss,'1'))}</div>
   <fieldset><legend>四边开放与来向权重</legend><div class="fields">${[0,1,2,3].map(index=>field('edge'+index,['北','东','南','西'][index],`<select name="open${index}">${optionSafe([[1,'开放'],[0,'封闭']],draft.edges[index].open?1:0)}</select>${input('weight'+index,draft.edges[index].weight,'1')}`)).join('')}</div></fieldset>
   <fieldset><legend>物料清单</legend><div id="blankItems">${draft.items.map(item=>{const area=footprint(draft,item);return `<div class="itemCard"><div class="itemRow"><span><b>${escapeHtml(item.name)}</b><small>${escapeHtml(item.kind)} · ${escapeHtml(item.id)}</small></span><button type="button" data-remove="${escapeHtml(item.id)}">删除</button></div><p>占地 ${fmt(area.width)} × ${fmt(area.depth)} m · 北 / 东 / 南 / 西 ${area.margins.map(fmt).join(' / ')} m</p><div class="fields">${['name','east','south','width','depth','height'].map(key=>`<label>${key}<input data-item="${escapeHtml(item.id)}" data-key="${key}" type="${key==='name'?'text':'number'}" step=".01" value="${escapeHtml(item[key])}" required></label>`).join('')}${!['table','barrier','tile-wall','tile-island','selection-desk','meeting-table'].includes(item.kind)?`<label>承载展具<select data-item="${escapeHtml(item.id)}" data-key="parent">${optionSafe([['','落地'],...tables.map(parent=>[parent.id,parent.name])],item.parent)}</select></label><label>展示方式<select data-item="${escapeHtml(item.id)}" data-key="mode">${optionSafe(Object.entries(strategies),item.mode)}</select></label><label>备选台高 / m<input data-item="${escapeHtml(item.id)}" data-key="alt" type="number" step=".01" value="${escapeHtml(item.alt)}"></label>`:''}<label>朝向<select data-item="${escapeHtml(item.id)}" data-key="turn">${optionSafe([[0,'南'],[90,'东'],[180,'北'],[270,'西']],item.turn)}</select></label><label>重点面<select data-item="${escapeHtml(item.id)}" data-key="face">${optionSafe([[0,'正面'],[90,'右面'],[180,'背面'],[270,'左面']],item.face)}</select></label><label>锁定<select data-item="${escapeHtml(item.id)}" data-key="locked">${optionSafe([[0,'可调整'],[1,'锁定']],Number(item.locked))}</select></label></div>${presentationFields(item)}</div>`}).join('')||'<p>先添加展具和展品。</p>'}</div><div class="goal">${library.filter(([kind])=>['table','product','barrier','light','tile-wall','tile-island','selection-desk','meeting-table','tile-slab','pot','caddy'].includes(kind)).map(([kind,label])=>`<button type="button" data-add="${escapeHtml(kind)}">＋ ${escapeHtml(label)}</button>`).join('')}</div></fieldset>
   <p id="blankError" class="warn" role="alert"></p><button class="primary">应用场地与物料</button></form>`)
  const form=get('blankForm')
  form.onclick=event=>{
   const add=event.target.closest('[data-add]'),remove=event.target.closest('[data-remove]')
   if(add){
    if(!form.reportValidity())return
    readDraft(form,draft)
    draft.items.push(freshItem(add.dataset.add,draft.items.length));editor(draft);return
   }
   if(remove){try{readDraft(form,draft);const next=revise(draft,remove.dataset.remove);editor(next)}catch(error){get('blankError').textContent=error.message}}
  }
 form.addEventListener('change',event=>{if(event.target.dataset.key!=='mode'&&event.target.name!=='shape')return;if(event.target.name==='shape'&&event.target.value==='U')draft.notch={east:2,south:1.5};try{readDraft(form,draft);editor(draft)}catch(error){get('blankError').textContent=error.message}})
  form.onsubmit=event=>{event.preventDefault();try{
   if(!form.reportValidity())return
   const next=applyProjectDraft(site,readDraft(form,clone(draft))),previousConfirmation=confirmation
   site=next;result=null;agentPreview=null;selectedId='';previewRow=null;confirmation='';dialog.close();render()
   message(previousConfirmation?`原确认单 ${previousConfirmation} 已失效，请勿执行。项目已修改，请重新试排。`:'原案已更新，修改物料或场地后必须重新试排。')
  }catch(error){get('blankError').textContent=error.message}}
 }
 function readDraft(form,next){
  next.name=form.elements.name.value.trim();next.goal=Number(form.elements.goal.value);next.visibilityMetric=form.elements.visibilityMetric.value;next.visibilityThreshold=form.elements.visibilityThreshold.valueAsNumber;next.main=form.elements.main.value;next.protect=form.elements.protect.value;next.shape=form.elements.shape.value;next.notch={east:form.elements.notchEast?.valueAsNumber??next.notch?.east??6,south:form.elements.notchSouth?.valueAsNumber??next.notch?.south??3}
  next.width=form.elements.width.valueAsNumber;next.depth=form.elements.depth.valueAsNumber;if(next.shape==='U'&&(next.notch.east>next.width/3||next.notch.south>next.depth-1))next.notch={east:Math.min(2,next.width/3),south:Math.min(2.2,next.depth-1)};next.eye=form.elements.eye.valueAsNumber;next.minimum=form.elements.minimum.valueAsNumber;next.loss=form.elements.loss.valueAsNumber
  next.edges=[0,1,2,3].map(index=>({open:form.elements[`open${index}`].value==='1',weight:form.elements[`weight${index}`].valueAsNumber}))
  const setPath=(object,path,value)=>{const parts=path.split('.');let target=object;for(const part of parts.slice(0,-1))target=target[part]??={};target[parts.at(-1)]=value}
  for(const item of next.items)for(const control of form.querySelectorAll(`[data-item="${item.id}"]`)){const key=control.dataset.key;const value=['name','parent','mode','presentation.color'].includes(key)?control.value:key==='locked'?control.value==='1':Number(control.value);if(key.startsWith('presentation.'))setPath(item,key,value);else item[key]=value}
  for(const item of next.items){
   if(['turn','pingpong','lift','light'].includes(item.mode))item.presentation=normalizePresentation(item)
   else if(item.mode==='fixed')item.presentation={mode:'fixed'}
   else delete item.presentation
  }
  return next
 }
 function render(){
  const activeResult=agentPreview?.result??result,activeIndex=candidateIndex(activeResult)
  const activeSite=activeResult?.best>=0?activeResult.rows[activeIndex].config:agentPreview?.site??site
  const main=itemBy(activeSite,activeSite.main),products=productsOf(activeSite),displayedRow=result?.best>=0?result.rows[activeIndex]:null
  const metricLabel=(activeSite.visibilityMetric??'instant')==='continuous'?'连续可视机会':'瞬时可视机会',threshold=fmt(activeSite.visibilityThreshold??2)
  const measurements=activeSite.items.map(item=>{
   const area=footprint(activeSite,item),parent=itemBy(activeSite,item.parent)
   return `<div class="itemRow"><span><b>${escapeHtml(item.name)}</b><small>${escapeHtml(item.kind)} · ${fmt(area.width)} × ${fmt(area.depth)} × ${fmt(item.height)} m · 心距西/北 ${fmt(item.east)} / ${fmt(item.south)} m · 朝${['南','东','北','西'][item.turn/90]} · ${escapeHtml(strategies[item.mode])} · ${parent?`承载 ${escapeHtml(parent.name)}`:'落地'}</small><small>边距北 / 东 / 南 / 西　${area.margins.map(fmt).join(' / ')} m</small></span></div>`
  }).join('')
  panel.innerHTML=`<div class="label">${activeSite.caseNote?'建筑陶瓷案例':'用户自建项目'}　/　${activeSite.items.length} 件物料</div>${agentPreview?'<p class="stamp">Agent 候选仅在副本中预览。请回到 Agent 面板确认是否带入，当前项目仍未改写。</p>':''}<blockquote>${activeSite.name?escapeHtml(activeSite.name)+' · 先定义目标，再让同一批访客走过不同摆法。':'从空白场地开始，先添加展具和展品。'}</blockquote>
   ${activeSite.caseNote?`<p class="caseNote">${escapeHtml(activeSite.caseNote)}</p>`:''}
   <p>${activeSite.width} × ${activeSite.depth} m　·　${activeSite.edges.filter(edge=>edge.open).length} 面开放　·　${main?`主品 ${escapeHtml(main.name)}`:'未选主品'}</p>${measurements?`<section class="siteMeasures"><h3>物料占地与四边距 · m</h3>${measurements}</section>`:''}
   ${result?`${confirmation?`<div class="stamp">已确认试摆 · ${escapeHtml(confirmation)}</div>`:''}<h1>${displayedRow?escapeHtml(activeIndex===result.best?displayedRow.label:`预览 · ${displayedRow.label}`):'没有满足限制的方案'}</h1><p>${displayedRow?`${activeIndex===result.best?`原案 ${result.rows[0].score} → 建议 ${displayedRow.score} 次。`:`当前预览 ${displayedRow.score} 次。`}${metricLabel} · 连续达标阈值 ${threshold} 秒。${escapeHtml(displayedRow.issues.join('、')||'通过本轮限制。')}`:`${metricLabel} · 连续达标阈值 ${threshold} 秒。不放宽限制，请调整底线或保护对象。`}</p>${result.rows.map((row,index)=>`<button class="compare ${index===activeIndex?'current':''}" data-row="${index}"><span>${escapeHtml(row.label)}</span><span class="track"><i style="width:${100*row.score/Math.max(1,...result.rows.map(item=>item.score))}%"></i></span><b>${row.score}</b><em>${row.issues.length?'受限':index===result.best?'建议':'通过'}</em></button>`).join('')}<div class="acts">${result.best>=0&&!confirmation?`<button data-action="witness">看实际视点</button><button data-action="approve" class="primary">确认建议并导出</button>`:confirmation?'<button data-action="withdraw">撤回确认</button>':''}<button data-action="edit">修改项目</button></div>`:`<p>建议流程：添加展具 → 添加展品 → 选择主品和保护对象 → 开始试排。</p><div class="acts"><button data-action="edit" class="primary">配置空白场地</button>${products.length?'<button data-action="run">开始试排</button>':''}</div>`}
   <p class="muted">当前规则支持固定、换向、往复停转、升降和灯光联动候选。统一时间轴用于回放展示状态，真实注视、照度和机械安全仍待现场复核。${site.items.some(item=>item.mode==='turn')?'展品朝向已进入候选。':''}${site.items.some(item=>item.kind==='light')?' 全场视图可直接拖动灯具或黄色目标点，目标点和光束参数会保留。':''}</p>`
  refresh()
 }
 function apply(){
  try{const products=productsOf(site);if(!products.length)throw Error('至少添加一个展品。');if(!site.main||!products.some(item=>item.id===site.main))throw Error('请先明确选择主品，再开始试排。');if(!site.protect||site.protect!=='none'&&!products.some(item=>item.id===site.protect&&item.id!==site.main))throw Error('请明确选择保护对象，或选择不保护。');validateSite(site,true);result=studySite(site);previewRow=null;confirmation='';clock=0;play(false);render();message('本轮候选由当前自建项目生成。')}catch(error){message(error.message)}}
 panel.onclick=event=>{const row=event.target.closest('[data-row]')?.dataset.row;if(row!==undefined){previewRow=Number(row);refresh();render();message(previewRow===result?.best?'已切换到推荐候选。':'当前仅预览该候选，推荐和正式项目未改变。');return}const action=event.target.closest('[data-action]')?.dataset.action;if(!action)return;if(action==='edit')editor();if(action==='run')apply();if(action==='witness'&&result?.best>=0){const info=comparison(result,result.best);message(info.witness?`访次 #${info.witness.visit} · ${Number(info.witness.time??0).toFixed(1)} 秒 · ${info.witness.item.name}。原案${info.witness.observations[0]}，候选${info.witness.observations[1]}。原案姿态 ${JSON.stringify(info.witness.states.before)}，候选姿态 ${JSON.stringify(info.witness.states.after)}，阈值 ${info.witness.threshold??'—'} 秒。${info.witness.reasons.before} → ${info.witness.reasons.after}。`:'未找到可视差异，保持结果。')}if(action==='approve'&&result?.best>=0&&!confirmation){if(previewRow!==null&&previewRow!==result.best){previewRow=result.best;refresh();render();message('已切回推荐候选。再次点击确认建议并导出。');return}const id='SITE-'+crypto.randomUUID().slice(0,8).toUpperCase();const visual=get('blankSpace').toDataURL('image/png');const report=siteHandoffHtml(site,result,id,visual);confirmation=id;const anchor=document.createElement('a');anchor.download=`易场-${id}-自建项目建议单.html`;anchor.href=URL.createObjectURL(new Blob([report],{type:'text/html;charset=utf-8'}));anchor.click();render();message(`已确认 ${id}，HTML 现场单已下载。`)}if(action==='withdraw'&&confirmation){confirmation='';render();message('确认已撤回，原下载单仅作追溯，请勿继续执行。')}}
 get('blankQuality').onclick=()=>{qualityMode=stage.setQuality(qualityMode==='cinematic'?'decision':'cinematic');app.classList.toggle('filmMode',qualityMode==='cinematic');get('blankQuality').textContent=qualityMode==='cinematic'?'决策模式':'电影模式';get('blankQuality').setAttribute('aria-pressed',String(qualityMode==='cinematic'))}
 for(const [id,key] of [['blankTraffic','traffic'],['blankPeople','people']])get(id).onclick=()=>{layers[key]=!layers[key];get(id).setAttribute('aria-pressed',String(layers[key]));refresh()}
 get('blankPlay').onclick=()=>play(!playing)
 get('blankTime').oninput=event=>{play(false);clock=event.target.valueAsNumber;refresh()}
 get('blankBack').addEventListener('click',()=>play(false))
 get('blankReset').addEventListener('click',()=>{play(false);clock=0;refresh()})
 get('blankEdit')?.addEventListener('click',editor)
 get('blankClose').onclick=()=>dialog.close();get('blankBack').onclick=openHub;get('blankReset').onclick=()=>{const previousConfirmation=confirmation;site=blankSite();result=null;agentPreview=null;selectedId='';previewRow=null;confirmation='';render();message(previousConfirmation?`原确认单 ${previousConfirmation} 已失效，请勿执行。`: '空白项目已重置。')};get('blankSave').onclick=()=>{saved=clone(site);localStorage.setItem('respace.blank.site',JSON.stringify(site));message('原案已保存在本机。')};get('blankLoad').onclick=()=>{try{const previousConfirmation=confirmation;site=JSON.parse(localStorage.getItem('respace.blank.site'));if(!site)throw Error('没有可读取的原案。');validateSite(site);result=null;agentPreview=null;selectedId='';previewRow=null;confirmation='';render();message(previousConfirmation?`原确认单 ${previousConfirmation} 已失效，请勿执行。已恢复本机原案。`:'已读取本机原案。')}catch(error){message(error.message||'没有可读取的原案。')}};document.querySelectorAll('[data-blank-view]').forEach(button=>button.onclick=()=>{view=button.dataset.blankView;refresh()})
 const pickItem=point=>site.items.slice().reverse().find(item=>{const area=footprint(site,item);return Math.abs(point[0]-item.east)<=area.width/2&&Math.abs(point[1]-item.south)<=area.depth/2})
 const pickTarget=point=>site.items.find(item=>item.kind==='light'&&Math.hypot(point[0]-(item.targetEast??item.east),point[1]-(item.targetSouth??item.south))<=.28)
 const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))
 canvas.addEventListener('pointerdown',event=>{
  if(view!=='plan'||playing)return
  const point=stage.groundPoint(event),target=point&&pickTarget(point),item=point&&!target&&pickItem(point)
  if(item){selectedId=item.id;refresh()}
  else if(point&&!target){selectedId='';refresh()}
  if(target&&!target.locked)drag={item:target,type:'target',origin:{east:target.targetEast,south:target.targetSouth},offset:[point[0]-target.targetEast,point[1]-target.targetSouth]}
  else if(item&&!item.locked)drag={item,type:'light',origin:{east:item.east,south:item.south},offset:[point[0]-item.east,point[1]-item.south]}
  else return
  canvas.setPointerCapture(event.pointerId);canvas.parentElement.classList.add('dragging');play(false)
 })
 canvas.addEventListener('pointermove',event=>{
  if(!drag)return
  const point=stage.groundPoint(event);if(!point)return
  if(drag.type==='target'){
   drag.item.targetEast=clamp(point[0]-drag.offset[0],0,site.width)
   drag.item.targetSouth=clamp(point[1]-drag.offset[1],0,site.depth)
  }else{
   const area=footprint(site,drag.item)
   drag.item.east=clamp(point[0]-drag.offset[0],area.width/2,site.width-area.width/2)
   drag.item.south=clamp(point[1]-drag.offset[1],area.depth/2,site.depth-area.depth/2)
  }
  result=null;agentPreview=null;refresh()
 })
 const finishDrag=()=>{
  if(!drag)return
  canvas.parentElement.classList.remove('dragging')
  try{validateSite(site);agentPreview=null;confirmation='';render();message(drag.type==='target'?'灯光目标点已改变，旧建议失效。请重新试排。':'物料位置已改变，旧建议失效。请重新试排。')}
  catch(error){if(drag.type==='target'){drag.item.targetEast=drag.origin.east;drag.item.targetSouth=drag.origin.south}else{drag.item.east=drag.origin.east;drag.item.south=drag.origin.south}refresh();message(error.message)}
  drag=null
 }
 canvas.addEventListener('pointerup',finishDrag);canvas.addEventListener('pointercancel',finishDrag);canvas.addEventListener('lostpointercapture',finishDrag)
 render();return {
  open(initial){play(false);clock=0;site=initial?clone(initial):blankSite();result=null;agentPreview=null;selectedId='';confirmation='';view='plan';app.classList.remove('preparing');hub.hidden=true;app.hidden=false;render()},
  readProject(){return {site:clone(site),version:blankVersion(site)}},
  previewAgent(candidate){const next=clone(candidate);validateSite(next,true);agentPreview={site:next,result:studySite(next)};render();message('Agent 候选已在副本中预览，正式项目仍未改写。')},
  adoptAgent(candidate){const next=clone(candidate);validateSite(next,true);site=next;agentPreview=null;result=null;confirmation='';render();message('Agent 候选已带入主工作台。请点击开始试排，确认结果后再导出现场单。')},
  drawPreview(canvas,candidate,time=0){let preview=previewStages.get(canvas);if(!preview){preview=renderer(canvas);previewStages.set(canvas,preview)}const next=clone(candidate);validateSite(next,true);const local=studySite(next),row=local.rows[local.best>=0?local.best:0];preview.draw(row?.config??next,row?{...local,routes:row.routes,layers:{traffic:true,people:true,grid:true}}:null,'plan',time)}
 }
}
