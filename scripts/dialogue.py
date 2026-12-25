"""Join approved takes before delivery. Browsers need one native audio element."""
import json
from pathlib import Path
import subprocess
import wave
import imageio_ffmpeg
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT/"public/voices"
order = json.loads((ROOT/"data/mass-order.json").read_text())
scenes = json.loads((ROOT/"data/mass-voices.json").read_text())["scenes"]
rate = 24000


def render(name, parts):
    tracks = []
    for key in parts:
        with wave.open(str(ASSETS/(key+".wav"))) as clip:
            assert clip.getparams()[:3] == (2,2,rate)
            tracks.append(np.frombuffer(clip.readframes(clip.getnframes()),dtype='<i2').reshape(-1,2))
    offsets=[0]
    for track in tracks[:-1]:
        offsets.append(offsets[-1]+len(track)-int(rate*1.10))
    pcm = np.zeros((offsets[-1]+len(tracks[-1]),2),dtype=np.int32)
    for start,track in zip(offsets,tracks):
        pcm[start:start+len(track)] += track
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-y','-f','s16le','-ar',str(rate),'-ac','2','-i','-',
                    '-map_metadata','-1','-c:a','libmp3lame','-b:a','112k',str(ASSETS/(name+'.mp3'))],
                   input=pcm.clip(-32767,32767).astype('<i2').tobytes(),check=True)
    return [round(n/rate,3) for n in offsets]


used = [r['scene'] for r in order if 'scene' in r]
for scene in dict.fromkeys(used):
    render(scene,scenes[scene])
timeline = render('dialogue',[line for scene in used for line in scenes[scene]])
(ROOT/"data/dialogue-times.json").write_text(json.dumps(timeline,indent=2)+'\n')
(ROOT/"scripts/media-sizes.mjs").write_text("export default "+json.dumps({"/voices/"+p.name:p.stat().st_size for p in sorted(ASSETS.glob("*.*"))},indent=2)+";\n")
