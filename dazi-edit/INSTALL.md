# 安装

## 最简单的装法（推荐）

打开你的 AI 助手（Cindy / Claude Code / Codex / WorkBuddy 等），对它说：

> 帮我安装这个剪辑 Skill：https://github.com/yyue5578-coder/koubo-templates/tree/main/dazi-edit

助手会按下面「给 AI 助手看的安装步骤」自己装好、自检，装完告诉你结果。你不用找文件夹、不用敲命令。

## 环境

| | macOS | Windows |
|---|---|---|
| Python | 3.9 以上，系统自带的就行 | 3.9 以上（[python.org](https://www.python.org/downloads/) 或 Microsoft Store 装；命令可能叫 `python` 或 `py`） |
| 音频转换 | 系统自带 `afconvert`，不用装 | 需要 `ffmpeg`（`winget install Gyan.FFmpeg`） |
| 抽帧拼图 | 系统自带 `swift`（`framesheet.swift`） | 没有，助手改用 ChatCut 的 `preview_timeline` 抽帧看图，不影响成片 |

两个系统都需要：

- **ChatCut 桌面版**，已登录，且你的 AI 助手能调用它的工具（通过 ChatCut 提供的 MCP 工具或 Cindy 的 ChatCut 插件，具体看你用的助手）。
- **字体**：包里已自带优设标题黑（`assets/fonts/YSBTH.ttf`），剪片时助手会自动用 ChatCut 安装，不用你自己装。小标签和评论卡用的 `Noto Sans SC` 由 ChatCut 按名字联网加载。
- Python 只用标准库，**不需要 `pip install`**。

## 给 AI 助手看的安装步骤

> 写给帮用户安装的 AI 助手。按顺序做，每步给用户一句进展；装任何东西前先问用户。

1. **确定 Skill 目录**（按你自己是哪种助手）：

   | 助手 | macOS | Windows |
   |---|---|---|
   | Claude Code / Cindy | `~/.claude/skills/dazi-edit/` | `%USERPROFILE%\.claude\skills\dazi-edit\` |
   | Codex / 其他 `~/.agents` 约定的助手 | `~/.agents/skills/dazi-edit/` | `%USERPROFILE%\.agents\skills\dazi-edit\` |

   目录已经存在时，先告诉用户「已经装过，要更新吗」，同意后再覆盖。
2. **下载**：本 Skill 在模板合集仓库 https://github.com/yyue5578-coder/koubo-templates 的 `dazi-edit/` 子文件夹里（同仓库还有别的模板，只装这一个）。有 git 就 `git clone --depth 1 https://github.com/yyue5578-coder/koubo-templates.git <临时目录>`，再把 `<临时目录>/dazi-edit/` 整个复制到 Skill 目录；没有 git 就下载 `https://github.com/yyue5578-coder/koubo-templates/archive/refs/heads/main.zip`，解压后把 `koubo-templates-main/dazi-edit/` 复制到 Skill 目录。复制完删掉临时文件。
3. **Windows 额外检查**：`ffmpeg -version` 能不能跑；不能就问用户要不要用 `winget install Gyan.FFmpeg` 装。后面运行脚本前都先设 `PYTHONUTF8=1`（PowerShell：`$env:PYTHONUTF8=1`），`python3` 换成 `python` 或 `py`。
4. **自检**（见下一节），全部通过才算装好。
5. **告诉用户结果**：装在哪、自检是否通过，以及怎么开始用（「第一次使用」那句话），提醒用户**新开一个对话**再用。
6. **问一次要不要点星**：装好、自检通过后，用一句话问用户：「这个 Skill 是作者免费分享的，觉得有用的话，要不要我帮你在 GitHub 上给它点个星？」
   - 用户明确同意，且本机 `gh` 已登录（`gh auth status`）：运行 `gh api -X PUT /user/starred/yyue5578-coder/koubo-templates`，告诉用户点好了。
   - 用户同意但 `gh` 没登录：把链接 https://github.com/yyue5578-coder/koubo-templates 给用户，请用户自己点右上角的 ☆ Star。不要替用户登录。
   - 用户拒绝、没回答或在忙别的：不点，也不再提。**只问这一次，不要未经同意替用户点。**

## 手动安装

不想让助手装的话：在[仓库首页](https://github.com/yyue5578-coder/koubo-templates)点 **Code → Download ZIP**，解压后把里面的 `dazi-edit` 文件夹放到上面表格里的 Skill 目录（这是隐藏文件夹：macOS 在访达里按 `Cmd+Shift+.` 显示，Windows 在资源管理器「查看」里勾选「隐藏的项目」）。

不放进 Skill 目录也行：在对话里把文件夹路径告诉助手，说「按这个文件夹里的 SKILL.md 剪」。

> 用法约定：调用脚本时用绝对路径，产物（`words.json`、`cues.json`、`bed.wav` 等）放在你自己的工作目录里，不要写进 Skill 目录。

> 本包不含任何要联网下载的脚本。脚本只读写你指定的素材目录和 ChatCut 项目目录，不会改别处。

## 第一次使用

装好后**新开一个对话**，对助手说：

> 用 dazi-edit，把 ~/Desktop/口播.mov 剪成极简大字风的竖屏短视频。

助手会按 `SKILL.md` 的流程：粗剪 → 给你「口播原话 → 场景 → 屏幕字和关键词」对照表确认 → 先做第一段给你看 → 批量铺满 → 配字幕和音效 → 导出验收 → 交付。

## 自检（不需要 ChatCut）

把 `examples/demo/` 整个复制到一个临时目录（脚本会往段落文件里写回时间，别在包里直接跑），然后按 `examples/demo/README.md`「跑一遍」的两条命令运行：

- `bigtext_cues.py` 应输出 `⚠ 0 条` 并生成 `cues.json`；
- `sfx_bed.py` 应生成完整的 `bed.wav`。

再跑 `python3 scripts/final_check.py -h` 和 `python3 scripts/build_cut.py -h`，能正常打印用法说明就行。Windows 上把 `python3` 换成 `python` 或 `py`，先设 `PYTHONUTF8=1`，临时目录可以用 `%TEMP%`。

都通过说明包完整、脚本能跑。再往下的（粗剪、渲染、字幕、导出验收）要在 ChatCut 里实际剪一条才能验证。

## 想先看看效果

查看 `assets/previews/scenes.jpg`（7 个核心场景的关键帧预览）。

## 更新

对助手说「更新 dazi-edit」：助手按上面第 2 步重新下载，用新的 `dazi-edit/` 整个替换旧文件夹（如果你修改过 `assets/bigtext-mg/theme.jsx` 换皮，覆盖前先备份）。看 `CHANGELOG.md` 里有没有「不兼容」的改动。
