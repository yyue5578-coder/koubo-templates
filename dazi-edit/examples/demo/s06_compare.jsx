import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "compare", "labels": ["以前", "现在"], "before": "一天 只能出 三条", "strikeSay": "现在全部", "after": "半小时一条", "afterSay": "半个小时"} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
