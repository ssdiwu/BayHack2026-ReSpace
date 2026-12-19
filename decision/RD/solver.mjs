import {runRound} from './planner.mjs'

self.onmessage=event=>{
 try{
  const round=runRound(event.data,(index,all)=>postMessage({index,all}))
  postMessage({round})
 }catch(error){postMessage({error:error.message})}
}
