"""Local analysis server for Fretline. Run: npm run analyzer (binds 127.0.0.1:5180)."""
from __future__ import annotations

import os
import re
import tempfile

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from analysis import Analyzer, download_youtube

app = FastAPI(title="Fretline analyzer")
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)

_analyzer: Analyzer | None = None


def analyzer() -> Analyzer:
    global _analyzer
    if _analyzer is None:
        _analyzer = Analyzer()
    return _analyzer


@app.on_event("startup")
def warm() -> None:
    analyzer()


@app.get("/health")
def health() -> dict:
    return {"ok": True, "device": analyzer().device}


@app.post("/analyze/file")
def analyze_file(file: UploadFile = File(...)) -> dict:
    suffix = os.path.splitext(file.filename or "")[1] or ".bin"
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "upload" + suffix)
        with open(path, "wb") as f:
            f.write(file.file.read())
        try:
            return analyzer().analyze_file(path)
        except Exception as e:  # noqa: BLE001
            raise HTTPException(422, f"분석 실패: {e}") from e


class YouTubeReq(BaseModel):
    videoId: str


@app.post("/analyze/youtube")
def analyze_youtube(req: YouTubeReq) -> dict:
    if not re.fullmatch(r"[A-Za-z0-9_-]{11}", req.videoId):
        raise HTTPException(400, "잘못된 영상 ID")
    with tempfile.TemporaryDirectory() as tmp:
        try:
            path = download_youtube(req.videoId, tmp)
        except Exception as e:  # noqa: BLE001
            raise HTTPException(502, f"유튜브 음원을 받지 못했어요: {e}") from e
        try:
            return analyzer().analyze_file(path)
        except Exception as e:  # noqa: BLE001
            raise HTTPException(422, f"분석 실패: {e}") from e
