import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "reply", "user": "小鱼儿爱剪辑", "mask": true, "text": "国产模型现在能剪出这种效果吗？还是只能用国外的？", "likes": "2.1w", "hl": "国产模型", "say": "有人问", "hlSay": "国产模型", "exit": "dock", "outSay": "能做"} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
