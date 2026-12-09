import React from "react";
import { Scene } from "./scenes.jsx";

const SPEC = /*SPEC*/ {"scene": "evidence", "image": "demo-screenshot-asset-id", "ratio": 1.6, "source": "官方发布说明", "url": "https://example.com/release-notes", "date": "2026-12-01", "caption": "官方原话 是这么写的", "say": "你看官方", "steps": [{"focus": {"x": 0.06, "y": 0.17, "w": 0.66, "h": 0.12}, "mark": "circle", "markSay": "免费开放", "note": "免费开放"}]} /*END*/;

export default function Segment({ item }) {
  return <Scene spec={SPEC} item={item} />;
}
