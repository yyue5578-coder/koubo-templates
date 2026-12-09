#!/usr/bin/env python3
"""口播剪辑通用模块（reply 评论区回复开头 · evidence 截图证据卡）的 Python 帮助函数：字段检查、版面检查、口播定时、音效点。

以 ~/.agents/skills/_shared/koubo-modules/modules_check.py 为准；各模板 scripts/ 里的是复制件，改了这里要同步复制（见 README.md）。
不单独运行，由各模板的 cue 脚本 import：

  import modules_check as MC
  ML = MC.load_layout("<段落旁边的 modules.jsx>")            # 读 MODULE_LAYOUT，和画面同一份
  MC.resolve(spec, one, toks)                                 # say → at 换算（one / toks 用模板自己的口播查找）
  warns, cues = MC.check_reply(spec, dur, ML)
  warns, cues, texts = MC.check_evidence(spec, dur, ML, big_w)   # big_w(s) = 模板大字字体的字宽（em）；texts 交给模板查缺字
  MC.reply_read_span(spec, find, base, dur)                   # 博主念评论原文的时间段（隐藏字幕用）

warns 里以「提示」开头的是提示，其余都是 ⚠。cues 是 [段内秒, 音色, 参数?]，音色要 sfx_bed.py 认识：
  ding 评论卡弹出 · swish 轻嗖（卡片滑入、推近、dock、淡出）· marker 荧光笔 · scribble 画圈/框/下划线 · typing 打字 · tiny note 出现
"""
import json, re

REPLY = {"scene", "alias", "user", "text", "likes", "avatar", "mask", "hl", "pos", "at", "say", "hlAt", "hlSay",
         "outAt", "outSay", "exit", "typing", "typeDur"}
EVIDENCE = {"scene", "alias", "image", "ratio", "source", "logo", "url", "date", "caption", "captionAt", "at", "say",
            "steps", "outAt", "outSay"}
STEP = {"focus", "box", "zoomAt", "zoomSay", "mark", "markAt", "markSay", "note"}
POS = ("top", "mid", "chest")
EXITS = ("fade", "dock", "stay")
MARKS = ("circle", "box", "hl", "underline", "none")
SCHEMA = {"reply": REPLY, "evidence": EVIDENCE}
SCENES = set(SCHEMA)          # 模板接入时：reply 是叠在人物上的 A 类，evidence 是整屏 B 类
OVERLAY, FULLSCREEN = {"reply"}, {"evidence"}


def load_layout(path):
    """从 modules.jsx 读 MODULE_LAYOUT（和画面同一份）。"""
    src = open(path, encoding="utf-8").read()
    m = re.search(r"export const MODULE_LAYOUT = (\{.*?\n\});", src, re.S)
    if not m:
        raise SystemExit("%s 里没找到 MODULE_LAYOUT，模块文件被改坏了" % path)
    js = re.sub(r"//[^\n]*", "", m.group(1))
    js = re.sub(r"([{,]\s*)([A-Za-z_]\w*)\s*:", r'\1"\2":', js)
    js = re.sub(r",\s*([}\]])", r"\1", js)
    return json.loads(js)


# ---------- 系统无衬线字宽（和 modules.jsx 的 uiCharW 一致） ----------
HAN = re.compile("[　-〿㐀-䶿一-鿿豈-﫿＀-｠]")


def ui_char_w(ch):
    if ch == " ":
        return 0.26
    if HAN.match(ch):
        return 1.0
    if ch.isascii() and ch.isdigit():
        return 0.58
    if "A" <= ch <= "Z":
        return 0.68
    if "a" <= ch <= "z":
        return 0.56
    if 33 <= ord(ch) <= 126:
        return 0.38
    return 1.0


def ui_text_w(s, size=1):
    return sum(ui_char_w(c) for c in str(s)) * size


NO_HEAD = "，。！？、：；）》」』”’,.!?:;)%"


def wrap_ui(text, max_units):
    ch = list(str(text or ""))
    units, i = [], 0
    while i < len(ch):
        j = i + 1
        if re.match(r"[A-Za-z0-9]", ch[i]):
            while j < len(ch) and re.match(r"[A-Za-z0-9.\-_'@#%]", ch[j]):
                j += 1
        units.append((i, j))
        i = j
    lines, s, w, e = [], 0, 0.0, 0
    for a, b in units:
        uw = sum(ui_char_w(c) for c in ch[a:b])
        if w + uw > max_units and e > s and ch[a] not in NO_HEAD:
            lines.append((s, e))
            s, w = a, 0.0
        w += uw
        e = b
    if e > s:
        lines.append((s, e))
    return ch, lines


def mask_name(name):
    c = list(str(name or ""))
    if len(c) <= 1:
        return "*"
    if len(c) == 2:
        return c[0] + "*"
    return c[0] + "***" + c[-1]


def domain_of(url):
    s = re.sub(r"^[a-z]+://", "", str(url or ""), flags=re.I)
    s = re.sub(r"^www\.", "", s, flags=re.I)
    return re.split(r"[/?#]", s)[0]


def _num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


# ---------- 版面（和 modules.jsx 的 replyLayout / evidenceLayout 一致） ----------
def reply_layout(spec, ML):
    L = ML["reply"]
    text_x = L["pad"] + L["avatar"] + L["avatarGap"]
    text_max = L["width"] - text_x - L["pad"]
    size = L["maxSize"]
    ch, lines = wrap_ui(spec.get("text"), text_max / size)
    while len(lines) > L["maxLines"] and size > L["minSize"]:
        size -= 2
        ch, lines = wrap_ui(spec.get("text"), text_max / size)
    line_h = round(size * L["lineH"])
    head_h = round(L["head"] * 1.3)
    likes_h = L["likesGap"] + round(L["likes"] * 1.3) if spec.get("likes") not in (None, "") else 0
    inner = head_h + L["headGap"] + len(lines) * line_h + likes_h
    h = max(L["avatar"], inner) + L["pad"] * 2
    pos = spec.get("pos") or "top"
    top = round(L["midY"] - h / 2) if pos == "mid" else L["chestBottom"] - h if pos == "chest" else L["top"]
    return dict(size=size, lines=lines, chars=ch, h=h, top=top, bottom=top + h, fits=len(lines) <= L["maxLines"])


def evidence_layout(spec, ML, big_w):
    L = ML["evidence"]
    r = float(spec["ratio"]) if _num(spec.get("ratio")) and spec["ratio"] > 0 else 0.75
    toks = str(spec.get("caption") or "").split()
    units = big_w("".join(t.replace("_", " ") for t in toks)) if toks else 0
    cap_raw = min(L["capMax"], L["maxW"] / max(units, 0.1)) if toks else 0
    cap = int(cap_raw)
    cap_h = L["capGap"] + round(cap * 1.15) if toks else 0
    avail = L["bottom"] - L["top"] - cap_h - L["bar"] - L["pad"]
    iw, ih = L["maxW"] - L["pad"] * 2, (L["maxW"] - L["pad"] * 2) / r
    if ih > avail:
        ih, iw = avail, avail * r
    iw, ih = round(iw), round(ih)
    cw = max(iw + L["pad"] * 2, L["minW"])
    chh = L["bar"] + ih + L["pad"]
    total = chh + cap_h
    top = max(L["top"], round(L["centerY"] - total / 2))
    room = cw - 56 - L["logo"] - 20
    name = min(L["name"], room / max(ui_text_w(spec.get("source") or ""), 0.1))
    meta = " · ".join(x for x in (domain_of(spec.get("url")), str(spec.get("date") or "")) if x)
    msz = min(L["meta"], room / max(ui_text_w(meta), 0.1))
    return dict(r=r, iw=iw, ih=ih, cw=cw, ch=chh, x=round((1080 - cw) / 2), top=top, ix=round((cw - iw) / 2), iy=L["bar"],
                toks=toks, cap=cap, cap_raw=cap_raw, bottom=top + total, name=name, meta=msz)


def evidence_zoom(g, focus, ML):
    L = ML["evidence"]
    fw, fh = focus.get("w", 1) * g["iw"], focus.get("h", 1) * g["ih"]
    s = max(1, min(L["maxZoom"], L["fill"] * 1080 / max(fw, 1), L["maxFocusH"] / max(fh, 1)))
    return s, fh * s


# ---------- 口播定时 ----------
def resolve(spec, one, toks):
    """say → at 换算。one(短语, 标签, after=None) -> (段内秒 or None, 下一次查找的起点)；
    toks(字段, 写回键, 标签) 把空格分开的每个词按口播定时（模板 cue 脚本里已有这两个函数）。"""
    sc = spec.get("scene")
    alias = spec.get("alias") or {}
    if sc == "reply":
        for k in ("say", "hlSay", "outSay"):
            if isinstance(spec.get(k), str) and spec[k]:
                v, _ = one(spec[k], k)
                if v is not None:
                    spec["at" if k == "say" else k[:-3] + "At"] = v
    if sc == "evidence":
        if isinstance(spec.get("say"), str) and spec["say"]:
            v, _ = one(spec["say"], "say")
            if v is not None:
                spec["at"] = v
        if spec.get("caption"):
            toks("caption", "captionAt", "caption")
        after = None
        for i, st in enumerate(spec.get("steps") or []):
            if not isinstance(st, dict):
                continue
            for k in ("zoomSay", "markSay"):
                if isinstance(st.get(k), str) and st[k]:
                    v, nxt = one(alias.get(st[k], st[k]), "第%d步 %s" % (i + 1, k), after)
                    if v is not None:
                        st[k[:-3] + "At"] = v
                        after = nxt
            # 只写了 markSay：推近自动排在画标记前 0.8 s；只写了 zoomSay：标记在推近后 0.8 s
            if _num(st.get("markAt")) and not _num(st.get("zoomAt")) and not st.get("zoomSay"):
                st["zoomAt"] = round(max(0.0, st["markAt"] - 0.8), 2)
            if _num(st.get("zoomAt")) and not _num(st.get("markAt")) and not st.get("markSay") and st.get("mark", "circle") != "none":
                st["markAt"] = round(st["zoomAt"] + 0.8, 2)
        if isinstance(spec.get("outSay"), str) and spec["outSay"]:
            v, _ = one(spec["outSay"], "outSay")
            if v is not None:
                spec["outAt"] = v


def reply_read_span(spec, find, base, dur):
    """博主念评论原文的时间线区间（秒）：find(短语, t0, t1) -> (起, 止, …) 或 None。念了返回 (起, 止)，没念返回 None。"""
    text = re.sub(r"[\W_]+", "", str(spec.get("text") or ""))
    if len(text) < 4:
        return None
    t0, t1 = base - 0.6, base + dur + 0.3
    head = find(text[:min(6, len(text))], t0, t1)
    if not head or head[3]:
        return None
    tail = find(text[-min(4, len(text)):], head[0], t1)
    end = tail[1] if tail and not tail[3] else head[1]
    return head[0], end


# ---------- 检查 + 音效 ----------
def _fields(spec, allowed, warns, where=""):
    import difflib
    for k in spec:
        if k not in allowed:
            near = difflib.get_close_matches(k, allowed, 1, 0.6)
            warns.append("%s字段「%s」不认识%s，会被忽略" % (where, k, "，是不是「%s」" % near[0] if near else "（可用：%s）" % " ".join(sorted(allowed))))


def _inside(warns, label, v, dur):
    if _num(v) and not 0 <= v <= dur:
        warns.append("%s 的时间 %.2f s 不在这段动效内（0–%.2f s）：段落位置写错了，或口播里那句在别的地方" % (label, v, dur))


def check_reply(spec, dur, ML):
    L = ML["reply"]
    W, C = [], []
    _fields(spec, REPLY, W)
    if not spec.get("user"):
        W.append("reply 缺 user（评论者昵称，照评论区原样抄；涉及隐私加 \"mask\":true）")
    if not spec.get("text"):
        W.append("reply 缺 text（评论原文；必须是真实评论或口播里真说到的，不许编造）")
        return W, C
    pos, ex = spec.get("pos", "top"), spec.get("exit", "fade")
    if pos not in POS:
        W.append("pos「%s」不认识（可用：%s）" % (pos, " ".join(POS)))
    if ex not in EXITS:
        W.append("exit「%s」不认识（可用：%s）" % (ex, " ".join(EXITS)))
    for k in ("mask", "typing"):
        if k in spec and not isinstance(spec[k], bool):
            W.append("%s 要写 true 或 false（不加引号）" % k)
    g = reply_layout(spec, ML)
    if not g["fits"]:
        W.append("评论正文放不下：缩到最小字号 %d 仍要 %d 行（最多 %d 行）。删字，只留评论里最关键的一句" % (L["minSize"], len(g["lines"]), L["maxLines"]))
    elif g["size"] < L["maxSize"]:
        W.append("提示：评论正文较长，字号缩到 %d（最大 %d）" % (g["size"], L["maxSize"]))
    floor_ = L["chestBottom"] + 10 if pos == "chest" else L["safeBottom"]
    if g["top"] < L["safeTop"] or g["bottom"] > floor_:
        W.append("评论卡在 y %d–%d，越出安全区（%d–%d）。删字或换 pos" % (g["top"], g["bottom"], L["safeTop"], floor_))
    if spec.get("hl") and spec["hl"] not in str(spec["text"]):
        W.append("hl「%s」不在评论正文里，高亮不会出现。照正文原样抄" % spec["hl"])
    if spec.get("hl") and not (_num(spec.get("hlAt")) or spec.get("hlSay")):
        W.append("提示：写了 hl 没写 hlSay/hlAt，按出现后 0.8 s 划高亮")
    at = spec.get("at")
    if not _num(at):
        W.append("reply 还没定时：写 say（口播里开始说这条评论的几个字），跑脚本时带 --words；或直接写 at")
        at = 0.2
    _inside(W, "at", at, dur)
    C.append([at, "ding"])
    n = len(g["chars"])
    type_end = at
    if spec.get("typing"):
        td = spec.get("typeDur") if _num(spec.get("typeDur")) else min(2.0, max(0.6, n * 0.07))
        C.append([round(at + 0.2, 3), "typing", round(td, 2)])
        type_end = at + 0.2 + td
    if _num(spec.get("hlAt")):
        _inside(W, "hlAt", spec["hlAt"], dur)
        if spec["hlAt"] < at + 0.25:
            W.append("hlAt=%.2f 太早：卡片 %.2f s 出现、0.25 s 才落定，高亮至少晚 0.25 s" % (spec["hlAt"], at))
        if spec.get("typing") and spec["hlAt"] < type_end:
            W.append("hlAt=%.2f 早于正文打完（%.2f s）：高亮会划在还没出现的字上" % (spec["hlAt"], type_end))
        if spec.get("hl"):
            C.append([spec["hlAt"], "marker", 0.35])
    out = spec.get("outAt")
    if ex == "dock" and not _num(out) and not spec.get("outSay"):
        W.append("exit:dock 要写 outSay/outAt（什么时候缩到左上角）")
    if _num(out):
        _inside(W, "outAt", out, dur)
        if out < at + 0.6:
            W.append("outAt=%.2f 离出现不到 0.6 s，卡片一闪而过" % out)
        if ex == "stay":
            W.append("提示：exit:stay 会忽略 outAt，卡片留到段尾硬切")
        else:
            C.append([out, "swish"])
    elif ex == "fade":
        C.append([round(dur - 0.25, 3), "swish"])
    if ex == "dock" and _num(out) and dur - out < 0.8:
        W.append("提示：dock 后离段尾只有 %.1f s，小卡刚缩过去就消失，把这段往后延长" % (dur - out))
    return W, C


def check_evidence(spec, dur, ML, big_w):
    L = ML["evidence"]
    W, C, texts = [], [], []
    _fields(spec, EVIDENCE, W)
    if not spec.get("image"):
        W.append("evidence 缺 image（push_asset type:\"image\" 得到的 assetId）。截图只用用户提供的真实截图")
    if not (_num(spec.get("ratio")) and spec["ratio"] > 0):
        W.append("evidence 缺 ratio（截图宽 ÷ 高，必填，不然推近和标记会对不准）")
    if not str(spec.get("source") or "").strip():
        W.append("evidence 缺 source（来源名，照截图上的真实信息写，如「OpenAI 官网」「@sama」）。不知道就问用户，不要瞎填")
    if spec.get("url") and not domain_of(spec["url"]):
        W.append("url「%s」读不出域名" % spec["url"])
    if spec.get("date") and not re.search(r"\d", str(spec["date"])):
        W.append("提示：date「%s」里没有数字，确认是截图上的真实日期" % spec["date"])
    pill = "来源：%s%s" % (spec.get("source") or "", " · %s" % spec["date"] if spec.get("date") else "")
    if ui_text_w(pill, L["pillFont"]) + 14 + 38 + 12 + 24 > L["pillMaxW"]:
        W.append("来源胶囊「%s」太长，会被截断。source 写短一点（如「OpenAI 官网」）" % pill)
    g = evidence_layout(spec, ML, big_w)
    if g["toks"]:
        texts.append(("caption", spec["caption"]))
        if g["cap_raw"] < L["capMin"]:
            W.append("caption 太长：字号只有 %d（最小 %d）。删字" % (g["cap_raw"], L["capMin"]))
    if spec.get("source") and g["name"] < L["nameMin"]:
        W.append("来源名「%s」在卡片来源栏里放不下：字号要缩到 %d（最小 %d）。写短一点（竖截图的卡片更窄）" % (spec["source"], g["name"], L["nameMin"]))
    if g["meta"] < L["nameMin"] - 4:
        W.append("提示：网址和日期那行太长，字号只有 %d；url 只显示域名，日期写短一点" % g["meta"])
    at = spec.get("at")
    if not _num(at):
        W.append("evidence 还没定时：写 say（口播里引出这张截图的几个字）或 at")
        at = 0.3
    _inside(W, "at", at, dur)
    if at >= 0.3:
        C.append([at, "swish"])  # 卡片滑入（太靠前时和整屏切换的嗖声重叠，不另加）
    ca = spec.get("captionAt")
    if g["toks"]:
        if not (isinstance(ca, list) and len(ca) == len(g["toks"]) and all(_num(x) for x in ca)):
            W.append("caption 还没定时（带 --words 跑脚本按口播逐词定时）：画面会按每 0.3 秒一个词排")
        else:
            for x in ca:
                _inside(W, "caption", x, dur)
                C.append([x, "tiny"])
    steps = spec.get("steps") or []
    if not isinstance(steps, list):
        W.append("steps 要写成数组 [{…}]")
        steps = []
    if not steps:
        W.append("提示：没有 steps，只展示整张卡片，不推近也不圈重点")
    if len(steps) > 3:
        W.append("steps 写了 %d 步，最多 3 步（画面只用前 3 步）；多了拆成两段" % len(steps))
    prev = at + 0.45
    for i, st in enumerate(steps[:3]):
        lab = "第%d步" % (i + 1)
        if not isinstance(st, dict):
            W.append("%s要写成 {\"focus\":{…},\"mark\":\"circle\",…}" % lab)
            continue
        _fields(st, STEP, W, lab + "的")
        f = st.get("focus")
        ok = isinstance(f, dict) and all(_num(f.get(k)) for k in "xywh")
        if not ok:
            W.append("%s缺 focus 或不完整：要 {\"x\":…,\"y\":…,\"w\":…,\"h\":…}，都是图内 0–1 比例" % lab)
            continue
        for nm, b in (("focus", f), ("box", st.get("box"))):
            if b is None:
                continue
            if not (isinstance(b, dict) and all(_num(b.get(k)) for k in "xywh")):
                W.append("%s的 %s 要有 x y w h 四个数" % (lab, nm))
                continue
            if b["w"] <= 0 or b["h"] <= 0 or b["x"] < 0 or b["y"] < 0 or b["x"] + b["w"] > 1.001 or b["y"] + b["h"] > 1.001:
                W.append("%s的 %s 越界（x=%.2f y=%.2f w=%.2f h=%.2f）：都是图内 0–1 比例，x+w、y+h 不能超过 1" % (lab, nm, b["x"], b["y"], b["w"], b["h"]))
        mk = st.get("mark", "circle")
        if mk not in MARKS:
            W.append("%s的 mark「%s」不认识（可用：%s）" % (lab, mk, " ".join(MARKS)))
        s, fh = evidence_zoom(g, f, ML)
        if s < 1.15:
            W.append("提示：%s的 focus 已经很大，几乎推不近（%.2f 倍）。focus 框小一点，只框要看的那几行" % (lab, s))
        if s >= L["maxZoom"] - 0.01:
            W.append("提示：%s推到上限 %.0f 倍，截图像素不够会糊；确认截图够清楚，或把 focus 框大一点" % (lab, L["maxZoom"]))
        z, m = st.get("zoomAt"), st.get("markAt")
        if not _num(z):
            W.append("%s还没定时：写 zoomSay 或 markSay（口播里说到这处的几个字）" % lab)
            continue
        _inside(W, lab + " zoomAt", z, dur)
        if z < prev - 0.01:
            W.append("%s的 zoomAt=%.2f 太早：要在卡片入场 / 上一步之后（≥ %.2f）" % (lab, z, prev))
        C.append([z, "swish"])
        if mk != "none":
            if not _num(m):
                m = z + 0.8
            _inside(W, lab + " markAt", m, dur)
            if m < z + 0.4:
                W.append("%s的 markAt=%.2f 太早：推近要 0.7 s，标记至少晚 zoomAt 0.4 s" % (lab, m))
            C.append([m, "marker", 0.4] if mk == "hl" else [m, "scribble", 0.4])
            prev = m + 0.45
        else:
            prev = z + 0.7
        if st.get("note"):
            texts.append(("%s note" % lab, st["note"]))
            nw = big_w(str(st["note"]).replace("_", " "))
            if L["noteMaxW"] / max(nw, 0.1) < L["noteMin"]:
                W.append("%s的 note「%s」太长：字号只有 %d（最小 %d）。note 控制在 10 个字以内" % (lab, st["note"], L["noteMaxW"] / max(nw, 0.1), L["noteMin"]))
            C.append([round(prev - 0.15, 3), "tiny"])
            if fh > 760:
                W.append("提示：%s推近后 focus 高 %d px，note 只能放在上方或会贴边；focus 框扁一点更好" % (lab, fh))
    if prev > dur - 0.5 and steps:
        W.append("最后一步的标记在 %.2f s 才画完，离这段结束不到 0.5 s，来不及看清。把这段往后延长" % prev)
    out = spec.get("outAt")
    if _num(out):
        _inside(W, "outAt", out, dur)
        if out < prev:
            W.append("outAt=%.2f 早于最后一步画完（%.2f）" % (out, prev))
        C.append([out, "swish"])
    return W, C, texts
