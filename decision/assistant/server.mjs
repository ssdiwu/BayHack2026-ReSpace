import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
import {ask,available} from './pi.mjs'
import {askMagpie,listMagpieModels} from './magpie.mjs'
import {askBlankMagpie,blankVersion} from './blank.mjs'
import {askGalleryMagpie,galleryVersion} from './gallery.mjs'
import {projectVersion} from '../RD/planner.mjs'

const host='127.0.0.1',port=Number(process.env.RESPACE_PORT||18770)
const home=dirname(fileURLToPath(import.meta.url)),file=join(home,'..','dist','易场-完整演示.html')
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'}
function reply(response,status,data){
 response.writeHead(status,typeof data==='string'?headers:{...headers,'Content-Type':'application/json; charset=utf-8'})
 response.end(typeof data==='string'?data:JSON.stringify(data))
}
function trusted(request){
 return request.headers.host===`${host}:${port}`||request.headers.host===`localhost:${port}`
}
const server=createServer(async(request,response)=>{
 if(!trusted(request))return reply(response,403,{error:'仅允许本机入口访问。'})
 try{
  if(request.method==='GET'&&request.url==='/api/assistant/health'){
   const pi=await available(),magpie=await listMagpieModels()
   return reply(response,200,{local:true,available:pi||magpie.length>0,pi:{available:pi,model:'qwen3:0.6b'},magpie,policy:'本机推理；模型是否产生费用取决于本机喜鹊配置'})
  }
  if(request.method==='POST'&&request.url==='/api/assistant/ask'){
   const origin=request.headers.origin
   if(origin&&!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(origin))return reply(response,403,{error:'仅接受本机工作台发起的请求。'})
   if(!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type']||''))return reply(response,415,{error:'请提交 JSON。'})
   let size=0,pieces=[]
   for await (const chunk of request){
    size+=chunk.length
    if(size>50000){request.destroy();return}
    pieces.push(chunk)
   }
   const body=JSON.parse(Buffer.concat(pieces).toString('utf8'))
   if(!body||Object.keys(body).some(key=>!['version','project','question','modelId'].includes(key))||!body.project||
    body.version!==projectVersion(body.project))return reply(response,422,{error:'项目版本不一致，请重试或手动试排。'})
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),65000)
   response.on('close',()=>{if(!response.writableEnded)controller.abort()})
   let result
   try{result=body.modelId?.startsWith('magpie:')
    ?await askMagpie({...body,modelId:body.modelId.slice('magpie:'.length)},controller.signal)
    :await ask(body,controller.signal)
   }finally{clearTimeout(timeout)}
   return reply(response,200,result)
  }
  if(request.method==='POST'&&request.url==='/api/assistant/ask-blank'){
   const origin=request.headers.origin
   if(origin&&!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(origin))return reply(response,403,{error:'仅接受本机工作台发起的请求。'})
   if(!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type']||''))return reply(response,415,{error:'请提交 JSON。'})
   let size=0,pieces=[]
   for await (const chunk of request){
    size+=chunk.length
    if(size>80000){request.destroy();return}
    pieces.push(chunk)
   }
   const body=JSON.parse(Buffer.concat(pieces).toString('utf8'))
   if(!body||Object.keys(body).some(key=>!['version','project','question','modelId'].includes(key))||!body.project||body.version!==blankVersion(body.project))return reply(response,422,{error:'空白项目版本不一致，请重试或手动试排。'})
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),65000)
   response.on('close',()=>{if(!response.writableEnded)controller.abort()})
   try{return reply(response,200,await askBlankMagpie({...body,modelId:body.modelId?.startsWith('magpie:')?body.modelId.slice('magpie:'.length):body.modelId},controller.signal))}
   finally{clearTimeout(timeout)}
  }
  if(request.method==='POST'&&request.url==='/api/assistant/ask-gallery'){
   const origin=request.headers.origin
   if(origin&&!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(origin))return reply(response,403,{error:'仅接受本机工作台发起的请求。'})
   if(!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type']||''))return reply(response,415,{error:'请提交 JSON。'})
   let size=0,pieces=[]
   for await(const chunk of request){size+=chunk.length;if(size>80000){request.destroy();return}pieces.push(chunk)}
   const body=JSON.parse(Buffer.concat(pieces).toString('utf8'))
   if(!body||Object.keys(body).some(key=>!['version','project','question','modelId'].includes(key))||!body.project||body.version!==galleryVersion(body.project))return reply(response,422,{error:'茶器项目版本不一致，请重试或手动试排。'})
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),65000);response.on('close',()=>{if(!response.writableEnded)controller.abort()})
   try{return reply(response,200,await askGalleryMagpie({...body,modelId:body.modelId?.startsWith('magpie:')?body.modelId.slice('magpie:'.length):body.modelId},controller.signal))}finally{clearTimeout(timeout)}
  }
  if(request.method==='GET'&&(request.url==='/'||request.url==='/index.html'))return reply(response,200,(await readFile(file)).toString('utf8'))
  return reply(response,404,{error:'这里没有对外接口或可下载的其他文件。'})
 }catch(error){
  const message=String(error?.message||'本地助手失败')
  if(message==='Invalid URL'||error?.code==='ENOENT')return reply(response,503,{error:'离线演示文件或本机模型不可用，请使用离线手动试排。'})
  return reply(response,error instanceof SyntaxError?422:503,{error:message.length>260?'本机助手未完成，请检查模型服务或手动试排。':message})
 }
})
server.listen(port,host,()=>console.log(`ReSpace 本机工作台：http://${host}:${port}/ （仅本机，Ctrl+C 结束）`))
server.on('error',error=>{console.error(error.code==='EADDRINUSE'?`本机端口 ${port} 已占用，设置 RESPACE_PORT 后重试。`:error.message);process.exitCode=1})
