# ISOBAR · 全球区域微电网与碳强度季度数据报告

B1 Visual Coding · 代码生成视频 · 数据报告 · 专家 · #03332

[观看 15 秒样片](evidence/report.mp4) · [运行网页](03_reference_solution/README.md) · [验收记录](evidence/README.md) · [逐项对照](REQUIREMENTS_TRACEABILITY.md)

![含时间区间和运动说明的五幕分镜](02_inputs/storyboard_reference.png)

这份模拟季度经营简报用六个虚构区域的数据回答一个问题。发电量上升时，排放总量和每千瓦时的碳强度怎样变化？打开网页可以暂停每一帧，切换两种数据源，核对图表与计算口径。

| 目录 | 用途 |
| --- | --- |
| [01_prompt](01_prompt/TASK_PROMPT.md) | 初版委托和两轮修订 |
| [02_inputs](02_inputs/data_dictionary.md) | CSV、JSON、数据字典、品牌规范和分镜 |
| [03_reference_solution](03_reference_solution/README.md) | ESM、Canvas 2D、SVG 播放器及 MP4 导出 |
| [04_rubric](04_rubric/RUBRIC.md) | 三组各 8 项的机器判定规则及脚本 |

在仓库根目录准备锁文件所需的本地 npm 缓存、Node.js、Chrome、Python、FFmpeg 和 ffprobe。详见[工具条件和操作方法](03_reference_solution/README.md)。

```powershell
npm.cmd ci --offline --no-audit --no-fund
npm.cmd run build
npm.cmd run preview
```

浏览器访问终端显示的本地地址。停止预览后，运行 `npm.cmd run verify:all` 重新构建、测试、导出和复验。已有构建、截图和视频时也可单独执行 `node 04_rubric/verify_rubric.mjs`。

[来源与授权范围](PROVENANCE_AND_LICENSE.md) · [工具与许可](THIRD_PARTY_NOTICES.md) · [独立性清单](UNIQUENESS_MANIFEST.md)
