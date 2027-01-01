# SPDX-License-Identifier: GPL-3.0-only
"""Package the 45 edited sound effects in a WAV library and a portable player."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from array import array
import argparse, base64, csv, io, json, math, subprocess, sys, wave

parser=argparse.ArgumentParser()
parser.add_argument('output',type=Path)
parser.add_argument('--pcm',type=Path,help='Matching PCM beds from tools/loops.sh. Otherwise decode the in-game AACs.')
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
dst=args.output.resolve()
dst.mkdir(parents=True,exist_ok=True)
pub=root/'public'
groups=[
  ('탐사 도구','chalk','분필로 긋기',3,'chalk'),
  ('탐사 도구','line','돌벽을 긁는 획',3,'chalk'),
  ('탐사 도구','erase','표식 지우기',1,'chalk'),
  ('탐사 도구','pull','실 풀기',3,'thread'),
  ('탐사 도구','snip','실 끊기',2,'thread'),
  ('탐사 도구','crust','빵 부수기',3,'bread'),
  ('탐사 도구','scatter','부스러기 떨어지기',3,'bread'),
  ('탐사 도구','paper','지도 접기',3,'map'),
  ('발걸음','wet','젖은 바닥',5,'wet'),
  ('발걸음','heel','발뒤꿈치',3,'walk'),
  ('발걸음','step','돌에 스치는 밑창',3,'walk'),
  ('지하 신전','stone','야광석의 공명',1,'gem'),
  ('지하 신전','ping','수정의 울림',3,'gem'),
  ('지하 신전','drop','천장의 물방울',3,'wet'),
  ('지하 신전','chip','떨어지는 돌 조각',2,'rock'),
  ('지하 신전','grit','흘러내리는 모래',1,'rock'),
  ('지하 신전','torch','횃불',1,'torch'),
  ('바닷가','coast','파도와 해풍',1,'surf'),
  ('바닷가','call','갈매기',1,'gull')]
loops={'stone':10,'torch':10,'coast':14}
def encode(b,mime):
    return 'data:'+mime+';base64,'+base64.b64encode(b).decode('ascii')
def pcm(key):
    if key not in loops: return (pub/'sound'/(key+'.wav')).read_bytes()
    if args.pcm: return (args.pcm/(key+'.wav')).read_bytes()
    samples=subprocess.check_output(['ffmpeg','-loglevel','error','-i',pub/'sound'/(key+'.m4a'),
      '-t',str(loops[key]),'-ac','1','-ar','48000','-f','s16le','-'])
    buf=io.BytesIO()
    with wave.open(buf,'wb') as audio:
        audio.setparams((1,2,48000,0,'NONE','not compressed'))
        audio.writeframes(samples)
    return buf.getvalue()
def peaks(audio):
    with wave.open(io.BytesIO(audio),'rb') as w:
        assert (w.getnchannels(),w.getsampwidth(),w.getframerate())==(1,2,48000)
        samples=array('h',w.readframes(w.getnframes()))
        if sys.byteorder=='big': samples.byteswap()
    n=len(samples)
    values=[max(map(abs,samples[i*n//130:(i+1)*n//130])) for i in range(130)]
    high=max(values)
    assert high and high<32767
    return n/48000,[round(100*math.sqrt(p/high)) for p in values]
files={}
labels=io.StringIO()
csvfile=csv.writer(labels)
csvfile.writerow(['그룹','효과음','파일','출처','길이(초)','반복 길이(초)','WAV(바이트)','게임 파일','게임 파일(바이트)'])
library=[]
used=set()
for group,stem,name,total,icon in groups:
    takes=[]
    for n in range(1,total+1):
        key=stem+(str(n) if total>1 else '')
        packaged=key+('.m4a' if key in loops else '.wav')
        used.add(packaged)
        game_size=(pub/'sound'/packaged).stat().st_size
        wavefile=key+'.wav'
        data=pcm(key)
        files[wavefile]=data
        duration,shape=peaks(data)
        if key in loops: assert duration==loops[key]
        credit='Joseph SARDIN · BigSoundBank · CC0' if stem in ['chalk','heel','step','drop','torch'] else 'OpenAI Sound'
        csvfile.writerow([group,name,wavefile,credit,round(duration,5),loops.get(key,''),len(data),packaged,game_size])
        takes.append(dict(key=key,seconds=round(duration,4),shape=shape,source=credit))
    library.append(dict(group=group,name=name,icon=icon,takes=takes))
# The music and the two coin sounds borrowed from Gacha Yokocho stay out of this library.
elsewhere={'lost-motif.m4a','coin.m4a','coins.m4a'}
assert len(files)==45 and used|elsewhere==set(p.name for p in (pub/'sound').iterdir())
template=Path(__file__).with_name('listen.html').read_text()
seal=(root/'src/ornament.ts').read_text().split('export const bullSign = `')[1].split('`')[0]
il={'@BULL@':seal,'@POSTER@':encode((pub/'poster.jpg').read_bytes(),'image/jpeg'),
  '@ICON@':encode((pub/'icons/seal.svg').read_bytes(),'image/svg+xml'),
  '@LIBRARY@':json.dumps(library,ensure_ascii=False,separators=(',',':')),
  '@ART@':json.dumps({i:encode((pub/'icons'/(i+'.png')).read_bytes(),'image/png') for i in ['bread','chalk','map','thread']})}
for face in ['SerifCJK-Bold','SansCJK-Regular']:
    il['@'+face+'@']=encode((pub/'fonts'/(face+'.woff2')).read_bytes(),'font/woff2')
for k,v in il.items(): template=template.replace(k,v)
notices=['SOURCE_NOTICE.md','SOUND.md','LICENSES/Noto-OFL.txt','LICENSES/Three-MIT.txt','LICENSE']
info='\n\n'.join((root/f).read_text() for f in notices)
template=template.replace('@NOTICES@',info)
def build(standalone):
    parts=[]
    if standalone:
        for name,data in files.items():
            parts.append('<script type="application/octet-stream" id="wav-'+name+'">'+encode(data,'audio/wav')+'</script>')
    return template.replace('@PCM@','\n'.join(parts))
page=dst/'Minos-SFX.html'
page.write_text(build(True))
pack=dst/'Minos-SFX.zip'
with ZipFile(pack,'w',compression=ZIP_DEFLATED,compresslevel=6) as z:
    for name,data in files.items(): z.writestr('Minos-SFX/sound/'+name,data)
    for note in notices: z.write(root/note,'Minos-SFX/'+note)
    z.writestr('Minos-SFX/sounds.csv',labels.getvalue().encode('utf-8-sig'))
    z.writestr('Minos-SFX/Listen.html',build(False))
with ZipFile(pack) as z: assert z.testzip() is None
print('45 WAVs',sum(map(len,files.values())),'bytes · HTML',page.stat().st_size,'· ZIP',pack.stat().st_size)
