#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# From the ordered renderer frames and the game mixer, make the silent
# compatibility recording and separate editions to watch or hear directly.
set -euo pipefail
shots=$(realpath "${1:?Frame folder}")
mix=$(realpath "${2:?30 second 48kHz stereo PCM from mix.py}")
out=$(realpath -m "${3:?Delivery folder}")
cd "$(dirname "$0")/.."
mkdir -p "$out"
python3 - "$shots" "$mix" <<'PY'
import sys
from pathlib import Path
frames=Path(sys.argv[1])
for n in range(1800):
    p=frames/f'{n:04}.jpg'
    assert p.stat().st_size>2500, p
    with p.open('rb') as f:
        assert f.read(2)==b'\xff\xd8',p
        f.seek(-2,2)
        assert f.read(2)==b'\xff\xd9',p
assert Path(sys.argv[2]).stat().st_size==48000*30*8
PY
temp=$(mktemp -d)
trap 'rm -rf -- "$temp"' EXIT
ffmpeg -v error -nostdin -y -threads 3 -framerate 60 -i "$shots/%04d.jpg" -frames:v 1800 -an \
  -vf 'scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709' \
  -c:v libx264 -preset slow -threads 4 -crf 20 -maxrate 5M -bufsize 8M -movflags +faststart "$temp/labyrinth.mp4"
ffmpeg -v error -nostdin -y -f f32le -ar 48000 -ac 2 -i "$mix" \
  -af 'afade=t=in:d=0.16,afade=t=out:st=29.1:d=0.9,volume=9.4dB,alimiter=limit=0.75:level=false:latency=true' \
  -c:a pcm_s16le "$temp/Minos.wav"
ffmpeg -v error -nostdin -y -i "$temp/Minos.wav" -c:a libmp3lame -q:a 2 "$temp/Minos.mp3"
ffmpeg -v error -nostdin -y -i "$temp/labyrinth.mp4" -i "$temp/Minos.wav" \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -movflags +faststart -t 30 "$temp/Minos.mp4"
python3 - "$temp" <<'PY'
import json,subprocess,sys
from pathlib import Path
temp=Path(sys.argv[1])
for name in ['labyrinth.mp4','Minos.mp4','Minos.wav','Minos.mp3']:
    path=temp/name
    streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-of','json','-show_streams',path]))['streams']
    assert len(streams)==(2 if name=='Minos.mp4' else 1)
    for s in streams:
        if s['codec_type']=='video':
            assert (s['codec_name'],s['width'],s['height'],s['avg_frame_rate'],s['pix_fmt'])==('h264',1200,800,'60/1','yuv420p')
            assert int(s['nb_frames'])==1800 and float(s['duration'])==30
            data=path.read_bytes()
            assert 0<data.index(b'moov')<data.index(b'mdat')
        else:
            assert s['codec_type']=='audio' and int(s['sample_rate'])==48000 and s['channels']==2
            assert abs(float(s['duration'])-30)<.04
    print(name, path.stat().st_size, [(s['codec_name'],s['duration']) for s in streams])
PY
cp "$shots/0000.jpg" public/poster.jpg
cp "$temp/labyrinth.mp4" public/labyrinth.mp4
cp "$temp/Minos.wav" "$temp/Minos.mp3" "$temp/Minos.mp4" "$out/"
