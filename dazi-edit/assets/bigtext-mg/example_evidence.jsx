// 示例段落 · 截图证据卡（通用模块 evidence）：整屏，来源栏 + 截图，推近到重点、一笔圈出；推近后左上角固定来源胶囊
// image 是 push_asset type:"image" 得到的 assetId（没填画占位图），ratio = 图宽/图高；focus / box 是图内 0–1 比例。
// 截图只用用户提供的真实截图，source / date 照截图上的真实信息写，没有就问用户。字段见 references/scenes.md
import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "evidence", "ratio": 1.6, "source": "OpenAI 官网", "url": "https://openai.com/index/example", "date": "2026-11-20", "caption": "官方原话 是这么写的", "say": "你看官方", "steps": [{"focus": {"x": 0.06, "y": 0.17, "w": 0.66, "h": 0.1}, "mark": "circle", "markSay": "免费开放", "note": "免费开放"}, {"focus": {"x": 0.06, "y": 0.49, "w": 0.73, "h": 0.1}, "box": {"x": 0.343, "y": 0.51, "w": 0.162, "h": 0.06}, "mark": "hl", "markSay": "基础版"}]} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
