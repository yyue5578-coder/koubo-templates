import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "lower", "lines": ["现在 全部都用", "AI 来去剪辑"], "key": "AI"} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
