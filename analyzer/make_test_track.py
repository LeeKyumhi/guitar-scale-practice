"""Render a test track with a known answer: Am | G | F | E7 x4 at 100 BPM, first downbeat at 2.0 s.

Pads (a few harmonics per chord tone), a bass on the root, kick on every beat (louder on 1), hi-hat on offbeats.
Usage: uv run python make_test_track.py out.wav
"""
import sys
import wave

import numpy as np

SR = 44100
BPM, T0, BPB = 100.0, 2.0, 4
PROG = [("A", [57, 60, 64]), ("G", [55, 59, 62]), ("F", [53, 57, 60]), ("E7", [52, 56, 59, 62])] * 4
beat = 60 / BPM
total = T0 + len(PROG) * BPB * beat + 1.5
y = np.zeros(int(total * SR))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def add(sig, at):
    i = int(at * SR)
    y[i : i + len(sig)] += sig[: len(y) - i]

for k, (_, notes) in enumerate(PROG):
    start = T0 + k * BPB * beat
    n = int(BPB * beat * SR)
    t = np.arange(n) / SR
    env = np.minimum(1, t / 0.02) * np.minimum(1, (BPB * beat - t) / 0.05)
    pad = sum(sum(np.sin(2 * np.pi * hz(m) * h * t) / h for h in (1, 2, 3)) for m in notes)
    bass = np.sin(2 * np.pi * hz(notes[0] - 12) * t) * 1.2
    add((pad * 0.12 + bass * 0.2) * env, start)
    for b in range(BPB):
        bt = start + b * beat
        kt = np.arange(int(0.15 * SR)) / SR
        kick = np.sin(2 * np.pi * (50 + 80 * np.exp(-kt * 30)) * kt) * np.exp(-kt * 18)
        add(kick * (1.0 if b == 0 else 0.6), bt)
        ht = np.arange(int(0.05 * SR)) / SR
        add(np.random.default_rng(k * 8 + b).standard_normal(len(ht)) * np.exp(-ht * 80) * 0.15, bt + beat / 2)
y /= np.max(np.abs(y)) * 1.05
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((y * 32767).astype(np.int16).tobytes())
