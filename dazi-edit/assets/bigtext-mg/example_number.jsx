// 示例段落 · 数字：大数字滚动到目标值 + 一行说明
// 用法见 references/scenes.md：只改 SPEC（纯 JSON），时间交给 scripts/bigtext_cues.py 按口播写回。
import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "number", "value": "10", "suffix": "块", "from": 0, "say": "十块", "label": "单条 剪辑成本 不超过"} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
