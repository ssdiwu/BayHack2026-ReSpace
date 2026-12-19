const get = id => document.getElementById(id)
const original = get("original")
const frame = get("frame")
const threshold = get("threshold")
const time = get("time")
const save = get("save")
const downloadIcon = save.querySelector("svg")
const sample = new URL("chair.jpg", document.baseURI).href

function canvas(size) {
  const element = document.createElement("canvas")
  element.width = element.height = size
  return element.getContext("2d")
}
const photo = original.getContext("2d")
const small = canvas(320)
const composed = canvas(1)
let generation = 0
let revision = 0
let worker
let timer
let mask
let video
let localURL
let downloadURL
let sharedFile
let started
let inference
let rendering
let clock
const confirmButton = get("confirm")
const cancelButton = get("cancel")

function status(phase, message) {
  clearInterval(clock)
  const running = ["加载模型", "正在抠图", "生成图片"].includes(phase)
  const failed = phase === "处理失败"
  const preview = phase === "待确认"
  get("notice").textContent = message
  get("notice").classList.toggle("error", failed)
  get("busy").hidden = !running && phase !== "正在读取"
  confirmButton.hidden = !preview && !(failed && !original.hidden)
  confirmButton.textContent = failed ? "重新抠图" : "确认抠图"
  cancelButton.hidden = !running
  get("shoot").classList.toggle("primary", !localURL || original.hidden)
  get("shootLabel").textContent = localURL && !original.hidden ? "重新拍照" : "拍照"
  const update = () => {
    const seconds = Math.floor((performance.now() - started) / 1000)
    get("hint").textContent = running ? `${phase} · ${seconds} 秒` : phase
  }
  update()
  if (running) clock = setInterval(update, 1000)
}

function stopWorker() {
  worker?.terminate()
  worker = null
}

function clearResult() {
  generation++
  revision++
  clearTimeout(timer)
  clearInterval(clock)
  if (!cancelButton.hidden) stopWorker()
  cancelAnimationFrame(rendering)
  mask = null
  for (const name of ["tools", "divider", "cutout", "right", "split"]) get(name).hidden = true
  get("left").style.visibility = "visible"
  composed.canvas.width = 1
  get("result").removeAttribute("src")
  if (downloadURL) URL.revokeObjectURL(downloadURL)
  save.removeAttribute("href")
  sharedFile = null
  get("left").textContent = "原图"
  threshold.value = 50
}

function fail(message) {
  clearResult()
  stopWorker()
  status("处理失败", message)
}

function compare() {
  const percent = get("split").value
  frame.style.setProperty("--split", `${percent}%`)
  get("split").setAttribute("aria-valuetext", `原图占 ${percent}%`)
  get("left").style.visibility = percent < 18 ? "hidden" : "visible"
  get("right").style.visibility = percent > 82 ? "hidden" : "visible"
}

function compose(first = false) {
  if (!mask) return
  const current = ++revision
  sharedFile = null
  save.removeAttribute("href")
  save.textContent = "生成 PNG…"
  get("share").hidden = true
  cancelAnimationFrame(rendering)
  clearTimeout(timer)
  timer = setTimeout(() => fail("生成图片超时，请重试或换用较小的照片。"), 15000)
  rendering = requestAnimationFrame(() => {
    try {
      exportImage(current, first)
    } catch {
      fail("无法合成图片，请重试或换用较小的照片。")
    }
  })
}

function exportImage(current, first) {
  const {width,height} = photo.canvas
  const matte = small.createImageData(320, 320)
  const offset = (Number(threshold.value) - 50) * 1.8
  for (let index = 0; index < mask.length; index++) {
    matte.data[index * 4 + 3] = (mask[index] - 128 - offset) * 2 + 128
  }
  small.putImageData(matte, 0, 0)
  composed.canvas.width = width
  composed.canvas.height = height
  composed.drawImage(photo.canvas, 0, 0)
  composed.globalCompositeOperation = "destination-in"
  composed.imageSmoothingQuality = "high"
  composed.drawImage(small.canvas, 0, 0, width, height)
  composed.canvas.toBlob(blob => {
    if (current !== revision) return
    if (!blob) return fail("无法导出图片，请换一张较小的照片。")
    if (downloadURL) URL.revokeObjectURL(downloadURL)
    downloadURL = URL.createObjectURL(blob)
    get("result").src = downloadURL
    save.href = downloadURL
    save.replaceChildren(downloadIcon, "保存透明 PNG")
    try {
      sharedFile = new File([blob], "ReSpace.png", {type:"image/png"})
      get("share").hidden = !navigator.canShare?.({files:[sharedFile]})
    } catch {
      get("share").hidden = true
    }
    for (const name of ["tools", "divider", "cutout", "right", "split"]) get(name).hidden = false
    if (first) {
      get("split").value = localURL ? 30 : 46
      status("抠图完成", `拖动白线检查效果，满意后保存 PNG · ${width} × ${height}`)
      get("hint").textContent = `推理 ${(inference / 1000).toFixed(2)} 秒 · 共 ${((performance.now() - started) / 1000).toFixed(2)} 秒`
    }
    compare()
    clearTimeout(timer)
  }, "image/png")
}

function segment() {
  if (original.hidden || !cancelButton.hidden) return
  clearResult()
  const id = generation
  started = performance.now()
  status("加载模型", worker ? "正在准备本机模型…" : "首次加载约 16 MB，请保持页面打开。")
  try {
    if (!worker) worker = new Worker("segment.js?v=3")
    worker.onmessageerror = worker.onerror = () => {
      if (id === generation) fail("本机引擎启动失败，请重试或在 Safari 中打开。")
    }
    worker.onmessage = ({data}) => {
      if (data.id !== generation) return
      clearTimeout(timer)
      if (data.error) return fail(data.error)
      if (data.phase === "inference") {
        status("正在抠图", "正在本机分离背景，请保持页面打开。")
        timer = setTimeout(() => fail("本机抠图超时。可以用原图重试，或在 Safari 中打开。"), 30000)
        return
      }
      status("生成图片", "已识别主体，正在生成透明 PNG。")
      mask = data.mask
      inference = data.elapsed
      compose(true)
    }
    small.clearRect(0, 0, 320, 320)
    small.drawImage(photo.canvas, 0, 0, 320, 320)
    const pixels = small.getImageData(0, 0, 320, 320).data
    worker.postMessage({id, pixels}, [pixels.buffer])
    timer = setTimeout(() => fail("模型加载超时，请检查网络后重试。"), 45000)
  } catch {
    fail("当前浏览器无法运行抠图，请在 Safari 或 Chrome 中打开。")
  }
}

function capture(media, width, height) {
  clearTimeout(timer)
  const scale = Math.min(1, 2048 / Math.max(width, height))
  if (Math.min(width, height) * scale < 2) return fail("画面尺寸不适合抠图，请换一张照片。")
  photo.canvas.width = Math.round(width * scale)
  photo.canvas.height = Math.round(height * scale)
  photo.drawImage(media, 0, 0, photo.canvas.width, photo.canvas.height)
  original.setAttribute("aria-label", localURL ? "当前素材原图" : "橙色扶手椅示例原图")
  original.hidden = false
  if (localURL) status("待确认", video ? "拖动滑杆选好画面，再点「确认抠图」。" : "照片已就绪，点「确认抠图」去掉背景。")
  else segment()
}

function readVideo() {
  const clip = document.createElement("video")
  video = clip
  clip.muted = true
  clip.playsInline = true
  clip.preload = "auto"
  timer = setTimeout(() => {
    if (clip === video) fail("视频读取超时，请换用较短的 MP4 或截取一张照片。")
  }, 30000)
  clip.onerror = () => {
    if (clip === video) fail("这段视频无法读取，请改用 MP4 或从相册选择截图。")
  }
  clip.onloadedmetadata = () => {
    if (clip !== video) return
    if (!Number.isFinite(clip.duration) || clip.duration <= 0) return clip.onerror()
    time.max = Math.max(0, clip.duration - .05)
    time.value = clip.duration * .25
    get("timeline").hidden = false
    seek()
  }
  clip.onseeked = () => {
    if (clip !== video || !original.hidden || clip.seeking || Math.abs(clip.currentTime - Number(time.value)) > .06) return
    capture(clip, clip.videoWidth, clip.videoHeight)
  }
  clip.onloadeddata = () => {
    if (clip === video && !clip.seeking && clip.currentTime === 0 && Number(time.value) === 0) clip.onseeked()
  }
  clip.src = localURL
  clip.load()
}

function seek() {
  get("stamp").textContent = `${Number(time.value).toFixed(2)} 秒 / ${video.duration.toFixed(2)} 秒`
  clearResult()
  photo.canvas.width = 1
  original.hidden = true
  timer = setTimeout(() => fail("视频定位超时，请重新选帧或换用照片。"), 15000)
  status("正在读取", "正在读取视频画面…")
  if (video.currentTime === Number(time.value) && !video.seeking && video.readyState >= 2) video.onseeked()
  else video.currentTime = Number(time.value)
}

async function openMedia(file) {
  clearResult()
  const id = generation
  if (video) {
    video.removeAttribute("src")
    video.load()
    video = null
  }
  if (localURL) URL.revokeObjectURL(localURL)
  original.hidden = true
  photo.canvas.width = 1
  localURL = file ? URL.createObjectURL(file) : null
  get("timeline").hidden = true
  const isVideo = file && (file.type.startsWith("video/") || /\.(mov|mp4|webm|m4v)$/i.test(file.name))
  get("source").textContent = isVideo ? "视频选帧" : file ? "我的照片" : "AI 生成样图"
  status("正在读取", "正在读取素材…")
  if (isVideo) return readVideo()
  timer = setTimeout(() => fail("图片读取超时，请尝试 JPEG 或 PNG 格式。"), 20000)
  const image = new Image()
  image.src = localURL || sample
  try {
    await image.decode()
    if (id === generation) capture(image, image.naturalWidth, image.naturalHeight)
  } catch {
    if (id === generation) fail("图片无法读取，请尝试 JPEG 或 PNG 格式。")
  }
}

get("help").onclick = () => get("tips").showModal()
get("shoot").onclick = () => get("camera").click()
get("choose").onclick = () => get("album").click()
for (const input of [get("camera"), get("album")]) {
  input.onchange = () => {
    const file = input.files[0]
    input.value = ""
    if (file) openMedia(file)
  }
}
get("demo").onclick = () => openMedia()
confirmButton.onclick = segment
cancelButton.onclick = () => {
  clearResult()
  status("待确认", "已取消，仍可用当前画面重新抠图。")
}
get("split").oninput = compare
threshold.oninput = () => compose()
get("reset").onclick = () => {
  threshold.value = 50
  compose()
}
time.oninput = () => { get("stamp").textContent = `选取 ${Number(time.value).toFixed(2)} 秒` }
time.onchange = seek
get("share").onclick = async () => {
  if (!sharedFile) return
  try {
    await navigator.share({files:[sharedFile]})
  } catch (error) {
    if (error.name !== "AbortError") get("notice").textContent = "分享未完成，可以直接保存 PNG。"
  }
}
openMedia()
