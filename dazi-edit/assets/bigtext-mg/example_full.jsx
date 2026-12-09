// 示例段落 · 整屏大字：钩子、观点、金句。2–4 行，逐词出现，关键词放大停住，其余字变淡
// 用法见 references/scenes.md：只改 SPEC（纯 JSON），时间交给 scripts/bigtext_cues.py 按口播写回。
import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "full", "lines": ["月薪 6000 块钱", "一天 只能出", "三条片子"], "key": "三条片子"} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
