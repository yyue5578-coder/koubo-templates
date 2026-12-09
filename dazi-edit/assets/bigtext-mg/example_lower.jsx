// 示例段落 · 人物全屏 + 底部大字：1–2 行，透明背景，放在人物上面
// 用法见 references/scenes.md：只改 SPEC（纯 JSON），时间交给 scripts/bigtext_cues.py 按口播写回。
import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "lower", "lines": ["现在 全部都用", "AI 来去剪辑"], "key": "AI"} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
