import test from 'node:test'
import assert from 'node:assert/strict'
import {explicitMinimum,parseMagpieToolCall} from './assistant/magpie.mjs'

test('解析喜鹊 chat 工具调用并保留调用编号',()=>{
 const call=parseMagpieToolCall({choices:[{message:{tool_calls:[{id:'call-1',type:'function',function:{name:'study_three_positions',arguments:'{"minimum":225}'}}]}}]})
 assert.deepEqual(call,{name:'study_three_positions',args:{minimum:225},callId:'call-1'})
})

test('解析喜鹊 responses 工具调用',()=>{
 const call=parseMagpieToolCall({output:[{type:'function_call',name:'study_three_positions',call_id:'call-2',arguments:'{"minimum":0}'}]},'responses')
 assert.deepEqual(call,{name:'study_three_positions',args:{minimum:0},callId:'call-2'})
})

test('喜鹊保底参数必须来自用户原话',()=>{
 assert.equal(explicitMinimum('正面至少保住 225 次',{minimum:225}),225)
 assert.throws(()=>explicitMinimum('正面至少保住 225 次',{minimum:220}),/原话不一致/)
 assert.throws(()=>explicitMinimum('至少达到 30 次',{minimum:30}),/正面屏幕/)
})

test('拒绝未声明的工具调用',()=>{
 assert.throws(()=>parseMagpieToolCall({choices:[{message:{tool_calls:[{function:{name:'write_file',arguments:'{}'}}]}}]}),/未允许的工具/)
})
