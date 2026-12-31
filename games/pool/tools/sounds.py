# Cuts the sounds of the table out of two recordings, both CC0: see games/pool/assets/README.md for where they are.
# Put both MP3 files into one folder with an empty folder `out`, and run this in there.
import subprocess,numpy as np,wave
sr=44100
def load(f,af=None): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f]+(['-af',af] if af else [])+['-ac','1','-ar','44100','-f','f32le','-'],capture_output=True).stdout,np.float32).copy()
A=load('539854_12029332-hq.mp3'); B=load('443052_8282799-hq.mp3','highpass=f=70,afftdn=nr=20:nf=-50:tn=1')
def onset(x,a,b):
    s=np.abs(x[int(a*sr):int(b*sr)]); return int(a*sr)+int(np.argmax(s>s.max()*(.12 if b<.2 or a in(4.38,5.06,4.19) else .4)))
def clip(x,a,b,long,pre=.0006):
    o=max(0,onset(x,a,b)-int(pre*sr)); y=x[o:o+int(long*sr)].copy(); k=min(20,len(y)); y[:k]*=np.linspace(0,1,k); n=int(len(y)*.45); y[-n:]*=np.cos(np.linspace(0,np.pi/2,n))**2; return y/np.abs(y).max()*.9
def thud(x,a,b,long):
    i=int(a*sr); pk=i+int(np.argmax(np.abs(x[i:i+int(.08*sr)]))); o=pk-int(.009*sr); return clip2(x,o,long)
def clip2(x,o,long):
    y=x[o:o+int(long*sr)].copy(); k=int(.004*sr); y[:k]*=np.linspace(0,1,k)**2; n=int(len(y)*.5); y[-n:]*=np.cos(np.linspace(0,np.pi/2,n))**2; return y/np.abs(y).max()*.9
def slow(y,r): return np.interp(np.arange(0,len(y)-1,r),np.arange(len(y)),y)
def save(n,y):
    y=y/np.abs(y).max()*.9; w=wave.open(f'out/{n}.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((y*32767).astype('<i2').tobytes()); w.close(); print(n,len(y)/sr,'rms',np.sqrt((y**2).mean()).round(3))
save('ball',clip(A,0,.1,.12)); save('break',clip(B,4.38,4.42,.18)); save('tick',clip(B,5.06,5.1,.1)); save('cue',clip(B,4.19,4.23,.17))
r1=thud(B,4.72,4.76,.2); r2=thud(B,5.39,5.43,.18); save('rail',r1); save('rail2',r2)
# Into a pocket: the thud of the wood lower, then the ball settles in the net.
p=np.zeros(int(.5*sr)); 
for y,t,g in [(slow(thud(B,4.95,4.99,.22),.8),0,1),(slow(r2,.72),.085,.6),(slow(clip(B,5.06,5.1,.1),.7),.1,.1),(slow(r1,.66),.19,.3)]:
    i=int(t*sr); y=y[:len(p)-i]; p[i:i+len(y)]+=g*y
save('pot',p)
