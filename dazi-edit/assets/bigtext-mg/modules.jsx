// 口播剪辑通用模块：reply 评论区回复开头 · evidence 截图证据卡
// 以 ~/.agents/skills/_shared/koubo-modules/modules.jsx 为准；各模板 assets/<x>-mg/ 里的是复制件，改了这里要同步复制过去（见同目录 README.md）。
// 只依赖 remotion 和 React。皮肤由各模板的 scenes.jsx 包一层传进来：
//   skin = { accent, accentShade, accentInk, font, textW(s, size), text, textShadow }
//   accent 强调色（高亮、圈、框）· accentShade 强调色的深色（圈/框下面的厚度）· accentInk 压在强调色上的字色
//   font 模板大字字体（evidence 的 caption、note 用）· textW 按模板大字字体量字宽 · text / textShadow 深色底上的字色和投影
// 评论卡和来源栏模仿平台 UI，固定用系统无衬线（思源黑体 / Noto Sans SC），不用模板大字字体。
// 版面数字 MODULE_LAYOUT 和 replyLayout() / evidenceLayout() 与 modules_check.py 一一对应，改一边要同步改另一边。
import React from "react";
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";

export const MODULE_LAYOUT = {
  reply: { width: 900, pad: 34, avatar: 92, avatarGap: 24, head: 32, headGap: 12, maxSize: 54, minSize: 40, lineH: 1.34, maxLines: 3, likes: 30, likesGap: 10, radius: 36, top: 260, midY: 800, chestBottom: 1180, safeTop: 220, safeBottom: 1440, dockX: 40, dockY: 236, dockScale: 0.5 },
  evidence: { maxW: 920, minW: 640, pad: 22, bar: 112, logo: 64, name: 36, nameMin: 24, meta: 26, radius: 28, top: 250, bottom: 1400, centerY: 850, capMax: 80, capMin: 52, capGap: 44, fill: 0.8, focusY: 820, maxZoom: 4, maxFocusH: 980, note: 56, noteMin: 40, noteMaxW: 880, pillTop: 236, pillLeft: 48, pillH: 64, pillFont: 30, pillMaxW: 984 },
};

export const UI_FONT = `"Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif`;

// ---------- 时间（秒） ----------
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" };
const outExpo = Easing.bezier(0.16, 1, 0.3, 1);
const inOut = Easing.bezier(0.65, 0, 0.35, 1);
function useSec() {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  return { t: frame / fps, dur: durationInFrames / fps };
}
function ramp(t, a, b, easing = outExpo) {
  if (b <= a) return t >= a ? 1 : 0;
  return interpolate(t, [a, b], [0, 1], { ...clamp, easing });
}
const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
const lerp = (a, b, p) => a + (b - a) * p;

// ---------- 系统无衬线的字宽（em，Noto Sans SC Bold 近似；modules_check.py 用同一张表） ----------
const HAN = /[　-〿㐀-䶿一-鿿豈-﫿＀-｠]/;
export function uiCharW(ch) {
  if (ch === " ") return 0.26;
  if (HAN.test(ch)) return 1.0;
  if (/[0-9]/.test(ch)) return 0.58;
  if (/[A-Z]/.test(ch)) return 0.68;
  if (/[a-z]/.test(ch)) return 0.56;
  const c = ch.codePointAt(0);
  if (c >= 33 && c <= 126) return 0.38;
  return 1.0;
}
export const uiTextW = (s, size = 1) => [...String(s)].reduce((a, ch) => a + uiCharW(ch), 0) * size;

// 按字宽折行：英文单词、数字连在一起不拆；行首不放中文标点。返回每行 [起, 止) 的字下标
const NO_HEAD = "，。！？、：；）》」』”’,.!?:;)%";
export function wrapUi(text, maxUnits) {
  const ch = [...String(text || "")];
  const units = [];
  for (let i = 0; i < ch.length; ) {
    let j = i + 1;
    if (/[A-Za-z0-9]/.test(ch[i])) while (j < ch.length && /[A-Za-z0-9.\-_'@#%]/.test(ch[j])) j++;
    units.push([i, j]);
    i = j;
  }
  const lines = [];
  let s = 0, w = 0, e = 0;
  for (const [a, b] of units) {
    const uw = ch.slice(a, b).reduce((x, c) => x + uiCharW(c), 0);
    const head = NO_HEAD.includes(ch[a]);
    if (w + uw > maxUnits && e > s && !head) {
      lines.push([s, e]);
      s = a;
      w = 0;
    }
    w += uw;
    e = b;
  }
  if (e > s) lines.push([s, e]);
  return { chars: ch, lines };
}

// 昵称打码：小鱼儿 → 小***儿
export function maskName(name) {
  const c = [...String(name || "")];
  if (c.length <= 1) return "*";
  if (c.length === 2) return c[0] + "*";
  return c[0] + "***" + c[c.length - 1];
}
const firstChar = (s) => ([...String(s || "").replace(/^[@#\s]+/, "")][0] || "?").toUpperCase();
const hashOf = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 9973, 7);
const SOFT = ["#FFE0B8", "#CDEBD3", "#C9DCFF", "#F9D2E1", "#E3D9FF", "#FFEBA8"];

function Heart({ size, color }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: "block" }}>
      <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.5 0 5.4 3.5 4.1 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

// ======================================================================
// reply：评论区回复开头（仿抖音「回复评论」贴纸），透明背景，叠在人物上
// ======================================================================
export function replyLayout(spec) {
  const L = MODULE_LAYOUT.reply;
  const textX = L.pad + L.avatar + L.avatarGap;
  const textMax = L.width - textX - L.pad;
  let size = L.maxSize;
  let wr = wrapUi(spec.text, textMax / size);
  while (wr.lines.length > L.maxLines && size > L.minSize) {
    size -= 2;
    wr = wrapUi(spec.text, textMax / size);
  }
  const lineH = Math.round(size * L.lineH);
  const headH = Math.round(L.head * 1.3);
  const likesH = spec.likes != null && spec.likes !== "" ? L.likesGap + Math.round(L.likes * 1.3) : 0;
  const inner = headH + L.headGap + wr.lines.length * lineH + likesH;
  const h = Math.max(L.avatar, inner) + L.pad * 2;
  const x = Math.round((1080 - L.width) / 2);
  const pos = spec.pos || "top";
  const top = pos === "mid" ? Math.round(L.midY - h / 2) : pos === "chest" ? L.chestBottom - h : L.top;
  return { textX, textMax, size, lineH, headH, likesH, chars: wr.chars, lines: wr.lines, h, x, top, fits: wr.lines.length <= L.maxLines };
}

export function ReplyCard({ spec, skin }) {
  const { t, dur } = useSec();
  const L = MODULE_LAYOUT.reply;
  const g = replyLayout(spec);
  const at = num(spec.at, 0.2);
  const exit = spec.exit || "fade";
  const outAt = num(spec.outAt, exit === "fade" ? dur - 0.25 : null);
  const p = ramp(t, at, at + 0.25);
  if (t < at) return null;
  let op = ramp(t, at, at + 0.18, Easing.linear);
  let sc = 1, x = g.x, y = g.top;
  if (outAt != null && exit === "fade") op *= 1 - ramp(t, outAt, outAt + 0.25, Easing.linear);
  if (outAt != null && exit === "dock") {
    const q = ramp(t, outAt, outAt + 0.45, inOut);
    sc = lerp(1, L.dockScale, q);
    x = lerp(g.x, L.dockX, q);
    y = lerp(g.top, L.dockY, q);
  }
  // 打字：评论正文逐字出现（版面按全文排好，不会跳行）
  const n = g.chars.length;
  const typeDur = num(spec.typeDur, Math.min(2.0, Math.max(0.6, n * 0.07)));
  const shownN = spec.typing ? Math.floor(n * ramp(t, at + 0.2, at + 0.2 + typeDur, Easing.linear)) : n;
  // 高亮：hl 在正文里的位置，hlAt 时从左往右划出荧光底
  const hlS = spec.hl ? g.chars.join("").indexOf(spec.hl) : -1;
  const hlI = hlS >= 0 ? [...g.chars.join("").slice(0, hlS)].length : -1;
  const hlE = hlI >= 0 ? hlI + [...spec.hl].length : -1;
  const hp = hlI >= 0 ? ramp(t, num(spec.hlAt, at + 0.8), num(spec.hlAt, at + 0.8) + 0.35, inOut) : 0;
  const user = spec.mask ? maskName(spec.user) : String(spec.user || "");
  const ink = "#161823", grey = "#8A8B91";
  const seg = (a, b, key, hl) => {
    const txt = g.chars.slice(a, Math.min(b, shownN)).join("");
    const ghost = g.chars.slice(Math.max(a, Math.min(b, shownN)), b).join("");
    return (
      <span key={key} style={{ position: "relative", zIndex: 0 }}>
        {hl && hp > 0 ? (
          <span style={{ position: "absolute", left: -3, bottom: "0.04em", height: "0.5em", width: `calc(${hp * 100}% + 6px)`, background: skin.accent, opacity: 0.92, borderRadius: 4, zIndex: -1 }} />
        ) : null}
        {txt}
        {ghost ? <span style={{ opacity: 0 }}>{ghost}</span> : null}
      </span>
    );
  };
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, opacity: op }}>
      <div style={{ position: "absolute", left: x, top: y, width: L.width, height: g.h, transformOrigin: "0 0", transform: `scale(${sc})` }}>
        <div style={{ position: "absolute", inset: 0, transformOrigin: "50% 40%", transform: `scale(${0.88 + 0.12 * p})`, fontFamily: UI_FONT }}>
          <div style={{ position: "absolute", inset: 0, background: "#FFFFFF", borderRadius: L.radius, boxShadow: "0 14px 40px rgba(0,0,0,0.30), 0 2px 8px rgba(0,0,0,0.14)" }} />
          <div style={{ position: "absolute", left: L.pad, top: L.pad, width: L.avatar, height: L.avatar, borderRadius: L.avatar / 2, overflow: "hidden", background: SOFT[hashOf(spec.user || "") % SOFT.length], display: "flex", alignItems: "center", justifyContent: "center", color: "#3B3B45", fontSize: Math.round(L.avatar * 0.44), fontWeight: 700 }}>
            {spec.avatar ? <Img src={spec.avatar} style={{ width: L.avatar, height: L.avatar, objectFit: "cover" }} /> : firstChar(user)}
          </div>
          <div style={{ position: "absolute", left: g.textX, top: L.pad, height: g.headH, width: g.textMax, fontSize: L.head, lineHeight: `${g.headH}px`, color: grey, whiteSpace: "nowrap", overflow: "hidden" }}>
            回复 <span style={{ color: "#5F6068", fontWeight: 700 }}>{user}</span> 的评论
          </div>
          <div style={{ position: "absolute", left: g.textX, top: L.pad + g.headH + L.headGap, width: g.textMax + 40, color: ink, fontSize: g.size, fontWeight: 700, lineHeight: `${g.lineH}px` }}>
            {g.lines.map(([a, b], i) => {
              const parts = [];
              if (hlI >= 0 && hlI < b && hlE > a) {
                const s1 = Math.max(a, hlI), e1 = Math.min(b, hlE);
                if (s1 > a) parts.push(seg(a, s1, "a"));
                parts.push(seg(s1, e1, "h", true));
                if (b > e1) parts.push(seg(e1, b, "b"));
              } else parts.push(seg(a, b, "a"));
              return <div key={i} style={{ height: g.lineH, whiteSpace: "nowrap" }}>{parts}</div>;
            })}
          </div>
          {g.likesH ? (
            <div style={{ position: "absolute", right: L.pad, bottom: L.pad - 4, display: "flex", alignItems: "center", gap: 8, color: grey, fontSize: L.likes }}>
              <Heart size={L.likes} color={grey} />
              <span>{String(spec.likes)}</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// ======================================================================
// evidence：截图证据卡。来源栏 + 截图 + 可选说明；推近到 focus，一笔画出标记；推近后左上角固定来源胶囊
// 只画内容，深色底 / 纸张底由模板自己画在下面
// ======================================================================
export const domainOf = (url) => String(url || "").replace(/^[a-z]+:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0];
const capToks = (s) => String(s || "").trim().split(/\s+/).filter(Boolean);
const capShown = (tok) => String(tok).replace(/_/g, " ");

export function evidenceLayout(spec, skin) {
  const L = MODULE_LAYOUT.evidence;
  const r = Number(spec.ratio) > 0 ? Number(spec.ratio) : 0.75;
  const toks = capToks(spec.caption);
  const units = toks.length ? skin.textW(toks.map(capShown).join(""), 1) : 0;
  const capSize = toks.length ? Math.floor(Math.min(L.capMax, L.maxW / Math.max(units, 0.1))) : 0;
  const capH = toks.length ? L.capGap + Math.round(capSize * 1.15) : 0;
  const avail = L.bottom - L.top - capH - L.bar - L.pad;
  let iw = L.maxW - L.pad * 2, ih = iw / r;
  if (ih > avail) {
    ih = avail;
    iw = ih * r;
  }
  iw = Math.round(iw);
  ih = Math.round(ih);
  const cw = Math.max(iw + L.pad * 2, L.minW);
  const ch = L.bar + ih + L.pad;
  const total = ch + capH;
  const top = Math.max(L.top, Math.round(L.centerY - total / 2));
  const x = Math.round((1080 - cw) / 2);
  const ix = Math.round((cw - iw) / 2), iy = L.bar;
  // 来源栏：卡片窄（竖截图）时来源名自动缩小
  const room = cw - 56 - L.logo - 20;
  const nameSize = Math.floor(Math.min(L.name, room / Math.max(uiTextW(spec.source || "", 1), 0.1)));
  const metaSize = Math.floor(Math.min(L.meta, room / Math.max(uiTextW([domainOf(spec.url), spec.date].filter(Boolean).join(" · "), 1), 0.1)));
  return { r, iw, ih, cw, ch, x, top, ix, iy, toks, capSize, capY: top + ch + L.capGap, total, nameSize, metaSize };
}

// 推近到某一步：focus（图内 0–1）占画面宽约 80%，中心放到 y=focusY
export function evidenceCam(g, focus) {
  const L = MODULE_LAYOUT.evidence;
  const f = focus || {};
  const fw = num(f.w, 1) * g.iw, fh = num(f.h, 1) * g.ih;
  const fx = g.x + g.ix + num(f.x, 0) * g.iw, fy = g.top + g.iy + num(f.y, 0) * g.ih;
  const s = Math.max(1, Math.min(L.maxZoom, (L.fill * 1080) / Math.max(fw, 1), L.maxFocusH / Math.max(fh, 1)));
  return { cx: fx + fw / 2, cy: fy + fh / 2, s, fh };
}

function stepTimes(spec) {
  const at = num(spec.at, 0.3);
  return (spec.steps || []).map((st, i) => {
    const mk = num(st.markAt, null);
    const z = num(st.zoomAt, mk != null ? mk - 0.8 : at + 1.2 + 1.8 * i);
    return { z, m: num(st.markAt, z + 0.8) };
  });
}

function Mark({ kind, box, s, p, skin, seed }) {
  if (p <= 0) return null;
  const k = 1 / s; // 标记粗细按推近后的屏幕像素算
  const { x, y, w, h } = box;
  const sw = 8 * k, off = 3 * k;
  if (kind === "hl") {
    return <rect x={x - 4 * k} y={y} width={(w + 8 * k) * p} height={h} rx={4 * k} fill={skin.accent} opacity={0.5} style={{ mixBlendMode: "multiply" }} />;
  }
  let d;
  if (kind === "underline") {
    const yy = y + h + 6 * k;
    d = `M ${x} ${yy} Q ${x + w * 0.5} ${yy + 5 * k} ${x + w} ${yy - 2 * k}`;
  } else if (kind === "box") {
    const pd = 10 * k, r = 14 * k, X = x - pd, Y = y - pd, W = w + pd * 2, H = h + pd * 2;
    d = `M ${X + r} ${Y} H ${X + W - r} Q ${X + W} ${Y} ${X + W} ${Y + r} V ${Y + H - r} Q ${X + W} ${Y + H} ${X + W - r} ${Y + H} H ${X + r} Q ${X} ${Y + H} ${X} ${Y + H - r} V ${Y + r} Q ${X} ${Y} ${X + r} ${Y}`;
  } else {
    // 手绘圈：不太圆、首尾略交叠
    const cx = x + w / 2, cy = y + h / 2, rx = w / 2 + 22 * k, ry = h / 2 + 18 * k;
    const ph = (hashOf(seed) % 100) / 100;
    const pts = [];
    for (let i = 0; i <= 56; i++) {
      const a = -Math.PI * 0.62 + (i / 56) * Math.PI * 2.18;
      const wob = 1 + 0.035 * Math.sin(i * 0.31 + ph * 6) + 0.012 * Math.sin(i * 0.9);
      pts.push(`${(cx + Math.cos(a) * rx * wob).toFixed(2)} ${(cy + Math.sin(a) * ry * wob * (1 + i / 420)).toFixed(2)}`);
    }
    d = "M " + pts.join(" L ");
  }
  const common = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round", pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - p };
  return (
    <g>
      <path d={d} {...common} stroke={skin.accentShade} strokeWidth={sw} transform={`translate(${off} ${off})`} />
      <path d={d} {...common} stroke={skin.accent} strokeWidth={sw} />
    </g>
  );
}

export function EvidenceCard({ spec, skin }) {
  const { t } = useSec();
  const L = MODULE_LAYOUT.evidence;
  const g = evidenceLayout(spec, skin);
  const at = num(spec.at, 0.3);
  const steps = (spec.steps || []).slice(0, 3);
  const times = stepTimes(spec);
  const outAt = num(spec.outAt, null);
  // 镜头：从全卡开始，依次推近/平移到每一步，outAt 拉回全卡
  const base = { cx: 540, cy: L.focusY, s: 1 };
  let cam = { ...base };
  const cams = steps.map((st) => evidenceCam(g, st.focus));
  steps.forEach((st, i) => {
    const q = ramp(t, times[i].z, times[i].z + 0.7, inOut);
    cam = { cx: lerp(cam.cx, cams[i].cx, q), cy: lerp(cam.cy, cams[i].cy, q), s: lerp(cam.s, cams[i].s, q) };
  });
  if (outAt != null) {
    const q = ramp(t, outAt, outAt + 0.6, inOut);
    cam = { cx: lerp(cam.cx, base.cx, q), cy: lerp(cam.cy, base.cy, q), s: lerp(cam.s, base.s, q) };
  }
  const tx = 540 - cam.cx * cam.s, ty = L.focusY - cam.cy * cam.s;
  const zoomed = Math.min(1, (cam.s - 1) * 4);
  // 卡片入场：从下方滑上来、略放大到位
  const p = ramp(t, at, at + 0.45);
  const op = ramp(t, at, at + 0.2, Easing.linear);
  const src = String(spec.source || "");
  const meta = [domainOf(spec.url), spec.date].filter(Boolean).join(" · ");
  const firstZoom = times.length ? times[0].z : null;
  // 推近时来源栏出画面，改由左上角来源胶囊顶上；outAt 拉回全卡后来源栏重新可见，胶囊收起
  const pillOp = firstZoom != null ? ramp(t, firstZoom + 0.15, firstZoom + 0.45, Easing.linear) * (outAt != null ? 1 - ramp(t, outAt + 0.3, outAt + 0.6, Easing.linear) : 1) : 0;
  const logo = (size, radius) =>
    spec.logo ? (
      <Img src={spec.logo} style={{ width: size, height: size, borderRadius: radius, objectFit: "cover", display: "block" }} />
    ) : (
      <div style={{ width: size, height: size, borderRadius: radius, background: "#1F1F24", color: "#FFFFFF", fontSize: Math.round(size * 0.5), fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{firstChar(src)}</div>
    );
  // 当前这一步的 note：画完标记后出现，到下一步推近或拉回前收起
  let note = null;
  steps.forEach((st, i) => {
    if (!st.note) return;
    const a = (st.mark === "none" ? times[i].z + 0.7 : times[i].m + 0.3);
    const b = i + 1 < steps.length ? times[i + 1].z : outAt != null ? outAt : 1e9;
    const np = ramp(t, a, a + 0.25) * (1 - ramp(t, b, b + 0.2, Easing.linear));
    if (np <= 0) return;
    const fhS = cams[i].fh * cams[i].s;
    const nsz = Math.floor(Math.min(L.note, L.noteMaxW / Math.max(skin.textW(capShown(st.note), 1), 0.1)));
    const nh = Math.round(nsz * 1.2) + 28;
    let ny = L.focusY + fhS / 2 + 40;
    if (ny + nh > L.bottom) ny = L.focusY - fhS / 2 - 40 - nh;
    note = (
      <div key="note" style={{ position: "absolute", left: 0, width: 1080, top: ny, display: "flex", justifyContent: "center", opacity: np, transform: `translateY(${(1 - np) * 18}px)` }}>
        <div style={{ background: skin.accent, color: skin.accentInk, fontFamily: `"${skin.font}", ${UI_FONT}`, fontSize: nsz, lineHeight: 1.2, padding: "14px 30px", borderRadius: 18, whiteSpace: "nowrap", boxShadow: `6px 6px 0 ${skin.accentShade}, 0 14px 30px rgba(0,0,0,0.45)` }}>
          {capShown(st.note)}
        </div>
      </div>
    );
  });
  const capAt = Array.isArray(spec.captionAt) ? spec.captionAt : [];
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${cam.s})` }}>
        <div style={{ position: "absolute", left: g.x, top: g.top, width: g.cw, height: g.ch, opacity: op, transformOrigin: "50% 30%", transform: `translateY(${(1 - p) * 160}px) scale(${0.94 + 0.06 * p})` }}>
          <div style={{ position: "absolute", inset: 0, background: "#FFFFFF", borderRadius: L.radius, boxShadow: "0 24px 60px rgba(0,0,0,0.55), 0 4px 12px rgba(0,0,0,0.3)" }} />
          <div style={{ position: "absolute", left: 28, top: 0, height: L.bar, right: 28, display: "flex", alignItems: "center", gap: 20, fontFamily: UI_FONT, overflow: "hidden", opacity: 1 - zoomed }}>
            {logo(L.logo, 14)}
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", minWidth: 0 }}>
              <div style={{ fontSize: g.nameSize, fontWeight: 700, color: "#111114", lineHeight: 1.2, whiteSpace: "nowrap" }}>{src || "缺来源：SPEC 里填 source"}</div>
              {meta ? <div style={{ fontSize: g.metaSize, color: "#8A8B91", lineHeight: 1.3, whiteSpace: "nowrap" }}>{meta}</div> : null}
            </div>
          </div>
          <div style={{ position: "absolute", left: 22, right: 22, top: L.bar - 1, height: 1, background: "#ECECEE" }} />
          <div style={{ position: "absolute", left: g.ix, top: g.iy, width: g.iw, height: g.ih, borderRadius: 10, overflow: "hidden", background: "#F0F0F2" }}>
            {spec.image ? (
              <Img src={spec.image} style={{ width: g.iw, height: g.ih, objectFit: "cover", display: "block" }} />
            ) : (
              <div style={{ width: g.iw, height: g.ih, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: UI_FONT, fontSize: 36, color: "#9A9AA0" }}>缺截图：SPEC 里填 image（图片 assetId）</div>
            )}
          </div>
          <svg width={g.iw} height={g.ih} style={{ position: "absolute", left: g.ix, top: g.iy, overflow: "visible" }}>
            {steps.map((st, i) => {
              if (st.mark === "none") return null;
              const b = st.box || st.focus || {};
              const box = { x: num(b.x, 0) * g.iw, y: num(b.y, 0) * g.ih, w: num(b.w, 0.2) * g.iw, h: num(b.h, 0.1) * g.ih };
              const mp = ramp(t, times[i].m, times[i].m + (st.mark === "hl" ? 0.4 : 0.45), inOut);
              return <Mark key={i} kind={st.mark || "circle"} box={box} s={cams[i].s} p={mp} skin={skin} seed={"ev" + i + (spec.source || "")} />;
            })}
          </svg>
        </div>
      </div>
      {g.toks.length ? (
        <div style={{ position: "absolute", left: 0, width: 1080, top: g.capY, display: "flex", justifyContent: "center", fontFamily: `"${skin.font}", ${UI_FONT}`, fontSize: g.capSize, lineHeight: 1.15, color: skin.text, whiteSpace: "nowrap", opacity: 1 - zoomed }}>
          {g.toks.map((tok, i) => {
            const a = num(capAt[i], at + 0.5 + 0.3 * i);
            const q = ramp(t, a, a + 0.18);
            return <span key={i} style={{ display: "inline-block", opacity: q, transform: `translateY(${(1 - q) * 24}px)`, textShadow: skin.textShadow }}>{capShown(tok)}</span>;
          })}
        </div>
      ) : null}
      {note}
      {pillOp > 0 ? (
        <div style={{ position: "absolute", left: L.pillLeft, top: L.pillTop, height: L.pillH, maxWidth: L.pillMaxW, display: "flex", alignItems: "center", gap: 12, padding: "0 24px 0 14px", borderRadius: L.pillH / 2, background: "rgba(14,14,16,0.82)", border: "1.5px solid rgba(255,255,255,0.16)", boxShadow: "0 8px 24px rgba(0,0,0,0.35)", opacity: pillOp, fontFamily: UI_FONT, fontSize: L.pillFont, color: "#F5F5F2", whiteSpace: "nowrap", overflow: "hidden" }}>
          {logo(38, 10)}
          <span style={{ color: "#B9B9BF" }}>来源：</span>
          <span style={{ fontWeight: 700 }}>{src}</span>
          {spec.date ? <span style={{ color: "#B9B9BF" }}>· {spec.date}</span> : null}
        </div>
      ) : null}
    </AbsoluteFill>
  );
}
