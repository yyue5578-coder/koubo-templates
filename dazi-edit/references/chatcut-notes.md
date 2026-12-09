# ChatCut 操作备忘

参数以 ChatCut `list_tools(category)` 返回的 inputSchema 为准，这里只记容易踩的坑。

## 调用方式

Cindy 里：`ghost_call`，`ghost_id:"chatcut-desktop"`，`namespace:"local"`，`tool:"call_tool"`，`args:{name:"<工具>", args:{projectId:…, …}}`。不确定参数时用 `tool:"list_tools"`、`args:{category:"timeline"}` 查。其他宿主用 ChatCut 自己的 MCP 工具，名字相同。

- 每个工具都要带 `projectId`，用工具返回的完整 id，不要截短或自己补位。
- 报错先看报错文字再重试，同样的参数原样重试只会再错。
- 没有 `read_timeline` 工具：看时间线用 `preview_timeline`（返回文本里列出每条轨道的片段），或读 `<projectPath>/timelines/*.json`。
- 不要一段一段地挪人物片段：整体调整时把 V1（和联动音频）整条删掉，按 `adds.json` 一次重铺，再数一下段数。
- id 会变：`split_item`、删除、改字幕样式后旧 id 可能失效，先重新读再改。
- 返回结果常常很大，会被存成文件，用 python 解析。
- 图片不经 Cindy 通道返回：`preview_timeline` 返回文本里有 `saved <路径>.jpg`，用 Read 看图。

## 项目目录

`~/Library/Application Support/ChatCut/projects/<projectId>/project.chatcutproject/`

- `workspace/mg/`：动效源码（`theme.jsx`、`lib.jsx`、`scenes.jsx`、`modules.jsx` 和每段 `.jsx`）。
- `workspace/sfx/`：cues.json、bed.wav。
- `assets/transcription/<assetId>.json`：转写状态；`status:"failed"` 时看 `error.message`，代理/网络错误就走 workflow.md 的降级方案。

## 轨道分工

| 轨道 | 内容 |
|---|---|
| V1 | 人物（`build_cut.py` 的 adds 默认放这里） |
| V2 | 大字动效（整屏大字和底部大字都放这里，按时间排开，不重叠） |
| A1 | 人声（与 V1 联动），也是字幕轨 |
| A2 | 音效（`sfx_bed.py` 生成的整条 WAV） |

整屏大字盖住人物、和人物之间是硬切：不用切分人物片段，也不用关键帧，大字段落结束就回到人物。

## 工具要点

| 工具 | 要点 |
|---|---|
| `push_asset`（字体） | `filePath` = Skill 的 `assets/fonts/YSBTH.ttf`，`type:"font"`；已装过返回 `alreadyInstalled:true`，正常 |
| `push_asset`（截图、头像、来源图标） | `filePath` 数组、`type:"image"`，返回的 `assetId` 填进 SPEC 的 `image` / `avatar` / `logo`（动效里直接当 `<Img src>` 用，已实测） |
| `push_asset`（大字段落） | 一次一个文件：`type:"motion-graphic"`、`width:1080`、`height:1920`、`duration`（**微秒**，= 段长秒 × 1000000）、`properties`（见下）。源文件**只能 export 一个根组件**，否则报 "must export exactly one root component"。源文件实时关联，改 `.jsx`（包括 scenes.jsx、lib.jsx）即更新，不用重推 |
| `edit_item` | `adds` 里每条要带 `type`（大字是 `"motion-graphic"`，人物是 `"video"`）、`assetId`、`trackId`（可用 V1/V2）、`startFrame`、`durationFrames`。**`deletes` 要传对象数组 `[{"id":…}]`**。`sourceIn` 单位微秒 |
| `edit_track` | 新建轨道 `action:"create"`、`json:"{\"type\":\"audio\"}"`；只能删空轨道 |
| `preview_timeline` | `viewerFrames:[…]` 出联络图，一次约 8 帧；看入场中间帧、关键词落定后、变淡后三个时刻 |
| `trigger_transcript` + `track_progress` | `track_progress` 单次最多等 45 s，超时再调一次 |
| `read_captions` / `edit_captions` | 见 sfx-and-captions.md |
| `export` | `format:"video"`；后台渲染，`track_progress target:"export" action:"wait"` 等；产物在 `~/Movies/ChatCut/` |

大字段落 `properties`（ChatCut 属性面板里可改，会覆盖 theme.jsx）：

```json
[{"key":"accentColor","label":"强调色","defaultValue":"#FFD60A","type":"color"},
 {"key":"accentShade","label":"强调色厚度","defaultValue":"#7A4A00","type":"color"},
 {"key":"bgColor","label":"底色","defaultValue":"#0E0E10","type":"color"},
 {"key":"textColor","label":"文字色","defaultValue":"#F5F5F2","type":"color"},
 {"key":"fontFamily","label":"字体","defaultValue":"YouSheBiaoTiHei","type":"font"}]
```

`defaultValue` 和 `theme.jsx` 保持一致（换皮时两处一起改）。

## Remotion 硬规则（手写段落时）

- 用 `useCurrentFrame()` 必须同时读 `useVideoConfig().fps`，时间一律用秒（`lib.jsx` 的 `useT()` 已做好），不写死帧数。
- 可编辑的值从 `item.props` 读（`themeFrom(item)`）。
- 渐变一律 SVG；不用 Unicode 箭头等符号当必要图形；字体只用 `YouSheBiaoTiHei`（小标签可 `Noto Sans SC`）。
