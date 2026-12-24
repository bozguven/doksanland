#!/usr/bin/env python3
"""Doksanland's own little tune: plucked strings, written and synthesised here, so there is no rights question.
  python3 tools/video/pizz.py out.wav seconds [variant 0-3]"""
import sys, wave, numpy as np
SR = 44100
def pluck(f, dur, seed, bright=0.5):
    n = int(SR / f); rng = np.random.default_rng(seed); buf = rng.uniform(-1, 1, n); buf = bright * buf + (1 - bright) * np.convolve(buf, np.ones(5) / 5, 'same')
    out = np.empty(int(SR * dur)); g = 0.986
    for i in range(0, len(out), n):
        k = min(n, len(out) - i); out[i:i + k] = buf[:k]; buf = g * 0.5 * (buf + np.roll(buf, 1))
    return out * np.minimum(1, np.arange(len(out)) / 60) * np.exp(-np.arange(len(out)) / SR * 5)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
# (bass notes per bar, melody as (step of 8, midi)); 4 bars, then it comes round again
V = [([48, 43, 45, 43], [(0, 67), (2, 72), (3, 71), (4, 72), (8, 67), (10, 71), (11, 69), (12, 71), (16, 69), (18, 72), (19, 71), (20, 69), (24, 67), (26, 65), (28, 62), (30, 67)]),
     ([45, 40, 41, 43], [(0, 69), (1, 72), (2, 76), (6, 74), (8, 71), (10, 68), (12, 71), (16, 69), (17, 72), (18, 77), (22, 76), (24, 74), (27, 71), (28, 67)]),
     ([43, 50, 48, 43], [(0, 74), (3, 74), (4, 71), (8, 69), (11, 69), (12, 66), (16, 67), (18, 71), (20, 72), (22, 76), (24, 74), (28, 67)]),
     ([50, 45, 46, 45], [(0, 65), (2, 69), (4, 74), (7, 73), (8, 74), (12, 69), (16, 70), (18, 74), (20, 77), (23, 76), (24, 73), (26, 69), (28, 64)])]
def tune(sec, v=0, bpm=104):
    bass, mel = V[v % len(V)]; st = 60 / bpm / 2; N = int(SR * (sec + 1)); x = np.zeros(N); loop = 32 * st; t0 = 0; s = 1
    def add(t, y, a):
        i = int(t * SR); k = min(len(y), N - i)
        if k > 0: x[i:i + k] += a * y[:k]
    while t0 < sec:
        for b, m in enumerate(bass):
            for q, up in ((0, 0), (2, 7), (4, 0), (6, 7)): add(t0 + (b * 8 + q) * st, pluck(hz(m + up), 0.5, s, 0.35), 0.55); s += 1
        for q, m in mel: add(t0 + q * st, pluck(hz(m), 0.7, s, 0.6), 0.5); s += 1
        t0 += loop
    x = x[:int(SR * sec)]; d = int(0.045 * SR); r = x.copy()                  # a small room
    for k, a in ((d, 0.18), (2 * d + 311, 0.10), (3 * d + 97, 0.06)): r[k:] += a * x[:-k]
    f = int(0.5 * SR); r[-f:] *= np.linspace(1, 0, f); return r / np.abs(r).max() * 0.8
if __name__ == '__main__':
    y = (tune(float(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 0) * 32767).astype('<i2')
    with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
