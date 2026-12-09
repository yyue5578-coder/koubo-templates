import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "full", "lines": ["月薪 6000 块钱", "一天 只能出", "三条片子"], "key": "三条片子"} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
