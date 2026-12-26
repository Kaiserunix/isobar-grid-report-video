# 需求与实测对照

以下路径从仓库根目录起算。退出码与原始输出汇总见 [verification_output.txt](evidence/verification_output.txt)。

| 需求 | 实现与复验 | 证据 |
| --- | --- | --- |
| 1 · 单题四部分齐全 | 01_prompt 至 04_rubric，运行 python scripts/audit_structure.py | evidence/structure_results.json |
| 2 · 干净构建与运行 | node scripts/verify_clean_build.mjs，独立目录离线 npm ci、构建、单测、运行与截图 | evidence/clean_build_results.json |
| 2 · 业务委托与两轮更新 | 01_prompt/TASK_PROMPT.md，02_inputs/data_dictionary.md，src/data.js | Q01–Q05，evidence/quantitative.json |
| 2 · 总览、排名、预测、排放和结论 | 03_reference_solution/src/scenes.js、graphics.js、timeline.js | V01–V08，evidence/keyframes/、visual.json |
| 2 · 控件、逐帧接口、双源与离线 | src/main.js，npm run test:e2e 和 npm run test:offline | F01–F08，evidence/interaction.json、offline.json |
| 2 · 1080p60、时长、逐帧确定性与导出 | node scripts/render_video.mjs 和 node scripts/verify_video.mjs | Q06–Q08，evidence/report.mp4、render.json、ffprobe.json、video_checks.json |
| 3 · 24 项二元判据 | 04_rubric/RUBRIC.json 生成同名 Markdown，两个 verify_rubric.mjs 共用实现 | evidence/rubric_results.json |
| 4 · 来源、许可及隐私 | PROVENANCE_AND_LICENSE.md、THIRD_PARTY_NOTICES.md，运行 scripts 下的 audit_provenance.mjs 和 audit_hygiene.mjs | evidence/provenance.json、hygiene.json；权利人确认另行完成 |
| 5 · 场景、题型和独立制作 | UNIQUENESS_MANIFEST.md，node scripts/audit_uniqueness.mjs | evidence/uniqueness.json；跨单范围另行核对 |
