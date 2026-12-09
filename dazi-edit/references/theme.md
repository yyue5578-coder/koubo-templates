# 换皮：只改 theme.jsx

风格已定稿，默认不用改。用户想换颜色、换字体时，只改 `theme.jsx` 里的 `THEME`，场景和脚本都跟着变。

- 只这一条视频换：改项目 `workspace/mg/theme.jsx`。
- 以后都这样：改 Skill 目录 `assets/bigtext-mg/theme.jsx`（用户明确说了才改）。
- 临时调某一段：ChatCut 里选中这段动效，在属性面板改「强调色 / 强调色厚度 / 底色 / 文字色 / 字体」（就是 `push_asset` 的 `properties`，会覆盖 theme.jsx）。

## 可改的项

| 项 | 默认 | 说明 |
|---|---|---|
| `bg` | `#0E0E10` | 整屏大字的底色，保持很深 |
| `text` | `#F5F5F2` | 普通字 |
| `accent` | `#FFD60A` | 唯一强调色：关键词、数字、下划线、底色微光 |
| `accentShade` | `#7A4A00` | 强调色的立体厚度，用强调色压暗到约 30% 亮度 |
| `font` | `YouSheBiaoTiHei` | 大字字体 |
| `labelFont` | `Noto Sans SC` | 「以前/现在」小标签 |
| `whiteShadow` | 两层投影 | 白字投影 |
| `bgGlow` `vignette` `grain` | 0.13 / 0.7 / 0.06 | 中心微光、暗角、颗粒的强度 |
| `wordIn` `keyIn` `keyFrom` | 0.18 / 0.38 / 0.55 | 普通词淡入秒数、关键词放大秒数、起始倍数 |
| `dimFull` `dimLower` | 0.26 / 0.62 | 关键词出现后其余字淡到多少（整屏 / 叠在人物上） |
| `countDur` | 0.9 | 数字滚动秒数 |

## 换色建议

全片只能有一个强调色。换成别的颜色时三处一起改：`accent`、`accentShade`（同色系的深色）、需要的话 `bg`（偏冷或偏暖的近黑）。

| 名字 | accent | accentShade |
|---|---|---|
| 定稿黄 | `#FFD60A` | `#7A4A00` |
| 荧光绿 | `#B6FF3B` | `#3C6B00` |
| 电光蓝 | `#4DB8FF` | `#0B3F73` |
| 热橙 | `#FF7A1A` | `#7A2A00` |

## 换字体

1. 新字体要是免费商用的粗黑体，`push_asset` `type:"font"` 装上，`theme.jsx` 的 `font` 写字体族名（`push_asset` 返回的 `families`）。
2. **字宽表要重测**：`lib.jsx` 的 `ASCII_W` 是优设标题黑 ASCII 字符的实测宽度（单位 em），汉字按 0.92。换字体后用 Pillow 读新字体 `getlength` 重测这一行（`bigtext_cues.py` 会自动读 lib.jsx），并把 `scripts/bigtext_cues.py` 的 `FONT` 指向新字体文件（缺字检查用）。
3. 抽帧确认没有出界。

渐变一律用 SVG（`radialGradient` / `linearGradient`），CSS `linear-gradient` 在 ChatCut 里不生效。
