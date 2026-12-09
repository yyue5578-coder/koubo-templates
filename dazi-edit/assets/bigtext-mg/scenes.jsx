// 极简大字风 · 场景模板。每段动效只写一个 SPEC（纯 JSON），交给对应场景渲染。
// 场景：full 整屏大字 · lower 人物全屏 + 底部大字 · number 数字 · list 清单 · compare 以前/现在
// 通用模块（modules.jsx，复制自 ~/.agents/skills/_shared/koubo-modules/）：reply 评论区回复（叠在人物上）· evidence 截图证据卡（整屏）
// 版面数字（LAYOUT）和排版函数 layout*() 与 scripts/bigtext_cues.py 一一对应，改一边要同步改另一边。
import React from "react";
import { AbsoluteFill, Easing } from "remotion";
import {
  useT, ramp, themeFrom, fontOf, textW, tokens, shown, timeAt, keyPad,
  Word, Key, WordLine, Backdrop, Scrim, dimAfter, depthOf, underlineOf,
} from "./lib.jsx";
import { ReplyCard, EvidenceCard } from "./modules.jsx";

export const LAYOUT = {
  full: { left: 100, width: 880, centerY: 900, top: 260, bottom: 1400, maxSize: 130, minSize: 72, keyMax: 230, keyInline: 1.25, gap: 26, keyGap: 34 },
  lower: { left: 90, width: 900, bottom: 1425, top: 1080, maxSize: 92, minSize: 60, keyMax: 200, keyInline: 2.0, gap: 10 },
  number: { width: 880, centerY: 860, maxSize: 380, minSize: 160, suffix: 0.42, labelMax: 96, labelMin: 56, gap: 80 },
  list: { left: 100, width: 880, centerY: 900, maxSize: 150, minSize: 64, idx: 0.8, gap: 50, titleMax: 84, titleMin: 56, titleGap: 70 },
  compare: { left: 100, width: 880, centerY: 900, beforeMax: 120, beforeMin: 64, afterMax: 210, afterMin: 90, label: 44, labelGap: 14, gap: 90 },
};

const sum = (a) => a.reduce((x, y) => x + y, 0);
const lineUnits = (toks, key, inline) => {
  let u = 0;
  toks.forEach((tok, i) => {
    if (tok === key) {
      const p = keyPad(i, toks.length, 100);
      u += textW(shown(tok)) * inline + ((p.l + p.r) / 100) * inline;
    } else u += textW(shown(tok));
  });
  return u;
};

// ---------- full / lower：几行字逐词出现，一个关键词放大 ----------
export function layoutLines(spec, L) {
  const lines = (spec.lines || []).map(tokens);
  const key = spec.key || null;
  const ki = key ? lines.findIndex((ts) => ts.includes(key)) : -1;
  const alone = ki >= 0 && lines[ki].length === 1 && L.keyGap != null;
  let size = L.maxSize;
  lines.forEach((ts, i) => {
    if (i === ki && alone) return;
    const u = lineUnits(ts, i === ki ? key : null, L.keyInline);
    if (u > 0) size = Math.min(size, L.width / u);
  });
  size = Math.floor(size);
  let keySize = 0;
  if (ki >= 0) keySize = alone ? Math.floor(Math.min(L.keyMax, L.width / textW(shown(key)))) : Math.floor(Math.min(L.keyMax, size * L.keyInline));
  const hs = lines.map((ts, i) => (i === ki ? Math.round((alone ? keySize : Math.max(size * 1.1, keySize)) + underlineOf(keySize) * 2.5) : Math.round(size * 1.1)));
  const gaps = lines.map((_, i) => (i === 0 ? 0 : i === ki && alone ? L.gap + L.keyGap : L.gap));
  const total = sum(hs) + sum(gaps);
  const top = L.centerY != null ? Math.max(L.top, Math.round(L.centerY - total / 2)) : L.bottom - total;
  return { lines, key, ki, alone, size, keySize, hs, gaps, total, top };
}

function LinesBlock({ th, t, spec, L, dimTo }) {
  const g = layoutLines(spec, L);
  const keyAt = g.ki >= 0 ? timeAt(spec.at && spec.at[g.ki], g.lines[g.ki].indexOf(g.key)) : null;
  const dim = dimAfter(th, t, keyAt, dimTo);
  return (
    <div style={{ position: "absolute", left: L.left, top: g.top, width: L.width + 100 }}>
      {g.lines.map((toks, i) => (
        <WordLine
          key={i}
          th={th}
          t={t}
          toks={toks}
          times={spec.at && spec.at[i]}
          size={g.size}
          keyTok={i === g.ki ? g.key : null}
          keySize={g.keySize}
          dim={dim}
          style={{ height: g.hs[i], marginTop: g.gaps[i], display: "flex", alignItems: i === g.ki ? "baseline" : "flex-start" }}
        />
      ))}
    </div>
  );
}

function Full({ spec, th }) {
  const { t } = useT();
  return (
    <AbsoluteFill style={{ color: th.text, ...fontOf(th) }}>
      <Backdrop th={th} />
      <LinesBlock th={th} t={t} spec={spec} L={LAYOUT.full} dimTo={th.dimFull} />
    </AbsoluteFill>
  );
}

function Lower({ spec, th }) {
  const { t } = useT();
  return (
    <AbsoluteFill style={{ color: th.text, ...fontOf(th) }}>
      <Scrim th={th} t={t} />
      <LinesBlock th={th} t={t} spec={spec} L={LAYOUT.lower} dimTo={th.dimLower} />
    </AbsoluteFill>
  );
}

// ---------- number：一个大数字滚动到目标值 + 一行说明 ----------
const NUM = /^-?\d+(\.\d+)?$/;
export function layoutNumber(spec) {
  const L = LAYOUT.number;
  const head = String(spec.prefix || "") + String(spec.value == null ? "" : spec.value);
  const units = textW(head) + (spec.suffix ? textW(spec.suffix) * L.suffix + 0.06 : 0);
  const size = Math.floor(Math.min(L.maxSize, L.width / Math.max(units, 0.1)));
  const label = tokens(spec.label);
  const lsize = label.length ? Math.floor(Math.min(L.labelMax, L.width / textW(label.map(shown).join("")))) : 0;
  const numH = Math.round(size * 1.0 + underlineOf(size) * 2.5);
  const total = numH + (label.length ? L.gap + Math.round(lsize * 1.1) : 0);
  const top = Math.round(L.centerY - total / 2);
  return { size, units, label, lsize, numH, total, top, numW: units * size, labelW: textW(label.map(shown).join(""), lsize) };
}

function NumberScene({ spec, th }) {
  const { t } = useT();
  const g = layoutNumber(spec);
  const at = typeof spec.at === "number" ? spec.at : 0.2;
  const v = String(spec.value == null ? "" : spec.value);
  let txt = v;
  if (NUM.test(v)) {
    const dec = (v.split(".")[1] || "").length;
    const from = Number(spec.from || 0);
    const p = ramp(t, at, at + (spec.countDur || th.countDur), Easing.bezier(0.16, 1, 0.3, 1));
    txt = (from + (Number(v) - from) * p).toFixed(dec);
  }
  return (
    <AbsoluteFill style={{ color: th.text, ...fontOf(th) }}>
      <Backdrop th={th} />
      <div style={{ position: "absolute", left: Math.round((1080 - g.numW) / 2), top: g.top, height: g.numH, whiteSpace: "nowrap" }}>
        <Key th={th} t={t} at={at} size={g.size} origin="50% 80%">
          {spec.prefix || ""}
          {txt}
          {spec.suffix ? <span style={{ fontSize: `${LAYOUT.number.suffix}em`, marginLeft: "0.06em" }}>{spec.suffix}</span> : null}
        </Key>
      </div>
      {g.label.length ? (
        <div style={{ position: "absolute", left: Math.round((1080 - g.labelW) / 2), top: g.top + g.numH + LAYOUT.number.gap }}>
          <WordLine th={th} t={t} toks={g.label} times={spec.labelAt} size={g.lsize} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
}

// ---------- list：2–4 条逐条出现，说到哪条哪条高亮，其余变淡 ----------
export function layoutList(spec) {
  const L = LAYOUT.list;
  const items = (spec.items || []).map((it) => (typeof it === "string" ? { text: it } : it));
  let size = L.maxSize;
  items.forEach((it) => (size = Math.min(size, L.width / (textW(shown(it.text || "")) + L.idx))));
  size = Math.floor(size);
  const title = tokens(spec.title);
  const tsize = title.length ? Math.floor(Math.min(L.titleMax, L.width / textW(title.map(shown).join("")))) : 0;
  const rowH = Math.round(size * 1.1 + underlineOf(size) * 1.5);
  const titleH = title.length ? Math.round(tsize * 1.1) + L.titleGap : 0;
  const total = titleH + items.length * rowH + Math.max(0, items.length - 1) * L.gap;
  const top = Math.round(L.centerY - total / 2);
  return { items, size, title, tsize, rowH, titleH, total, top };
}

function ListScene({ spec, th }) {
  const { t } = useT();
  const L = LAYOUT.list;
  const g = layoutList(spec);
  const ats = g.items.map((it, i) => (typeof it.at === "number" ? it.at : 0.4 + 0.8 * i));
  return (
    <AbsoluteFill style={{ color: th.text, ...fontOf(th) }}>
      <Backdrop th={th} />
      {g.title.length ? (
        <div style={{ position: "absolute", left: L.left, top: g.top }}>
          <WordLine th={th} t={t} toks={g.title} times={spec.titleAt} size={g.tsize} />
        </div>
      ) : null}
      {g.items.map((it, i) => {
        const next = i + 1 < ats.length ? ats[i + 1] : null;
        const active = t < (next == null ? Infinity : next);
        const y = g.top + g.titleH + i * (g.rowH + L.gap);
        const fade = next == null ? 1 : 1 - (1 - th.dimFull) * ramp(t, next, next + th.dimIn, Easing.linear);
        const seen = t >= ats[i];
        return (
          <div key={i} style={{ position: "absolute", left: L.left, top: y, height: g.rowH, display: "flex", alignItems: "baseline", whiteSpace: "nowrap" }}>
            <span style={{ display: "inline-block", width: g.size * L.idx, fontSize: g.size * 0.55, color: active ? th.accent : th.text, opacity: seen ? (active ? 1 : fade) : 0, textShadow: th.whiteShadow }}>
              {i + 1}
            </span>
            {active ? (
              <Key th={th} t={t} at={ats[i]} size={g.size}>{shown(it.text)}</Key>
            ) : (
              <span style={{ fontSize: g.size, lineHeight: 1, opacity: fade, textShadow: th.whiteShadow }}>{shown(it.text)}</span>
            )}
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

// ---------- compare：以前 / 现在。前一行出现后被划掉变淡，后一行用强调色放大 ----------
export function layoutCompare(spec) {
  const L = LAYOUT.compare;
  const before = tokens(spec.before);
  const bw = textW(before.map(shown).join(""));
  const bsize = Math.floor(Math.min(L.beforeMax, L.width / Math.max(bw, 0.1)));
  const after = shown(String(spec.after || "").replace(/\s+/g, ""));
  const asize = Math.floor(Math.min(L.afterMax, L.width / Math.max(textW(after), 0.1)));
  const labH = Math.round(L.label * 1.3) + L.labelGap;
  const bH = Math.round(bsize * 1.1);
  const aH = Math.round(asize + underlineOf(asize) * 2.5);
  const total = labH + bH + L.gap + labH + aH;
  const top = Math.round(L.centerY - total / 2);
  return { before, bw: bw * bsize, bsize, after, asize, labH, bH, aH, total, top };
}

function CompareScene({ spec, th }) {
  const { t } = useT();
  const L = LAYOUT.compare;
  const g = layoutCompare(spec);
  const labels = spec.labels || ["以前", "现在"];
  const b0 = timeAt(spec.beforeAt, 0);
  const strikeAt = typeof spec.strikeAt === "number" ? spec.strikeAt : timeAt(spec.beforeAt, g.before.length - 1) + 0.6;
  const afterAt = typeof spec.afterAt === "number" ? spec.afterAt : strikeAt + 0.5;
  const dim = 1 - (1 - th.dimFull) * ramp(t, strikeAt + 0.1, strikeAt + 0.1 + th.dimIn, Easing.linear);
  const sp = ramp(t, strikeAt, strikeAt + th.strikeIn);
  const label = (text, at, y) => (
    <div style={{ position: "absolute", left: L.left, top: y, fontFamily: `"${th.labelFont}", sans-serif`, fontWeight: 700, fontSize: L.label, letterSpacing: 6 }}>
      <Word th={th} t={t} at={at} dim={0.55}>{text}</Word>
    </div>
  );
  const yB = g.top + g.labH;
  const yA = yB + g.bH + L.gap + g.labH;
  return (
    <AbsoluteFill style={{ color: th.text, ...fontOf(th) }}>
      <Backdrop th={th} />
      {label(labels[0], b0, g.top)}
      <div style={{ position: "absolute", left: L.left, top: yB, height: g.bH }}>
        <WordLine th={th} t={t} toks={g.before} times={spec.beforeAt} size={g.bsize} dim={dim} />
        <div
          style={{
            position: "absolute",
            left: -10,
            top: Math.round(g.bsize * 0.6),
            width: g.bw + 20,
            height: Math.max(8, Math.round(g.bsize * 0.09)),
            background: th.text,
            opacity: 0.9,
            boxShadow: "0 4px 0 rgba(0,0,0,0.38)",
            transform: `rotate(-6deg) scaleX(${sp})`,
            transformOrigin: "0 50%",
          }}
        />
      </div>
      {label(labels[1], afterAt, yA - g.labH)}
      <div style={{ position: "absolute", left: L.left, top: yA, whiteSpace: "nowrap" }}>
        <Key th={th} t={t} at={afterAt} size={g.asize}>{g.after}</Key>
      </div>
    </AbsoluteFill>
  );
}

// ---------- 通用模块：把大字风的皮肤传给 modules.jsx ----------
const skinOf = (th) => ({
  accent: th.accent, accentShade: th.accentShade, accentInk: th.bg,
  font: th.font, textW: (s, size = 1) => textW(s, size), text: th.text, textShadow: th.whiteShadow,
});

function Reply({ spec, th }) {
  return (
    <AbsoluteFill>
      <ReplyCard spec={spec} skin={skinOf(th)} />
    </AbsoluteFill>
  );
}

function Evidence({ spec, th }) {
  return (
    <AbsoluteFill>
      <Backdrop th={th} />
      <EvidenceCard spec={spec} skin={skinOf(th)} />
    </AbsoluteFill>
  );
}

const SCENES = { full: Full, lower: Lower, number: NumberScene, list: ListScene, compare: CompareScene, reply: Reply, evidence: Evidence };

export function Scene({ spec, item }) {
  const M = SCENES[spec.scene];
  if (!M) return null;
  return <M spec={spec} th={themeFrom(item)} />;
}
