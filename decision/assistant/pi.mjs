import {Agent,runToolCall} from '@earendil-works/pi-agent-core'
import {EventStream} from '@earendil-works/pi-ai'
import {obj,int} from '@earendil-works/pi-schema'
import {baseline,trial,offsets,decide} from './study.mjs'

const endpoint='http://127.0.0.1:11465'
const model={id:'qwen3:0.6b',name:'Qwen3 0.6B',provider:'ollama',api:'openai-completions',baseUrl:endpoint+'/v1',
 reasoning:false,input:['text'],contextWindow:4096,maxTokens:80,
 cost:{input:0,output:0,cacheRead:0,cacheWrite:0},compat:{supportsStore:false,supportsDeveloperRole:false,maxTokensField:'max_tokens'}}
export async function available(){
 try{
  const response=await fetch(endpoint+'/api/tags',{redirect:'error',signal:AbortSignal.timeout(1800)})
  return response.ok&&(await response.json()).models.some(item=>item.name===model.id)
 }catch{return false}
}
const toolSchema=obj({minimum:int({minimum:-1,maximum:1000})})
async function interpret(question,signal,project){
 let frozen,observed=null,evidence=[]
 const rows=[]
 const inner=[
  tool('read_project',obj({}),()=>{
   frozen=baseline(project)
   return {placement:frozen.placement,wall:frozen.wall,inflow:frozen.inflow,front:frozen.front,rear:frozen.rear,lock:frozen.lock,minimum:frozen.minimum}
  }),
  tool('test_position',{type:'object',properties:{offset:{type:'string',enum:['0','-0.5','0.5']}},required:['offset'],additionalProperties:false},({offset})=>trial(frozen,Number(offset))),
  tool('compare_positions',obj({minimum:int()}),({minimum})=>decide(frozen,rows,minimum))
 ]
 async function nestedCall(name,args){
  const start=performance.now()
  const result=await runToolCall({id:`study-${evidence.length+1}`,type:'toolCall',name,arguments:args},
   {tools:inner,assistantMessage:{role:'assistant',content:[],api:model.api,provider:model.provider,model:model.id,
    usage:{input:0,output:0,cacheRead:0,cacheWrite:0,totalTokens:0},stopReason:'toolUse',timestamp:Date.now()},context:{messages:[],tools:inner},signal})
  if(result.isError||!result.result)throw Error('本地受控工具失败。')
  evidence.push({name,args,ms:Math.round(performance.now()-start)})
  return result.result.details
 }
 const outer={
  name:'study_three_positions',
  label:'比较固定朝向的原位、西移半米与东移半米',
  description:'当用户提出目标或追问时调用。仅改主桌东西各半米，其他家具和可见条件不变。minimum 必须是从用户本条原话提取的正面最低访次整数；未提及填 -1。',
  parameters:toolSchema,
  async execute(_callId,args){
   if(!Number.isInteger(args.minimum)||args.minimum<-1||args.minimum>1000)throw Error('模型提供的参数无效。')
   const explicit=[...question.matchAll(/(?<![\d.−-])(\d{1,4})\s*(?:访次|次|人)(?![\d])/g)].map(match=>Number(match[1]))
   if(args.minimum>=0&&(explicit.length!==1||args.minimum!==explicit[0]))throw Error('模型提取的保底次数与用户原话不一致，未运行比较。')
   if(args.minimum>=0&&!/(正面|保底|保住)/.test(question))throw Error('请明确这是正面屏幕的保底访次。')
   if(args.minimum<0)throw Error('请明确正面至少保留多少次。')
   const minimum=args.minimum
   rows.length=0
   await nestedCall('read_project',{})
   for(const offset of offsets)rows.push(await nestedCall('test_position',{offset}))
   observed=decide(frozen,rows,minimum)
   await nestedCall('compare_positions',{minimum})
   return {content:[{type:'text',text:'已比较三个位置，请用工具结果回答。'}],details:{minimum},terminate:true}
  }
 }
 const agent=new Agent({
  initialState:{model,systemPrompt:'You are the ReSpace placement assistant. Call the only tool study_three_positions. Put the integer explicitly stated by the user for the minimum number of qualifying FRONT view visitors into minimum. If none is given, set minimum to -1. Never treat metres, seconds, angles or headcount as the minimum. Do not guess.',tools:[outer]},
  beforeToolCall:({toolCall})=>({block:toolCall.name!==outer.name}),
  finishTurn:turn=>turn.toolResults.length?{action:'end'}:undefined,
  streamFn:async(target,context,options)=>{
   const response=await fetch(endpoint+'/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},
    redirect:'error',signal:options.signal,
    body:JSON.stringify({model:target.id,stream:false,temperature:0,max_tokens:900,
     messages:context.messages.filter(item=>item.role==='system'||item.role==='user').map(item=>({role:item.role,content:item.content})),
     tools:[outer].map(item=>({type:'function',function:{name:item.name,description:item.description,parameters:item.parameters}})),tool_choice:'required'})})
   if(!response.ok)throw Error('本机模型服务未完成请求。')
   const data=await response.json(),choice=data.choices?.[0],raw=choice?.message?.tool_calls?.find(item=>item.function?.name===outer.name)
   let args
   try{args=JSON.parse(raw.function.arguments)}catch{throw Error('本机模型没有发出有效工具参数，请重述需求。')}
   const content=[{type:'toolCall',id:raw.id||'local-call',name:raw.function.name,arguments:args}]
   if(typeof choice.message.content==='string'&&choice.message.content.trim())content.unshift({type:'text',text:choice.message.content})
   let result
   const events=[{type:'start',partial:null},{type:'done',reason:'stop',message:null}]
   events[0].partial=events[1].message=result={role:'assistant',content,api:target.api,provider:target.provider,model:target.id,
    usage:{input:data.usage?.prompt_tokens||0,output:data.usage?.completion_tokens||0,cacheRead:0,cacheWrite:0,totalTokens:data.usage?.total_tokens||0,
     cost:{input:0,output:0,cacheRead:0,cacheWrite:0}},stopReason:raw?'toolUse':'stop',timestamp:Date.now()}
   const queue=new EventStream(event=>event.type==='done',event=>event.message)
   queue.push(events[0]);queue.push(events[1])
   return queue
  }
 })
 const abort=()=>agent.abort()
 signal?.addEventListener('abort',abort,{once:true})
 try{await agent.prompt(question)}finally{signal?.removeEventListener('abort',abort)}
 const messages=agent.state.messages,assistant=messages.find(item=>item.role==='assistant')
 const toolCall=assistant?.content.find(item=>item.type==='toolCall')
 if(!observed||toolCall?.name!==outer.name||agent.state.errorMessage){
  throw Error(agent.state.errorMessage||'本地模型未完成有效工具调用，请重试或使用手动试排。')
 }
 return {observed,messages,evidence,assistant}
}
function tool(name,parameters,execute){
 return {name,label:name,description:name,parameters,execute:async(_id,args)=>{
  const details=execute(args)
  return {content:[{type:'text',text:JSON.stringify(details)}],details}
 }}
}
export async function ask({version,project,question},signal){
 if(typeof question!=='string'||!question.trim()||question.length>300||typeof version!=='string'||version.length>1200)throw Error('请提供当前版本和 300 字以内的需求。')
 if(!await available())throw Error('本机模型未就绪，可继续手动试排。')
 const {observed,assistant,evidence}=await interpret(question,signal,project)
 const response={version,model:model.id,usage:assistant.usage?.totalTokens,evidence:[{name:'study_three_positions',args:{minimum:assistant.content.find(item=>item.type==='toolCall').arguments.minimum}}, ...evidence],winner:observed.winner,unstable:observed.unstable,minimum:observed.minimum,results:observed.results}
 if(signal?.aborted)throw Error('已取消计算。')
 return response
}
