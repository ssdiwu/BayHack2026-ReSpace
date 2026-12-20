import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Matrix4, Vector3 } from '../workbench/vendor/three.module.min.js'
import { district } from './venues.mjs'

const venues = ['expo', 'tech', 'tea', 'mall', 'store', 'stage']
for (const [width, depth] of [[24, 16], [2, 2], [50, 37.5]]) {
  test(`六种建筑不同，地坪齐平，无模型侵入 ${width} × ${depth} 展区`, () => {
    const counts = new Set()
    for (const venue of venues) {
      const group = district(venue, width, depth)
      assert.ok(group.isGroup)
      group.updateMatrixWorld(true)
      const inside = new Box3(new Vector3(.001, .001, .001), new Vector3(width-.001, 100, depth-.001))
      const matrix = new Matrix4(), bounds = new Box3()
      let floor = false, parts = 0, batches = 0
      group.traverse(mesh => {
        if (!mesh.isMesh) return
        batches++
        mesh.geometry.computeBoundingBox()
        for (let i=0; i<(mesh.isInstancedMesh ? mesh.count : 1); i++) {
          if (mesh.isInstancedMesh) mesh.getMatrixAt(i, matrix)
          else matrix.identity()
          bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix.premultiply(mesh.matrixWorld))
          assert.ok(!bounds.isEmpty() && Number.isFinite(bounds.max.y))
          assert.ok(!inside.intersectsBox(bounds), `${venue} ${mesh.name} #${i} ${JSON.stringify(bounds)}`)
          if (Math.abs(bounds.max.y)<.0001 && bounds.min.x<=.001 && bounds.min.z<=.001 && bounds.max.x>=width-.001 && bounds.max.z>=depth-.001 && mesh.receiveShadow) floor = true
          parts++
        }
      })
      assert.ok(floor, `${venue} 缺少可接收阴影的地坪`)
      assert.ok(batches<=32, `${venue}: ${batches} batches`)
      counts.add(parts)
    }
    assert.equal(counts.size, 6)
  })
}
