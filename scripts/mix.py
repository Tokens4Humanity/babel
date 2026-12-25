"""Publish only reviewed Realtime takes. One stereo WAV per reusable line and delivery."""
import argparse
import hashlib
import json
from pathlib import Path
import wave
import numpy as np
from voice import LINES, ROOT, ROLES, requests, MODEL, archived

RATE = 24000
FOLDER = ROOT / "raw/voices/realtime"
DEST = ROOT / "research/voices/v1"


def take(role, index):
    path = FOLDER / f"{role}-{index}.wav"
    words = LINES["minister" if role == "minister" else "response"][index]
    code = hashlib.sha256(json.dumps([MODEL, list(requests(*ROLES[role], words))]).encode()).hexdigest()
    source = archived(path.name,code)
    if source:
        path = source
    elif not path.exists() or path.with_suffix(".sha256").read_text() != code:
        raise ValueError(f"Missing current take for {path.name}")
    with wave.open(str(path)) as w:
        assert w.getparams()[:3] == (1, 2, RATE)
        samples = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(float)
    active = np.where(np.abs(samples) > np.max(np.abs(samples)) * .016)[0]
    samples = samples[max(0, active[0]-1440):active[-1]+2400]
    return samples / np.sqrt(np.mean(samples**2))


def align(a, size):
    """Match response duration with overlapping, waveform-aligned grains."""
    window, hop, search = 960, 480, 210
    if len(a)==size or len(a)<2*window:
        return a
    target=np.zeros(size+window)
    target[:window]=a[:window]
    blend=np.linspace(0,1,hop)
    for i in range(hop,size,hop):
        center=min(len(a)-window,round(i*(len(a)-window)/(size-hop)))
        lo,hi=max(0,center-search),min(len(a)-window,center+search)
        reference=target[i:i+hop]
        area=a[lo:hi+hop]
        power=np.cumsum(np.r_[0,area**2])
        score=np.correlate(area,reference)/np.sqrt(power[hop:]-power[:-hop]+1e-6)
        start=lo+int(np.argmax(score))
        target[i:i+hop]=reference*(1-blend)+a[start:start+hop]*blend
        target[i+hop:i+window]=a[start+hop:start+window]
    return target[:size]


def mix(inputs, crowd=False):
    """Keep the soloist centered. Scatter group entrances and pitches under a stereo tail."""
    rng = np.random.default_rng(20261225)
    if crowd:
        common=round(np.mean([len(a) for a in inputs]))
        inputs=[align(a,common) for a in inputs]
    n = max(map(len, inputs))
    dry = np.zeros((int(1.2*n)+RATE, 2))
    for i in range(22 if crowd else 1):
        a = inputs[i % len(inputs)]
        pitch = np.clip(rng.normal(1, .025), .90, 1.10) if crowd and i>1 else 1
        length = n*.55+len(a)*.45 if crowd else n
        y = np.interp(np.arange(0,len(a),pitch*len(a)/length),np.arange(len(a)),a)
        at = int(RATE * rng.uniform(.0,.072)) if crowd else 0
        angle = rng.uniform(.08,1.49) if crowd else np.pi/4
        dry[at:at+len(y)] += np.outer(y,[np.cos(angle),np.sin(angle)])*(3.7 if i<2 else 1)
    t = np.arange(2*RATE)/RATE
    stereo = []
    for channel in dry.T:
        ir = rng.normal(size=len(t))*np.exp(-3.3*t)*np.clip((t-.034)*25,0,1)
        ir = np.convolve(ir,[.15,.35,.35,.15],mode="same")
        ir *= (.31 if crowd else .32) / np.linalg.norm(ir)
        for delay, gain in [(.024,.18),(.05,.13),(.082,.08)]:
            ir[int(delay*RATE)+rng.integers(65)] += gain
        ir[0]=1
        size = len(channel)+len(ir)-1
        stereo.append(np.fft.irfft(np.fft.rfft(channel,size)*np.fft.rfft(ir,size),size))
    signal = np.column_stack(stereo)[:int(n*1.07+RATE*1.45)]
    signal[-2400:] *= np.linspace(1,0,2400)[:,None]
    return (signal * min(28200/np.max(np.abs(signal)),3900/np.sqrt(np.mean(signal[:n]**2)))).astype("<i2")


def publish(scene):
    results = {}
    for key in dict.fromkeys(LINES["scenes"][scene]):
        index = int(key[1:])
        roles = {"m":["minister"], "s":["first"], "r":["first","second"]}[key[0]]
        sources = [take(role,index) for role in roles]
        results[key] = mix(sources,key.startswith("r"))
    DEST.mkdir(exist_ok=True)
    for key, pcm in results.items():
        with wave.open(str(DEST / (key+".wav")),"wb") as w:
            w.setparams((2,2,RATE,0,"NONE","NONE"))
            w.writeframes(pcm.tobytes())


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reviewed", required=True, choices=LINES["scenes"])
    publish(parser.parse_args().reviewed)
