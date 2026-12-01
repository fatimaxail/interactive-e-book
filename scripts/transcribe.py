# تفريغ تسجيلات القصة بـ Whisper (faster-whisper) محليًا، بلا إنترنت بعد تنزيل النموذج أول مرة
import json, sys, time
from pathlib import Path
from faster_whisper import WhisperModel
import av, numpy as np

def load(path):
    # فكّ الصوت مباشرة بـ av (يتجنّب خطأ metadata_errors في الإصدارات الحديثة من av)
    with av.open(str(path)) as c:
        rs = av.AudioResampler(format="s16", layout="mono", rate=16000)
        out = []
        for fr in c.decode(audio=0):
            for r in rs.resample(fr):
                out.append(r.to_ndarray().reshape(-1))
        for r in rs.resample(None):
            out.append(r.to_ndarray().reshape(-1))
    return np.concatenate(out).astype(np.float32) / 32768.0

ROOT = Path(__file__).resolve().parent.parent
AUDIO = ROOT / "audio"
OUT = ROOT / "docs" / "transcripts.json"
MODEL = sys.argv[1] if len(sys.argv) > 1 else "large-v3-turbo"

files = sorted(AUDIO.glob("*.mp3"))
done = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
print(f"النموذج: {MODEL} — عدد الملفات: {len(files)} — منجز سابقًا: {len(done)}")
model = WhisperModel(MODEL, device="cpu", compute_type="int8")
t0 = time.time()
for i, f in enumerate(files, 1):
    if f.stem in done:
        continue
    segs, _ = model.transcribe(load(f), language="ar", beam_size=5, vad_filter=False,
                               initial_prompt="قصة أطفال بالعربية الفصحى.")
    done[f.stem] = " ".join(s.text.strip() for s in segs).strip()
    OUT.write_text(json.dumps(done, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"[{i}/{len(files)}] {f.stem}: {done[f.stem]}")
print(f"انتهى في {round((time.time()-t0)/60,1)} دقيقة → {OUT}")
