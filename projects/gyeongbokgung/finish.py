"""Validate input frames and encode a 60 s BT.709 video with ten named chapters."""
# SPDX-License-Identifier: GPL-3.0-only
from pathlib import Path
import json
import subprocess
import sys
import tempfile
import wave
import os


ROOT=Path(sys.argv[1]).resolve()
RELEASE=ROOT/'release'
RELEASE.mkdir(exist_ok=True)
film=RELEASE/'Gyeongbokgung.mp4'
if film.exists():
    raise FileExistsError(film)
cues=[(0,'Bugaksan (북악산)'),(6,'Geunjeongmun Gate (근정문)'),(13,'Court officials'),
      (19,'Geunjeongjeon Hall (근정전)'),(25,'The throne'),(32,'The two dragons'),
      (37,'The stone bridge'),(43,'Beneath the pavilion'),(49,'Gyeonghoeru (경회루)'),(55,'Inwangsan (인왕산)')]
proof='--proof' in sys.argv
# A score revision can reuse the entire encoded picture and all its keyframes.
picture=Path(sys.argv[sys.argv.index('--picture')+1]) if '--picture' in sys.argv else None
credit=(Path(__file__).parent/'music'/'CREDIT.txt').read_text(encoding='utf-8').strip()
if not picture:
    from PIL import Image
width,height,fps=(1280,720,12) if proof else (1920,1080,24)
frames=ROOT/('proof' if proof else 'frames')
marks=[t for t,_ in cues]
for f in (() if picture else range(1,1441,24//fps)):
    path=frames/f'f{f:04d}.jpg'
    with path.open('rb') as stream:
        stream.seek(-2,2)
        if stream.read(2)!=bytes((255,217)):
            raise ValueError('Incomplete JPEG '+str(path))
    with Image.open(path) as im:
        if im.size != (width,height):
            raise ValueError('Wrong size '+str(path))
with wave.open(str(ROOT/'Soundtrack.wav'),'rb') as w:
    assert (w.getnchannels(),w.getframerate(),w.getnframes())==(2,48000,2880000)
print("Verified input frames and audio",flush=True)
with tempfile.TemporaryDirectory(dir=RELEASE) as tmp:
    meta=Path(tmp)/'chapters.txt'
    description="Historical interpretation. Generated panoramas informed by period photography. Public domain art via The Met and Gongu Madang (공유마당). Poly Haven CC0."
    lines=[';FFMETADATA1','title=A Day at Gyeongbokgung (경복궁) · c. 1889',
           'artist=AIB Inc.','copyright=© 2026 AIB Inc. https://www.aib.vote',
           'comment='+description]
    for (t,title),end in zip(cues,marks[1:]+[60]):
        lines.extend(['[CHAPTER]','TIMEBASE=1/1000',f'START={1000*t}',f'END={1000*end}',f'title={title}'])
    meta.write_text('\n'.join(lines)+'\n',encoding='utf-8')
    dst=Path(tmp)/film.name
    sequence=frames
    lead=ROOT/'lead'
    if proof and not picture:
        sequence=Path(tmp)
        for i in range(720):
            os.link(frames/f'f{2*i+1:04d}.jpg',sequence/f'f{i+1:04d}.jpg')
        lead=sequence/'lead'
        lead.mkdir()
        for i in range(24):
            os.link(ROOT/'lead'/f'f{2*i+1:04d}.jpg',lead/f'f{i+1:04d}.jpg')
    source=(['-i',picture] if picture else
            ['-framerate',str(fps),'-start_number','1','-i',sequence/'f%04d.jpg'])
    # Overlap only the last two seconds. Both cameras move throughout the
    # dissolve. The incoming camera continues directly into the opening shot.
    grade=(f'scale={width}:{height}:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,'
           'format=yuv420p,eq=contrast=1.035:saturation=1.055,vignette=PI/6.7')
    transition=(f'[0:v]{grade},split=2[full][end];'
                '[full]trim=end=58[body];'
                '[end]trim=start=58,setpts=PTS-STARTPTS[dusk];'
                f'[3:v]{grade},setpts=PTS-STARTPTS[dawn];'
                '[dusk][dawn]blend=all_expr=A+(B-A)*(T/2)*(T/2)*(3-T):shortest=1[turn];'
                '[body][turn]concat=n=2:v=1:a=0[joined]')
    mapping=(['-map','0:v:0'] if picture else
             ['-framerate',str(fps),'-start_number','1','-i',lead/'f%04d.jpg',
              '-filter_complex',transition,'-map','[joined]','-r',str(fps)])
    video=(['-c:v','copy'] if picture else
           ['-c:v','libx264','-preset','veryfast' if proof else 'medium',
            '-crf','15' if proof else '16.5','-g',str(2*fps),
            '-maxrate','32M','-bufsize','48M','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709',
            '-colorspace','bt709','-force_key_frames',','.join(map(str,marks))])
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-xerror',*source,
        '-i',ROOT/'Soundtrack.wav','-f','ffmetadata','-i',meta,*mapping,'-map','1:a:0',
        '-map_metadata','2','-map_chapters','2','-metadata','comment='+description+' Music: '+credit,
        '-metadata:s:a:0','handler_name=Huimun (희문) · Stereo','-t','60',*video,
        '-c:a','aac','-b:a','256k','-movflags','+faststart','-n',dst],check=True)
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_chapters','-of','json',dst]))
    v,a=info['streams'][:2]
    assert (v['codec_name'], v['width'],v['height'],v['avg_frame_rate'],v['nb_frames'])==('h264',width,height,f'{fps}/1',str(60*fps))
    assert a['codec_name']=='aac' and a['channels']==2
    assert all(abs(float(s['duration'])-60)<.003 for s in (v,a))
    assert [float(ch['start_time']) for ch in info['chapters']]==marks
    subprocess.run(['ffmpeg','-v','error','-xerror','-i',dst,'-map','0:v','-map','0:a','-f','null','-'],check=True)
    os.link(dst,film)
    print("Decoded and verified",film,film.stat().st_size,"bytes")
