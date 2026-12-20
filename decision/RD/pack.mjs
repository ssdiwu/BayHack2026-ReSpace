import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {snapshot} from './reel.mjs'
const license=readFileSync('../workbench/vendor/THREE-LICENSE.txt','utf8')
mkdirSync('dist',{recursive:true})
if(process.argv[2]==='app'){
 const read=name=>readFileSync('RD/'+name,'utf8')
 const demo=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'; base-uri 'none'">
 <title>ReSpace 易场｜AI 商业空间体验仿真与陈列决策平台</title><style>${read('demo.css')}\n${read('projects.css')}</style><body><div id="rdApp" class="preparing">${read('demo.html')}</div>${read('projects.html')}
 <script type="text/plain" id="solver">${await bundle('RD/solver.mjs','iife')}</script><script type="module">${await bundle('RD/demo.mjs')}</script></body></html>`
 writeFileSync('dist/易场-完整演示.html',demo.replace(/[ \t]+$/gm,''))
 for(const turn of [false,true]){
 const page=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>易场 ReSpace · RD 展位仿真</title>
 <style>${read('base.css')}\n${read('sim.css')}</style>
 <header><div class="wrap"><strong>ReSpace　易场</strong><nav>${turn?'<a href="易场-RD多面展位仿真.html">动线仿真</a><a href="#details">分来向</a>':'<a href="易场-RD转盘对照.html">转盘对照 ↗</a><a href="#sfOutcomes">停留对照</a><a href="#sfField">现场复核</a>'}</nav></div></header>
 <main>${read(turn?'turn.html':'lab.html')}</main><script type="module">${await bundle(turn?'RD/turn.mjs':'RD/exhibition.mjs')}</script></html>`
 writeFileSync(turn?'dist/易场-RD转盘对照.html':'dist/易场-RD多面展位仿真.html',page)
 }
}
if(process.argv[2]==='scene'){
 const dest='dist/04-访客场景'
 mkdirSync(dest,{recursive:true})
 writeFileSync(`${dest}/scene.mjs`,await bundle('RD/shoot.mjs'))
 writeFileSync(`${dest}/联拍数据.json`,JSON.stringify(snapshot(),null,2))
 const js=await bundle('RD/shoot.mjs','iife','RD')
 writeFileSync(`${dest}/场景回放.html`,`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>RD · 同一访次</title>
 <style>body{margin:0;background:#112421}canvas{width:100vw;height:100dvh;display:block;object-fit:contain}nav{position:fixed;bottom:12px;left:50%;transform:translateX(-50%);white-space:nowrap}button{font:15px system-ui;background:#faf8ed;color:#153c32;border:1px solid #809d8b;padding:9px;border-radius:5px}</style><canvas></canvas>
 <nav><button id="change">切换 A / B</button><button id="camera">切换机位</button><button id="play">播放 / 暂停</button><button id="align">对齐同一位置</button><button id="hide">隐藏 · H</button></nav>
 <script>${js}
 const {first,second,index}=RD.comparison()
 const stage=RD.createStage(document.querySelector('canvas'),1920,1080)
 const views=['close','eye','3d']
 const step=second.trips[index].stops.find(stop=>stop.index===0).step
 let layout=second,view=0,playing=false,last=0,seconds=0
 const draw=()=>stage(layout,index,seconds,views[view],{inspect:view===1,solo:view!==2,heat:view===2?'traffic':'none',cones:view===2})
 function align(){playing=false;seconds=layout.trips[index].timeline[step].arrived;draw()}
 function tick(now){if(playing){seconds+=Math.min(.15,(now-last)/1000);if(seconds>layout.trips[index].seconds)seconds=0;draw()}last=now;requestAnimationFrame(tick)}
 window.shot={stage,first,second,index,step}
 document.getElementById('change').onclick=()=>{layout=layout===second?first:second;align()}
 document.getElementById('camera').onclick=()=>{view=(view+1)%views.length;draw()}
 document.getElementById('play').onclick=()=>playing=!playing
 document.getElementById('align').onclick=align
 const nav=document.querySelector('nav')
 document.getElementById('hide').onclick=()=>nav.hidden=true
 window.onkeydown=event=>{if(event.key.toLowerCase()==='h')nav.hidden=!nav.hidden}
 align();requestAnimationFrame(tick)
 </script></html>`)
}
export async function bundle(entry,format='esm',globalName){
 const result=await build({entryPoints:[entry],bundle:true,write:false,format,globalName,target:'es2022',
  alias:{three:resolve('../workbench/vendor/three.module.min.js')},minify:true,legalComments:'inline'})
 return `/*! ${license} */\n`+result.outputFiles[0].text.replaceAll('</script','<\\/script')
}
if(process.argv[2]==='models'){
 const dest='dist/03-官图校准'
 mkdirSync(dest,{recursive:true})
 writeFileSync(`${dest}/models.mjs`,await bundle('RD/product.mjs'))
 const js=await bundle('RD/product.mjs','iife','RD')
 writeFileSync(`${dest}/新版展品实拍位.html`,`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>易场 · RD 系列官图校准</title>
 <style>body{background:#e6e9e7;margin:0;color:#152c29;font:15px system-ui}canvas{display:block;width:100vw;height:100dvh;object-fit:contain;touch-action:none;cursor:grab}nav{position:fixed;bottom:12px;left:0;right:0;text-align:center}button,select{font:inherit;background:#153e38;color:white;border:0;border-radius:6px;padding:9px 12px;margin:3px}button:disabled{opacity:.45}output{display:block;padding:4px;font-size:13px}nav[hidden]{display:none}@media(max-height:650px){canvas:has(+nav:not([hidden])){height:calc(100dvh - 130px)}}</style>
 <canvas aria-label="拖动环绕，滚轮缩放，双击恢复菜单"></canvas><nav><output></output><select aria-label="型号"><option>RD280U</option><option>RD270Q</option><option>RD320U</option></select><button id="front">正面</button><button id="back">背面</button><button id="side">侧面</button><button id="angle">斜角</button><button id="lamp">开灯</button><button id="turn">转屏</button><button id="desk">展桌</button><button id="minus">−</button><button id="plus">＋</button><button id="hide">隐藏 · H</button></nav>
 <script>${js}
 const stage=RD.studio(document.querySelector('canvas'),1920,1080)
 window.stage=stage
 const select=document.querySelector('select'),nav=document.querySelector('nav')
 const canvas=document.querySelector('canvas'),lamp=document.getElementById('lamp')
 let yaw=0,angle=28,range=1.28,elevation=10,ortho=false,lit=false,desk=false,drag
 function redraw(){
  stage.draw(select.selectedIndex,yaw,angle,range,elevation,ortho,lit,desk)
  lamp.disabled=select.selectedIndex===1
  lamp.textContent=lamp.disabled?'无背光环':lit?'关灯':'开灯'
  document.querySelector('output').textContent=(ortho?'正交':'透视')+'  ·  环绕 '+Math.round(angle)+'°  ·  转屏 '+yaw+'°  ·  拖动环绕，滚轮缩放，双击切换菜单'
 }
 function view(position,flat=true,table=false){
  angle=position;yaw=0;desk=table;range=table?3.36:flat?1.24:1.3;ortho=flat;elevation=flat?0:table?17:10;redraw()
 }
 select.onchange=()=>{lit=false;redraw()}
 document.getElementById('front').onclick=()=>view(0)
 document.getElementById('back').onclick=()=>view(180)
 document.getElementById('side').onclick=()=>view(90)
 document.getElementById('angle').onclick=()=>view(40,false)
 lamp.onclick=()=>{lit=!lit;redraw()}
 document.getElementById('turn').onclick=()=>{yaw=yaw===15?-15:15;redraw()}
 document.getElementById('desk').onclick=()=>view(21,false,true)
 const zoom=factor=>{range=Math.max(.45,Math.min(5,range*factor));redraw()}
 document.getElementById('minus').onclick=()=>zoom(1.15)
 document.getElementById('plus').onclick=()=>zoom(1/1.15)
 canvas.onpointerdown=event=>{canvas.setPointerCapture(event.pointerId);drag=[event.clientX,event.clientY,angle,elevation]}
 canvas.onpointermove=event=>{if(!drag)return;angle=drag[2]+(drag[0]-event.clientX)*.4;elevation=Math.max(-82,Math.min(82,drag[3]+(event.clientY-drag[1])*.34));redraw()}
 canvas.onlostpointercapture=()=>drag=null
 canvas.onwheel=event=>{event.preventDefault();zoom(Math.exp(event.deltaY*.001))}
 canvas.ondblclick=()=>nav.hidden=!nav.hidden
 document.getElementById('hide').onclick=()=>nav.hidden=true
 window.onkeydown=event=>{if(event.key.toLowerCase()==='h')nav.hidden=!nav.hidden}
 redraw()
 </script></html>`)
}
