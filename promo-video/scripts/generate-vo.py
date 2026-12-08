import asyncio
import json
import subprocess
from pathlib import Path
import edge_tts

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "vo"
RAW_DIR = Path(__file__).resolve().parent.parent / "scripts" / "_vo_raw"
OUT_DIR.mkdir(parents=True, exist_ok=True)
RAW_DIR.mkdir(parents=True, exist_ok=True)

# Natural, unhurried, punchy voiceover lines (NO forced speedup / NO cutoff!)
# (id, start_frame, voice, rate, pitch, text)
CLIPS = [
    ("vo_01_hook", 6, "zh-CN-YunjianNeural", "+6%", "+2Hz", "这句我认！不代表！极其极佳！"),
    ("vo_02_rage", 94, "zh-CN-YunjianNeural", "+18%", "+5Hz", "你肯定受够了 AI 味，来粉碎它们吧！"),
    ("vo_03_title", 186, "zh-CN-YunjianNeural", "+5%", "+2Hz", "八股弹反，AI 味粉碎机！一刀斩碎所有废话！"),
    # 四个 Boss 只念名字！干脆利落霸气登场
    ("vo_04_fish", 306, "zh-CN-YunxiNeural", "+6%", "+0Hz", "大肥鱼！"),
    ("vo_05_dragon", 366, "zh-CN-YunyangNeural", "+6%", "+0Hz", "防御龙！"),
    ("vo_06_cat", 426, "zh-CN-XiaoyiNeural", "+6%", "+8Hz", "极其猫！"),
    ("vo_07_claude", 486, "zh-CN-YunxiNeural", "+6%", "-5Hz", "限流克！"),
    # 实机连弹 + 红光闪避
    ("vo_08_parry1", 568, "zh-CN-YunjianNeural", "+8%", "+4Hz", "少扯黑话！"),
    ("vo_09_parry2", 622, "zh-CN-YunjianNeural", "+8%", "+6Hz", "没收破折号！"),
    ("vo_10_dodge", 670, "zh-CN-YunjianNeural", "+8%", "+6Hz", "不接！"),
    # 失衡 100% 动漫处决
    ("vo_11_exec", 706, "zh-CN-YunjianNeural", "+6%", "+7Hz", "把四百行代码给我写全！"),
    # WIPEOUT + 终幕 CTA
    ("vo_12_wipeout", 788, "zh-CN-YunjianNeural", "+4%", "+2Hz", "AI 味彻底清零！"),
    ("vo_13_cta", 856, "zh-CN-YunjianNeural", "+4%", "+2Hz", "八股弹反，AI 味粉碎机！一刀退格，专治 AI 废话病！"),
]


def probe_duration(filepath: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(filepath),
        ],
        text=True,
    ).strip()
    return float(out)


def polish_clip(raw_path: Path, out_path: Path) -> float:
    # Strip ONLY true digital silence (-55dB) at start/end, then append 180ms safety buffer so ZERO words ever clip!
    af = (
        "silenceremove=start_periods=1:start_threshold=-55dB:start_duration=0.015,"
        "areverse,"
        "silenceremove=start_periods=1:start_threshold=-55dB:start_duration=0.015,"
        "areverse,"
        "highpass=f=110,"
        "equalizer=f=3000:t=q:w=1.3:g=4.5,"
        "acompressor=threshold=-16dB:ratio=3.2:attack=5:release=70:makeup=5,"
        "alimiter=limit=0.95,"
        "apad=pad_dur=0.18"
    )
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(raw_path),
            "-af",
            af,
            "-ar",
            "44100",
            "-ac",
            "2",
            str(out_path),
        ]
    )
    return probe_duration(out_path)


async def synth_one(item):
    cid, start_frame, voice, rate, pitch, text = item
    raw_mp3 = RAW_DIR / f"{cid}.mp3"
    out_wav = OUT_DIR / f"{cid}.wav"
    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
    await comm.save(str(raw_mp3))
    final_dur = polish_clip(raw_mp3, out_wav)
    return {
        "id": cid,
        "startFrame": start_frame,
        "durationSec": round(final_dur, 3),
        "durationFrames": int(final_dur * 30) + 2,
        "voice": voice,
        "text": text,
    }


async def main():
    results = await asyncio.gather(*(synth_one(c) for c in CLIPS))
    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    for r in results:
        print(
            f"{r['id']:15s} | f={r['startFrame']:3d} -> {r['startFrame'] + r['durationFrames']:3d} "
            f"({r['durationSec']:.2f}s, {r['durationFrames']:3d}f) | {r['text']}"
        )


if __name__ == "__main__":
    asyncio.run(main())
