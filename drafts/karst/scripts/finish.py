# SPDX-License-Identifier: GPL-3.0-only
"""Inspect and encode either the short film or the continuous journey."""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path
import struct
from subprocess import check_output, run
import wave
from io import BytesIO

parser = ArgumentParser(description=__doc__)
parser.add_argument('frames', type=Path, help='record.py frame directory')
parser.add_argument('ambience', type=Path, help='record.py --ambience stereo WAV')
parser.add_argument('output', type=Path, help='Folder for the private master and poster')
parser.add_argument('--public', type=Path, default=Path(__file__).resolve().parents[1]/'public'/'karst',
                    help='Directory for the in-app recording and cover')
args = parser.parse_args()
source = args.frames
out = args.output
media = args.public
out.mkdir(parents=True, exist_ok=True)
media.mkdir(parents=True, exist_ok=True)
meta = json.loads((source/'session.json').read_text())
w, h = meta['size']
fps = meta['fps']
journey = meta.get('journey',False)
duration = 190 if journey else 30
count = duration * fps
jpeg = meta.get('jpeg',False)
ext = 'jpg' if jpeg else 'png'
if jpeg:
    from PIL import Image
if fps not in [12,15,20,24,25,30,60] or 2*w != 3*h or w < 600 or (w%2 or h%2) or meta.get('still') is not None:
    raise ValueError(f'Expected a 3:2 sequence, got {meta}')

seen = set()
for i in range(count):
    frame = (source/f'{i:05d}.{ext}').read_bytes()
    digest = sha256(frame).digest()
    if jpeg:
        with Image.open(BytesIO(frame)) as image:
            dimensions = image.size
            image.verify()
    else:
        dimensions = struct.unpack_from('>II', frame, 16)
    if digest in seen or dimensions != (w,h):
        raise ValueError(f'Repeated or missized frame {i}')
    seen.add(digest)
with wave.open(str(args.ambience)) as track:
    if track.getnchannels()!=2 or track.getnframes()<track.getframerate()*duration:
        raise ValueError('Expected a complete stereo soundtrack')
print(f'{len(seen)} distinct frames at {w} x {h} and a full-length stereo mix.',flush=True)

def ffmpeg(*argv):
    run(['ffmpeg','-y','-nostdin','-hide_banner','-loglevel','error','-abort_on','empty_output',
         *map(str,argv)],check=True)


def check(movie, size, with_audio):
    result = json.loads(check_output(['ffprobe','-loglevel','error','-show_streams',
                                     '-print_format','json',str(movie)]))['streams']
    video = result[0]
    valid = (video['codec_name']=='h264' and video['pix_fmt']=='yuv420p' and
             (video['width'],video['height'])==size and int(video['nb_frames'])==count and
             video['avg_frame_rate']==f'{fps}/1' and abs(float(video['duration'])-duration)<.001)
    if not valid or len(result) != (2 if with_audio else 1):
        raise RuntimeError('Unexpected output streams in '+str(movie))
    if with_audio:
        sound=result[1]
        if sound['channels']!=2 or sound['codec_name']!='aac' or abs(float(sound['duration'])-duration)>.035:
            raise RuntimeError('Unexpected audio in '+str(movie))
    with movie.open('rb') as f:
        if b'moov' not in f.read(2048):
            raise RuntimeError('Missing fast-start index')
    # Decode all streams, including the end of the last GOP.
    run(['ffmpeg','-nostdin','-v','error','-xerror','-i',movie,'-f','null','-'],check=True)
    print(f'{movie} · {movie.stat().st_size/1048576:.2f} MiB', flush=True)


def film(movie, size, audio):
    inputs = ['-framerate',fps,'-i',source/('%05d.'+ext)]
    if audio:
        inputs += ['-i',args.ambience]
        sound = ['-af',f'volume=6.5dB,afade=t=in:st=0:d=0.24,afade=t=out:st={duration-.67}:d=0.67',
                 '-c:a','aac','-b:a','192k']
    else:
        sound = ['-an']
    encode = ['-preset','medium','-crf',17] if audio else [
        '-preset','medium','-crf',20,'-maxrate','3700k','-bufsize','7600k']
    colour = 'in_color_matrix=bt601:in_range=full:out_range=tv:' if jpeg else ''
    if jpeg:
        encode = ['-preset','faster','-crf',15] if audio else [
            '-preset','faster','-crf',18,'-maxrate','4300k','-bufsize','9000k']
    scale = f'scale={size[0]}:{size[1]}:flags=lanczos:{colour}out_color_matrix=bt709,format=yuv420p'
    tmp = movie.with_suffix('.part.mp4')
    ffmpeg(*inputs, '-vf',scale,'-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
           '-c:v','libx264','-g',fps*2,*encode,*sound,'-movflags','+faststart',
           '-metadata','title=물이 잠든 곳 · Where Water Sleeps','-t',duration,tmp)
    check(tmp,size,audio)
    tmp.replace(movie)


if journey:
    film(out/'Where-Water-Sleeps-full.mp4',(w,h),True)
    raise SystemExit(0)
if jpeg or w<1200:
    # Preserve the separately rendered cover. Encode each version directly
    # from the same frames, allowing more detail in the downloadable film.
    film(out/'Where-Water-Sleeps.mp4',(w,h),True)
    film(media/'tour.mp4',(w,h),False)
    raise SystemExit(0)
poster = out/'Where-Water-Sleeps.jpg'
ffmpeg('-i',source/'00000.png','-frames:v',1,'-q:v',1,'-pix_fmt','yuvj444p',poster)
ffmpeg('-i',source/'00000.png','-frames:v',1,'-vf','scale=1200:800:flags=lanczos',
       '-q:v',2,'-pix_fmt','yuvj420p',media/'cover.jpg')
film(media/'tour.mp4',(1200,800),False)
film(out/'Where-Water-Sleeps.mp4',(w,h),True)
