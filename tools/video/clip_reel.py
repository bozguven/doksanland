#!/usr/bin/env python3
"""Clip Reel: ONE real licensed clip with one dry line (or two, one after the other). This is the main format of the page.

  python3 tools/video/clip_reel.py videos/recipes/<id>.json     -> out/doksanland/video/reel-<id>.mp4  (1080x1920)

Recipe: {"id":"n13","clip":"penguen-ekip","start":0,"sec":9,"focus":0.5,"zoom":1,
         "lines":[{"v":"n13-1-text","from":0,"to":9}]}
  lines       "dy": 230 puts a line 230 px lower than its picture, when it covers what the joke is about
  clip        key in clients/doksanland/clips.json (no licence there = no Reel); focus 0..1 = which part of a wide clip
  shots       instead of clip and start: [{"clip":"begonvil","start":0,"sec":2.4,"focus":0.5}, ...] several clips cut one after the other; each may have its own "zoom", "focus", "focus_y" (to keep a glass or a stranger out). "blur": [x,y,w,h] of 1080x1920 hides a phone number or a plate, never a watermark. Only free Pexels clips, or a few moments of one shared clip;
              sec of the recipe = the sum of the shots. For a feeling made of small moments, the line still carries the joke
  boomerang   true: plays start..start+src_sec forwards, then backwards, until sec is full (for a short good moment)
  speed       2.6 = the clip runs 2.6 times faster (slow clouds, a slow walk); not together with boomerang or clip_audio
  hold        2 = the last picture stands still for 2 more seconds (the clip is shorter than the joke); sec counts them too
  fit         "blur" = keep a square or wide clip whole over a blurred copy; fit_y 0..1 where it stands
  cut         "540:420:0:262" (w:h:x:y of the source), only with fit: a part of the clip, for example without the words of the original around it
  track       [[0, 0.2, 0.28], [1, 0.1, 0.29], ...] = time, left and top of the picture (0..1 of the source): follows somebody small in a wide clip, with zoom 2 to 2.3
  gamma       1.3 = a dark clip gets lighter, without washing out the bright parts
  clip_audio  volume of the clip's own sound (1 = as it is): whenever people came for that sound: somebody sings, plays, speaks, a crowd (rule: .claude/skills/ses, "Real sound first").
  sound       {start: 84.3}  the same for `shots`: one unbroken piece of the clip's sound under all shots. Shots whose start fits the sound stay in time with the lips
              Library music is NOT put in here: Instagram adds it when the Reel goes out
              (campaign.json "audio", see .claude/skills/ses). Without clip_audio the file is silent.
The clip is fetched from its source every time and never committed: we only publish our edit.
"""
import json, pathlib, subprocess, sys, tempfile
R = pathlib.Path(__file__).resolve().parents[2]
r = json.load(open(sys.argv[1])); out = R / 'out/doksanland'; (out / 'video').mkdir(parents=True, exist_ok=True)
ALL = json.load(open(R / 'clients/doksanland/clips.json'))['clips']
def fetch(key):
    c = ALL[key]
    assert c.get('license'), f"clip {key} has no licence"
    tmp = pathlib.Path(tempfile.gettempdir()) / f"clip-{key}.mp4"
    if c.get('removed'): print('skipped, the owner does not want it:', r['id']); sys.exit(0)
    if not tmp.exists() and c.get('file'):   # somebody else's viral video (viral-video.md): waits in the private draft release "inbox"
        api = 'repos/bozguven/doksanland/releases'
        a = subprocess.run(['gh', 'api', api, '--jq', f'.[]|select(.draft and .name=="inbox").assets[]|select(.name=="{c["file"]}").id'], capture_output=True, text=True, check=True).stdout.strip()
        assert a, f"{c['file']} is not in the inbox: run the workflow viral first"
        tmp.write_bytes(subprocess.run(['gh', 'api', '-H', 'Accept: application/octet-stream', f'{api}/assets/{a}'], capture_output=True, check=True).stdout)
    if not tmp.exists():
        subprocess.run(['curl', '-sfL', '--retry', '3', '-A', 'Mozilla/5.0', '-o', str(tmp), c.get('url') or f"https://www.pexels.com/download/video/{c['id']}/"], check=True)
    return tmp
if r.get('shots'):   # several clips: cut them together first, then go on as with one clip
    assert not any(r.get(k) for k in ('boomerang', 'speed', 'start', 'clip_audio')), 'shots: no boomerang, speed, start or clip_audio'
    assert all(ALL[x['clip']].get('source') == 'pexels' for x in r['shots']) or len({x['clip'] for x in r['shots']}) == 1, 'shots: only free Pexels clips, or moments of one shared clip'
    assert abs(sum(x['sec'] for x in r['shots']) - r['sec']) < 0.05, 'sec must be the sum of the shots'
    tmp = pathlib.Path(tempfile.gettempdir()) / f"shots-{r['id']}.mp4"; a = ['ffmpeg', '-y', '-loglevel', 'error']; f = []
    for k, x in enumerate(r['shots']):
        a += ['-ss', str(x.get('start', 0)), '-t', str(x['sec']), '-i', str(fetch(x['clip']))]
        f.append(f"[{k}:v]fps=30,trim=end_frame={round(x['sec'] * 30)},setpts=PTS-STARTPTS,scale={round(540 * x.get('zoom', 1)) * 2}:{round(960 * x.get('zoom', 1)) * 2}:force_original_aspect_ratio=increase,crop=1080:1920:(iw-1080)*{x.get('focus', .5)}:(ih-1920)*{x.get('focus_y', .5)},setsar=1,format=yuv420p" + (f"[a{k}];[a{k}]split[b{k}][c{k}];[c{k}]crop={x['blur'][2]}:{x['blur'][3]}:{x['blur'][0]}:{x['blur'][1]},gblur=sigma=14[d{k}];[b{k}][d{k}]overlay={x['blur'][0]}:{x['blur'][1]}" if x.get('blur') else '') + f"[s{k}]")
    f.append(''.join(f'[s{k}]' for k in range(len(f))) + f'concat=n={len(f)}:v=1[v]')
    snd = r.get('sound')   # the real sound of the shared clip, one unbroken piece under all the shots
    if snd: a += ['-ss', str(snd.get('start', 0)), '-t', str(r['sec']), '-i', str(fetch(r['shots'][0]['clip']))]; r['clip_audio'] = snd.get('volume', 1)
    subprocess.run(a + ['-filter_complex', ';'.join(f), '-map', '[v]', *(['-map', f"{len(r['shots'])}:a", '-c:a', 'aac', '-b:a', '256k'] if snd else ['-an']), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', str(tmp)], check=True)
else: tmp = fetch(r['clip'])
sec = r['sec']; has_audio = 'audio' in subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', str(tmp)], capture_output=True, text=True).stdout
if r.get('boomerang'):
    part = pathlib.Path(tempfile.gettempdir()) / f"boom-{r['id']}.mp4"; n0 = r['src_sec']
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(r.get('start', 0)), '-t', str(n0), '-i', str(tmp), '-an', '-filter_complex',
        '[0:v]fps=30,scale=1620:-2,split[a][b];[b]reverse[c];[a][c]concat=n=2:v=1,setpts=N/30/TB[v]', '-map', '[v]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', str(part)], check=True)
    a = ['ffmpeg', '-y', '-loglevel', 'error', '-stream_loop', '-1', '-t', str(sec), '-i', str(part)]; has_audio = False
else: a = ['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(r.get('start', 0)), '-t', str(sec * r.get('speed', 1)), '-i', str(tmp)]
if r.get('track'):   # the picture follows somebody small in a wide clip: [[t, left, top], ...] of the source (0..1), smooth in between; zoom = how close
    K = r['track']; zt = r.get('zoom', 2); part = pathlib.Path(tempfile.gettempdir()) / f"track-{r['id']}.mp4"
    def ex(c):
        e = str(K[-1][c])
        for p0, p1 in reversed(list(zip(K, K[1:]))): u = f"((t-{p0[0]})/{p1[0] - p0[0]})"; e = f"if(lt(t,{p1[0]}),{p0[c]}+({p1[c] - p0[c]:.5f})*{u}*{u}*(3-2*{u}),{e})"
        return e
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(tmp), '-an', '-vf', f"scale={round(540 * zt) * 2}:-2:flags=lanczos,crop=1080:1920:x='iw*({ex(1)})':y='ih*({ex(2)})'", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', str(part)], check=True)
    a[-1] = str(part); r['zoom'] = 1; has_audio = False
if r.get('fit') == 'blur':   # a square or wide clip that must stay whole (its own words run to the edge): full width in the middle, over a blurred copy
    part = pathlib.Path(tempfile.gettempdir()) / f"fit-{r['id']}.mp4"
    subprocess.run(a + ['-filter_complex', f"[0:v]fps=30,{'crop=' + r['cut'] + ',' if r.get('cut') else ''}split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=45,eq=brightness=-0.12[bg];[b]scale=1080:-2:flags=lanczos[fg];[bg][fg]overlay=0:(H-h)*{r.get('fit_y', .5)}[v]", '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', str(part)], check=True)
    a = ['ffmpeg', '-y', '-loglevel', 'error', '-i', str(part)]; r['start'] = 0
z = r.get('zoom', 1); W, H = round(1080 * z / 2) * 2, round(1920 * z / 2) * 2
fc = [f"[0:v]setpts=PTS/{r.get('speed', 1)},fps=30,scale={W}:{H}:force_original_aspect_ratio=increase,crop=1080:1920:(iw-1080)*{r.get('focus', .5)}:(ih-1920)*{r.get('focus_y', .5)},setsar=1{',tpad=stop_mode=clone:stop_duration=' + str(r['hold']) if r.get('hold') else ''}{',eq=gamma=' + str(r['gamma']) if r.get('gamma') else ''}[b0]"]; n = 1
for k, l in enumerate(r['lines']):
    a += ['-i', str(out / f"{l['v']}.png")]; fc.append(f"[b{k}][{n}]overlay=y={l.get('dy', 0)}:enable='gte(t,{l['from']})*lt(t,{l['to']})'[b{k+1}]"); n += 1
last = f"[b{len(r['lines'])}]"
if r.get('spin'):   # the turning wheel of a page that is still loading: spin {x, y (centre, 0..1), size (px), from, to}
    import numpy as np
    q = r['spin']; S = q.get('size', 200) // 2 * 2; yy, xx = np.mgrid[0:S, 0:S] - (S - 1) / 2; fr = []
    for f in range(30):   # 12 bars, one jump every 0.083 s, one turn a second
        A = np.zeros((S, S)); D = np.zeros((S, S))
        for b in range(12):
            t = np.deg2rad(b * 30); u = xx * np.sin(t) - yy * np.cos(t); w = xx * np.cos(t) + yy * np.sin(t)
            d = np.hypot(np.maximum(np.abs(u - S * .33) - S * .10, 0), w)
            on = 1 - ((f * 12 // 30 - b) % 12) / 12 * .85
            A = np.maximum(A, np.clip(S * .036 - d + .5, 0, 1) * on); D = np.maximum(D, np.clip(1 - (d - S * .036) / (S * .05), 0, 1) * .35 * on)
        al = np.maximum(A, D); c = np.where(al > 0, A / np.maximum(al, 1e-6), 0) * 255
        fr.append(np.dstack([c, c, c, al * 255]).astype('uint8').tobytes())
    w = pathlib.Path(tempfile.gettempdir()) / f"spin-{r['id']}.rgba"; w.write_bytes(b''.join(fr))
    a += ['-stream_loop', '-1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{S}x{S}', '-r', '30', '-t', str(sec), '-i', str(w)]
    fc.append(f"{last}[{n}:v]overlay=x={round(1080 * q['x'] - S / 2)}:y={round(1920 * q['y'] - S / 2)}:enable='gte(t,{q['from']})*lt(t,{q['to']})'[sp]"); last = '[sp]'; n += 1
fc.append(f"{last}format=yuv420p[v]"); mix = []
if has_audio and r.get('clip_audio', 0) > 0: fc.append(f"[0:a]aresample=48000,volume={r['clip_audio']}[c]"); mix.append('[c]')
if not mix: a += ['-f', 'lavfi', '-t', str(sec), '-i', 'anullsrc=r=48000:cl=stereo']; mix = [f'[{n}:a]']
fc.append(''.join(mix) + f"amix={len(mix)}:normalize=0:duration=longest,afade=out:st={sec-0.4}:d=0.4,loudnorm=I=-17:TP=-1.5,aformat=sample_rates=48000:channel_layouts=stereo[a]")
a += ['-filter_complex', ';'.join(fc), '-map', '[v]', '-map', '[a]', '-t', str(sec), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', str(out / f"video/reel-{r['id']}.mp4")]
subprocess.run(a, check=True); print('reel', r['id'], sec, 's')
