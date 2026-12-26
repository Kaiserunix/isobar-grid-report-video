# 参考成品运行与导出

所有命令从仓库根目录执行。使用 Windows PowerShell，Node.js ≥ 22.12、npm、本地 Chrome（含 WebCodecs H.264 软件编码及 Uint8Array.toBase64）、Python 3.10 以上、FFmpeg 与 ffprobe。实际版本见 [environment.json](../evidence/environment.json)。依赖锁在根目录；无须全局 Vite 或下载 Playwright 浏览器。页面只使用本地系统字体，复现截图建议安装与实测一致的 Arial 和 Consolas。

安装阶段需要锁定版本对应平台的 npm 本地缓存。若未缓存，应先由运行方另行准备。可通过 npm_config_cache 指定缓存目录。Chrome 默认使用系统 chrome 通道，其他位置可设置 CHROME_PATH。Python、FFmpeg、ffprobe 通过 PATH 查找，也可分别设置 PYTHON_PATH、FFMPEG_PATH、FFPROBE_PATH，均指向可执行文件。变量只在当前终端设置。网页加载后无外部资源依赖。

```powershell
npm.cmd ci --offline --no-audit --no-fund
node scripts/preflight.mjs
npm.cmd run build
npm.cmd run preview
```

预览仅绑定本机环回地址，按终端提示访问。修改源码时可用 `npm.cmd run dev`。正式测试及导出读取 `03_reference_solution/dist/`，修改输入或源码后先重建。仅打开 HTML 文件会受到模块加载限制。

## 控制方式

点击圆形按钮播放或暂停，前后按钮每次移动一帧。拖动进度条或聚焦后使用方向键。五个章节按钮定位到各幕首帧。速度选择支持 0.5×、1×、2×。右上角 CSV 和 JSON 切换数据源并重画当前帧。末帧停播，再播放从头开始。窄屏预览按比例缩放，导出始终为 1920×1080。

| 帧号 | 模块 | 阅读提示 |
| --- | --- | --- |
| 0–179 | overview | 从 2024-Q4 滚动至 2025-Q4。线框地形是示意图，标注值取各区实测列 |
| 180–359 | ranking | 条宽随发电量平滑变化，颜色跟随区域。名次、区域、条形与数值按瞬时排名同步换行 |
| 360–539 | forecast | 薄荷绿读左轴，蓝色读右轴，虚线和阴影为两季情景 |
| 540–779 | waterfall | 纵轴从 136000 tCO₂e 起，沿虚线累计区域增减 |
| 780–899 | conclusion | 同比发电量与强度用百分比，可再生占比变化用百分点 |

等待 `window.__VIDEO_CLOCK__.ready` 后，可调用 `seek(360)`、`play()`、`pause()`、`setSpeed(2)`、`setDataSource('json')`、`getState()`、`getFrameDiagnostics()` 和 `exportPNG(899)`。这些都是该对象的方法。定位时暂停，对有限数四舍五入并限制在 0–899，拒绝非法输入。诊断含实际绘制的文本、边界与图形参数。

## 渲染与测试

```powershell
npm.cmd test
node scripts/capture_keyframes.mjs
node scripts/render_video.mjs
node scripts/verify_video.mjs
node 04_rubric/verify_rubric.mjs
```

导出器也可从根目录执行 `node 03_reference_solution/scripts/render_video.mjs`。编码前 PowerShell 检查空闲物理内存 ≥ 12 GiB，nvidia-smi 读取各 GPU，已用显存最大值需小于 13824 MiB。条件不足时每 60 秒重查，最多重试 20 次。当前导出环境须有这两种工具。网页播放与已生成的样片不需要 GPU 监测工具。

Playwright 在新上下文以 DPR 1、en-US、UTC 打开本机页面的 `?render=1` 模式。按 F000–F899 精确步进，每帧直接从画布构造 VideoFrame，以微秒时间戳驱动 Chrome 的 H.264 软件编码器。按包序校验后将 Annex B 流交给 FFmpeg，以 60 fps 无重编码封装单视频轨 MP4。复验要求 FFmpeg 能读写 H.264/MP4、支持 null 输出，ffprobe 能解码 H.264。预览靠系统调度，高负载可跳过中间画面；离线导出逐帧检查，不依赖播放速度。

`npm.cmd run verify:all` 还会重跑结构、来源、独立性、独立空目录安装与交付卫生审计。输出见 [evidence](../evidence/README.md)。重复渲染比较的是同一环境下的原始 RGBA。字体栅格化和编码器版本可能影响跨机像素与文件摘要。
