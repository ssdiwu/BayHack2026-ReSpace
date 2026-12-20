import {studySite} from '../decision/RD/site.mjs'
import {summarize} from '../decision/twin/analysis.mjs'
self.onmessage=({data})=>{
 try{const result=studySite(data);self.postMessage({result,summary:summarize(data,result)})}
 catch(e){self.postMessage({error:e.message})}
}
