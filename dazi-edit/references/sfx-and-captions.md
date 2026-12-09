# 音效与字幕

## 音效

口播默认不铺 BGM，只给大字配短音效。全部由 `sfx_bed.py` 代码合成，不用录音素材、不联网、不花钱。

| 画面动作 | 音色 | 谁生成 |
|---|---|---|
| 普通词逐个出现 | `tiny` | `bigtext_cues.py` 自动 |
| 关键词落定、数字落定、清单条目出现、对比的「现在」那一行 | `pop` | 自动 |
| 对比场景划掉 | `scribble 0.3` | 自动 |
| 整屏大字 ↔ 人物切换（进、出各一次，提前 0.22 s） | `whoosh` | 自动（整屏大字紧挨着时中间不加） |
| 评论卡弹出 | `ding` | 自动 |
| 评论卡淡出 / 缩到左上角、证据卡滑入、每次推近、拉回 | `swish` | 自动 |
| 评论正文逐字打出 | `typing <秒>` | 自动 |
| 评论高亮、证据卡荧光笔 | `marker` | 自动 |
| 证据卡画圈 / 框 / 下划线 | `scribble 0.4` | 自动 |
| 手写段落 | 自己写进 `--extra`（sfx_bed.py 的 groups 格式，时间是段内秒） | 手写 |

相差不到 0.08 s 的两个音效只留较响的一个，所以连读的词不会糊成一片。

### 响度（相对人声，峰值 50 ms RMS，已写进 sfx_bed.py）

| 音色 | 相对人声 |
|---|---|
| `pop` | +4 dB |
| `tiny` | +2 dB |
| `whoosh` | −1 dB |
| `scribble` | −2 dB |
| `ding` | +3 dB |
| `marker` | −3 dB |
| `swish` | −4 dB（轻嗖，比 whoosh 短、薄） |

- 从这里起步，不要从 −15～−20 dB 起步（以前按「压在人声下 15–20 dB」放，用户嫌小，返工两次才定下）。
- 响度直接烘焙进 WAV，不靠轨道音量。全片峰值不高于约 −6 dBFS。
- 个别压字的只降那一类：`cues.json` 里加 `"offsets":{"tiny":-1}`，不要整体降。

### 步骤

1. 人声铺好后导出一版不含音效的音频，`measure_mix.py <导出>` 得到人声中位数（音频 WAV 导出整体比视频低约 3 dB，照常用这个值）。
2. `bigtext_cues.py … --voice-median <dB> --seed <视频名> -o cues.json`（列上**所有**大字段落）。
3. `sfx_bed.py cues.json bed.wav`；`--demo demo.wav` 另存每种音色各响一次的试听。
4. `push_asset` 推 WAV，放 A2。
5. 导出成片后 `final_check.py … --cues cues.json --bed bed.wav` 看「音效响度」；数值只能说明响度，交付时请用户听一遍。

## 字幕

| 规则 | 做法 |
|---|---|
| 新项目先开启 | `edit_captions` `action:"enable"`，之后 `read_captions` 才有卡片 |
| 切点两侧的叠字 | 到 `build_cut.py` 列出的「跨刀词」位置逐个核对，用 `set_card_text` 去掉多的字（列表会误报，以卡片实际文字为准） |
| 同音错字 | `set_card_text` 按语义改；中英文之间加空格 |
| **画面上已有大字的地方隐藏字幕** | 整屏大字段（含 `evidence` 截图证据卡）和底部大字段的整个时间范围内，字幕卡全部 `set_card_style` `{opacity:0}`（大字本身就是这句话） |
| 评论卡（`reply`）期间 | 只隐藏博主**念评论原文**那段（`bigtext_cues.py` 会打印「博主念评论原文 X–Y s」）；之后的回答照常显示字幕。`pos:"chest"` 的卡片底在 y 1180，不压字幕 |
| 样式放在轨道上 | `set_track_style` / `update_track`，不给每张卡单独设 |

批量改走 `edit_captions` 的 `action:"batch"` + `edits:[…]`，一次最多 100 条、一条失败全部不写，带最近一次读到的 `revision`；`read_captions` 的 `trackId` 等参数放进 `json` 里传。

### 字幕位置和样式

- **位置：y 1200–1290**（人物下巴以下）。y≈1440 以下是抖音/小红书的博主 ID 和标题区，不能放；y≈220 以上是平台导航栏。
- 这块和底部大字（y 1080–1430）在同一区域，但两者从不同时出现：有底部大字的时间段字幕已隐藏。整屏大字时字幕也隐藏。所以字幕永远不会压到大字，也不会进平台标题区。评论卡三个位置都在 y 1190 以上，和字幕不重叠。
- 定稿轨道样式（字幕轨 trackId 就是人声轨 A1 的 id），一次 batch：
  ```json
  [{"action":"set_track_style","trackId":"<A1 的 id>","style":{"fontFamily":"YouSheBiaoTiHei","fontStyle":{"variant":"normal","weight":"400"},"color":"#F5F5F2","strokeColor":"#0E0E10","strokeWidth":6,"fontSize":0.042,"maxCharactersPerLine":16}},
   {"action":"update_track","trackId":"<A1 的 id>","layout":{"left":81,"top":1200,"width":918,"height":90}}]
  ```
- 每行最多 16 字、只排一行；改字号后抽帧确认没碰到下巴。`final_check.py` 会检查字幕下沿不超过 1440。

### 转写失败时

ChatCut 云端转写失败、改用 `local_transcribe.py` 本机转写时，ChatCut 里没有转写，也就没有自动字幕卡片。先等网络恢复后 `trigger_transcript` 重试；仍然失败就如实告诉用户这条片子暂时没有自动字幕（重点句已有大字），`final_check.py` 的「字幕」一项会报 ❌，在验收单里说明原因并请用户决定是否等转写恢复后补上。
