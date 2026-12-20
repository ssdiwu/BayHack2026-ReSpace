import test from 'node:test'
import assert from 'node:assert/strict'
import {galleryVersion,applyGalleryToolChange} from './assistant/gallery.mjs'
import {initialGallery,validateGallery} from './RD/gallery.mjs'

test('茶器 Agent 在副本中改变台位、朝向和台高',()=>{
 const setup=initialGallery(),changed=applyGalleryToolChange(setup,{slot:1,turn:90,height:.84})
 assert.equal(setup.exhibits[setup.primary].slot,4)
 assert.deepEqual(changed.exhibits[setup.primary],{item:0,slot:1,turn:90,height:.84,size:0,locked:false})
 assert.notEqual(galleryVersion(setup),galleryVersion(changed))
 assert.doesNotThrow(()=>validateGallery(changed))
})

test('茶器 Agent 拒绝锁定主品和越界展示点',()=>{
 const setup=initialGallery();setup.exhibits[setup.primary].locked=true
 assert.throws(()=>applyGalleryToolChange(setup,{slot:1,turn:90,height:.84}),/已锁定/)
 setup.exhibits[setup.primary].locked=false
 assert.throws(()=>applyGalleryToolChange(setup,{slot:9,turn:0,height:.62}),/范围有误/)
})
