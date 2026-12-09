#!/usr/bin/env python3
"""降级方案：ChatCut 云端转写失败（代理/网络报错）时，用本机 faster-whisper 转写，输出和 ChatCut 转写同格式的 words.json。

用法: <装了 faster-whisper 的 python> local_transcribe.py <媒体> -o words.json [--model small] [--lang zh]

输出: [{"start": 毫秒, "end": 毫秒, "text": "字"}]，按时间排好，直接给 islands.py / build_cut.py / timeline_words.py 用。
注意:
  - 这是降级方案：准确度一般不如 ChatCut 云端转写，同音错字更多，字幕和画面文字要按语义通读改字。
  - ChatCut 里没有这份转写，所以没有自动字幕卡片：字幕的处理见 references/sfx-and-captions.md「转写失败时」。
  - 本机没装 faster-whisper 时先问用户再装（pip install faster-whisper，第一次运行会下载模型）。
  - 脚本用提示词引导输出简体；偶尔仍有繁体字，按语义改。
"""
import argparse, json, sys
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def main():
    ap = argparse.ArgumentParser(description="本机 faster-whisper 转写（ChatCut 云端转写失败时的降级方案）")
    ap.add_argument("media")
    ap.add_argument("-o", "--out", default="words.json")
    ap.add_argument("--model", default="small", help="tiny / base / small / medium（越大越准越慢）")
    ap.add_argument("--lang", default="zh")
    a = ap.parse_args()
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        sys.exit("这个 python 里没有 faster-whisper。先问用户要不要安装（pip install faster-whisper），"
                 "或换成装了它的 python（例如某个 venv 里的 python）来跑本脚本。")
    model = WhisperModel(a.model, device="cpu", compute_type="int8")
    segs, info = model.transcribe(a.media, language=a.lang, word_timestamps=True, vad_filter=True,
                                  initial_prompt="以下是普通话的句子，使用简体中文。")
    words = []
    for s in segs:
        for w in s.words or []:
            t = w.word.strip()
            if t:
                words.append({"start": int(round(w.start * 1000)), "end": int(round(w.end * 1000)), "text": t})
    json.dump(words, open(a.out, "w", encoding="utf-8"), ensure_ascii=False)
    print("写入 %s：%d 个词，时长 %.1f s（本机 faster-whisper %s，降级方案，记得按语义改错字）" % (a.out, len(words), info.duration, a.model))


if __name__ == "__main__":
    main()
