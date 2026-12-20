import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {homedir} from 'node:os'
import {extname,join} from 'node:path'
import {InputError,openStore} from './store.mjs'
import {openPlatform} from '../../platform/api.mjs'
import {readdirSync} from 'node:fs'

const mainPage='../../demo.html'
const assets=new Map([['/','../../platform/index.html'],['/classic',mainPage],['/workbench/','../../workbench/index.html']])
for(const name of readdirSync(new URL('../../platform/',import.meta.url))){
 if(/^(?:app|projects|ui|scene|models|venues|office|analytics|model|venue)(?:-[a-z0-9-]+)?\.(?:mjs|css)$/.test(name))assets.set('/platform/'+name,'../../platform/'+name)
}
for(const name of ['site','specs','engine','placement'])assets.set(`/decision/RD/${name}.mjs`,`../RD/${name}.mjs`)
assets.set('/decision/twin/analysis.mjs','./analysis.mjs')
for(const name of ['index.html','app.js','atelier.js','data.js','geometry.js','scene.js','cinema.mjs','style.css',
 'vendor/three.core.min.js','vendor/three.module.min.js','vendor/addons/controls/OrbitControls.js',
 'vendor/addons/geometries/RoundedBoxGeometry.js','vendor/addons/loaders/GLTFLoader.js','vendor/addons/utils/BufferGeometryUtils.js']){
 assets.set('/workbench/'+name,'../../workbench/'+name)
}
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'}
async function readJson(req){
 if(req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json')throw new InputError('body','请使用 JSON 请求。',415)
 const chunks=[]
 let size=0
 for await(const chunk of req.iterator({destroyOnReturn:false})){
  size+=chunk.length
  if(size>256*1024){req.resume();throw new InputError('body','请求不能超过 256 KiB。',413)}
  chunks.push(chunk)
 }
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))}
 catch{throw new InputError('body','请检查 JSON 格式。')}
}
function json(res,value,status=200){
 const body=JSON.stringify(value)
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}).end(body)
}
export function createTwinServer({path=process.env.TWIN_DB||join(homedir(),'.respace','twin.sqlite'),log=console.log}={}){
 const store=openStore(path)
 const platform=openPlatform(path)
 const server=createServer(async(req,res)=>{
  const start=performance.now()
  res.once('finish',()=>log(`${res.statusCode} ${Math.round(performance.now()-start)} ms`))
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Content-Security-Policy',"frame-ancestors 'self'; base-uri 'none'; object-src 'none'")
  try{
   const {host,origin}=req.headers
   const port=req.socket.localPort===80?'':`:${req.socket.localPort}`
   if(![`127.0.0.1${port}`,`localhost${port}`].includes(host)||origin!==undefined&&origin!==`http://${host}`)throw new InputError('origin','仅允许本机同源访问。',403)
    const route=req.url.split('?')[0]
    if(route==='/favicon.ico'&&req.method==='GET')return res.writeHead(204).end()
    if(route.startsWith('/api/platform/')){
     try{return json(res,await platform.handle(req.method,route,req.method==='POST'?await readJson(req):undefined))}
     catch(error){if(error.status>=400&&error.status<500)return json(res,{message:error.message,field:error.field},error.status);throw error}
    }
   if(req.method==='POST'){
    if(route==='/api/twin/v1/runs')return json(res,store.run(await readJson(req)))
    if(route==='/api/twin/v1/observations')return json(res,store.observe(await readJson(req)))
   }
   if(req.method==='GET'||req.method==='HEAD'){
    const match=/^\/api\/twin\/v1\/projects\/([^/]+)\/(latest|revisions(?:\/([^/]+))?)$/.exec(route)
    if(match)return json(res,match[2]==='revisions'?store.revisions(match[1]):store.snapshot(match[1],match[3]))
    if(route==='/workbench')return res.writeHead(308,{Location:'/workbench/'}).end()
    const asset=assets.get(route)
    if(asset){
     const content=await readFile(new URL(asset,import.meta.url))
     return res.writeHead(200,{'Content-Type':types[extname(asset)]+'; charset=utf-8'}).end(content)
    }
   }
   throw new InputError('route','没有找到该资源。',404)
  }catch(error){
   if(error instanceof InputError)return json(res,{field:error.field,message:error.message},error.status)
   if(error.code==='ENOENT')return json(res,{field:'asset',message:'演示资源缺失，请先完成构建。'},404)
   json(res,{field:'server',message:'本机服务异常，请保留当前输入并稍后重试。'},500)
  }
 })
 server.once('close',store.close)
 server.once('close',()=>platform.close())
 return server
}

if(import.meta.main){
 const server=createTwinServer()
 server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log(`易场 http://127.0.0.1:${server.address().port}/`))
}
