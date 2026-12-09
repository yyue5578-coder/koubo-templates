---
name: dazi-edit
description: 在 ChatCut 里把口播/出镜讲话视频剪成「极简大字风」竖屏短视频：从音频包络定剪辑点粗剪、紧气口，人物全屏为主，钩子/观点/金句切成深色底整屏大字（优设标题黑，黄色关键词放大停住、其余字变淡），其他重点在人物下方出底部大字，配合成音效和字幕，导出后实测。用户要用极简大字风、大字风剪口播，或点名 dazi-edit 时使用。不用于白板便签风（用 koubo-edit）或其他视觉风格、没有人声的视频、纯 AI 生成视频，也不用于只要转写或只加字幕的请求。
---

# 口播剪辑 · 极简大字风

成片四层：按**实际说出来的话**粗剪的人声（人物全屏，V1）；大字动效（V2）；字幕；合成短音效（A2；A1 是和人物联动的人声）。口播默认不铺 BGM。

画面只有两种：
- **人物全屏**（主体）。说到重点时在人物下方出**底部大字**（`lower`，透明背景，叠在人物上）；「有人问 / 评论区说……」弹一张**评论回复卡**（`reply`，叠在人物上）。
- **整屏大字**（深色底，硬切进出）。钩子、观点、金句用 `full`；说到数字用 `number`；列几件事用 `list`；「以前/现在」用 `compare`；「你看官方怎么说 / 原文这里写着」拿出**截图证据卡**（`evidence`，推近、圈重点、左上角标来源）。

## 流程

按顺序做，每完成一个阶段给用户一句进展。调 ChatCut 任何工具前先读 [chatcut-notes.md](references/chatcut-notes.md)。

1. **开工。** 核对素材（用户说「重新用某某视频剪」时比对源文件修改时间和时长，变了就当新素材）。画布 1080×1920、30fps。**每个新项目先 `push_asset` 字体**：`filePath` 是本 Skill 的 `assets/fonts/YSBTH.ttf`，`type:"font"`（会全局安装；已装过返回 `alreadyInstalled`，照常往下）。把 `assets/bigtext-mg/` 里的 `theme.jsx`、`lib.jsx`、`scenes.jsx`、`modules.jsx` 复制到项目 `workspace/mg/`。细节见 [workflow.md](references/workflow.md)。
2. **人声粗剪。** 导入、转写 → `envelope.py` → `islands.py` → 写选条表 → `build_cut.py`（处理每个 ⚠ 和「重复」，记下「跨刀词」）→ 把 `adds.json` 铺到 V1 → 导出一次音频，`measure_mix.py --src-env --cut` 核对声音偏移 → `timeline_words.py` 生成 `tl_words.json`（之后每次改动人物片段都重跑）。**ChatCut 云端转写失败**（报代理、tunnel、网络错误）时，用 `local_transcribe.py` 在本机转写兜底，这是降级方案，错字更多，要告诉用户（见 workflow.md）。
3. **大字对照表。** 动效动手前，按口播逐段列表给用户确认：「口播原话 → 用哪个场景 → 屏幕上出哪几个字、哪个是关键词」。屏幕字只用口播原话里的字。先做第一段给用户看，确认后再批量做；等确认时可以继续粗剪。
4. **大字动效。** 只写 SPEC，不现写动效：每段一个文件，照 `assets/bigtext-mg/example_*.jsx` 抄，按 [scenes.md](references/scenes.md) 选场景。时间不用自己算：屏幕上的词按口播自动定时，口播说法不同的写 `say`/`alias`。相邻两段不用同一个场景；整屏大字连续不超过约 12 秒。每段 `push_asset`（参数见 chatcut-notes.md）后放 V2，然后跑 `bigtext_cues.py 段.jsx@起始帧+时长帧 … --words tl_words.json`，**⚠ 清零才往下**。每段抽帧看一眼（入场、落定、有没有出界）。
5. **字幕。** 开启字幕 → 查「跨刀词」叠字 → 按语义改同音错字 → **画面上已有大字的时间段（整屏大字、底部大字、截图证据卡，以及评论卡出现时博主念评论原文那段）全部隐藏字幕** → 轨道样式和位置按 [sfx-and-captions.md](references/sfx-and-captions.md)。
6. **音效。** `bigtext_cues.py` 已生成 `cues.json` → `sfx_bed.py cues.json bed.wav --voice-median <dB> --seed <视频名>` → 推 WAV 放 A2（没有 A2 就先 `edit_track` 建一条音频轨）。
7. **抽帧复查。** 每改一轮用 `preview_timeline` 抽帧：大字有没有出界、压到下巴、和字幕叠在一起。中途不要反复导出；整条流程只导出两次（粗剪后导音频核对偏移、验收前导成片）。
8. **验收交付。** 导出后跑 `final_check.py <成片> --project <projectPath> --cues cues.json --bed bed.wav`，**有 ❌ 不能交付**，修好重导再跑；验收单原样贴给用户。成片复制到对话工作目录 `documents/` 并嵌入回复，说明取舍，如实列出没验证的部分，请用户听一遍音效。

## 硬规矩

- **剪完只交成片**：交付成片后**不写标题和文案、不给封面标题、不评分、不做封面图**，说明取舍和没验证的部分就结束。用户明确要标题、封面或评分时才做。
- 剪辑点只从音频包络取。转写的词级时间可偏 ±0.5 s，只当「这附近说了什么」。
- 粗剪、字幕、大字都以实际说出来的话为准。脚本里有但没说的不加；转写的同音字按语义改。
- 风格固定为极简大字风（定稿：优设标题黑、深色底、白字、唯一强调色黄、关键词立体厚度、动作干脆不回弹）。只有换颜色/字体这类换皮按 [theme.md](references/theme.md) 改 `theme.jsx`；用户要别的风格时说明本 Skill 不覆盖。
- 大字只用优设标题黑（`YouSheBiaoTiHei`），小标签可用 `Noto Sans SC`；评论卡、截图来源栏模仿平台 UI，用 `Noto Sans SC`。`bigtext_cues.py` 报「优设标题黑没有这个字」就换说法。
- 评论卡（`reply`）只放真实评论或口播里真说到的，不编造网友评论，昵称涉及隐私打码；截图证据卡（`evidence`）只用用户给的真实截图，来源、日期照截图写，没有就问用户。
- 底部大字只在 y 1080–1430；y≈1440 以下是平台标题区，不放任何字；字要在下巴以下。
- 音效响度烘焙进 WAV，从「点击类 ≈ 人声 +2～+6 dB，嗖声 ≈ 人声 −1 dB」起步，不要从 −15～−20 dB 起步。
- 不生成付费内容（音乐、音效、图片、视频）；确实需要时先报价并得到明确同意。音效只用 `sfx_bed.py` 合成。
- 时间、字段、放不放得下交给脚本：`bigtext_cues.py` 的 ⚠ 清零才往下；交付前 `final_check.py` 必须通过。没跑过验收单，不能说「做好了」。
- 安装第三方依赖前先问。没有 ffmpeg 时脚本自动用 macOS 自带的 afconvert。
- 失败、阻塞、需要重试时，用简体中文说清发生了什么和下一步。
- **ChatCut 的工具没出现时，不要自己写 MCP 客户端或脚本去连 ChatCut。** 停下来请用户确认 ChatCut 已打开并登录，再新开对话；连不上就如实说明。
- **写文件用宿主自带的文件工具**，不要用 `python3 -c`、heredoc、`cat >` 写文件；跑脚本用下表的固定命令。
- **不要删除文件。** 要替换就直接覆盖写入；临时文件、抽帧图留在工作目录，交付时告诉用户哪些可以删。

## 脚本

都在 `scripts/`，用法见各文件顶部注释（`python3 <脚本> -h`）。swift 脚本会刷一屏弃用警告（功能正常），加 `2>/dev/null`。

| 阶段 | 命令 |
|---|---|
| 包络 | `python3 scripts/envelope.py <媒体> env.json` |
| 转写兜底（降级） | `<装了 faster-whisper 的 python> scripts/local_transcribe.py <媒体> -o words.json` |
| 找切点 | `islands.py list env.json --words words.json --from T0 --to T1`；岛内硬切 `islands.py fine env.json T0 T1` |
| 生成片段 | `build_cut.py pieces.json --words words.json --asset <assetId> --src-dur <源时长秒> --out-dir .` → `cut.json` / `adds.json`（人物放 V1） |
| 成片逐词时间 | `timeline_words.py <projectPath> --words words.json -o tl_words.json`（人物片段改过就重跑） |
| 大字定时 + 检查 + 音效点 | `bigtext_cues.py mg/段.jsx@起始帧+时长帧 … --words tl_words.json --voice-median <dB> --seed <视频名> -o cues.json` |
| 音效 | `sfx_bed.py cues.json bed.wav --voice-median <dB> [--demo demo.wav]` |
| 人物镜头 | `person_moves.py push/shake …` → 作为 `edit_item` 的 `keyframes`（可选） |
| 实测 | `measure_mix.py <成片>`；`--src-env env.json --cut cut.json` |
| 验收单 | `final_check.py <成片> --project <projectPath> --cues cues.json --bed bed.wav` |
| 抽帧 | `swift scripts/framesheet.swift <视频> sheet.jpg <列数> t1 t2 … 2>/dev/null` |

动效模板在 `assets/bigtext-mg/`：`theme.jsx`（颜色、字体、阴影、时长，换皮只改它）、`lib.jsx`（Word、Key、Backdrop、Scrim、立体厚度、字宽测量）、`scenes.jsx`（7 个场景和版面数字）、`modules.jsx`（评论回复 `reply` 和截图证据 `evidence` 的组件本体，对应检查脚本在 `scripts/modules_check.py`）、`example_full/lower/number/list/compare/reply/evidence.jsx`（每个场景一个示例段落）。字体文件 `assets/fonts/YSBTH.ttf`（优设标题黑，优设出品免费商用）。
