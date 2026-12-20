export const replayViews=new Set(['close','product','3d','eye'])

export function prepareReplay(state){
 return {...state,view:replayViews.has(state.view)?state.view:'close',index:0,partner:0,cones:false,heat:false}
}
