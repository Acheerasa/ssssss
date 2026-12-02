# SciMaster 科研写作与阅读 Skills（Harbor 产品竞技场）

本仓库包含 11 个可被 Agent 调用的科研 Skill，覆盖科研阅读与学术写作的高频任务。
每个 Skill 由 `SKILL.md`（主指令）+ `scripts/`（Python 标准库脚本）+ `references/`（字段字典）+ `examples/`（示意输出）组成，可独立运行、离线使用。

## Skill 清单

| 目录 | Skill 名 | 用途 |
|---|---|---|
| `reading-01-pdf-skill/` | pdf-document-parser | 科研 PDF 版式感知解析与逐条证据溯源 |
| `reading-02-chart-skill/` | scientific-figure-parser | 科研图表结构化读数（数值/单位/坐标/误差） |
| `reading-03-translation-skill/` | literature-translator | 论文双语对照翻译（术语锁定 + 段落对齐 + 保真核验） |
| `reading-10-notes-skill/` | literature-structured-notes | 论文总结与结构化笔记（逐条锚点回链） |
| `reading-14-nanopub-skill/` | nanopublication-extractor | 论文结论抽取为可判真假的纳米出版物 |
| `reading-15-kg-skill/` | literature-knowledge-graph | 多篇文献知识图谱构建（实体/关系/对齐/查询） |
| `writing-02-polish-skill/` | academic-language-polish | 学术语言逐句润色（改动记录 + 保真） |
| `writing-04-reference-skill/` | reference-citation-manager | 参考文献与引用管理（编号同步/去重/格式转换/核验） |
| `writing-08-intro-skill/` | introduction-related-work-writer | 引言与相关工作写作（空白由文献缺口推出） |
| `writing-09-methods-skill/` | methods-experiments-writer | 方法与实验章节写作（六要素 + 参数来源 + 复现清单） |
| `writing-13-latex-skill/` | latex-write-compile | LaTeX 写作与编译（错误定位 + 源码/PDF 交付） |

## 通用设计原则

每个 Skill 都围绕四个可核验的硬约束组织，输出结构化 `result.json`，包含 `case_id`、
结果字段、证据/来源定位、运行状态与不确定性，并附"输出前硬门"自检清单：
逐字段填满、逐条作答、逐条证据、脚本失败不阻塞主任务。

## 依赖

- Python 3.8+ 标准库为主；PDF 提取优先使用 `pdftotext`（poppler），缺失时回退 PyMuPDF（可选）。
- 不联网、无硬性第三方依赖。
