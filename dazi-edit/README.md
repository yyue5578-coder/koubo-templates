# dazi-edit · 口播剪辑「极简大字风」

把口播 / 出镜讲话视频，在 [ChatCut](https://chatcut.io) 里交给 AI 助手剪成**节奏干脆、重点一眼看清**的「极简大字风」竖屏短视频（9:16）：人物全屏为主，钩子、观点、金句硬切进深色底整屏大字（优设标题黑 + 亮黄立体关键词放大停住，其余字变淡），平时重点句在人物下方出底部大字，配合成短音效和自动字幕。适合观点输出、干货分享、故事复盘、知识口播。

> **用之前先确认这三样都有：**
> 1. **ChatCut 桌面版**（已登录）：大字动效靠 ChatCut 渲染，剪映、Premiere 等别的软件用不了。
> 2. **一个能读 Skill、能调用 ChatCut 的 AI 助手**（Cindy / Claude Code / Codex / WorkBuddy 等）。
> 3. **macOS 或 Windows 电脑**（Windows 要多装一个免费的 ffmpeg，助手会问你）。

**安装：** 对你的 AI 助手说——

> 帮我安装这个剪辑 Skill：https://github.com/yyue5578-coder/koubo-templates/tree/main/dazi-edit

觉得好用的话，欢迎到[仓库首页](https://github.com/yyue5578-coder/koubo-templates)点右上角的 ☆ Star，让更多人看到。

![7 个核心场景预览](assets/previews/scenes.jpg)

## 你会得到什么

- **7 个核心场景**：
  - 5 个大字场景：整屏大字 `full`（钩子/观点/金句）、人物底部大字 `lower`（叠在人物下方）、数字滚动 `number`、逐条清单 `list`、以前/现在对比 `compare`。
  - 2 个通用模块场景：评论区回复 `reply`（仿平台白卡弹出，可高亮关键词、可缩到左上角停靠）、截图证据卡 `evidence`（带来源栏与截图推近、手绘圈选或荧光笔标注、左上角固定来源胶囊）。
- **定稿高质感视觉（也支持换色）**：深色微光底（`#0E0E10`）、优设标题黑（随包附带，免费商用）、白字投影、唯一强调色亮黄（`#FFD60A`）加立体厚度阴影与斜下划线，动作干脆不回弹。想换荧光绿、电光蓝、热橙或其他颜色，改 `theme.jsx` 一处即可。
- **按口播自动定时 + 排版防错**：每段只填纯 JSON `SPEC`，`bigtext_cues.py` 按口播逐词自动算时间写回，同时按优设标题黑实测字宽表检查字放不放得下、缺不缺字、底部大字有没有压到下巴、相邻两段有没有重复场景。
- **纯代码合成短音效**：`sfx_bed.py` 仅用 Python 标准库合成 8 类短音效（普通词点按、关键词落定、整屏切换嗖声、划掉声、评论卡叮声、荧光笔、打字声等），响度自动对齐人声，不联网、不花积分、不依赖外部录音。
- **字幕智能避让 + 导出自动验收**：画面上已有大字的时间段自动隐藏字幕，避免叠字；导出后 `final_check.py` 逐项核对时长、爆音、人声响度、音效响度、轨道层级与字幕安全区，有 ❌ 不交付。

## 怎么用

1. 装：对助手说「帮我安装这个剪辑 Skill：https://github.com/yyue5578-coder/koubo-templates/tree/main/dazi-edit」。想自己装看 [INSTALL.md](INSTALL.md)（不需要安装 Python 依赖）。
2. 装完**新开一个对话**，对助手说：
   > 用 dazi-edit，把 ~/Desktop/口播.mov 剪成极简大字风的竖屏短视频。
3. 助手会先粗剪，再给你一张「口播原话 → 用哪个场景 → 屏幕上出哪几个字、哪个是关键词」的对照表确认；先做第一段给你看，确认后再批量铺满、配字幕和音效，验收后交付。
4. 交付后听一遍音效；如果某类音效觉得偏大或偏小，让助手改一下 `cues.json` 里那一类的 `offsets` 重生成即可。

## 素材要求

- 竖屏 9:16、1080×1920、30fps 最好（不是这个比例时助手会先和你确认怎么裁）。
- 单人出镜、人声清楚、不带背景音乐；人物脸在画面中上部（下巴以下留给底部大字和字幕，y 1440 以下是平台标题区，不会放字）。
- 屏幕上的字全部取自你实际说出来的话，不编造；需要评论卡或截图证据卡时，请提供真实评论内容或真实截图。

## 已知限制（请先看）

- **只在 ChatCut 里能用。** 大字动效是 Remotion 代码，靠 ChatCut 渲染；在剪映、Premiere 等别的软件里不能直接用。
- **系统：macOS 和 Windows 都能用。** 主要在 macOS 上开发和测试；粗剪、包络、音频测量、验收脚本与同仓库另几套模板共用，已在 Windows 上验证过。Windows 上需要安装免费的 ffmpeg，运行脚本前设 `PYTHONUTF8=1`（助手会处理）；抽帧拼图脚本 `framesheet.swift` 仅 macOS 可用，Windows 上助手改用 ChatCut 的 `preview_timeline` 抽帧看图。
- **字库检查**：优设标题黑是标题体，极少数生僻字或冷门符号没有字形；`bigtext_cues.py` 会直接读取 TTF `cmap` 检查缺字并报警，助手会换常用字或换说法。
- **音效是按规则代码合成的**，AI 自己听不到。交付后请你听一遍主观听感。
- **单段字数有限**：大字讲究一眼看清，整屏一般 2–4 行、底部大字 1–2 行，字多了脚本会报放不下，助手会拆段或精简。

## 目录

```
dazi-edit/
├── SKILL.md              给 AI 助手看的剪辑流程（入口）
├── INSTALL.md            安装和离线自检
├── README.md             本文件
├── CHANGELOG.md  VERSION 更新记录和版本号
├── LICENSE  THIRD_PARTY.md   许可；字体和第三方说明
├── agents/openai.yaml    Agent 展示元信息
├── assets/
│   ├── bigtext-mg/       组件库：theme.jsx（换色/换字）、lib.jsx（底座与字宽表）、scenes.jsx（7 个场景）、modules.jsx（评论/截图模块）、example_*.jsx
│   ├── fonts/            YSBTH.ttf（优设标题黑，免费商用）
│   └── previews/         预览图（无真人）
├── scripts/              粗剪、定时校验、合成音效、人物镜头、验收单脚本（只用 Python 标准库）
├── references/           workflow（流程细节）、scenes（场景字段和规则）、theme（换皮）、sfx-and-captions（音效与字幕）、chatcut-notes、troubleshooting
└── examples/demo/        离线自检示例（含 7 个场景 SPEC 与模拟逐词时间，不需要 ChatCut 就能跑）
```

## 许可

- 本文件夹的代码、模板和文档：[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans)（署名—非商业性使用），详见 [LICENSE](LICENSE)。
  - **可以**免费使用、修改、分享，分享时注明作者「吃token的皮卡秋」。
  - **用它剪出来的视频随便商用**：接广告、带货、拿平台收益、给客户剪片都行，视频里不用标注本模板。
  - **不可以**拿模板本身赚钱：转卖、放进付费课程或付费社群、包装成收费服务或收费插件。
- 动效基于 [Remotion](https://www.remotion.dev/)。Remotion 对个人和小团队免费，**达到一定规模的公司需要购买商业许可**，详见 [Remotion 许可说明](https://www.remotion.dev/docs/license)。
- 字体 `assets/fonts/YSBTH.ttf`（优设标题黑）为优设网 × 字由出品的永久免费商用字体；小标签用的 Noto Sans SC 为 SIL OFL 1.1 开源字体，见 [THIRD_PARTY.md](THIRD_PARTY.md)。
- 音效全部由 `scripts/sfx_bed.py` 纯代码合成，不含第三方录音素材。

## 反馈

遇到问题先看 [references/troubleshooting.md](references/troubleshooting.md)。有问题或建议请提 [Issue](https://github.com/yyue5578-coder/koubo-templates/issues)，写清楚系统、AI 助手和具体报错。作者：吃token的皮卡秋。
