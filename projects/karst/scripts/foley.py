# SPDX-License-Identifier: GPL-3.0-only
"""Isolate individual footsteps and short splashes from the CC0 field recordings."""
import numpy as np
import subprocess as sp
import sys
from pathlib import Path
root=Path(sys.argv[1])
def clips(prefix,source,starts,length):
    raw=sp.check_output(['ffmpeg','-v','error','-i',root/(source+'.mp3'),'-ac','1','-ar','44100','-af','highpass=f=70','-f','f32le','-'])
    for i,start in enumerate(starts):
        a=np.frombuffer(raw,dtype='<f4')[int(start*44100):int((start+length)*44100)].copy()
        a*=min(.82/np.abs(a).max(),.092/np.sqrt(np.mean(a*a)))
        a[:220]*=np.linspace(0,1,220)
        a[-4410:]*=np.linspace(1,0,4410)**2
        sp.run(['ffmpeg','-v','error','-y','-ar','44100','-ac','1','-f','f32le','-i','-','-b:a','112k',f'public/sounds/{prefix}{i+1}.m4a'],input=a.tobytes(),check=True)
clips('gravel','0510',[.36,1.16,3.26,7.6],.55)
clips('stone','0514',[.368,1.061,6.753,8.203],.295)
clips('wade','0690',[.09,1.74,4.34,7.21,11.93,13.94],.69)
for name,num in zip(['wash','foam','slosh'],['1529','1530','1532']):
    clips(name,num,[.092],.84)
clips('wing','2891',[.36],1.41)
