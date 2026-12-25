"""Contract checks with a fake WebSocket, no key, provider or generated voice required."""
import asyncio
import base64
import json
from pathlib import Path
import sys
import wave
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from voice import LINES,render


class Fake:
    def __init__(self, transcript):
        self.events = []
        self.transcript = transcript

    async def send(self,data):
        self.events.append(json.loads(data))

    async def __aiter__(self):
        yield json.dumps(dict(type="response.output_audio.delta",delta=base64.b64encode(bytes(100)).decode()))
        yield json.dumps(dict(type="response.output_audio_transcript.done",transcript=self.transcript))
        yield json.dumps(dict(type="response.done",response={"status":"completed"}))


line=LINES['minister'][0]
s=Fake(line)
assert asyncio.run(render(s,"minister",line))==bytes(100)
assert [e['type'] for e in s.events]==['session.update','conversation.item.create','response.create']
assert s.events[0]['session']['audio']['output']['voice']=='cedar'
assert s.events[1]['item']['content'][0]['text']==line
try:
    asyncio.run(render(Fake("Wrong line"),"minister",line))
except RuntimeError as err:
    assert 'mismatch' in str(err)
else:
    raise AssertionError("Mismatched transcript accepted")
for f in Path("research/voices/v1").glob("*.wav"):
    assert any(f.stem in scene for scene in LINES["scenes"].values())
    with wave.open(str(f)) as w:
        assert w.getparams()[:3]==(2,2,24000) and w.getnframes()>24000
print("Speech event, transcript and format checks passed")
