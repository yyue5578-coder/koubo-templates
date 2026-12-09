// 示例段落 · 评论区回复（通用模块 reply）：仿抖音「回复评论」贴纸，叠在人物上（透明背景）。开场「有人问……」，然后博主回答
// 评论必须是真实评论或口播里真说到的，不许编造；昵称涉及隐私加 "mask":true。字段见 references/scenes.md，模块本体是 modules.jsx
import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "reply", "user": "小鱼儿爱剪辑", "mask": true, "text": "国产模型现在能剪出这种效果吗？还是只能用国外的？", "likes": "2.1w", "hl": "国产模型", "say": "有人问", "hlSay": "国产模型", "exit": "dock", "outSay": "能做"} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
