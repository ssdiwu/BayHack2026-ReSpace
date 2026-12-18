# 易场 ReSpace

BayHack 2026 大湾区黑客松 · 手机端展品录入实验

布展人员用手机拍一件展品，检查轮廓，保存透明 PNG，供后续物料录入使用。当前版本只做单张照片和视频选帧抠图。视频每次处理一帧。尺寸测量、三维建模、团队物料库和场地布局均未接入。

![橙色扶手椅抠图前后对照](cover.png)

## 手机试用

公开地址：[https://respace-cutout.wulx07.chatgpt.site](https://respace-cutout.wulx07.chatgpt.site)

手机浏览器可直接打开，无需登录或安装应用。首次打开会下载约 16 MB 的运行时和模型，建议在网络通畅时试用。页面会自动处理一张橙色椅子样图；随后可以点「拍照抠图」或「选照片或视频」，在手机上试用自己的照片或视频画面。

这是当前托管的试用地址，源码也可以按下面的步骤独立部署到其他静态托管服务。

## 运行

使用 Git 克隆或下载完整源码。静态文件已包含模型和浏览器运行时，首次打开约需传输 16 MB。无需安装 npm 包、推理服务或配置密钥。

在仓库根目录用 Python 3.11 或更新版本启动本地静态服务器。

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory web
```

电脑浏览器打开 `http://127.0.0.1:8080/`。手机体验时，把 `web/` 的内容原样部署到 HTTPS 静态站点，确保 `.wasm` 返回 `application/wasm`，`.mjs` 返回 JavaScript 类型，保留 `vendor/` 目录和许可文件。直接双击 HTML 会影响 Worker 和模型加载。

浏览器需要支持 Web Workers、WebAssembly SIMD、Canvas、Blob 和所选素材的解码。手机拍照入口依赖系统文件选择器。视频支持取决于浏览器可解码的封装与编码格式。分享按钮仅在系统支持文件分享时显示。

## 怎样验证

1. 打开页面，等样图处理完成。拖动白线，检查橙色椅子与背景。右边的棋盘格代表透明区域。
2. 选择「拍照抠图」或「选照片或视频」。如果是视频，拖动时间滑杆，松开后等待新画面处理完成。
3. 调整「边缘收紧」并恢复默认。保存 PNG，在其他底色上检查四角是否透明、主体是否保留。最长边限制为 2048 像素。
4. 在浏览器开发工具将页面切到离线后再选一张图，验证当前页面运行期间可以继续处理。重新加载页面仍可能需要联网。

页面显示一次模型推理时间和本次从准备推理到生成 PNG 的总耗时。后者可能包含模型加载和排队时间，不含用户拍摄和素材解码。样图成功不能保证现场主体识别准确，尤其是多件相似物品、细脚、玻璃或强阴影。

## 实现与目录

| 路径 | 用途 |
| --- | --- |
| `web/index.html`、`web/style.css` | 手机和桌面界面、拍摄提示、对比滑杆 |
| `web/app.js` | 本地读取素材、视频定位、边缘调整、合成和导出透明图 |
| `web/segment.js` | 在独立 Worker 中把图像归一化到 320 × 320，使用 CPU 单线程 WASM 推理并返回前景遮罩 |
| `web/vendor/` | 固定版本的模型、推理运行时、上游许可证和第三方声明 |
| `web/chair.jpg`、`cover.png` | AI 生成的示例椅子、实际页面截图 |

应用只从站点读取静态资源。用户选择的照片和视频留在浏览器内存中，应用没有上传接口、远程推理、分析埋点或账号数据库。主动分享时由操作系统交给用户选择的目标。站点托管服务可能处理正常访问日志。

## 开发记录与来源

2026 年 12 月 19 日，新增浏览器端展品抠图实验。团队此前另有桌面端单图三维验证，未把该实验的照片、模型和推理程序打包进本模块。本仓库的新增工作包括手机交互、选帧、浏览器推理接入、前后对照、边缘调整和导出。开发历史以 Git 实际记录为准。

- 本项目自有代码采用 [Apache License 2.0](LICENSE)。下列外部组件保留各自的权利和许可。
- [U²-Net](https://github.com/xuebinqin/U-2-Net) 的轻量模型 U²-NetP，项目采用 [Apache 2.0](web/vendor/U2NET-LICENSE.txt)。使用 [rembg 发布的 ONNX 文件](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx)，未重新训练。SHA-256 为 `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`。
- 预处理与输出归一化参考 [rembg 的 U2netpSession](https://github.com/danielgatis/rembg/blob/main/rembg/sessions/u2netp.py)，以 JavaScript 实现，保留 [MIT 声明](web/vendor/REMBG-LICENSE.txt)。
- [ONNX Runtime Web 1.22.0](https://www.npmjs.com/package/onnxruntime-web/v/1.22.0) 使用 npm 包中的 WASM 入口、加载模块和 SIMD 二进制。见 [MIT 声明](web/vendor/ONNXRUNTIME-LICENSE.txt) 与 [第三方声明](web/vendor/ThirdPartyNotices.txt)。
- 使用 Codex 辅助设计、编码和浏览器验证，使用 OpenAI 图像生成工具制作样图。封面来自此版本实际运行画面。试用站点通过 Sites 部署，代码可独立托管。
