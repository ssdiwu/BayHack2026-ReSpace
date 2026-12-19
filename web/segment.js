importScripts("vendor/ort.wasm.min.js")
ort.env.wasm.numThreads = 1
ort.env.wasm.wasmPaths = new URL("vendor/", self.location.href).href
let modelPromise

function getModel() {
  if (!modelPromise) {
    modelPromise = ort.InferenceSession.create("vendor/u2netp.onnx", {executionProviders:["wasm"]}).catch(error => {
      modelPromise = null
      throw error
    })
  }
  return modelPromise
}

function tensor(pixels) {
  const area = 320 * 320
  const channels = new Float32Array(area * 3)
  let peak = 0
  for (let offset = 0; offset < pixels.length; offset += 4) {
    peak = Math.max(peak, pixels[offset], pixels[offset + 1], pixels[offset + 2])
  }
  if (!peak) throw Error("画面过暗，请换一张光线充足的照片。")
  const means = [.485, .456, .406]
  const deviations = [.229, .224, .225]
  for (let index = 0; index < area; index++) {
    for (let channel = 0; channel < 3; channel++) {
      channels[channel * area + index] = (pixels[index * 4 + channel] / peak - means[channel]) / deviations[channel]
    }
  }
  return new ort.Tensor("float32", channels, [1, 3, 320, 320])
}

self.onmessage = async ({data}) => {
  const {id, pixels} = data
  try {
    const model = await getModel()
    self.postMessage({id, phase:"inference"})
    const input = tensor(pixels)
    const start = performance.now()
    const output = await model.run({[model.inputNames[0]]: input}, [model.outputNames[0]])
    const elapsed = performance.now() - start
    const prediction = output[model.outputNames[0]]
    const values = prediction.data
    let low = Infinity
    let high = -Infinity
    for (const value of values) {
      low = Math.min(low, value)
      high = Math.max(high, value)
    }
    if (!(high - low > .01) || high < .1) throw Error("没有找到清晰主体，请靠近物品重拍。")
    const mask = Uint8ClampedArray.from(values, value => (value - low) * 255 / (high - low))
    prediction.dispose()
    input.dispose()
    self.postMessage({id, mask, elapsed}, [mask.buffer])
  } catch (error) {
    self.postMessage({id, error: /画面过暗|没有找到/.test(error.message) ? error.message : "模型运行失败，请检查网络，使用较新的 Safari 或 Chrome 重试。"})
  }
}
