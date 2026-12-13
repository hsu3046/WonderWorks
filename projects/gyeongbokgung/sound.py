"""Original stereo ambience for the one-minute cut. No sampled recordings."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from pathlib import Path
import sys
import wave
import math
import numpy as np

out=Path(sys.argv[1])/'Courtyard.wav'
fs=48000
rng=np.random.default_rng(1889)
u=rng.uniform
tau=math.tau
length=fs*60
mix=np.zeros((length,2),dtype=np.float32)
def seconds(n):
    return np.arange(round(fs*n))/fs
def curve(t,knots):
    x,y=zip(*knots)
    return np.interp(t,x,y)
def add(start,snd,pan=0):
    idx=round(start*fs)
    if idx<0:
        # A single continuous sound can start before the cut and ring across it.
        add((length+idx)/fs,snd[:-idx],pan)
        snd=snd[-idx:]
        idx=0
    n=min(length-idx,len(snd))
    if n<=0:return
    mix[idx:idx+n,0]+=snd[:n]*math.sqrt((1-pan)*.5)
    mix[idx:idx+n,1]+=snd[:n]*math.sqrt((1+pan)*.5)
def breeze(t,low,high):
    freq=np.fft.rfftfreq(len(t),1/fs)
    filt=1/(1+(freq/high)**4)/(1+(low/np.maximum(1.,freq))**6)
    vals=np.fft.irfft(np.fft.rfft(rng.standard_normal(len(t)))*filt,n=len(t))
    return vals/max(.0000001,vals.std())
def wash():
    t=seconds(60)
    # Fast cut into the hall and longer J-cut to the garden.
    windows=curve(t,[(0,.71),(5,1.01),(6.12,.45),(8.9,.85),(23.8,.71),(25.21,.134),(36.21,.127),
                     (37.39,.638),(43,.686),(44,.34),(48,.5),(51,.8),(60,.79)])
    pond=curve(t,[(0,0),(36.277,0),(37.55,.81),(42.453,1),(44,.229),(48,.236),(49.8,.91),(54.42,.92),(58,.31)])
    for pan in [-.86,0,.89]:
        wobble=.74+np.sin(t*.91+pan*2)*.12+np.sin(.37*t+pan)*.21
        add(0,breeze(t,55,184)*.024*wobble*(windows+.2),pan)
        add(0,breeze(t,240,1570)*.011*wobble*windows,pan)
        add(0,breeze(t,1810,6560)*.004*windows*(1+.57*np.sin(2.17*t+pan)),pan)
        add(0,breeze(t,480,3900)*.0101*pond*(.84+.146*np.sin(3.79*t+pan)),pan)
    for i in range(129):
        when=u(37.01,58.52)
        gain=u(.013,.048)*pond[int(when*fs)]
        pan=u(-.93,.93)
        t=seconds(u(.117,.42))
        water=breeze(t,280,930)*np.sin(t*math.pi/t[-1])**2
        add(when,water*gain*.31,pan)
        for j in range(rng.integers(2,12)):
            t=seconds(u(.028,.116))
            note=u(310,1225)
            add(when+u(0,.21),np.sin(tau*note*t*(1+3.4*t))*np.exp(-t*96)*np.minimum(1,t*842)*gain,pan)

def birds():
    # Individual bird calls with Hanning envelopes and opposite-bank echoes.
    for start,freq,pan,num in [(.96,2700,-.68,3),(2.31,3310,.55,2),(7.82,2300,.91,3),
                               (13.8,2680,.43,2),(18.35,3095,-.53,4),(21.437,2140,-.38,2),
                               (35.814,2690,.94,2),(38.342,2900,.51,4),(41.283,2200,-.79,2),
                               (48.92,2790,-.68,3),(53.14,2250,.315,2),(56.2,2610,-.77,2)]:
        for k in range(num):
            t=seconds(u(.071,.221))
            x=t/t[-1]
            hz=freq*u(.81,1.09)*(1+.29*np.sin(x*3.59+u(-.5,.5))+.033*np.sin(36*x))
            phase=tau*np.cumsum(hz)/fs
            note=np.sin(math.pi*x)**1.63*(np.sin(phase)+.124*np.sin(phase*2))
            gain=u(.009,.022) if start!=35.814 else .005
            add(start,note*gain,pan)
            add(start+.167,note*gain*.211,-pan)
            start+=t[-1]+u(.066,.196)

def resonance():
    for start,f0,amp,side in [(-1.08,112,.081,-.34),(30.28,201,.027,.54),(50.112,112,.071,-.43)]:
        t=seconds(11)
        for f,w,decay in [(1,1,4.3),(1.006,.75,4.1),(2.081,.48,3.5),(2.736,.33,2.3),
                           (4.124,.236,1.3),(5.63,.116,.89),(6.914,.086,.34),(9.214,.047,.53)]:
            note=amp*w*np.sin(tau*f0*f*t)*np.exp(-t/decay)*np.minimum(1,t/.058)*np.minimum(1,11-t)
            add(start,note,side)
            add(start+.196,note*.29,-side)
    # Fabric settling as the distant rows incline.
    for start in [8.14,10.84,16.64]:
        t=seconds(.91)
        add(start,breeze(t,774,4276)*.005*np.sin(t*math.pi/.91)**3,.17)

wash()
birds()
t=seconds(60)
mix*=curve(t,[(0,0),(.68,1),(58.27,1),(60,0)])[:,None]
resonance()
# Wind under the dissolve. Generate this last to preserve the earlier bird calls.
window=seconds(3.6)
for pan in (-.72,.76):
    wind=breeze(window,60,214)*.018+breeze(window,280,1640)*.006
    add(-1.8,wind*np.sin(math.pi*window/3.6)**2,pan)
mix*=.638/max(1e-6,np.max(np.abs(mix)))
with wave.open(str(out),'wb') as f:
    f.setparams((2,2,fs,length,'NONE','not compressed'))
    f.writeframes(np.round(mix*32767).astype('<i2').tobytes())
print(out,'RMS dBFS',20*np.log10(np.sqrt(np.mean(mix*mix))))
