// 示例段落 · 对比：以前被划掉变淡，现在用强调色放大
// 用法见 references/scenes.md：只改 SPEC（纯 JSON），时间交给 scripts/bigtext_cues.py 按口播写回。
import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "compare", "labels": ["以前", "现在"], "before": "一天 只能出 三条", "strikeSay": "现在全部", "after": "半小时一条", "afterSay": "半个小时"} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
