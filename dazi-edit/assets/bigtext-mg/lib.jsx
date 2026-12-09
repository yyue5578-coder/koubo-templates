// 极简大字风 · 公共件：时间、文字测量、普通词 Word、关键词 Key、深色底 Backdrop、底部压暗 Scrim、立体厚度 extrude。
// 场景排版在 scenes.jsx；scripts/bigtext_cues.py 用同样的字宽表和版面数字检查放不放得下，改这里要同步改脚本。
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { THEME } from "./theme.jsx";
export { THEME };

export const W = 1080;
export const H = 1920;
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" };
export const outExpo = Easing.bezier(0.16, 1, 0.3, 1);

// 时间一律用秒：t = frame / fps
export function useT() {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  return { t: frame / fps, dur: durationInFrames / fps, fps };
}

// 0→1 的进度（秒）
export function ramp(t, a, b, easing = outExpo) {
  if (b <= a) return t >= a ? 1 : 0;
  return interpolate(t, [a, b], [0, 1], { ...clamp, easing });
}

// 风格参数：theme.jsx 打底，ChatCut 里可编辑的属性（item.props）覆盖
export function themeFrom(item) {
  const p = (item && item.props) || {};
  const th = { ...THEME };
  if (p.accentColor) th.accent = p.accentColor;
  if (p.accentShade) th.accentShade = p.accentShade;
  if (p.bgColor) th.bg = p.bgColor;
  if (p.textColor) th.text = p.textColor;
  if (p.fontFamily) th.font = p.fontFamily;
  return th;
}
export const fontOf = (th) => ({ fontFamily: `"${th.font}", "Noto Sans SC", sans-serif`, fontWeight: 400 });

// ---------- 文字测量（优设标题黑实测字宽，单位 em） ----------
// ASCII 33–126 的字宽由 Pillow 读 YSBTH.ttf 测得；汉字 0.92；空格（SPEC 里写成 _）0.6；其他全角符号按 1.0。
const ASCII_W = "0.322,0.386,0.692,0.679,0.74,0.625,0.213,0.299,0.299,0.502,0.597,0.283,0.445,0.248,0.388,0.739,0.386,0.731,0.705,0.69,0.739,0.731,0.628,0.74,0.735,0.28,0.318,0.558,0.537,0.557,0.44,0.755,0.748,0.772,0.759,0.772,0.68,0.699,0.764,0.772,0.369,0.536,0.752,0.641,0.887,0.772,0.756,0.747,0.72,0.752,0.733,0.714,0.772,0.742,0.896,0.751,0.722,0.751,0.403,0.434,0.403,0.6,0.546,0.627,0.603,0.637,0.637,0.65,0.627,0.403,0.666,0.637,0.349,0.374,0.606,0.349,0.79,0.637,0.618,0.669,0.627,0.563,0.598,0.454,0.637,0.597,0.664,0.587,0.607,0.549,0.362,0.339,0.362,0.621".split(",").map(Number);
const HAN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
export function charW(ch) {
  if (ch === "_" || ch === " " || ch === "\u00A0") return 0.6;
  const c = ch.codePointAt(0);
  if (c >= 33 && c <= 126) return ASCII_W[c - 33];
  if (HAN.test(ch)) return 0.92;
  return 1.0;
}
export const textW = (s, size = 1) => [...String(s)].reduce((a, ch) => a + charW(ch), 0) * size;

// 一行字拆成逐个出现的词：SPEC 里用空格分开；_ 显示成空格（英文词之间要空格时用）
export const tokens = (line) => String(line || "").trim().split(/\s+/).filter(Boolean);
export const shown = (tok) => String(tok).replace(/_/g, "\u00A0");

// 取第 i 个时间；没写（还没跑 bigtext_cues.py）时按顺序每 0.3 秒一个，保证能预览
export function timeAt(arr, i, base = 0.1) {
  const v = Array.isArray(arr) ? arr[i] : null;
  return typeof v === "number" ? v : base + 0.3 * i;
}

// ---------- 质感 ----------
// 立体厚度：往右下逐像素叠深色，最后一层带柔和投影
export function extrude(shade, depth) {
  const layers = [];
  for (let i = 1; i <= depth; i++) layers.push(`${i}px ${i}px 0 ${shade}`);
  layers.push(`${depth + 4}px ${depth + 10}px 22px rgba(0,0,0,0.55)`);
  return layers.join(", ");
}
export const depthOf = (size) => Math.max(3, Math.round(size * 0.056));
export const underlineOf = (size) => Math.max(6, Math.round(size * 0.08));

// 普通词：短促上浮淡入，不回弹。dim 是变淡后的不透明度（1 = 不变淡）
export function Word({ th, t, at, dim = 1, children, style }) {
  const p = ramp(t, at, at + th.wordIn);
  return (
    <span style={{ display: "inline-block", opacity: p * dim, transform: `translateY(${(1 - p) * th.wordRise}px)`, textShadow: th.whiteShadow, ...style }}>
      {children}
    </span>
  );
}

// 关键词：从 0.55 倍放大到位后停住，立体厚度和淡光晕跟着长出来，下方斜下划线从左划出（带厚度）
export function Key({ th, t, at, size, children, line = true, origin = "0% 80%", style }) {
  const p = ramp(t, at, at + th.keyIn);
  const lp = ramp(t, at + th.lineDelay, at + th.lineDelay + th.lineIn);
  const depth = depthOf(size);
  const lineH = underlineOf(size);
  const d = Math.max(1, Math.round(depth * p));
  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        fontSize: size,
        lineHeight: 1,
        color: th.accent,
        opacity: ramp(t, at, at + 0.06, Easing.linear),
        transform: `scale(${th.keyFrom + (1 - th.keyFrom) * p})`,
        transformOrigin: origin,
        textShadow: `${extrude(th.accentShade, d)}, 0 0 60px ${th.accent}${th.glowAlpha}`,
        ...style,
      }}
    >
      {children}
      {line ? (
        <span
          style={{
            position: "absolute",
            left: 6,
            bottom: -lineH * 1.5,
            height: lineH,
            width: `${lp * 100}%`,
            background: th.accent,
            transform: "skewX(-16deg)",
            transformOrigin: "0 0",
            boxShadow: `${Math.round(depth * 0.6)}px ${Math.round(depth * 0.6)}px 0 ${th.accentShade}`,
          }}
        />
      ) : null}
    </span>
  );
}

// 深色底：中心一点强调色微光 + 四角暗角 + 细颗粒（渐变一律用 SVG，CSS 渐变在 ChatCut 里不生效）
export function Backdrop({ th }) {
  return (
    <AbsoluteFill style={{ background: th.bg }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <radialGradient id="dzGlow" cx="0.45" cy="0.5" r="0.55">
            <stop offset="0" stopColor={th.accent} stopOpacity={th.bgGlow} />
            <stop offset="0.55" stopColor={th.accent} stopOpacity={th.bgGlow * 0.23} />
            <stop offset="1" stopColor={th.accent} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="dzVignette" cx="0.5" cy="0.5" r="0.75">
            <stop offset="0.55" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity={th.vignette} />
          </radialGradient>
          <filter id="dzGrain" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
        <rect width={W} height={H} fill="url(#dzGlow)" />
        <rect width={W} height={H} filter="url(#dzGrain)" opacity={th.grain} />
        <rect width={W} height={H} fill="url(#dzVignette)" />
      </svg>
    </AbsoluteFill>
  );
}

// 人物全屏时底部压暗（不是卡片），从 y=920 往下渐深，保证底部大字看得清
export function Scrim({ th, t }) {
  const o = ramp(t, 0, th.scrimIn, Easing.linear);
  return (
    <svg width={W} height={1000} viewBox={`0 0 ${W} 1000`} style={{ position: "absolute", left: 0, top: 920, opacity: o }}>
      <defs>
        <linearGradient id="dzScrim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="0.32" stopColor="#000" stopOpacity="0.62" />
          <stop offset="1" stopColor="#000" stopOpacity="0.86" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width={W} height="1000" fill="url(#dzScrim)" />
    </svg>
  );
}

// 关键词夹在一行中间时左右留的空（立体厚度往右下伸，不留空会压到下一个字）
export const keyPad = (i, n, ks) => ({ l: i > 0 ? Math.round(ks * 0.12) : 0, r: i < n - 1 ? Math.round(ks * 0.2) : 0 });

// 一行逐词出现的字。key 是这行里要放大的那个词（可省），keySize 是它的字号
export function WordLine({ th, t, toks, times, size, keyTok = null, keySize = 0, dim = 1, style }) {
  return (
    <div style={{ fontSize: size, lineHeight: 1.1, whiteSpace: "nowrap", ...style }}>
      {toks.map((tok, i) =>
        tok === keyTok ? (
          <Key key={i} th={th} t={t} at={timeAt(times, i)} size={keySize}
            style={{ marginLeft: keyPad(i, toks.length, keySize).l, marginRight: keyPad(i, toks.length, keySize).r }}>{shown(tok)}</Key>
        ) : (
          <Word key={i} th={th} t={t} at={timeAt(times, i)} dim={dim}>{shown(tok)}</Word>
        )
      )}
    </div>
  );
}

// 其余字变淡：关键词出现后 dimDelay 秒开始，dimIn 秒淡到 to
export function dimAfter(th, t, keyAt, to) {
  if (keyAt == null) return 1;
  return 1 - (1 - to) * ramp(t, keyAt + th.dimDelay, keyAt + th.dimDelay + th.dimIn, Easing.linear);
}
