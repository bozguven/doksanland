#!/usr/bin/env python3
"""Clip Reel: ONE real licensed clip with one dry line (or two, one after the other). This is the main format of the page.

  python3 tools/video/clip_reel.py videos/recipes/<id>.json     -> out/doksanland/video/reel-<id>.mp4  (1080x1920)

Recipe: {"id":"n13","clip":"penguen-ekip","start":0,"sec":9,"focus":0.5,"zoom":1,"tune":0,"clip_audio":0.6,
         "lines":[{"v":"n13-1-text","from":0,"to":9}]}
  clip        key in clients/doksanland/clips.json (no licence there = no Reel); focus 0..1 = which part of a wide clip
  tune        0-3: our own plucked tune (pizz.py), or null for none; clip_audio: volume of the clip's own sound
The clip is fetched from its source every time and never committed: we only publish our edit.
"""
import json, pathlib, subprocess, sys, tempfile
R = pathlib.Path(__file__).resolve().parents[2]
r = json.load(open(sys.argv[1])); out = R / 'out/doksanland'; (out / 'video').mkdir(parents=True, exist_ok=True)
c = json.load(open(R / 'clients/doksanland/clips.json'))['clips'][r['clip']]
assert c.get('license'), f"clip {r['clip']} has no licence"
tmp = pathlib.Path(tempfile.gettempdir()) / f"clip-{r['clip']}.mp4"
if not tmp.exists():
    subprocess.run(['curl', '-sfL', '--retry', '3', '-A', 'Mozilla/5.0', '-o', str(tmp), c.get('url') or f"https://www.pexels.com/download/video/{c['id']}/"], check=True)
sec = r['sec']; has_audio = 'audio' in subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', str(tmp)], capture_output=True, text=True).stdout
a = ['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(r.get('start', 0)), '-t', str(sec), '-i', str(tmp)]
z = r.get('zoom', 1); W, H = round(1080 * z / 2) * 2, round(1920 * z / 2) * 2
fc = [f"[0:v]fps=30,scale={W}:{H}:force_original_aspect_ratio=increase,crop=1080:1920:(iw-1080)*{r.get('focus', .5)}:(ih-1920)*{r.get('focus_y', .5)},setsar=1[b0]"]; n = 1
for k, l in enumerate(r['lines']):
    a += ['-i', str(out / f"{l['v']}.png")]; fc.append(f"[b{k}][{n}]overlay=enable='between(t,{l['from']},{l['to']})'[b{k+1}]"); n += 1
fc.append(f"[b{len(r['lines'])}]format=yuv420p[v]"); mix = []
if r.get('tune') is not None:
    w = pathlib.Path(tempfile.gettempdir()) / f"tune-{r['id']}.wav"; subprocess.run([sys.executable, str(R / 'tools/video/pizz.py'), str(w), str(sec), str(r['tune'])], check=True)
    a += ['-i', str(w)]; fc.append(f"[{n}:a]aresample=48000,volume=0.9[m]"); mix.append('[m]'); n += 1
if has_audio and r.get('clip_audio', 0) > 0: fc.append(f"[0:a]aresample=48000,volume={r['clip_audio']}[c]"); mix.append('[c]')
if not mix: a += ['-f', 'lavfi', '-t', str(sec), '-i', 'anullsrc=r=48000:cl=stereo']; mix = [f'[{n}:a]']
fc.append(''.join(mix) + f"amix={len(mix)}:normalize=0:duration=longest,afade=out:st={sec-0.4}:d=0.4,loudnorm=I=-17:TP=-1.5,aformat=sample_rates=48000:channel_layouts=stereo[a]")
a += ['-filter_complex', ';'.join(fc), '-map', '[v]', '-map', '[a]', '-t', str(sec), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', str(out / f"video/reel-{r['id']}.mp4")]
subprocess.run(a, check=True); print('reel', r['id'], sec, 's')
