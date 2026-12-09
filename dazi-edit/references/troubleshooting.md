# 常见报错与排查

| 现象 / 报错 | 原因与处理 |
|---|---|
| `bigtext_cues.py` 报「没找到词 …」 | 转写同音错字或口播说法和屏幕字不同（例如屏幕写 `6000`、口播转写成「六千」）。在 SPEC 里加 `"alias":{"6000":"六千"}`，或把 `say` 改成转写里实际出现的字。 |
| `bigtext_cues.py` 报「字放不下（字号要缩到 …）」 | 这一行字太多。删掉虚词、分成两行，或拆成前后两段；否定词和数字不要删。 |
| `bigtext_cues.py` 报「底部大字高过 1080，会压到下巴」 | 底部大字行高叠加超出安全区。改成 1 行，或缩短关键词所在行。 |
| `bigtext_cues.py` 报「优设标题黑没有这个字」 | 优设标题黑缺少该生僻字或符号。换常用同义词或改个说法，避免回退成系统字体破坏风格。 |
| `bigtext_cues.py` 报「相邻两段都是同一个场景」 | 连续两段用了同一个 `scene`。按 `references/scenes.md` 换成另一个合适场景，或中间切回人物画面。 |
| 关键词太晚出现，来不及放大停住 | 关键词快到段尾才说到。把该段在时间线上往后延长（同步调 `push_asset` 的 `duration` 和时间线 `durationFrames`）。 |
| 导出后字体变了、不是优设标题黑 | 项目没安装字体：先调用 `push_asset`（`filePath` 指向本 Skill 的 `assets/fonts/YSBTH.ttf`，`type:"font"`），再重新导出。 |
| 改了 `.jsx` 画面没更新 | ChatCut 与源文件实时关联，不用重新 `push_asset`。检查改的是不是项目 `workspace/mg/` 里的那份（而不是 Skill 目录里的 `assets/bigtext-mg/`）。 |
| 画面上有大字时，底部还能看到字幕叠字 | 大字段落的时间范围内漏隐藏了字幕。对整屏大字、底部大字、截图证据卡，以及评论卡念评论原文时段，给字幕卡设 `opacity: 0`。 |
| `final_check.py` 报音效太响或偏离目标 | 检查 `--voice-median` 是否是用「不含音效的粗剪导出音频」测的；如果个别音色压人声，在 `cues.json` 里加 `"offsets":{"tiny":-1}` 单独调低该类，重新跑 `sfx_bed.py`。 |
| ChatCut 云端转写报代理/网络错误（`transcription-failed`） | 先检查本机网络或代理后重试 `trigger_transcript`。仍不行时参考 `references/workflow.md` 的本机转写降级说明。 |
| `timeline_words.py` 或 `final_check.py` 找不到时间线 | `projectPath` 必须传 `read_project` 返回的 `projectHome.projectPath`；多条时间线时加 `--timeline <id>`。 |
| Windows 上中文乱码、`UnicodeEncodeError` | 运行脚本前先设 `PYTHONUTF8=1`（PowerShell：`$env:PYTHONUTF8=1`；cmd：`set PYTHONUTF8=1`）。 |
| Windows 上 `envelope.py` / `measure_mix.py` / `final_check.py` 报「需要 afconvert 或 ffmpeg」 | 安装 ffmpeg（先问用户）：`winget install Gyan.FFmpeg`，装完重开终端。 |
| Windows 上 `python3` 找不到 | 改用 `python` 或 `py`。 |
| 想换成白板风、干货风或综艺花字风 | 本 Skill 只做极简大字风（仅支持在 `theme.jsx` 内换强调色和字体），其他风格请安装同仓库的对应模板。 |
