"""Generate offline voice candidates for review with the OpenAI Realtime API."""
import argparse
import asyncio
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import wave

ROOT = Path(__file__).resolve().parents[1]
LINES = json.loads((ROOT / "data/mass-voices.json").read_text())
MODEL = "gpt-realtime-2.1-mini"
ROLES = {
    "minister": ("cedar", "A warm, measured priest addressing a congregation."),
    "first": ("echo", "A man answering the celebrant with calm conviction."),
    "second": ("marin", "A woman answering the celebrant with calm conviction."),
}


def requests(voice, direction, words):
    yield {"type": "session.update", "session": {
        "type": "realtime", "output_modalities": ["audio"],
        "instructions": "Speak only the supplied English line exactly as written. "
                        "No introduction, music or effects. " + direction,
        "audio": {"input":{"format":{"type":"audio/pcm","rate":24000},"turn_detection":{"type":"server_vad"}}, "output": {"voice": voice, "format": {"type": "audio/pcm", "rate": 24000}}}
    }}
    yield {"type": "conversation.item.create", "item": {
        "type": "message", "role": "user", "content": [{"type": "input_text", "text": words}]
    }}
    yield {"type": "response.create"}


def normalize(s):
    return re.sub(r"[^a-z]", "", s.lower())


async def render(socket, role, words):
    for event in requests(*ROLES[role], words):
        await socket.send(json.dumps(event))
    audio, transcript = bytearray(), ""
    async for msg in socket:
        e = json.loads(msg)
        kind = e["type"]
        if kind == "response.output_audio.delta":
            audio.extend(base64.b64decode(e["delta"], validate=True))
        elif kind == "response.output_audio_transcript.done":
            transcript = e["transcript"]
        elif kind == "error":
            error=e["error"]
            detail = str(error.get("message", ""))
            for k in ("OPENAI_API_KEY","OPENROUTER_API_KEY"):
                if os.getenv(k):
                    detail=detail.replace(os.getenv(k), "[private]")
            print("API error",error.get("param"),re.sub(r"sk-[^ ]+", "[private]", detail)[:300])
            raise RuntimeError(error.get("code", "Realtime API error"))
        elif kind == "response.done":
            if e["response"]["status"] != "completed" or not audio:
                raise RuntimeError("Incomplete audio")
            if normalize(words) != normalize(transcript):
                raise RuntimeError("Transcript mismatch. Candidate rejected.")
            return audio
    raise RuntimeError("Stream closed before completion")


def archived(name, digest):
    folder = ROOT / "research/voices"
    index = json.loads((folder/"takes.json").read_text())
    path = folder / name
    row = index.get(name)
    if row and row["request"] == digest:
        if row["audio"] != hashlib.sha256(path.read_bytes()).hexdigest():
            raise ValueError("Archived audio checksum mismatch")
        return path


async def generate():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--provider", choices=("openrouter","openai"), default="openrouter")
    parser.add_argument("--scene", choices=LINES["scenes"], default="greeting")
    parser.add_argument("--render", action="store_true", help="Make billed API calls")
    parser.add_argument("--line", help="Limit to a named clip such as minister-0")
    args = parser.parse_args()
    folder = ROOT / "raw/voices/realtime"
    jobs = []
    needed = set()
    for part in LINES["scenes"][args.scene]:
        needed.update((role,int(part[1:])) for role in (["minister"] if part.startswith("m") else ["first"] if part.startswith("s") else ["first","second"]))
    for role in ROLES:
        for i, words in enumerate(LINES["minister" if role == "minister" else "response"]):
            stem = f"{role}-{i}"
            if (role,i) in needed and (not args.line or stem == args.line):
                jobs.append((role, words, folder / (stem + ".wav")))
    if not jobs:
        parser.error("Unknown line")
    if not args.render:
        for role, words, path in jobs:
            print(path.stem, ROLES[role][0], words)
        return
    from dotenv import load_dotenv
    load_dotenv(ROOT / ".env", interpolate=False)
    if args.provider == "openrouter":
        key = "OPENROUTER_API_KEY"
        url = "wss://openrouter.ai/api/alpha/realtime?model=openai/" + MODEL
    else:
        key = "OPENAI_API_KEY"
        url = "wss://api.openai.com/v1/realtime?model=" + MODEL

    folder.mkdir(parents=True, exist_ok=True)
    for role, words, path in jobs:
        digest = hashlib.sha256(json.dumps([MODEL, list(requests(*ROLES[role], words))]).encode()).hexdigest()
        stamp = path.with_suffix(".sha256")
        if path.exists() and stamp.exists() and stamp.read_text()==digest:
            continue
        if archived(path.name, digest):
            print("Already reviewed", path.name)
            continue
        if not os.environ.get(key):
            parser.error("Set " + key + " in the local environment")
        from websockets.asyncio.client import connect
        headers = {"Authorization": "Bearer " + os.environ[key]}
        async with connect(url,
                           additional_headers=headers) as socket:
            pcm = await asyncio.wait_for(render(socket, role, words), timeout=60)
        with wave.open(str(path), "wb") as wav:
            wav.setparams((1, 2, 24000, 0, "NONE", "NONE"))
            wav.writeframes(pcm)
        stamp.write_text(digest)
        print("Review", path.name,flush=True)


if __name__ == "__main__":
    try:
        asyncio.run(generate())
    except Exception as exc:
        # Never log WebSocket objects or request headers.
        print("Generation stopped", type(exc).__name__, getattr(getattr(exc, "response", None), "status_code", ""))
        if isinstance(exc,RuntimeError) and re.fullmatch(r"[a-zA-Z0-9 ._-]{1,100}", str(exc)):
            print(str(exc))
        raise SystemExit(1) from None
