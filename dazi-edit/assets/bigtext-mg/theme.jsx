// 极简大字风 · 风格参数。换皮只改这一个文件（颜色、字体、阴影、动作时长）。
// 改了字体后要同步改 scripts/bigtext_cues.py 的字宽表，见 references/theme.md。
export const THEME = {
  // 颜色：全片只有一个强调色
  bg: "#0E0E10",          // 整屏大字的底色
  text: "#F5F5F2",        // 普通字
  accent: "#FFD60A",      // 强调色（关键词、数字、下划线）
  accentShade: "#7A4A00", // 强调色的立体厚度（往右下叠的深色）

  // 字体：大字只用优设标题黑（只有一个字重 400）；小标签可用 Noto Sans SC
  font: "YouSheBiaoTiHei",
  labelFont: "Noto Sans SC",

  // 质感
  whiteShadow: "0 5px 0 rgba(0,0,0,0.38), 0 12px 28px rgba(0,0,0,0.55)", // 白字投影
  glowAlpha: "55",        // 关键词淡光晕（强调色 + 这个十六进制透明度）
  bgGlow: 0.13,           // 底色中心的强调色微光
  vignette: 0.7,          // 四角暗角
  grain: 0.06,            // 细颗粒

  // 动作（秒）：干脆、不回弹
  wordIn: 0.18,           // 普通词上浮淡入
  wordRise: 28,           // 普通词上浮距离（像素）
  keyIn: 0.38,            // 关键词从小放大到位
  keyFrom: 0.55,          // 关键词起始倍数
  lineDelay: 0.22,        // 关键词下划线比关键词晚多少开始划
  lineIn: 0.28,           // 下划线划出时长
  dimDelay: 0.24,         // 关键词出现后多久开始让其余字变淡
  dimIn: 0.25,            // 变淡过程
  dimFull: 0.26,          // 整屏时其余字淡到多少
  dimLower: 0.62,         // 叠在人物上时其余字淡到多少
  scrimIn: 0.25,          // 底部压暗渐变淡入
  countDur: 0.9,          // 数字滚动时长
  strikeIn: 0.3,          // 对比场景划掉线划过去的时长
};
