import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "list", "title": "AI 剪辑 能做 哪些事情", "items": [{"text": "配字幕", "say": "配字幕"}, {"text": "配音效", "say": "配音效"}, {"text": "配音乐", "say": "配音乐"}]} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
