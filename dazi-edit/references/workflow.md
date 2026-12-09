# 流程细节：开工、粗剪、校对、交付

## 1 开工前

- 画幅 9:16、1080×1920、30fps。版式只有两种：人物全屏（+ 底部大字 / 评论回复卡）和整屏大字（含截图证据卡），见 scenes.md。
- **用户说「重新用某某视频剪」时，先核对源文件有没有被替换**（mtime、时长，对比项目里已导入的素材）。文件变了就当新素材：重新导入、重新转写、重新排时间线。*Why*：有一次源文件中途换成了更短的新录制，旧剪辑点超出新文件时长，导出从约 23 秒起黑屏无声。
- 每个新项目：`push_asset` 字体 `assets/fonts/YSBTH.ttf`（`type:"font"`）；把 `theme.jsx`、`lib.jsx`、`scenes.jsx`、`modules.jsx` 复制到项目 `workspace/mg/`。
- 先做第一段大字给用户看，确认后才批量做。等确认期间可以先粗剪和转写。

## 2 人声粗剪

**原则：以实际说出来的话为准，不以脚本为准。**

1. 导入素材并转写（ChatCut 的做法见 chatcut-notes.md）。转写原始结果 `utterances[].words` 是 `{start, end, text}`（毫秒），拼成 words.json：
   ```bash
   python3 -c "import json,sys;d=json.load(open(sys.argv[1]));json.dump([w for u in d['utterances'] for w in u['words']],open('words.json','w'),ensure_ascii=False)" raw-result.json
   ```
2. `envelope.py 素材.mov env.json` 生成 10 ms RMS 包络。
3. `islands.py list env.json --words words.json --from T0 --to T1` 分段看语音岛和附近的转写词。
4. 写选条表 `pieces.json`：`[[源起点秒, 源终点秒, 接法, "这一刀应该听到的字"], ...]`，按成片顺序，起止点取自语音岛。
5. `build_cut.py pieces.json --words words.json --asset <assetId> --src-dur <源时长秒> --out-dir .`，逐条处理 ⚠ 和「重复」，把 `adds.json` 铺到 V1。`--src-dur` 一定要给（片尾多留的 0.45 s 超出素材末尾会被整批拒绝）。⚠ 也会误报，用 `islands.py fine` 看波形确认。「跨刀词」记下来留给字幕核对。

### ChatCut 转写失败时（降级方案）

ChatCut 云端转写报 `transcription-failed`（如 `Failed to establish tunnel … via http://127.0.0.1:…`、503、网络超时）时：先请用户检查代理/网络后用 `trigger_transcript` 重试一次；还不行再用本机转写兜底：

```bash
<装了 faster-whisper 的 python> scripts/local_transcribe.py 素材.mov -o words.json
```

- 输出格式和上面拼出来的 words.json 一样，后面的步骤照旧。
- 本机没装 faster-whisper 时**先问用户**再装（`pip install faster-whisper`，第一次会下载模型）。
- 告诉用户这是降级方案：错字更多，大字和字幕都要按语义通读改字；ChatCut 里没有这份转写，字幕处理见 sfx-and-captions.md「转写失败时」。

### 定剪辑点

- 转写的词级时间偏差可达 ±0.5 s，边界只从包络里取。
- 岛内要硬切（没停顿但要切掉后半句）：`islands.py fine env.json T0 T1` 看逐 10 ms 条形图，切在音节之间的静音谷，接法写 `"X"`。*Why*：切点晚 0.3 s 会把下一遍的第一个词带进来，成片里同一个词说两遍。

### 气口

| 接法 | 刀后留的气口 |
|---|---|
| `c` 句内 | 0.12 s |
| `s` 句间 | 0.18 s |
| `S` 段落间 | 0.26 s |
| `E` 片尾 | +0.45 s |
| `X` 硬切 | 0 |

每刀起点前留 0.04 s 保字头。数值已写进 `build_cut.py`。

### 取哪一遍、删什么

- 同一句说了好几遍，取后面说完整的那一遍；后一遍缺上下文时保留更完整的。
- 口误、废话直接删。
- 脚本里有、录音里没说的不要加，在回复里说明。

## 3 声音偏移 1 帧

ChatCut 导出的声音相对 `sourceIn` 约晚 30 ms，`build_cut.py` 默认已把 `sourceIn` 整体 −1 帧。铺完人声先导出一次音频，`measure_mix.py <导出> --src-env env.json --cut cut.json` 核对；偏差 < 25 ms 可以不管。

## 4 画面文字对着说的话校对

- 同音字按语义通读，字幕和大字都一样，不能只信转写。
- 大字只上口播原话里的字；口播指向某段原文时上原文，不自己概括。

## 5 交付

- 导出后跑 `final_check.py`，有 ❌ 修好重导再跑；复制到对话工作目录 `documents/`，在回复里嵌入视频。
- 如实说明没验证的部分；音效主观听感请用户听一遍。
- 默认不铺 BGM。可选优化（先提出、用户同意再做）：人物推镜头（`person_moves.py push`，一条片子 2–4 次）、AI 人声隔离、顺手做封面和标题。

## 6 沟通

- 每完成一个阶段给用户一句进展。
- 失败、阻塞、需要重试时，用简体中文说清发生了什么和下一步。
- 付费生成前必须先报价并得到明确同意。安装第三方依赖前先问。
