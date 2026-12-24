#!/usr/bin/env python3
"""Photo Reel: real photos with a slow camera move, one line of text per shot, original ambient sound.

  python3 tools/video/photo_reel.py videos/recipes/<id>.json     -> out/doksanland/video/reel-<id>.mp4

Needs <v>-photo.png and <v>-text.png for every shot (node render.mjs doksanland <v>-photo <v>-text).
Sound "deniz" = sea noise we synthesise with ffmpeg (no samples). "yok" = silent track.
"""
import json, pathlib, subprocess, sys
R = pathlib.Path(__file__).resolve().parents[2]
r = json.load(open(sys.argv[1])); out = R / 'out/doksanland'; (out / 'video').mkdir(parents=True, exist_ok=True)
FPS = 30; args = ['ffmpeg', '-y', '-loglevel', 'error']; fc = []; total = 0
for k, s in enumerate(r['shots']):
    n = round(s['sec'] * FPS); total += n / FPS
    args += ['-i', str(out / f"{s['v']}-photo.png"), '-loop', '1', '-t', str(n / FPS), '-r', str(FPS), '-i', str(out / f"{s['v']}-text.png")]
    z = f"1+0.09*on/{n}" if s.get('move') != 'out' else f"1.09-0.09*on/{n}"
    fc.append(f"[{2*k}]scale=2160:3840,zoompan=z='{z}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={n}:s=1080x1920:fps={FPS}[p{k}]")
    fc.append(f"[{2*k+1}]format=rgba,fade=in:st=0:d={0.01 if k == 0 else 0.18}:alpha=1[t{k}];[p{k}][t{k}]overlay=shortest=1,setsar=1[s{k}]")
fc.append(''.join(f'[s{k}]' for k in range(len(r['shots']))) + f"concat=n={len(r['shots'])}:v=1:a=0,format=yuv420p[v]")
i = 2 * len(r['shots'])
if r.get('sound') == 'deniz':
    args += ['-f', 'lavfi', '-t', str(total), '-i', 'anoisesrc=color=brown:amplitude=0.9:r=48000:seed=7', '-f', 'lavfi', '-t', str(total), '-i', 'anoisesrc=color=pink:amplitude=0.25:r=48000:seed=9']
    fc.append(f"[{i}]lowpass=f=420,tremolo=f=0.16:d=0.7[a1];[{i+1}]highpass=f=900,lowpass=f=5200,tremolo=f=0.21:d=0.85,volume=0.5[a2];"
              f"[a1][a2]amix=2:normalize=0,afade=in:d=0.3,afade=out:st={total-0.7}:d=0.7,loudnorm=I=-20:TP=-2,aformat=sample_rates=48000:channel_layouts=stereo[a]")
else:
    args += ['-f', 'lavfi', '-t', str(total), '-i', 'anullsrc=r=48000:cl=stereo']; fc.append(f'[{i}]anull[a]')
args += ['-filter_complex', ';'.join(fc), '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-b:a', '160k', '-t', str(total), '-movflags', '+faststart', str(out / f"video/reel-{r['id']}.mp4")]
subprocess.run(args, check=True); print('reel', r['id'], round(total, 1), 's')
