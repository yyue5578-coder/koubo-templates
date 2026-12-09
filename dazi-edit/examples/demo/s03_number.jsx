import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "number", "value": "10", "suffix": "块", "from": 0, "say": "十块", "label": "单条 剪辑成本 不超过"} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
