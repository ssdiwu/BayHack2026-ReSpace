import test from 'node:test'
import assert from 'node:assert/strict'
import { renderOffice } from './office.mjs'
import { sampleSite } from '../decision/RD/site.mjs'

// Minimal in-memory document for exercising native element construction without a browser.
class Element {
 children=[]
 dataset={}
 constructor(tag){ this.tag=tag; this.value='' }
 showModal(){ this.open=true }
 close(){ this.open=false; this.onclose?.() }
 append(...children){ this.children.push(...children) }
 replaceChildren(...children){ this.children=children }
 setAttribute(name,value){ this[name]=value }
 addEventListener(type,fn){ this['on'+type]=fn }
 focus(){}
 get textContent(){ return this.children.map(c=>c.textContent??c).join('') }
 set textContent(text){ this.replaceChildren(text) }
 find(pred){ return pred(this) ? this : this.children.flatMap(c=>c instanceof Element ? [c.find(pred)] : []).find(Boolean) }
}
const host = new Element('main')
const site = sampleSite()
const project = {id:'a',version:1,name:site.name,venue:'tech',site,owner:'黎',archived:false,cost:0}
const asset = {id:'m',name:'橡木台',kind:'table',width:1,depth:.5,height:.9}
const button = name => host.find(e=>e.tag==='button' && e.textContent===name)
test('交付缩略图按选中方案的转向绘制主品',async t=>{
 globalThis.document={createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)}
 t.after(()=>{delete globalThis.document})
 const config=structuredClone(site);config.items.find(i=>i.id===config.main).turn=90
 await renderOffice(host,'delivery',{project,index:1,result:{best:1,rows:[{config:site},{config,label:'朝东'}]},api:async()=>[]})
 assert.equal(Number(host.find(e=>e.tag==='rect'&&e.fill==='#007355').width),.46)
})

test('管理各页读取真实路径，物料按记录入场，加载失败可恢复', async t=>{
 globalThis.document = {createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)}
 t.after(()=>{delete globalThis.document})
 let added
 const requests=[]
 const rows={projects:[project],assets:[asset],deliveries:[],logs:[{at:'2026-01-01',name:'新馆',action:'创建项目'}]}
 const ctx={project,result:null,add:a=>{added=a;return true},api:async path=>{requests.push(path);return rows[path]}}
 await renderOffice(host,'projects',ctx)
 assert.match(host.textContent,/声与光/)
 assert.ok(button('新建空白场地'))
 await renderOffice(host,'assets',ctx)
 assert.match(host.textContent,/橡木台/)
 await button('加入场地').onclick()
 assert.deepEqual(added,asset)
 await renderOffice(host,'delivery',ctx)
 assert.match(host.textContent,/完成分析/)
 await renderOffice(host,'logs',ctx)
 assert.match(host.textContent,/创建项目/)
 assert.deepEqual(requests,['projects','assets','deliveries','logs'])
 await renderOffice(host,'logs',{...ctx,api:async()=>{throw Error('连接中断')}})
 assert.match(host.textContent,/连接中断/)
 assert.ok(button('重新加载'))
 const calls=[]
 await renderOffice(host,'projects',{...ctx,api:async (path,body)=>{
  calls.push([path,body])
  if(path==='history/a') return [{...project,at:'2026-01-01'}]
  if(path==='restore') return {...project,id:'b'}
  return [project]
 }})
 await button('版本记录').onclick()
 assert.match(host.textContent,/历史版本/)
 await button('还原为副本').onclick()
 assert.deepEqual(calls,[['projects',undefined],['history/a',undefined],['restore',{projectId:'a',version:1}],['projects',undefined]])
 await button('刷新列表').onclick()
 assert.equal(host.textContent.match(/刷新列表/g).length,1)
})
