import {library,strategies,faces,goals,isProduct,applyProjectDraft,footprint,productsOf,revise,itemBy} from './site.mjs'
import {esc,fmt} from './twin-ui-panel.mjs'
import {sides} from './twin-ui-state.mjs'

const options=(items,value)=>items.map(([key,label])=>`<option value="${esc(key)}" ${String(key)===String(value)?'selected':''}>${esc(label)}</option>`).join('')
const select=(name,label,items,value)=>`<label>${label}<select name="${name}">${options(items,value)}</select></label>`
const input=(name,label,value,step='any')=>`<label>${label}<input name="${name}" ${step?`type="number" step="${step}"`:'maxlength="48"'} value="${esc(value)}" required></label>`
const labels={name:'名称',east:'中心距西 · m',south:'中心距北 · m',width:'宽 · m',depth:'深 · m',height:'高 · m'}
function fresh(kind,index){
 const [,name,width,depth,height]=library.find(row=>row[0]===kind)
 return {id:'item-'+crypto.randomUUID(),name,kind,east:+(2+index*.8).toFixed(2),south:+(2+index*.65).toFixed(2),width,depth,height,turn:0,face:0,mode:isProduct({kind})?'turn':'fixed',alt:1.1,parent:'',locked:false}
}
function itemFields(draft,item,tables){
 const data=`data-item="${item.id}"`,area=footprint(draft,item)
 const choice=(key,label,values)=>`<label>${label}<select ${data} data-key="${key}">${options(values,key==='locked'?Number(item.locked):item[key])}</select></label>`
 return `<section class="itemCard"><div class="bar"><b>${esc(item.name)}</b><button type="button" data-remove="${item.id}" aria-label="删除 ${esc(item.name)}">删除</button></div>
 <p>占地 ${fmt(area.width)} × ${fmt(area.depth)} m · 北 / 东 / 南 / 西 ${area.margins.map(fmt).join(' / ')} m（应用后更新）</p>
 <div class="fields">${Object.entries(labels).map(([key,label])=>`<label>${label}<input ${data} data-key="${key}" ${key==='name'?'maxlength="48"':'type="number" step="any"'} value="${esc(item[key])}" required></label>`).join('')}
 ${item.kind==='product'?`<label>品类（选填）<input ${data} data-key="category" maxlength="48" value="${esc(item.category)}" placeholder="自定义展品"></label>`:''}
 ${isProduct(item)?`${choice('parent','承载展具',[['','落地'],...tables.map(t=>[t.id,t.name])])}${choice('mode','展示方式',Object.entries(strategies))}<label>备选台高 · m<input ${data} data-key="alt" type="number" step="any" value="${esc(item.alt)}"></label>`:''}
 ${choice('turn','朝向',[[0,'南'],[90,'东'],[180,'北'],[270,'西']])}${choice('face','重点面',faces.map((face,i)=>[i*90,face]))}${choice('locked','锁定',[[0,'可调整'],[1,'锁定']])}</div></section>`
}
function read(form,draft){
 const values=form.elements
 const next=structuredClone(draft)
 next.name=values.namedItem('name').value.trim();next.main=values.main.value;next.protect=values.protect.value;next.goal=Number(values.goal.value)
 for(const key of ['width','depth','eye','minimum','loss','reach','angle'])next[key]=values[key].valueAsNumber
 next.edges=sides.map((_,i)=>({open:values['open'+i].value==='1',weight:values['weight'+i].valueAsNumber}))
 for(const control of form.querySelectorAll('[data-item]')){
  const {key,item:id}=control.dataset,item=itemBy(next,id)
  if(key==='category'&&!control.value.trim()){delete item.category;continue}
  item[key]=['name','category','parent','mode'].includes(key)?control.value.trim():key==='locked'?control.value==='1':Number(control.value)
 }
 return next
}
export function editSite(site,show,onApply){
 function edit(draft){
  const products=productsOf(draft),tables=draft.items.filter(item=>item.kind==='table')
  const choices=products.map(item=>[item.id,item.name]),protect=main=>[['','请选择'],['none','不保护'],...choices.filter(([id])=>id!==main)]
  show('场地与物料',`<form id="blankForm"><div class="fields">
   ${input('name','项目名称',draft.name,null)}${select('goal','本轮目标',goals.map((label,i)=>[i,label]),draft.goal)}
   ${select('main','主品',[['',products.length?'请选择':'先添加展品'],...choices],draft.main)}${select('protect','保护对象',protect(draft.main),draft.protect)}
   ${input('width','场地宽 · m',draft.width)}${input('depth','场地深 · m',draft.depth)}${input('eye','观察眼高 · m',draft.eye)}${input('reach','观察距离 · m',draft.reach)}${input('angle','夹角半幅 · °',draft.angle)}${input('minimum','主品可视保底',draft.minimum,1)}${input('loss','保护对象最多净减',draft.loss,1)}</div>
   <fieldset><legend>开放边与来向权重</legend><p>权重只影响入场。开放边即使权重为零仍可离场，各开放边等概率离场。</p><div class="fields">${sides.map((side,i)=>select('open'+i,side+'侧',[[1,'开放'],[0,'封闭']],Number(draft.edges[i].open))+input('weight'+i,side+'侧权重',draft.edges[i].weight,1)).join('')}</div></fieldset>
   <fieldset><legend>物料清单 · 用户自建简模，尺寸自报</legend><div id="blankItems">${draft.items.map(item=>itemFields(draft,item,tables)).join('')||'<p>先添加展具和展品。</p>'}</div>
   <div class="goal">${library.map(([kind,label])=>`<button type="button" data-add="${kind}">＋ ${esc(label)}</button>`).join('')}</div></fieldset>
   <p id="blankError" class="warn" role="alert"></p><button class="primary">应用场地与物料</button></form>`)
  const form=document.getElementById('blankForm'),fields=form.elements
  const error=err=>{const warning=document.getElementById('blankError');warning.textContent=err.message;warning.scrollIntoView({block:'nearest'})}
  fields.main.onchange=()=>{fields.protect.innerHTML=options(protect(fields.main.value),'')}
  form.onchange=event=>{
   const control=event.target,{key,item:id}=control.dataset
   if(key==='name')for(const option of form.querySelectorAll(`option[value="${id}"]`))option.textContent=control.value
   if(key==='parent'&&control.value){
    for(const prop of ['east','south'])form.querySelector(`[data-item="${id}"][data-key="${prop}"]`).value=form.querySelector(`[data-item="${control.value}"][data-key="${prop}"]`).value
   }
  }
  form.onclick=event=>{
   const {add,remove}=event.target.dataset
   if(!add&&!remove||!form.reportValidity())return
   try{
    const next=read(form,draft)
    if(add){
     const item=fresh(add,next.items.length);next.items.push(item);edit(next)
     document.querySelector(`[data-item="${item.id}"]`).focus()
    }else edit(revise(next,remove))
   }catch(err){error(err)}
  }
  form.onsubmit=event=>{event.preventDefault();try{onApply(applyProjectDraft(site,read(form,draft)))}catch(err){error(err)}}
 }
 edit(structuredClone(site))
}
