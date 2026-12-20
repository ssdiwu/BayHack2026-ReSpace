import {library, categoryOf, footprint} from '../decision/RD/site.mjs'
import {copyProject, changeArchive, assetPayload, deliveryBlock, deliveryPayload, printable} from './office-rules.mjs'

const pages = {projects:'项目管理', assets:'物料资产', delivery:'报告交付', logs:'操作日志'}
const venues = {expo:'国际车展',tech:'数码体验馆',tea:'茶器艺术馆',mall:'商业中庭',store:'品牌旗舰店',stage:'新品发布会'}
const formats = new Intl.DateTimeFormat('zh-CN',{dateStyle:'medium',timeStyle:'medium'})
const time = at => formats.format(new Date(at))
const version = p => p.version ? `V${p.version}` : '未保存'
const titles = {active:'有效', revoked:'已撤销'}
const paths = {
 projects:'M3 6h7l2 3h9v11H3z M3 6V4h7l2 2h8v3',
 assets:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M8 4.5l9 5',
 delivery:'M5 2h9l5 5v15H5z M14 2v6h5 M8 12h8 M8 16h6',
 logs:'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v6l4 2',
 back:'M20 12H4 M10 6l-6 6 6 6', plus:'M5 12h14 M12 5v14'
}

function node(tag, cls, ...children) {
 const el = document.createElement(tag)
 if (cls) el.className = cls
 el.append(...children.filter(c=>c!=null))
 return el
}
function svg(tag, attrs) {
 const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
 for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value)
 return el
}
function icon(key) {
 const el = svg('svg', {viewBox:'0 0 24 24','aria-hidden':'true',width:18,height:18})
 el.append(svg('path',{d:paths[key],fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round'}))
 return el
}
function plan(site) {
 const el = svg('svg',{viewBox:`0 0 ${site.width} ${site.depth}`,class:'office-plan','aria-hidden':'true'})
 el.append(svg('rect',{width:site.width,height:site.depth,fill:'#eaf1ee',stroke:'#9cafa8','vector-effect':'non-scaling-stroke'}))
 for (const item of site.items) {
  const {left,top,width,depth} = footprint(site,item)
  el.append(svg('rect',{x:left,y:top,width,height:depth,fill:item.id===site.main?'#007355':item.kind==='table'?'#aac5bb':'#526961'}))
 }
 return el
}
function button(text, fn, cls='', symbol) {
 const el = node('button',cls,symbol ? icon(symbol) : null,text)
 el.type = fn ? 'button' : 'submit'
 if (fn) el.addEventListener('click',fn)
 return el
}
function field(label,key,props={},choices) {
 const input = node(choices?'select':'input')
 if (choices) for (const [value,title] of choices) input.append(Object.assign(node('option','',title),{value}))
 Object.assign(input,{id:`office-${key}`,name:key,required:true},props)
 const caption = node('label','',label)
 caption.htmlFor = input.id
 return {input,group:node('div','office-field',caption,input)}
}
const line = (...children)=>node('div','office-line',...children)
const meta = text=>node('small','',text)
const state = (text,ok)=>node('strong',ok?'office-ok':'office-muted',text)

function register(title, headings, rows, empty, makeRow) {
 const body = node('tbody')
 const head = node('tr')
 for (const text of headings) head.append(Object.assign(node('th','',text),{scope:'col'}))
 const table = node('table','',node('thead','',head),body)
 table.setAttribute('aria-label',title)
 const viewport = node('div','office-scroll',table)
 viewport.tabIndex = 0
 const count = node('output')
 const search = field('搜索','search',{type:'search',required:false,placeholder:'名称或关键词'})
 const items = rows.map(row=>{
  const cells = makeRow(row)
  const tr = node('tr','',...cells.map(cell=>node('td','',cell)))
  return {tr, text:tr.textContent.toLowerCase()}
 })
 function filter() {
  const q = search.input.value.trim().toLowerCase()
  const visible = items.filter(item=>item.text.includes(q))
  count.textContent = `${visible.length} 条`
  const missing = Object.assign(node('td','office-empty',q?'没有匹配的记录，请更换关键词。':empty),{colSpan:headings.length})
  body.replaceChildren(...(visible.length ? visible.map(item=>item.tr) : [node('tr','',missing)]))
 }
 filter()
 search.input.addEventListener('input',filter)
 return node('section','office-register',node('search','',node('h2','',title),count,search.group),viewport)
}

function projectPage(ui, records) {
 const {ctx,run,post,content} = ui
 const template = field('场馆模板','venue',{},Object.entries(venues))
 const current = ctx.project
 const saved = records.find(p=>p.id===current.id)
 const changed = saved && saved.version!==current.version
 const status = changed ? `已有更新版本 ${version(saved)}，请从下方重新打开` : ctx.dirty ? '有未保存的修改' : version(current)
 content.append(line(node('h1','','项目管理'),button('新建空白场地',()=>ctx.newProject('blank'),'office-primary','plus')),
  node('section','office-current',plan(current.site),node('div','office-summary',meta(`工作站 · ${status}`),node('h2','',current.name),meta(`${current.site.width} × ${current.site.depth} m　${current.site.items.length} 件物料`)),
   line(!changed && (ctx.dirty || !current.version) ? button('保存项目',()=>run(()=>ctx.save())) : null,button('继续编辑',ctx.close))),
  node('div','office-templates',template.group,button('从模板新建',()=>ctx.newProject(template.input.value))))
 content.append(register('已保存项目',['项目名称','场馆','负责人','版本','状态','操作'],records,'尚无已保存的项目。',p=>{
  const active = p.id===current.id
  const copy = button('复制',()=>{
   const name = field('副本名称','name',{maxLength:48,value:p.name.slice(0,43)+' 副本',pattern:'.*\\S.*'})
   ui.edit('复制项目',[meta(`来源：${p.name} · ${version(p)}`),name.group],'保存副本',data=>post('projects',copyProject(p,data.name),'已保存副本'))
  })
  const toggle = p.archived?'恢复':'归档'
  const archive = active && !p.archived ? null : button(toggle,()=>{
   ui.edit(toggle+'项目',[node('p','',`${p.name} · ${version(p)}。${toggle}将生成新版本。${p.archived?'':'原版本的交付单将失效。'}`)],`确认${toggle}`,()=>post('projects',changeArchive(p,current.id),`项目已${toggle}`))
  })
  const open = p.archived ? null : button(active?'重新打开':'打开',()=>ctx.open(p))
  const history = button('版本记录',()=>run(async()=>{
   const versions = await ctx.api(`history/${p.id}`)
   const list = versions.map(record=>line(plan(record.site),node('div','office-summary',node('b','',`${version(record)} · ${record.name}`),meta(`${time(record.at)} · ${record.site.items.length} 件物料`)),
    button('还原为副本',()=>run(()=>post('restore',{projectId:p.id,version:record.version},'已还原为独立副本')))))
   if (content.isConnected!==false) ui.edit('历史版本',[node('section','office-history',...list)])
  }))
  return [line(plan(p.site),node('div','',node('b','',p.name),meta(`${p.site.width} × ${p.site.depth} m · ${p.site.items.length} 件`))),venues[p.venue],p.owner||'—',version(p),state(p.archived?'已归档':active?'当前项目':'在用',!p.archived),line(open,history,copy,archive)]
 }))
}

function assetPage(ui, records) {
 const {ctx,content} = ui
 function create() {
  const name = field('物料名称','name',{maxLength:48,pattern:'.*\\S.*'})
  const kind = field('类型','kind',{},library)
  const category = field('品类','category',{maxLength:48,placeholder:'如音响、汽车或照明',pattern:'.*\\S.*'})
  const dims = [['宽','width',50],['深','depth',50],['高','height',12]].map(([key,id,max])=>field(`${key} (m)`,id,{type:'number',min:.01,max,step:'any'}))
  function defaults() {
   const selected = library.find(row=>row[0]===kind.input.value)
   dims.forEach(({input},i)=>{input.value=selected[i+2]})
   category.group.hidden = category.input.disabled = kind.input.value!=='product'
  }
  defaults()
  kind.input.addEventListener('change',defaults)
  ui.edit('新增物料',[name.group,kind.group,category.group,line(...dims.map(d=>d.group))],'保存物料',data=>ui.post('assets',assetPayload(data),'物料已入库'))
 }
 content.append(line(node('h1','','物料资产'),button('新增物料',create,'office-primary','plus')),node('p','office-note',`入场项目：${ctx.project.name} · ${ctx.project.site.width} × ${ctx.project.site.depth} m`),
  register('物料库',['物料名称','品类','宽 (m)','深 (m)','高 (m)','操作'],records,'物料库为空。新增物料并保存后，可加入当前场地。',asset=>[
   node('b','',asset.name),categoryOf(asset),asset.width,asset.depth,asset.height,button('加入场地',()=>ctx.add(asset))
  ]))
}

function report(record) {
 return node('article','office-report',node('h2','',`${record.name} · ${version(record)} · ${titles[record.status]||'已失效'}`),
  meta(`单号 ${record.id}　复核人 ${record.reviewer}　${time(record.at)}`),node('pre','',record.report))
}
function deliveryPage(ui, records) {
 const {ctx,content,run} = ui
 const reason = deliveryBlock(ctx)
 const project = ctx.project
 const current = records.find(r=>r.projectId===project.id && r.version===project.version && r.status==='active')
 function preview(item) {
  const print = button('打印交付单',()=>run(async()=>{
   const live = printable(item,await ctx.api('deliveries'))
   if (!content.isConnected) return
   const sheet = node('div','office-print',report(live))
   document.body.append(sheet)
   try { window.print() } finally { sheet.remove() }
  }))
  ui.edit('交付单详情',[report(item),item.status==='active'?print:null])
 }
 const strip = node('section','office-current',plan(ctx.result?.rows[ctx.index]?.config ?? project.site),node('div','office-summary',meta(`工作站 · ${version(project)}`),node('h2','',project.name),
  meta(reason || (current ? '此版本已有有效交付单' : `推荐方案：${ctx.result.rows[ctx.index].label}`))))
 if (reason) {
  strip.append((ctx.dirty || !project.version) && !project.archived ? button('保存项目',()=>run(()=>ctx.save())) : button('返回工作站',ctx.close))
 } else if (current) strip.append(button('查看交付单',()=>preview(current)))
 else {
  const reviewer = field('复核人','reviewer',{maxLength:48,pattern:'.*\\S.*'})
  const form = node('form','office-line',reviewer.group,button('确认交付',null,'office-primary'))
  form.addEventListener('submit',event=>{
   event.preventDefault()
   run(()=>ui.post('deliveries',deliveryPayload(ctx,reviewer.input.value),'交付单已生成'))
  })
  strip.append(form)
 }
 content.append(node('h1','','报告交付'),strip,register('交付记录',['项目 / 单号','版本','复核人','交付时间','状态','操作'],records,'暂无交付记录。',r=>[
  node('div','',node('b','',r.name),meta(r.id)),version(r),r.reviewer,time(r.at),state(titles[r.status]||'已失效',r.status==='active'),
  line(button('查看',()=>preview(r)),r.status==='active'?button('撤销',()=>ui.edit('撤销交付',[node('p','',`${r.name} · ${version(r)} · ${r.id}。撤销后此单不再有效，不能恢复。`)],'确认撤销',()=>ui.post('revoke',{id:r.id},'已撤销交付单')),'office-danger'):null)
 ]))
}
function logPage({content}, records) {
 content.append(node('h1','','操作日志'),register('操作记录',['时间','操作','对象'],records,'暂无操作记录。',r=>[time(r.at),r.action,r.name]))
}

export async function renderOffice(host,mode,ctx) {
 const nav = node('nav','',button('返回工作站',ctx.close,'','back'))
 nav.setAttribute('aria-label','管理导航')
 for (const [key,title] of Object.entries(pages)) {
  const entry = button(title,()=>ctx.navigate(key),'',key)
  entry.dataset.mode = key
  if (key===mode) entry.setAttribute('aria-current','page')
  nav.append(entry)
 }
 const content = node('div','office-content')
 const notice = node('p','office-message')
 notice.setAttribute('role','status')
 const dialog = node('dialog')
 const panel = node('div','office-panel',notice,content)
 const root = node('section','office',nav,panel,dialog)
 host.replaceChildren(root)
 let busy = false
 let feedback = notice
 function say(text,error=false) {
  feedback.textContent = text
  feedback.dataset.error = String(error)
 }
 async function run(operation) {
  if (busy) return
  busy = true
  root.setAttribute('aria-busy','true')
  const target = feedback
  say('正在处理…')
  try {
   await operation()
   if (target.textContent==='正在处理…') target.textContent=''
  } catch (error) { say(error.message,true) }
  finally { busy=false;root.setAttribute('aria-busy','false') }
 }
 dialog.addEventListener('cancel',event=>{if (busy) event.preventDefault()})
 dialog.addEventListener('close',()=>{feedback=notice})
 function edit(title,fields,action,submit) {
  const heading = node('h2','',title)
  heading.id = 'office-dialog-title'
  dialog.setAttribute('aria-labelledby',heading.id)
  const close = button(action?'取消':'关闭',()=>{if (!busy) dialog.close()})
  feedback = node('p','office-message')
  feedback.setAttribute('role','status')
  const form = node('form','office-edit',heading,...fields,feedback,line(close,action?button(action,null,'office-primary'):null))
  form.addEventListener('submit',event=>{
   event.preventDefault()
   if (submit) run(()=>submit(Object.fromEntries(new FormData(form))))
  })
  dialog.replaceChildren(form)
  dialog.showModal()
 }
 async function post(path,body,message) {
  await ctx.api(path,body)
  if (dialog.open) dialog.close()
  feedback = notice
  await load(message)
 }
 async function load(message='') {
  say(message || '正在加载…')
  content.replaceChildren()
  try {
   const records = await ctx.api(mode==='delivery'?'deliveries':mode)
   const page = {projects:projectPage,assets:assetPage,delivery:deliveryPage,logs:logPage}[mode]
   page({ctx,run,post,content,edit},records)
   panel.scrollTop = 0
   say(message)
  } catch (error) {
   say(`${message} 列表加载失败：${error.message}`,true)
   content.replaceChildren(button('重新加载',()=>run(()=>load())))
  }
 }
 nav.append(button('刷新列表',()=>run(()=>load())))
 await run(()=>load())
}
