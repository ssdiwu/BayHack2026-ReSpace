import {blankSite,revise,studySite,validateSite,itemBy,productsOf} from '../RD/site.mjs'

const gateway=typeof process!=='undefined'&&process.env?.RESPACE_MAGPIE_URL||'http://127.0.0.1:3425'

export const blankToolSchema={
 type:'object',
 properties:{
  itemId:{type:'string',description:'要调整的物料编号。必须使用项目清单中的 id'},
  deltaEast:{type:'number',minimum:-10,maximum:10,description:'向东移动的米数，向西为负数。无移动时填 0'},
  deltaSouth:{type:'number',minimum:-10,maximum:10,description:'向南移动的米数，向北为负数。无移动时填 0'},
  turn:{type:['integer','null'],enum:[0,90,180,270,null],description:'新的朝向，南 0、东 90、北 180、西 270。保持原朝向时填 null'},
  mode:{type:['string','null'],enum:['fixed','turn','pingpong','lift',null],description:'展示策略。固定填 fixed，单向旋转填 turn，往复停转填 pingpong，升降填 lift。保持原策略时填 null'},
  minimum:{type:['integer','null'],minimum:0,maximum:1000,description:'主品可视保底访次。用户未明确给出时填 null'},
  goal:{type:['integer','null'],enum:[0,1,2,null],description:'目标编号 0 主品可视最多，1 提高最弱款，2 至少两件可视最多。用户未明确时填 null'}
 },
 required:['itemId','deltaEast','deltaSouth','turn','mode','minimum','goal'],
 additionalProperties:false
}

export const blankVersion=site=>'BLANK-v1:'+JSON.stringify(site)
const clone=value=>structuredClone(value)
const round=value=>Math.round(value*1e6)/1e6
const nullish=value=>value===null||value===undefined||value==='null'||value==='NULL'?null:value
const normaliseArgs=args=>({...args,turn:nullish(args.turn),mode:nullish(args.mode),minimum:nullish(args.minimum),goal:nullish(args.goal)})

function modelType(model){return model.startsWith('grok/')?'responses':'chat'}
function systemPrompt(site,version){
 const items=site.items.map(item=>`${item.id}=${item.name}（${item.kind}，中心距西 ${item.east} m、距北 ${item.south} m、朝向 ${item.turn}°、${item.locked?'已锁定':'可调整'}）`).join('\n')
 return `你是 ReSpace 易场的受控布展助手。当前空白项目版本是 ${version}。\n场地 ${site.name}，${site.width}×${site.depth} m，形状 ${site.shape||'rectangle'}，开放边与来向权重为 ${JSON.stringify(site.edges)}。\n物料清单如下。\n${items}\n你的唯一动作是调用 study_blank_site。你只能从清单中选一个 itemId，移动、转向或展示策略变化发生在项目副本中。把“向东/右”填入 deltaEast 正数，把“向西/左”填入负数，把“向南/下”填入 deltaSouth 正数，把“向北/上”填入负数。没有明确移动就填 0，没有明确新朝向就填 null，没有明确展示方式就填 null。固定、旋转、往复或升降分别使用 fixed、turn、pingpong、lift。没有明确展示方式不要猜。用户明确给出主品保底访次时才填 minimum，否则填 null。不要把米、秒、角度或身高填入 minimum。没有明确目标时填 null。不要输出仿真数字，数字由本地规则引擎计算。`
}

function parseToolCall(payload,kind){
 const call=kind==='responses'
  ?payload?.output?.find(item=>item?.type==='function_call')
  :payload?.choices?.[0]?.message?.tool_calls?.[0]
 if(!call)throw Error('喜鹊模型没有发出空白建场受控工具调用。')
 const name=kind==='responses'?call.name:call.function?.name
 if(name!=='study_blank_site')throw Error('喜鹊模型请求了未允许的空白建场工具。')
 const raw=kind==='responses'?call.arguments:call.function?.arguments
 let args
 try{args=JSON.parse(raw)}catch{throw Error('空白建场工具参数不是有效 JSON。')}
 return {name,args,callId:kind==='responses'?call.call_id:call.id}
}

async function requestMagpie(model,question,site,version,signal){
 const type=modelType(model)
 const schema={type:'function',name:'study_blank_site',description:'在同一空白项目副本中移动或转向一个物料，然后由本地引擎重跑仿真。',parameters:blankToolSchema,strict:true}
 const body=type==='responses'?{
  model,input:[{role:'system',content:[{type:'input_text',text:systemPrompt(site,version)}]},{role:'user',content:[{type:'input_text',text:question}]}],
  tools:[schema],tool_choice:'required',max_output_tokens:600,store:false
 }:{
  model,messages:[{role:'system',content:systemPrompt(site,version)},{role:'user',content:question}],
  tools:[{type:'function',function:{name:schema.name,description:schema.description,parameters:schema.parameters,strict:true}}],
  tool_choice:'required',temperature:0,max_tokens:1600
 }
 const response=await fetch(gateway+`/v1/${type==='responses'?'responses':'chat/completions'}`,{method:'POST',headers:{'Content-Type':'application/json','User-Agent':'ReSpace-local-agent'},redirect:'error',body:JSON.stringify(body),signal})
 if(!response.ok)throw Error(`喜鹊模型请求失败（${response.status}）。`)
 return {payload:await response.json(),type}
}

export function applyBlankToolChange(site,args){
 validateSite(site,true)
 if(!args||typeof args.itemId!=='string')throw Error('工具没有指定物料编号。')
 const item=itemBy(site,args.itemId)
 const turn=args.turn??null,mode=args.mode??null
 if(!item)throw Error('工具指定的物料不在当前项目中。')
 if(!Number.isFinite(args.deltaEast)||!Number.isFinite(args.deltaSouth)||Math.abs(args.deltaEast)>10||Math.abs(args.deltaSouth)>10)throw Error('工具移动量超出允许范围。')
 if(turn!==null&&!([0,90,180,270].includes(turn)))throw Error('工具朝向必须是 0、90、180 或 270 度。')
 const change={east:round(item.east+args.deltaEast),south:round(item.south+args.deltaSouth)}
 if(turn!==null)change.turn=turn
 if(mode!==null){
  if(!['fixed','turn','pingpong','lift'].includes(mode))throw Error('工具展示方式无效。')
  if(mode==='lift'&&!item.parent)throw Error('升降展示须先把展品放到展台上。')
  change.mode=mode
  change.presentation=mode==='fixed'?{mode:'fixed'}:mode==='turn'?{mode:'turn',direction:1,initial:change.turn??item.turn,period:30}:mode==='pingpong'?{mode:'pingpong',center:change.turn??item.turn,maxAngle:45,period:30,pause:2,threshold:2}:{mode:'lift',low:Math.max(.05,item.height*.7),high:item.height,rise:4,dwell:3,fall:2,wait:1,threshold:2}
 }
 return revise(site,args.itemId,change)
}

function compact(row,site){
 const counts=Object.fromEntries(productsOf(site).map(item=>{
  const data=row.metrics.counts[item.id]
  return [item.id,{total:data.total,continuous:data.continuous,lit:data.lit,bySide:[...data.bySide]}]
 }))
 return {main:counts[site.main]?.total??0,weak:row.metrics.weak,two:row.metrics.two,fail:row.metrics.fail,counts}
}

export function evaluateBlankCandidates(site,changed){
 const candidates=[['原案',site],['Agent 建议',changed]].map(([label,config])=>{
  const result=studySite(config),row=result.rows[0]
  const score=[row.metrics.counts[config.main]?.total??0,row.metrics.weak,row.metrics.two][config.goal]
  return {label,site:clone(config),score,eligible:!row.issues.length,issues:[...row.issues],metrics:compact(row,config),routes:row.routes,rejected:result.rejected}
 })
 const eligible=candidates.map((row,index)=>row.eligible?index:-1).filter(index=>index>=0)
 const best=eligible.sort((left,right)=>candidates[right].score-candidates[left].score||left-right)[0]??-1
 return {candidates,best}
}

export async function askBlankMagpie({version,project,question,modelId},signal){
 if(typeof question!=='string'||!question.trim()||question.length>300)throw Error('请提供 300 字以内的需求。')
 if(typeof modelId!=='string'||!modelId)throw Error('未选择喜鹊模型。')
 if(version!==blankVersion(project))throw Error('项目版本不一致，请重新读取空白项目。')
 validateSite(project,true)
 const catalog=await (async()=>{try{
  const response=await fetch(gateway+'/v1/models',{redirect:'error',signal:signal||AbortSignal.timeout(1800)})
  if(!response.ok)throw Error('喜鹊模型目录不可用。')
  const data=await response.json()
  return Array.isArray(data.data)?data.data.filter(item=>typeof item?.id==='string').map(item=>({id:item.id,toolCall:item.tool_call===true})):[ ]
 }catch{return []}})()
 const model=catalog.find(item=>item.id===modelId)
 if(!model)throw Error(modelId.includes('mmx')?'本机喜鹊没有提供 MMX auto。':'本机喜鹊模型未就绪。')
 if(!model.toolCall)throw Error('当前喜鹊模型目录没有声明工具调用能力。')
 const started=performance.now(),response=await requestMagpie(modelId,question,project,version,signal),call=parseToolCall(response.payload,response.type)
 const args=normaliseArgs(call.args||{})
 const changed=applyBlankToolChange(project,args)
 if(args.minimum!==null&&!Number.isInteger(args.minimum))throw Error('工具提供的保底访次无效。')
 const working={...changed,...(args.minimum===null?{}:{minimum:args.minimum}),...(args.goal===null?{}:{goal:args.goal})}
 validateSite(working,true)
 const evaluated=evaluateBlankCandidates(project,working)
 const usage=response.payload?.usage||{}
 return {kind:'blank',version,provider:'magpie',model:modelId,usage:usage.total_tokens||usage.totalTokens||null,change:{...args,itemName:itemBy(project,args.itemId).name},evidence:[{name:'read_blank_project',args:{version,itemCount:project.items.length},ms:Math.round(performance.now()-started)},{name:'study_blank_site',args,callId:call.callId,requestType:response.type},{name:'run_simulation',args:{candidateCount:evaluated.candidates.length},ms:Math.round(performance.now()-started)},{name:'compare_candidates',args:{goal:working.goal,minimum:working.minimum}}],candidates:evaluated.candidates,best:evaluated.best}
}
