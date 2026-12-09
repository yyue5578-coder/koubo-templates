# 离线自检示例（7 个核心场景）

这 7 个段落文件和 `tl_words.json` 覆盖了极简大字风的全部 7 个场景（`full`、`lower`、`number`、`list`、`reply`、`compare`、`evidence`），用于安装后的离线自检，不需要打开 ChatCut 就能运行。

文案和逐词时间均为虚构示例，仅用来验证定时、排版检查与合成音效脚本。

## 跑一遍

先把整个 `examples/demo/` 复制到一个临时目录（`bigtext_cues.py` 会把算出的时间写回 `.jsx` 文件，不要直接在 Skill 包目录里运行）：

```bash
cp -R examples/demo /tmp/dazi_selftest
python3 scripts/bigtext_cues.py \
  /tmp/dazi_selftest/s01_full.jsx@0+120 \
  /tmp/dazi_selftest/s02_lower.jsx@120+105 \
  /tmp/dazi_selftest/s03_number.jsx@225+120 \
  /tmp/dazi_selftest/s04_list.jsx@345+135 \
  /tmp/dazi_selftest/s05_reply.jsx@480+120 \
  /tmp/dazi_selftest/s06_compare.jsx@600+120 \
  /tmp/dazi_selftest/s07_evidence.jsx@720+150 \
  --words /tmp/dazi_selftest/tl_words.json \
  --voice-median -28 --seed demo \
  -o /tmp/dazi_selftest/cues.json

python3 scripts/sfx_bed.py /tmp/dazi_selftest/cues.json /tmp/dazi_selftest/bed.wav
```

预期输出：
- `bigtext_cues.py` 输出 `⚠ 0 条`，并生成 `cues.json`；
- `sfx_bed.py` 生成 29 秒的 `bed.wav`。

Windows PowerShell 中先运行 `$env:PYTHONUTF8=1`，把 `python3` 换成 `python` 或 `py`，临时目录可用 `$env:TEMP\dazi_selftest`。
