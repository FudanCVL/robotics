"""Optional Doubao Seed TTS 3.0 adapter for Mandarin narration."""

import base64
import json
import os
import uuid
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import HTTPRedirectHandler, Request, build_opener

BASE = "https://voice.cn-beijing.volces.com/api/v3/text-to-speech"
SPEAKER = "multi_female_qiaopinv_v3_uranus_bigtts"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def decode(lines):
    audio = bytearray()
    for line in lines:
        if not line.strip():
            continue
        msg = json.loads(line)
        event = msg["event"]
        if event == "audio":
            audio.extend(base64.b64decode(msg["audio"], validate=True))
        elif event == "error":
            raise ValueError("Doubao rejected the request. Check voice and quota.")
        elif event == "final":
            if audio and msg.get("reason") == "TTS_STREAM_FINAL_REASON_CLOSED":
                return bytes(audio)
            break
    raise ValueError("Doubao returned incomplete audio")


def speak(text, path, voice):
    key = os.environ.get("DOUBAO_API_KEY", "").strip()
    if not key:
        raise ValueError(
            "Set DOUBAO_API_KEY for Doubao or choose --tts auto for local speech."
        )
    if not key.isascii() or not key.isprintable():
        raise ValueError("Invalid DOUBAO_API_KEY format")
    body = {
        "text": text,
        "model_id": "doubao-seed-tts-3.0",
        "language_code": "zh",
        "output_format": {"format": "mp3", "sample_rate": 24000, "bit_rate": 160000},
        "voice_settings": {
            "speed": 1.15,
            "instructions": ["活泼俏皮，像短视频解说，带一点调侃"],
        },
    }
    rid = str(uuid.uuid4())
    req = Request(
        f"{BASE}/{quote(voice or SPEAKER, safe='')}/streaming",
        data=json.dumps(body).encode(),
        headers={
            "X-Api-Key": key,
            "Content-Type": "application/json",
            "X-Request-Id": rid,
        },
    )
    try:
        with build_opener(NoRedirect()).open(req, timeout=90) as response:
            audio = decode(response)
    except HTTPError as e:
        raise ValueError(
            f"Doubao HTTP {e.code}, request {rid}. Check API key, voice and quota."
        ) from None
    path.write_bytes(audio)
