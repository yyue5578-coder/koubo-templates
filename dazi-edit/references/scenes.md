# 场景：只填 SPEC，不现写动效

`assets/bigtext-mg/scenes.jsx` 有 5 个大字场景，加 2 个通用模块场景（`reply`、`evidence`，本体在 `modules.jsx`，几套口播模板共用）。排版、字号、安全区都做在模板里，每段动效只写一个 SPEC。

## 段落文件写法（照 `example_*.jsx` 抄）

```jsx
import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene":"full","lines":["月薪 6000 块钱","一天 只能出","三条片子"],"key":"三条片子"} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
```

- SPEC 必须是**纯 JSON**：键加双引号、不写注释、没有结尾逗号。
- **用空格把一行字分成「词」**：每个词按它在口播里说出来的那一刻出现（`bigtext_cues.py` 自动定时并写回 `at`）。屏幕上连在一起显示，空格不显示；要显示空格（英文词之间）写 `_`。
- 屏幕字和口播说法不同（屏幕 `6000`、口播「六千」）：加 `"alias":{"6000":"六千"}`。
- 关键词 `key` 必须是 lines 里用空格单独隔开的一个词，2–5 个字最醒目。
- 文件末尾只 export 一个组件，不要加别的 export。

## 选哪个场景

| 场景 | 用途 | 什么时候用 | 画面 |
|---|---|---|---|
| `full` | 整屏大字 | 开头钩子、亮观点、金句、「关键就在这」 | 深色底，2–4 行逐词出现，关键词放大停住，其余字变淡 |
| `lower` | 底部大字 | 人物全屏时的其他重点句 | 叠在人物上，人物下方 1–2 行，关键词放大 |
| `number` | 数字 | 说到一个数字、价格、倍数、时长 | 整屏，大数字滚动到目标值 + 一行说明 |
| `list` | 清单 | 「有三件事」「第一…第二…」 | 整屏，2–4 条逐条出现，说到哪条哪条亮，其余变淡 |
| `compare` | 对比 | 「以前…现在…」「不是 X，而是 Y」 | 整屏，上一行出现后被划掉变淡，下一行黄色放大 |
| `reply` | 评论区回复 | 「有人问 / 评论区说……」，开场或片中 | 叠在人物上，仿抖音「回复评论」白卡片弹出，可高亮一个词，可缩到左上角留着 |
| `evidence` | 截图证据 | 「你看 X 官方怎么说」「原文这里写着」 | 整屏，带来源的截图卡片，推近到重点、一笔圈出，左上角固定来源胶囊 |

**规则**：相邻两段不用同一个场景（`bigtext_cues.py` 会报）；整屏大字（`lower`、`reply` 以外都是）连续不超过约 12 秒，中间切回人物；一条片子整屏大字 3–6 段、底部大字若干段，其余时间是干净的人物画面。屏幕字只用口播原话里的字，否定词、数字、单位不能删。

## 各场景字段

| 场景 | 必填 | 可选 | 脚本写回 |
|---|---|---|---|
| `full` | `lines`（2–4 行）、`key` | `alias` | `at`（每行每个词的秒数） |
| `lower` | `lines`（1–2 行） | `key`、`alias` | `at` |
| `number` | `value`（字符串，纯数字才滚动） | `say`（默认按 value 找）、`prefix`、`suffix`（如「倍」「%」，小一号）、`from`（默认 0）、`countDur`、`label`（说明一行，空格分词）、`alias` | `at`、`labelAt` |
| `list` | `items`（2–4 条，每条 `{"text":"…","say":"口播原话"}`，`say` 省略时按 text 找） | `title`（空格分词）、`alias` | 每条的 `at`、`titleAt` |
| `compare` | `before`（空格分词）、`after`（强调的一句）、`strikeSay`（说到转折的几个字） | `afterSay`（默认按 after 找）、`labels`（默认 `["以前","现在"]`）、`alias` | `beforeAt`、`strikeAt`、`afterAt` |
| `reply` | `user`、`text`、`say` | `likes`、`avatar`、`mask`、`hl` + `hlSay`、`pos`、`exit` + `outSay`、`typing`、`typeDur` | `at`、`hlAt`、`outAt` |
| `evidence` | `image`、`ratio`、`source`、`say`、`steps`（1–3 步） | `logo`、`url`、`date`、`caption`（空格分词）、`outSay`、`alias` | `at`、`captionAt`、每步的 `zoomAt` / `markAt`、`outAt` |

`say` 的写法：照转写原文抄 3–6 个字（错字也照抄）；同一段里说了两次写 `"去AI味#2"`。找不到报 ⚠，只找到相近的会告诉你口播里实际是哪几个字。改了人物片段后先重跑 `timeline_words.py`，再重跑 `bigtext_cues.py`。

## 示例

```json
{"scene":"lower","lines":["现在 全部都用","AI 来去剪辑"],"key":"AI"}
{"scene":"number","value":"10","suffix":"块","say":"十块","label":"单条 剪辑成本 不超过"}
{"scene":"list","title":"AI 剪辑 能做 哪些事情","items":[{"text":"配字幕","say":"配字幕"},{"text":"配音效","say":"配音效"},{"text":"配音乐","say":"配音乐"}]}
{"scene":"compare","before":"一天 只能出 三条","strikeSay":"现在全部","after":"半小时一条","afterSay":"半个小时"}
{"scene":"reply","user":"小鱼儿爱剪辑","mask":true,"text":"国产模型现在能剪出这种效果吗？","likes":"2.1w","hl":"国产模型","say":"有人问","hlSay":"国产模型","exit":"dock","outSay":"能做"}
{"scene":"evidence","image":"<图片 assetId>","ratio":1.6,"source":"OpenAI 官网","url":"https://openai.com/index/…","date":"2026-11-20","caption":"官方原话 是这么写的","say":"你看官方","steps":[{"focus":{"x":0.06,"y":0.17,"w":0.66,"h":0.1},"mark":"circle","markSay":"免费开放","note":"免费开放"}]}
```

## 通用模块：reply 评论区回复、evidence 截图证据

两个场景的本体在 `modules.jsx`，`scenes.jsx` 把大字风的强调色和字体传进去。评论卡和来源栏模仿平台 UI，用系统无衬线（Noto Sans SC），不用优设标题黑；只有高亮、圈、note、caption 用大字风的黄色和字体。

**reply**（叠在人物上，A 类，和 `lower` 一样不算整屏）：
- `pos`：`top`（默认，卡片顶 y 260）· `mid`（中心 y 800）· `chest`（卡片底 y 1180，在字幕区之上）。抽帧看一眼，卡片挡住眼睛就换 `chest`。
- `exit`：`fade`（默认，在 `outSay` 处淡出；没写就段尾前淡出）· `dock`（在 `outSay` 处缩到左上角小卡，留到段尾，适合「先念评论，再边看边答」）· `stay`（段尾硬切）。
- `typing:true` 评论正文逐字打出；`hl` 必须是 `text` 里原样的一段，`hlSay` 时划出黄色荧光底。
- 正文最多 3 行、字号 54 → 40 自动缩；还放不下 ⚠，删字只留关键的一句。
- **评论必须是真实评论或口播里真说到的，不许编造网友评论；昵称涉及隐私时加 `"mask":true`**（「小鱼儿」→「小***儿」）。

**evidence**（整屏，B 类，算进「整屏连续不超过约 12 秒」）：
- 先 `push_asset` 用户给的截图（`type:"image"`）拿到 assetId 填 `image`；`ratio` = 截图宽 ÷ 高（`sips -g pixelWidth -g pixelHeight 图` 查）。
- `steps` 每步：`focus` 推近区域（图内 0–1 比例，推到占画面宽约 80%）；`box` 标记画在哪（默认等于 focus，推近一段、只圈几个字时单写）；`mark`：`circle` 手绘圈（默认）· `box` 圆角框 · `hl` 荧光笔 · `underline` 下划线 · `none`；`zoomSay` / `markSay` 只写一个也行（推近自动排在标记前 0.8 s）；`note` 标记旁一句短字（10 字内）。步与步之间从一处平移到下一处。
- 推近后来源栏出画面，左上角固定一个「来源：{source} · {date}」胶囊，一直显示到段尾；写了 `outSay` 会拉回全卡，胶囊收起、卡片来源栏重新出现。
- focus 坐标量法：用 Read 看截图，按像素算比例（x = 左边像素 ÷ 图宽）。框住要看的那一两行，不要框整张图（推不近）。
- **截图只用用户提供的真实截图；来源名、日期照截图上的真实信息写，不许编造；没有来源信息就问用户，不要瞎填。**

## 放不下 / 位置不对时

| ⚠ 内容 | 怎么改 |
|---|---|
| 字放不下（字号要缩到 …） | 删字，或拆成两段；不删否定词和数字 |
| 底部大字高过 1080，会压到下巴 | 改成 1 行，或缩短关键词那行 |
| 关键词太晚出现，来不及停住 | 把这段在时间线上往后延长 |
| 优设标题黑没有这个字 | 换常用字或换说法 |
| 相邻两段同一个场景 | 换成上表里另一个合适的场景，或中间插一段人物 |
| 评论正文放不下 / 评论卡越出安全区 | 删字只留评论里最关键的一句，或换 `pos` |
| focus / box 越界、缺 ratio、缺 source | 重新按截图像素量比例；ratio 用 `sips` 查；来源问用户 |
| 推不近（focus 已经很大）/ 推到 4 倍上限 | focus 只框要看的那一两行；推到上限说明截图太小，确认清晰度 |

没有合适场景的（极少）才手写：`import` lib.jsx 的 `Word`、`Key`、`Backdrop`、`Scrim`、`useT`，时间用秒（`useT()` 的 `t`），只 export 一个组件；跑脚本时标 `:B`（整屏）或 `:A`（叠在人物上），音效写进 `--extra`。

改 `scenes.jsx` 的 `LAYOUT` 或 `lib.jsx` 的字宽表时，`bigtext_cues.py` 会自动读同一份，不用另改。
