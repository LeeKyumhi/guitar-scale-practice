"""Chord (BTC-ISMIR19, large vocabulary) and beat (beat_this) analysis for one audio file.

The vendor code is used unmodified; compatibility shims for newer numpy/yaml live here.
"""
from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

import numpy as np

np.float = float  # type: ignore[attr-defined]  # BTC uses aliases removed in numpy 1.24
np.int = int  # type: ignore[attr-defined]

import torch  # noqa: E402
import yaml  # noqa: E402

HERE = Path(__file__).resolve().parent
BTC_DIR = HERE / "vendor" / "BTC-ISMIR19"
sys.path.insert(0, str(BTC_DIR))

from btc_model import BTC_model  # noqa: E402
from utils.hparams import HParams  # noqa: E402
from utils.mir_eval_modules import audio_file_to_features, idx2voca_chord  # noqa: E402


def to_wav(src: str, dst: str) -> None:
    subprocess.run(
        ["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", src, "-ac", "1", "-ar", "44100", dst],
        check=True,
    )


class Analyzer:
    def __init__(self) -> None:
        self.lock = threading.Lock()
        cfg = yaml.safe_load(open(BTC_DIR / "run_config.yaml"))
        self.config = HParams(**cfg)
        self.config.feature["large_voca"] = True
        self.config.model["num_chords"] = 170
        ck = torch.load(BTC_DIR / "test" / "btc_model_large_voca.pt", map_location="cpu", weights_only=False)
        self.mean, self.std = ck["mean"], ck["std"]
        self.btc = BTC_model(config=self.config.model)
        self.btc.load_state_dict(ck["model"])
        self.btc.eval()
        self.labels = idx2voca_chord()

        from beat_this.inference import File2Beats

        self.device = "mps" if torch.backends.mps.is_available() else "cpu"
        self.beats = File2Beats(checkpoint_path="final0", device=self.device, dbn=False)

    def chords(self, wav: str) -> tuple[list[list], float]:
        feat, fps, length = audio_file_to_features(wav, self.config)
        feat = (feat.T - self.mean) / self.std
        n = self.config.model["timestep"]
        pad = n - feat.shape[0] % n
        feat = np.pad(feat, ((0, pad), (0, 0)))
        x = torch.tensor(feat, dtype=torch.float32).unsqueeze(0)
        preds: list[int] = []
        with torch.no_grad():
            for i in range(feat.shape[0] // n):
                out, _ = self.btc.self_attn_layers(x[:, n * i : n * (i + 1), :])
                p, _ = self.btc.output_layer(out)
                preds.extend(p.squeeze().tolist())
        preds = preds[: len(preds) - pad]
        segs: list[list] = []
        for i, c in enumerate(preds):
            if segs and segs[-1][2] == self.labels[c]:
                segs[-1][1] = round((i + 1) * fps, 3)
            else:
                segs.append([round(i * fps, 3), round((i + 1) * fps, 3), self.labels[c]])
        return segs, float(length)

    def analyze_file(self, path: str) -> dict:
        with tempfile.TemporaryDirectory() as tmp:
            wav = os.path.join(tmp, "audio.wav")
            to_wav(path, wav)
            with self.lock:
                segs, length = self.chords(wav)
                beats, downbeats = self.beats(wav)
        return {
            "beats": [round(float(b), 4) for b in beats],
            "downbeats": [round(float(b), 4) for b in downbeats],
            "segments": segs,
            "duration": round(length, 3),
        }


def download_youtube(video_id: str, out_dir: str) -> str:
    import yt_dlp

    opts = {
        "format": "bestaudio/best",
        "outtmpl": os.path.join(out_dir, "%(id)s.%(ext)s"),
        "quiet": True,
        "noprogress": True,
        "noplaylist": True,
    }
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(f"https://www.youtube.com/watch?v={video_id}", download=True)
        return ydl.prepare_filename(info)
