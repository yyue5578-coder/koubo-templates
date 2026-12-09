#!/usr/bin/env python3
"""极简大字风：读每段动效的 SPEC，按口播定时、检查放不放得下，生成 sfx_bed.py 用的音效 cues.json。

用法:
  bigtext_cues.py <段落.jsx@起始帧+时长帧[:A|B]> ... --words tl_words.json [--fps 30] [--total-frames N]
                  [--voice-median -30.4] [--seed 视频名] [--extra 手写.json] [-o cues.json]

  段落.jsx@起始帧+时长帧: 这段动效在时间线上的位置（edit_item 的 startFrame / durationFrames）。
    文件里要有 `const SPEC = /*SPEC*/ {...纯 JSON...} /*END*/;`。没有 SPEC 的手写动效也能列上，
    末尾标 :B（整屏）或 :A（叠在人物上），只用来判断切换处的嗖声；它自己的音效写进 --extra。
  --words: timeline_words.py 的输出（成片时间线上的逐词时间）。脚本按口播把时间算出来写回段落文件：
    full / lower 的 lines、list 的 title、number 的 label、compare 的 before：
        用空格分开的每个词，按「这个词本身」在口播里找，依次往后找 → at / titleAt / labelAt / beforeAt
        屏幕上写的和口播说法不一样时（如屏幕 6000、口播「六千」），加 "alias":{"6000":"六千"}
    "say":"口播原话几个字" → at；"xxxSay" → xxxAt（strikeSay → strikeAt，afterSay → afterAt）
    list 的每条没写 say 时用 text 本身去找。同一段里说了两次的写 "去AI味#2" 取第 2 次。
  检查（⚠ 必须处理到 0 才往下；· 是提示）：字段名和取值、时间在不在段内、先后顺序、
    文字放不放得下（优设标题黑实测字宽）、优设标题黑缺不缺字、相邻两段是不是同一个场景。
  通用模块 reply（评论区回复，叠在人物上）/ evidence（截图证据卡，整屏）：say → at、hlSay → hlAt、outSay → outAt、
    steps 每步 zoomSay → zoomAt、markSay → markAt、caption 逐词 → captionAt；检查和音效在 modules_check.py
    （_shared/koubo-modules 的复制件）。reply 会列出博主念评论原文的时间段（这段隐藏字幕）。
  输出: cues.json（sfx_bed.py 直接用）。音效规则：普通词出现 tiny；关键词落定、数字落定、清单条目、
    「现在」那一行 pop；划掉 scribble 0.3；整屏大字和人物之间切换 whoosh（提前 0.22 s）。

排版数字从段落旁边（或 Skill 里）的 scenes.jsx 的 LAYOUT、lib.jsx 的 ASCII_W 读，和画面用的是同一份。
"""
import argparse, difflib, json, os, re, struct, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import modules_check as MC  # 通用模块 reply / evidence（复制自 ~/.agents/skills/_shared/koubo-modules/，改了要同步）
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL_MG = os.path.join(HERE, "..", "assets", "bigtext-mg")
FONT = os.path.join(HERE, "..", "assets", "fonts", "YSBTH.ttf")
LEAD = 0.1          # 字比说到它略早一点出现（普通词 0.18 s 淡入，说出来时已经看得清）
FULL_SCENES = {"full", "number", "list", "compare"} | MC.FULLSCREEN   # 整屏深色底（evidence 也是）
ALL_SCENES = FULL_SCENES | {"lower"} | MC.OVERLAY                    # reply 和 lower 一样叠在人物上


# ---------- 读 lib.jsx / scenes.jsx 里的字宽表和版面数字（和画面同一份） ----------
def find_mg(name, near):
    for d in (near, SKILL_MG):
        p = os.path.join(d, name)
        if os.path.exists(p):
            return p
    sys.exit("找不到 %s：把 Skill 的 assets/bigtext-mg/ 里的文件复制到段落文件旁边" % name)


def load_layout(near):
    src = open(find_mg("scenes.jsx", near), encoding="utf-8").read()
    m = re.search(r"export const LAYOUT = (\{.*?\n\});", src, re.S)
    if not m:
        sys.exit("scenes.jsx 里没找到 LAYOUT，模板被改坏了")
    js = re.sub(r"//[^\n]*", "", m.group(1))
    js = re.sub(r"([{,]\s*)([A-Za-z_]\w*)\s*:", r'\1"\2":', js)
    js = re.sub(r",\s*([}\]])", r"\1", js)
    return json.loads(js)


def load_widths(near):
    src = open(find_mg("lib.jsx", near), encoding="utf-8").read()
    m = re.search(r'const ASCII_W = "([0-9.,]+)"', src)
    if not m:
        sys.exit("lib.jsx 里没找到 ASCII_W 字宽表，模板被改坏了")
    return [float(x) for x in m.group(1).split(",")]


ASCII_W = []
HAN = re.compile("[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]")


def char_w(ch):
    if ch in "_ \u00a0":
        return 0.6
    c = ord(ch)
    if 33 <= c <= 126:
        return ASCII_W[c - 33]
    if HAN.match(ch):
        return 0.92
    return 1.0


def text_w(s, size=1):
    return sum(char_w(c) for c in str(s)) * size


def tokens(line):
    return [x for x in str(line or "").split() if x]


def shown(tok):
    return str(tok).replace("_", " ")


def underline(size):
    return max(6, round(size * 0.08))


def key_pad(i, n, ks):
    return (round(ks * 0.12) if i > 0 else 0) + (round(ks * 0.2) if i < n - 1 else 0)


# ---------- 优设标题黑缺字检查（读 TTF 的 cmap，不需要装任何库） ----------
def font_cmap(path):
    try:
        b = open(path, "rb").read()
    except OSError:
        return None
    n = struct.unpack(">H", b[4:6])[0]
    off = None
    for i in range(n):
        tag, _, o, _ = struct.unpack(">4sIII", b[12 + 16 * i:28 + 16 * i])
        if tag == b"cmap":
            off = o
    if off is None:
        return None
    sub = {}
    for j in range(struct.unpack(">H", b[off + 2:off + 4])[0]):
        _, _, so = struct.unpack(">HHI", b[off + 4 + 8 * j:off + 12 + 8 * j])
        sub.setdefault(struct.unpack(">H", b[off + so:off + so + 2])[0], off + so)
    codes = set()
    if 12 in sub:
        o = sub[12]
        for g in range(struct.unpack(">I", b[o + 12:o + 16])[0]):
            s, e, _ = struct.unpack(">III", b[o + 16 + 12 * g:o + 28 + 12 * g])
            codes.update(range(s, e + 1))
    elif 4 in sub:
        o = sub[4]
        x2 = struct.unpack(">H", b[o + 6:o + 8])[0]
        k = x2 // 2
        ends = struct.unpack(">%dH" % k, b[o + 14:o + 14 + x2])
        starts = struct.unpack(">%dH" % k, b[o + 16 + x2:o + 16 + 2 * x2])
        deltas = struct.unpack(">%dh" % k, b[o + 16 + 2 * x2:o + 16 + 3 * x2])
        ro = o + 16 + 3 * x2
        ranges = struct.unpack(">%dH" % k, b[ro:ro + x2])
        for i in range(k):
            for c in range(starts[i], ends[i] + 1):
                if c == 0xFFFF:
                    continue
                if ranges[i] == 0:
                    gid = (c + deltas[i]) & 0xFFFF
                else:
                    p = ro + 2 * i + ranges[i] + 2 * (c - starts[i])
                    gid = struct.unpack(">H", b[p:p + 2])[0]
                    gid = (gid + deltas[i]) & 0xFFFF if gid else 0
                if gid:
                    codes.add(c)
    return codes


CMAP = None


def missing_glyphs(s):
    if not CMAP:
        return []
    return sorted({c for c in str(s) if c not in "_ " and ord(c) not in CMAP})


# ---------- 版面（和 scenes.jsx 的 layout*() 一致） ----------
def layout_lines(spec, L):
    lines = [tokens(x) for x in spec.get("lines", [])]
    key = spec.get("key")
    ki = next((i for i, ts in enumerate(lines) if key in ts), -1) if key else -1
    alone = ki >= 0 and len(lines[ki]) == 1 and "keyGap" in L
    size = L["maxSize"]
    for i, ts in enumerate(lines):
        if i == ki and alone:
            continue
        u = 0
        for j, tok in enumerate(ts):
            if i == ki and tok == key:
                u += text_w(shown(tok)) * L["keyInline"] + key_pad(j, len(ts), 100) / 100 * L["keyInline"]
            else:
                u += text_w(shown(tok))
        if u > 0:
            size = min(size, L["width"] / u)
    raw = size
    size = int(size)
    ks = 0
    if ki >= 0:
        ks = int(min(L["keyMax"], L["width"] / text_w(shown(key)))) if alone else int(min(L["keyMax"], size * L["keyInline"]))
    hs = [round((ks if alone else max(size * 1.1, ks)) + underline(ks) * 2.5) if i == ki else round(size * 1.1) for i in range(len(lines))]
    gaps = [0 if i == 0 else (L["gap"] + L["keyGap"] if i == ki and alone else L["gap"]) for i in range(len(lines))]
    total = sum(hs) + sum(gaps)
    top = max(L["top"], round(L["centerY"] - total / 2)) if "centerY" in L else L["bottom"] - total
    return dict(lines=lines, key=key, ki=ki, alone=alone, size=size, raw=raw, ks=ks, total=total, top=top)


# ---------- 口播定时 ----------
def _norm(s):
    return re.sub(r"[\W_]+", "", str(s)).lower()


class Words:
    def __init__(self, path):
        W = json.load(open(path, encoding="utf-8"))
        if W and "t" not in W[0]:
            sys.exit("%s 不是 timeline_words.py 的输出（每条要有 t / end / text，单位秒）" % path)
        self.chars, self.idx, self.W = [], [], W
        for i, w in enumerate(W):
            for ch in _norm(w["text"]):
                self.chars.append(ch)
                self.idx.append(i)
        self.s = "".join(self.chars)

    def find(self, phrase, t0, t1):
        """在 [t0,t1] 里找 phrase → (起秒, 止秒, 实际文字, 是否近似, 出现次数)；找不到 None。"""
        m = re.match(r"^(.*?)(?:#(\d+))?$", str(phrase))
        p, nth = _norm(m.group(1)), int(m.group(2) or 1)
        if not p:
            return None
        lo = next((k for k, i in enumerate(self.idx) if self.W[i]["t"] >= t0), len(self.s))
        hi = next((k for k, i in enumerate(self.idx) if self.W[i]["t"] > t1), len(self.s))
        win = self.s[lo:hi]
        hits = [h.start() for h in re.finditer(re.escape(p), win)]
        if len(hits) >= nth:
            k = lo + hits[nth - 1]
            return self.W[self.idx[k]]["t"], self.W[self.idx[k + len(p) - 1]]["end"], p, False, len(hits)
        best, bk, bl = 0, None, len(p)
        for L in (len(p) - 1, len(p), len(p) + 1):
            for k in range(0, max(0, len(win) - L + 1)):
                r = difflib.SequenceMatcher(None, p, win[k:k + L]).ratio()
                if r > best:
                    best, bk, bl = r, k, L
        if bk is not None and best >= 0.6 and len(p) >= 2:
            k = lo + bk
            return self.W[self.idx[k]]["t"], self.W[self.idx[k + bl - 1]]["end"], win[bk:bk + bl], True, 0
        return None


class Seg:
    def __init__(self, arg, fps):
        m = re.match(r"^(.+)@(\d+)\+(\d+)(?::([AB]))?$", arg)
        if not m:
            sys.exit("参数格式应为 段落.jsx@起始帧+时长帧[:A|B]：%s" % arg)
        self.path, self.start, self.dur_f, lay = m.group(1), int(m.group(2)), int(m.group(3)), m.group(4)
        self.name = os.path.basename(self.path)
        self.fps, self.dur = fps, int(m.group(3)) / fps
        self.cues, self.warn, self.log = [], [], []
        if not os.path.exists(self.path):
            sys.exit("找不到段落文件：%s" % self.path)
        src = open(self.path, encoding="utf-8").read()
        sm = re.search(r"/\*SPEC\*/(.*?)/\*END\*/", src, re.S)
        self.spec = None
        if sm:
            try:
                self.spec = json.loads(sm.group(1))
            except ValueError as e:
                sys.exit("%s 的 SPEC 不是纯 JSON（键要加双引号、不能有注释和结尾逗号）：%s" % (self.name, e))
        if self.spec:
            self.layout = "B" if self.spec.get("scene") in FULL_SCENES else "A"
        else:
            self.layout = lay or "A"
        if self.spec and "useCurrentFrame" in src and "useVideoConfig" not in src:
            self.w("文件里用了 useCurrentFrame 却没读 useVideoConfig().fps：时间要用秒（t = frame / fps）")

    def w(self, msg):
        self.warn.append(msg)

    def c(self, t, kind, p=None):
        if t is not None:
            self.cues.append([round(t, 3), kind] + ([p] if p is not None else []))

    def inside(self, label, v):
        if isinstance(v, (int, float)) and not 0 <= v <= self.dur:
            self.w("%s 的时间 %.2f s 不在这段动效内（0–%.2f s）：段落位置写错了，或口播里那句在别的地方" % (label, v, self.dur))


def resolve(seg, words):
    """把口播换算成段内秒数，写回 seg.spec；返回改了几处。"""
    s = seg.spec
    base = seg.start / seg.fps
    t0, t1 = base - 0.6, base + seg.dur + 0.3
    alias = s.get("alias") or {}
    n = 0

    def one(phrase, label, after=None):
        nonlocal n
        r = words.find(phrase, max(t0, after) if after is not None else t0, t1)
        if not r:
            seg.w("%s「%s」在这段的口播里找不到（%.1f–%.1f s）。照口播原话改，或加 alias / say" % (label, phrase, base, base + seg.dur))
            return None, None
        st, en, got, approx, cnt = r
        if approx:
            seg.w("%s「%s」只找到相近的「%s」，确认是不是这一句（是的话把屏幕字或 alias 改成口播原话）" % (label, phrase, got))
        val = round(max(0.0, st - base - LEAD), 2)
        n += 1
        seg.log.append("    %-10s「%s」→ %.2f%s" % (label, phrase, val, "（近似：口播是「%s」）" % got if approx else ""))
        return val, st + 0.01

    def toks(field, out_key, label, two_d=False):
        v = s.get(field)
        if v is None:
            return
        lines = v if two_d else [v]
        res, after = [], None
        for li, line in enumerate(lines):
            row = []
            for tok in tokens(line):
                val, nxt = one(alias.get(tok, tok), "%s第%d行" % (label, li + 1) if two_d else label, after)
                row.append(val)
                if nxt is not None:
                    after = nxt
            res.append(row)
        s[out_key] = res if two_d else res[0]

    sc = s.get("scene")
    if sc in MC.SCENES:
        MC.resolve(s, one, toks)
        if sc == "reply":
            seg.read_span = MC.reply_read_span(s, words.find, base, seg.dur)
            if seg.read_span is None:
                seg.w("提示：口播里没念评论原文（或只念了一部分），字幕照常显示；确认这条评论是真实评论，不许编造")
        return n
    if sc in ("full", "lower"):
        toks("lines", "at", "lines", True)
    if sc == "list":
        toks("title", "titleAt", "title")
        after = None
        for i, it in enumerate(s.get("items") or []):
            if isinstance(it, str):
                it = s["items"][i] = {"text": it}
            if isinstance(it, dict):
                phrase = it.get("say") or alias.get(it.get("text"), it.get("text", ""))
                val, nxt = one(phrase, "第%d条" % (i + 1), after)
                if val is not None:
                    it["at"] = val
                    after = nxt
    if sc == "number":
        toks("label", "labelAt", "label")
        if s.get("value") is not None:
            v, _ = one(s.get("say") or alias.get(str(s["value"]), str(s["value"])), "数字")
            if v is not None:
                s["at"] = v
    if sc == "compare":
        toks("before", "beforeAt", "before")
        for k in ("strike", "after"):
            ph = s.get(k + "Say") or (alias.get(s.get("after"), re.sub(r"\s+", "", str(s.get("after", "")))) if k == "after" else None)
            if ph:
                v, _ = one(ph, k + "Say")
                if v is not None:
                    s[k + "At"] = v
    # 其他 xxxSay（通用写法）
    for k in list(s.keys()):
        if k.endswith("Say") and k not in ("strikeSay", "afterSay") and isinstance(s[k], str):
            v, _ = one(s[k], k)
            if v is not None:
                s[k[:-3] + "At"] = v
    return n


def write_spec(seg):
    src = open(seg.path, encoding="utf-8").read()
    new = re.sub(r"/\*SPEC\*/.*?/\*END\*/", lambda m: "/*SPEC*/ " + json.dumps(seg.spec, ensure_ascii=False) + " /*END*/", src, count=1, flags=re.S)
    open(seg.path, "w", encoding="utf-8").write(new)


# ---------- 字段检查 ----------
COMMON = {"scene", "alias"}
SCHEMA = {
    "full": {"lines", "key", "at"},
    "lower": {"lines", "key", "at"},
    "number": {"value", "prefix", "suffix", "from", "countDur", "say", "at", "label", "labelAt"},
    "list": {"title", "titleAt", "items"},
    "compare": {"labels", "before", "beforeAt", "strikeSay", "strikeAt", "after", "afterSay", "afterAt"},
}
SCHEMA.update({k: v - COMMON for k, v in MC.SCHEMA.items()})
ITEM = {"text", "say", "at"}


def lint(seg):
    s = seg.spec
    sc = s.get("scene")
    if sc not in SCHEMA:
        near = difflib.get_close_matches(str(sc), SCHEMA.keys(), 1)
        seg.w("scene「%s」不认识%s" % (sc, "，是不是「%s」" % near[0] if near else "；可用：" + " ".join(SCHEMA)))
        return False
    if sc in MC.SCENES:
        return True  # 通用模块的字段检查在 modules_check.py
    allowed = COMMON | SCHEMA[sc]
    for k in s:
        if k not in allowed:
            near = difflib.get_close_matches(k, allowed, 1, 0.6)
            seg.w("字段「%s」不认识%s，会被忽略" % (k, "，是不是「%s」" % near[0] if near else "（%s 可用：%s）" % (sc, " ".join(sorted(allowed)))))
    if sc == "list":
        for i, it in enumerate(s.get("items") or []):
            if isinstance(it, dict):
                for k in it:
                    if k not in ITEM:
                        seg.w("items 第 %d 条的字段「%s」不认识（可用：text say at）" % (i + 1, k))
    if not isinstance(s.get("alias", {}), dict):
        seg.w("alias 要写成 {\"屏幕上的词\":\"口播里的说法\"}")
    return True


def glyphs(seg, text, where):
    miss = missing_glyphs(text)
    if miss:
        seg.w("%s里的「%s」优设标题黑没有这个字，画面上会变成别的字体。换个说法或换成常用字" % (where, "".join(miss)))


def need_times(seg, arr, label):
    flat = [x for row in (arr or []) for x in (row if isinstance(row, list) else [row])]
    if not flat or any(not isinstance(x, (int, float)) for x in flat):
        seg.w("%s 还没定时（没给 --words，或有词没找到）：画面会按每 0.3 秒一个词排" % label)
        return []
    for x in flat:
        seg.inside(label, x)
    for a, b in zip(flat, flat[1:]):
        if b < a:
            seg.w("%s 的时间有先后颠倒（%.2f 在 %.2f 后面）：词序要和说的顺序一致" % (label, b, a))
            break
    return flat


# ---------- 各场景：检查 + 音效 ----------
def scene_lines(seg, s, L, name):
    lines = s.get("lines") or []
    lo, hi = (2, 4) if name == "full" else (1, 2)
    if not lo <= len(lines) <= hi:
        seg.w("%s 写了 %d 行，这个场景按 %d–%d 行设计；多了拆成两段" % (name, len(lines), lo, hi))
    for i, ln in enumerate(lines):
        glyphs(seg, ln, "第 %d 行" % (i + 1))
    g = layout_lines(s, L)
    key = s.get("key")
    if key and g["ki"] < 0:
        seg.w("key「%s」不是 lines 里用空格分开的某个词。把关键词在 lines 里单独用空格隔开" % key)
    if not key and name == "full":
        seg.w("提示：full 没写 key，没有放大的关键词，其余字也不会变淡")
    if g["raw"] < L["minSize"]:
        seg.w("字放不下：字号要缩到 %d（最小 %d）。删字或拆成两段；否定词、数字和单位不能删" % (g["raw"], L["minSize"]))
    if g["alone"] and g["ks"] < g["size"] * 1.15:
        seg.w("提示：关键词那行太长，放大后只有 %d（普通字 %d），不够醒目。关键词尽量 2–5 个字" % (g["ks"], g["size"]))
    if name == "full" and g["top"] + g["total"] > L["bottom"]:
        seg.w("大字排到 y=%d，超过 %d（底部是平台标题区）。删一行" % (g["top"] + g["total"], L["bottom"]))
    if name == "lower" and g["top"] < L["top"]:
        seg.w("底部大字从 y=%d 开始，高过 %d，会压到下巴。改成 1 行或删字" % (g["top"], L["top"]))
    at = s.get("at")
    need_times(seg, at, "lines")
    key_at = None
    for i, ts in enumerate(g["lines"]):
        row = at[i] if isinstance(at, list) and i < len(at) and isinstance(at[i], list) else []
        for j, tok in enumerate(ts):
            v = row[j] if j < len(row) else None
            if tok == key and i == g["ki"]:
                key_at = v
                seg.c(v, "pop")
            else:
                seg.c(v, "tiny")
    if isinstance(key_at, (int, float)) and key_at > seg.dur - 0.5:
        seg.w("关键词在 %.2f s 才出现，离这段结束不到 0.5 s，来不及停住。把这段往后延长" % key_at)


def scene_number(seg, s):
    L = LAYOUT["number"]
    v = s.get("value")
    if v is None:
        seg.w("number 缺 value（字符串，如 \"6000\"）")
        return
    if not re.match(r"^-?\d+(\.\d+)?$", str(v)):
        seg.w("提示：value「%s」不是纯数字，不会滚动，只放大出现" % v)
    head = str(s.get("prefix", "")) + str(v)
    glyphs(seg, head + str(s.get("suffix", "")) + str(s.get("label", "")), "数字和说明")
    units = text_w(head) + (text_w(s["suffix"]) * L["suffix"] + 0.06 if s.get("suffix") else 0)
    size = min(L["maxSize"], L["width"] / max(units, 0.1))
    if size < L["minSize"]:
        seg.w("数字太长：字号只有 %d（最小 %d）。单位放进 label，或改成「万」「亿」" % (size, L["minSize"]))
    lab = tokens(s.get("label"))
    if lab:
        ls = min(L["labelMax"], L["width"] / text_w("".join(map(shown, lab))))
        if ls < L["labelMin"]:
            seg.w("说明「%s」太长：字号只有 %d（最小 %d）。删字" % (s["label"], ls, L["labelMin"]))
        for x in need_times(seg, s.get("labelAt"), "label"):
            seg.c(x, "tiny")
    at = s.get("at")
    if not isinstance(at, (int, float)):
        seg.w("数字还没定时：写 say（口播里说这个数的几个字），跑脚本时带 --words")
    else:
        seg.inside("数字", at)
        seg.c(at, "pop")


def scene_list(seg, s):
    L = LAYOUT["list"]
    items = s.get("items") or []
    if not 2 <= len(items) <= 4:
        seg.w("清单 %d 条，按 2–4 条设计；多了拆成两段" % len(items))
    title = tokens(s.get("title"))
    if title:
        glyphs(seg, s["title"], "标题")
        ts = min(L["titleMax"], L["width"] / text_w("".join(map(shown, title))))
        if ts < L["titleMin"]:
            seg.w("标题太长：字号只有 %d（最小 %d）" % (ts, L["titleMin"]))
        for x in need_times(seg, s.get("titleAt"), "title"):
            seg.c(x, "tiny")
    size, prev = L["maxSize"], None
    for i, it in enumerate(items):
        if isinstance(it, str):
            it = {"text": it}
        if not it.get("text"):
            seg.w("第 %d 条没有 text" % (i + 1))
            continue
        glyphs(seg, it["text"], "第 %d 条" % (i + 1))
        size = min(size, L["width"] / (text_w(shown(it["text"])) + L["idx"]))
        at = it.get("at")
        if not isinstance(at, (int, float)):
            seg.w("第 %d 条还没定时（写 say，带 --words 跑）" % (i + 1))
            continue
        seg.inside("第 %d 条" % (i + 1), at)
        if prev is not None and at <= prev:
            seg.w("第 %d 条的时间不晚于上一条：条目要按说的先后排" % (i + 1))
        prev = at
        seg.c(at, "pop")
    if size < L["minSize"]:
        seg.w("清单最长那条放不下：字号只有 %d（最小 %d）。每条压到 8 个字以内" % (size, L["minSize"]))
    rowh = round(size * 1.1 + underline(size) * 1.5)
    total = (round(min(L["titleMax"], 1e9) * 1.1) + L["titleGap"] if title else 0) + len(items) * rowh + max(0, len(items) - 1) * L["gap"]
    if L["centerY"] + total / 2 > 1400:
        seg.w("清单排到 y=%d，超过 1400（底部平台标题区）。减条目" % (L["centerY"] + total / 2))


def scene_compare(seg, s):
    L = LAYOUT["compare"]
    labels = s.get("labels", ["以前", "现在"])
    if not (isinstance(labels, list) and len(labels) == 2):
        seg.w("labels 要两个，如 [\"以前\",\"现在\"]")
    if not s.get("before") or not s.get("after"):
        seg.w("compare 要有 before（被划掉的一行）和 after（强调的一行）")
        return
    glyphs(seg, s["before"] + s["after"], "对比")
    b = tokens(s["before"])
    bs = min(L["beforeMax"], L["width"] / text_w("".join(map(shown, b))))
    if bs < L["beforeMin"]:
        seg.w("before「%s」太长：字号只有 %d（最小 %d）" % (s["before"], bs, L["beforeMin"]))
    a = shown(re.sub(r"\s+", "", s["after"]))
    asz = min(L["afterMax"], L["width"] / text_w(a))
    if asz < L["afterMin"]:
        seg.w("after「%s」太长：字号只有 %d（最小 %d）。after 尽量 2–6 个字" % (s["after"], asz, L["afterMin"]))
    bt = need_times(seg, s.get("beforeAt"), "before")
    for x in bt:
        seg.c(x, "tiny")
    st, at = s.get("strikeAt"), s.get("afterAt")
    if not isinstance(st, (int, float)):
        seg.w("没定划掉的时间：写 strikeSay（说到转折的那几个字，如「但是现在」）")
    if not isinstance(at, (int, float)):
        seg.w("after 还没定时（写 afterSay，或让 after 就是口播原话）")
    if isinstance(st, (int, float)):
        seg.inside("strikeAt", st)
        if bt and st <= bt[-1]:
            seg.w("strikeAt=%.2f 不晚于 before 最后一个词（%.2f）：先出现才能划掉" % (st, bt[-1]))
        seg.c(st, "scribble", 0.3)
    if isinstance(at, (int, float)):
        seg.inside("afterAt", at)
        if isinstance(st, (int, float)) and at < st:
            seg.w("afterAt=%.2f 早于 strikeAt=%.2f：先划掉再出现「现在」" % (at, st))
        seg.c(at, "pop")


def check_segment(seg):
    s = seg.spec
    if not lint(seg):
        return
    sc = s["scene"]
    try:
        if sc in ("full", "lower"):
            scene_lines(seg, s, LAYOUT[sc], sc)
        elif sc == "number":
            scene_number(seg, s)
        elif sc == "list":
            scene_list(seg, s)
        elif sc == "compare":
            scene_compare(seg, s)
        elif sc == "reply":
            ws, cs = MC.check_reply(s, seg.dur, MLAYOUT)
            seg.warn += ws
            seg.cues += cs
        elif sc == "evidence":
            ws, cs, texts = MC.check_evidence(s, seg.dur, MLAYOUT, lambda x: text_w(x))
            seg.warn += ws
            seg.cues += cs
            for where, txt in texts:
                glyphs(seg, txt, where)
    except (KeyError, TypeError, AttributeError) as e:
        seg.w("SPEC 写法不对（%s）。对照 references/scenes.md 的示例改" % e)


def main():
    global ASCII_W, LAYOUT, CMAP, MLAYOUT
    ap = argparse.ArgumentParser(description="极简大字风：SPEC 定时 + 检查 + 生成音效 cues")
    ap.add_argument("segments", nargs="+", help="段落.jsx@起始帧+时长帧[:A|B]")
    ap.add_argument("--words", help="timeline_words.py 的输出 tl_words.json")
    ap.add_argument("--fps", type=float, default=30)
    ap.add_argument("--total-frames", type=int)
    ap.add_argument("--voice-median", type=float, default=-30.4)
    ap.add_argument("--seed", help="音效随机种子，用视频名")
    ap.add_argument("--extra", help="手写动效的 cues（sfx_bed.py 的 groups 格式）")
    ap.add_argument("-o", "--out", default="cues.json")
    a = ap.parse_args()
    segs = sorted((Seg(x, a.fps) for x in a.segments), key=lambda g: g.start)
    near = os.path.dirname(os.path.abspath(segs[0].path))
    ASCII_W, LAYOUT, CMAP = load_widths(near), load_layout(near), font_cmap(FONT)
    MLAYOUT = MC.load_layout(find_mg("modules.jsx", near))
    words = None
    if a.words:
        if not os.path.exists(a.words):
            sys.exit("找不到 %s：先跑 timeline_words.py" % a.words)
        words = Words(a.words)
    for g in segs:
        if not g.spec:
            continue
        if words and g.spec.get("scene") in ALL_SCENES and resolve(g, words):
            write_spec(g)
        check_segment(g)
    # 整屏大字 ↔ 人物 切换处的嗖声；整屏大字之间紧挨着时不加
    for g in segs:
        if g.layout != "B":
            continue
        if not any(h.layout == "B" and abs(h.start + h.dur_f - g.start) <= 1 for h in segs if h is not g):
            g.c(-0.22, "whoosh")
        if not any(h.layout == "B" and abs(g.start + g.dur_f - h.start) <= 1 for h in segs if h is not g):
            g.c(g.dur - 0.22, "whoosh")
    # 整片规则
    film = []
    specs = [g for g in segs if g.spec]
    for x, y in zip(specs, specs[1:]):
        if x.spec.get("scene") == y.spec.get("scene"):
            film.append("%s 和 %s 连着用了同一个场景 %s，换一个（见 references/scenes.md）" % (x.name, y.name, x.spec.get("scene")))
    for x, y in zip(segs, segs[1:]):
        if y.start < x.start + x.dur_f - 1:
            film.append("%s 和 %s 在时间线上重叠了（同一条 V2 轨放不下）" % (x.name, y.name))
    run, runs = [], []
    for g in segs:
        if g.layout == "B" and run and g.start - (run[-1].start + run[-1].dur_f) <= 1:
            run.append(g)
        else:
            if run:
                runs.append(run)
            run = [g] if g.layout == "B" else []
    if run:
        runs.append(run)
    for r in runs:
        d = (r[-1].start + r[-1].dur_f - r[0].start) / a.fps
        if d > 12.5:
            film.append("提示：整屏大字从 %s 到 %s 连续 %.1f 秒，中间切回一次人物" % (r[0].name, r[-1].name, d))
    # 输出
    groups, bad = [], 0
    rank = {"pop": 3, "whoosh": 3, "ding": 3, "scribble": 2, "marker": 2, "swish": 2, "typing": 1, "tiny": 1}
    for g in segs:
        g.cues.sort(key=lambda c: c[0])
        kept = []
        for c in g.cues:  # 相差 < 0.08 s 的两个音效只留较响的
            if kept and c[0] - kept[-1][0] < 0.08:
                if rank.get(c[1], 0) > rank.get(kept[-1][1], 0):
                    kept[-1] = c
                continue
            kept.append(c)
        g.cues = kept
        groups.append({"name": g.name, "startFrame": g.start, "cues": g.cues})
        sc = g.spec.get("scene") if g.spec else "（手写，音效见 --extra）"
        print("%-22s @%5d +%4d  %s  %s  %d 个音效" % (g.name, g.start, g.dur_f, "整屏" if g.layout == "B" else "叠在人物上", sc, len(g.cues)))
        if g.log:
            print("    口播定时（已写回 %s）：" % g.name)
            for line in g.log:
                print(line)
        if getattr(g, "read_span", None):
            r0, r1 = g.read_span
            print("    字幕：博主念评论原文 %.2f–%.2f s（时间线秒），这段字幕卡 opacity 0；之后的回答照常显示字幕" % (r0, r1))
        print("    " + "  ".join("%.2f %s%s" % (c[0], c[1], " %s" % c[2] if len(c) > 2 else "") for c in g.cues))
        for w in g.warn:
            hint = w.startswith("提示")
            bad += 0 if hint else 1
            print(("    · " if hint else "    ⚠ ") + w)
    if film:
        print("整片：")
        for w in film:
            hint = w.startswith("提示")
            bad += 0 if hint else 1
            print(("    · " if hint else "    ⚠ ") + w)
    if CMAP is None:
        print("· 没读到 %s，跳过缺字检查" % FONT)
    if a.extra:
        groups += json.load(open(a.extra, encoding="utf-8")).get("groups", [])
    total = a.total_frames or max(g.start + g.dur_f for g in segs)
    out = {"fps": a.fps, "totalFrames": total, "voiceMedian": a.voice_median, "groups": groups}
    if a.seed:
        out["seed"] = a.seed
    json.dump(out, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("写入 %s：%d 组，%d 个音效；⚠ %d 条%s" % (a.out, len(groups), sum(len(x["cues"]) for x in groups), bad,
                                         "（必须处理到 0 才往下）" if bad else "，可以往下做"))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
