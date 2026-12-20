import {exceeds} from './ui-evidence.mjs'
export function copyProject(source, name) {
 const copy = structuredClone(source)
 copy.site.name = name.trim()
 return {...copy, id:crypto.randomUUID(), version:0, archived:false, name:copy.site.name}
}

export function changeArchive(project, currentId) {
 if (project.id === currentId && !project.archived) throw Error('请先切换到其他项目，再归档当前项目。')
 return {...project, archived:!project.archived}
}

export function assetPayload({name,kind,width,depth,height,category}) {
 const body = {name:name.trim(), kind, width:Number(width), depth:Number(depth), height:Number(height)}
 if (kind === 'product' && category?.trim()) body.category = category.trim()
 return body
}

export function deliveryBlock({project, dirty, result, index}) {
 if(exceeds(project))return '展区超出参考厅，请先调整尺寸或更换参考厅。'
 if (project.archived) return '项目已归档，请先恢复。'
 if (dirty || !project.version) return '请先保存当前版本。'
 if (!result) return '请回到工作站完成分析。'
 if (!Number.isInteger(result.best) || result.best < 0) return '没有可交付的方案，请调整约束后重新分析。'
 if (result.best !== index) return '当前预览不是推荐方案，请回到工作站选择推荐方案。'
 return ''
}

export function deliveryPayload(ctx, reviewer) {
 const reason = deliveryBlock(ctx)
 if (reason) throw Error(reason)
 if (!reviewer.trim()) throw Error('请填写复核人。')
 return {projectId:ctx.project.id, version:ctx.project.version, index:ctx.index, reviewer:reviewer.trim()}
}

export function printable(record, records) {
 const live = records.find(r=>r.id===record.id && r.projectId===record.projectId && r.version===record.version)
 if (live?.status !== 'active') throw Error('交付单已失效，请刷新列表。')
 return live
}
