import {productsOf} from '../RD/site.mjs'

export function summarize(site,{rows,best,batch,grid}){
 const from=[0,0,0,0]
 for(const visit of batch)from[visit.from]++
 const products=productsOf(site)
 const summaries=rows.map(({label,issues,score,metrics,routes},candidateId)=>{
  const heat=Array(grid.positions.length).fill(0)
  for(const path of routes)for(const cell of new Set(path))heat[cell]++
  const items=products.map(({id})=>{
   const before=rows[0].metrics.counts[id].hits
   const {total,bySide,hits}=metrics.counts[id]
   const gain=[],loss=[]
   for(let i=0;i<batch.length;i++){
    if(before[i]<0&&hits[i]>=0)gain.push(i+1)
    if(before[i]>=0&&hits[i]<0)loss.push(i+1)
   }
   return {id,total,bySide,gain,loss}
  })
  return {candidateId,label,issues,score,entered:batch.length,passed:batch.length-metrics.fail,from,items,heat}
 })
 return {rows:summaries,best}
}

export function weights(counts){
 if(!Array.isArray(counts)||counts.length!==4||!counts.every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('北、东、南、西各填一个非负整数。')
 const sum=counts.reduce((a,b)=>a+b,0)
 if(!Number.isSafeInteger(sum)||sum<=0)throw Error('总数须为正的安全整数。')
 // 用整数余数排序，避免浮点误差改变并列方向的先后。
 const denominator=BigInt(sum)
 const scaled=counts.map(n=>BigInt(n)*10000n)
 const result=scaled.map(n=>Number(n/denominator))
 const rest=scaled.map(n=>Number(n%denominator))
 const order=[0,1,2,3].sort((a,b)=>rest[b]-rest[a]||a-b)
 const missing=10000-result.reduce((a,b)=>a+b)
 for(let i=0;i<missing;i++)result[order[i]]++
 return result
}
