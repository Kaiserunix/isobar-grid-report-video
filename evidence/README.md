# 样片与复验清单

- [成片](report.mp4) 与 [编码参数和文件摘要](render.json)。[媒体探测](ffprobe.json) 保留实际流、封装和标签信息，[解码核对](video_checks.json) 记录 900 帧时间戳及 18 帧回读误差，含 F231、F237、F267。
- 五幕首帧依次为 [F000](keyframes/F000.png)、[F180](keyframes/F180.png)、[F360](keyframes/F360.png)、[F540](keyframes/F540.png)、[F780](keyframes/F780.png)。[截图清单](keyframes.json) 记录摘要与页面事件。
- [规则结果](rubric_results.json) 的明细分为 [视觉](visual.json)、[交互](interaction.json)、[离线](offline.json) 和 [数值](quantitative.json)。文字对比度按设计前景与底色计算，屏幕变化按缩小后的亮度检测。验收阈值见 [24 项规则](../04_rubric/RUBRIC.md)。
- [环境版本](environment.json)、[结构](structure_results.json)、[隔离构建](clean_build_results.json)、[来源](provenance.json)、[独立性](uniqueness.json) 和 [文件检查](hygiene.json) 配套保存。
- [终端记录](verification_output.txt) 按北京时间记录实跑命令、退出码及脱敏输出，并保留排名错位和趋势反转等反例的判定。[摘要清单](checksums.sha256) 覆盖交付文件，排除摘要清单本身、临时构建和本机私有目录。

在 Git 工作区根目录运行 `python -I -B -S scripts/check_manifest.py`，可只读核对摘要、覆盖范围、LF 与二进制属性。运行 `node scripts/audit_hygiene.mjs --check-only` 可只读核对隐私和日志一致性。已有清单时，单独执行浏览器测试和评分只输出实测结果，保留封存的 JSON。修改源文件或重新导出媒体后，请用 `npm.cmd run verify:all` 重新生成整套证据。最终封存命令的退出码与清单自身摘要只在终端输出。
