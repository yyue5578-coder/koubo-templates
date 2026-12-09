// 示例段落 · 清单：2–4 条逐条出现，说到哪条哪条高亮
// 用法见 references/scenes.md：只改 SPEC（纯 JSON），时间交给 scripts/bigtext_cues.py 按口播写回。
import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "list", "title": "AI 剪辑 能做 哪些事情", "items": [{"text": "配字幕", "say": "配字幕"}, {"text": "配音效", "say": "配音效"}, {"text": "配音乐", "say": "配音乐"}]} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
