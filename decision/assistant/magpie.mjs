import {baseline,decide,offsets,trial} from './study.mjs'

const gateway=process.env.RESPACE_MAGPIE_URL||'http://127.0.0.1:3425'
const defaultModels=['group/glm-auto','grok/grok-4.7@500k','grok/grok-4.7-build-fast@500k']
const functionSchema={
 type:'object',
 properties:{minimum:{type:'integer',minimum:-1,maximum:1000}},
 required:['minimum'],
 additionalProperties:false
}

export function parseMagpieToolCall(payload,kind='chat'){
 let call
 if(kind==='responses') call=payload?.output?.find(item=>item?.type==='function_call')
 else call=payload?.choices?.[0]?.message?.tool_calls?.[0]
 if(!call)throw Error('喜鹊模型没有发出受控工具调用。')
 const name=kind==='responses'?call.name:call.function?.name
 if(name!=='study_three_positions')throw Error('喜鹊模型请求了未允许的工具。')
 const raw=kind==='responses'?call.arguments:call.function?.arguments
 let args
 try{args=JSON.parse(raw)}catch{throw Error('喜鹊模型返回的工具参数不是有效 JSON。')}
 return {name,args,callId:kind==='responses'?call.call_id:call.id}
}

export function explicitMinimum(question,args){
 const explicit=[...question.matchAll(/(?<![\d.−-])(\d{1,4})\s*(?:访次|次|人)(?![\d])/g)].map(match=>Number(match[1]))
 if(!Number.isInteger(args?.minimum)||args.minimum<-1||args.minimum>1000)throw Error('喜鹊模型提供的保底参数无效。')
 if(args.minimum>=0&&(explicit.length!==1||args.minimum!==explicit[0]))throw Error('模型提取的保底次数与用户原话不一致，未运行比较。')
 if(args.minimum>=0&&!/(正面|保底|保住)/.test(question))throw Error('请明确这是正面屏幕的保底访次。')
 if(args.minimum<0)throw Error('请明确正面至少保留多少次。')
 return args.minimum
}

export async function listMagpieModels(signal){
 try{
  const response=await fetch(gateway+'/v1/models',{redirect:'error',signal:signal||AbortSignal.timeout(1800)})
  if(!response.ok)throw Error('喜鹊模型目录不可用。')
  const data=await response.json()
  return (Array.isArray(data.data)?data.data:[]).filter(item=>typeof item?.id==='string').map(item=>({id:item.id,name:item.display_name||item.magpie_label||item.id,toolCall:item.tool_call===true,native:item.native_endpoints||[]}))
 }catch{return []}
}

function modelType(model){return model.startsWith('grok/')?'responses':'chat'}
function systemPrompt(project,version){
 const edges=project?.wall===-1?'四面开放':`背墙编号 ${project?.wall??'未知'}`
 const inflow=Array.isArray(project?.inflow)?project.inflow.join(' / '):'未知'
 return `你是 ReSpace 易场的受控布展助手。当前项目版本是 ${version}，场地状态是 ${edges}，来向权重是 ${inflow}，访次固定为 1,000。你的唯一动作是调用 study_three_positions。只提取用户原话中明确的正面保底访次整数，没提到就填 -1。不要把米、秒、角度或身高当作保底次数。不要直接给出仿真数字，数字由本地规则引擎计算。`
}

async function requestMagpie(model,question,project,version,signal){
 const schema={type:'function',name:'study_three_positions',description:'在同一项目副本中比较原位、西移半米和东移半米。只允许提供用户明确说出的正面保底访次。',parameters:functionSchema,strict:true}
 const type=modelType(model)
 const body=type==='responses'?{
  model,
  input:[{role:'system',content:[{type:'input_text',text:systemPrompt(project,version)}]},{role:'user',content:[{type:'input_text',text:question}]}],
  tools:[schema],tool_choice:'required',max_output_tokens:500,store:false
 }:{
  model,
  messages:[{role:'system',content:systemPrompt(project,version)},{role:'user',content:question}],
  tools:[{type:'function',function:{name:schema.name,description:schema.description,parameters:schema.parameters,strict:true}}],
  tool_choice:'required',temperature:0,max_tokens:500
 }
 const response=await fetch(gateway+`/v1/${type==='responses'?'responses':'chat/completions'}`,{method:'POST',headers:{'Content-Type':'application/json','User-Agent':'ReSpace-local-agent'},redirect:'error',body:JSON.stringify(body),signal})
 if(!response.ok)throw Error(`喜鹊模型请求失败（${response.status}）。`)
 return {payload:await response.json(),type}
}

export async function askMagpie({version,project,question,modelId},signal){
 if(typeof question!=='string'||!question.trim()||question.length>300)throw Error('请提供 300 字以内的需求。')
 if(typeof modelId!=='string'||!modelId)throw Error('未选择喜鹊模型。')
 const catalog=await listMagpieModels(signal)
 const model=catalog.find(item=>item.id===modelId)
 if(!model)throw Error(modelId.includes('mmx')?'本机喜鹊没有提供 MMX auto。':'本机喜鹊模型未就绪。')
 if(!model.toolCall)throw Error('当前喜鹊模型目录没有声明工具调用能力。')
 const started=performance.now()
 const response=await requestMagpie(modelId,question,project,version,signal)
 const call=parseMagpieToolCall(response.payload,response.type)
 const minimum=explicitMinimum(question,call.args)
 const base=baseline(project)
 const evidence=[{name:'read_project',args:{version},ms:Math.round(performance.now()-started)}]
 const rows=[]
 for(const offset of offsets){
  const tick=performance.now()
  rows.push(trial(base,offset))
  evidence.push({name:'test_position',args:{offset},ms:Math.round(performance.now()-tick)})
 }
 const tick=performance.now(),observed=decide(base,rows,minimum)
 evidence.push({name:'compare_positions',args:{minimum},ms:Math.round(performance.now()-tick)})
 const usage=response.payload?.usage||{}
 return {version,provider:'magpie',model:modelId,usage:usage.total_tokens||usage.totalTokens||null,evidence:[{name:'study_three_positions',args:call.args,callId:call.callId,requestType:response.type},...evidence],winner:observed.winner,unstable:observed.unstable,minimum:observed.minimum,results:observed.results}
}

export {defaultModels}
