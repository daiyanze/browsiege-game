# python3 games/blockade/tools/sounds.py <folder with the previews as <id>.mp3>: needs numpy and ffmpeg.
# Cuts the recordings, gives back the deep end that small microphones could not hold, and evens them out.
import wave,subprocess,os,sys,numpy as np
os.chdir(sys.argv[1])
R=32000; rng=np.random.default_rng(3)
def load(n):
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'{n}.mp3','-ac','1','-ar',str(R),f'_{n}.wav'],check=True)
    w=wave.open(f'_{n}.wav');return np.frombuffer(w.readframes(-1),'<i2')/32768
def filt(d,shape):
    S=np.fft.rfft(d);f=np.fft.rfftfreq(len(d),1/R);return np.fft.irfft(S*shape(f),len(d))
def cut(n,a,b,rate=1):
    d=load(n)[int(a*R):int(b*R)]
    if rate!=1: x=np.arange(0,len(d)-1,rate); d=np.interp(x,np.arange(len(d)),d)
    e=np.abs(d); on=int(np.argmax(e>e.max()*0.25)); return d[max(0,on-int(.004*R)):]
def gun(d,secs,deep,sub,cut_hi=9000,crack=0.0):
    d=d[:int(secs*R)]; d=np.pad(d,(0,max(0,int(secs*R)-len(d))))
    d=d/np.abs(d).max()
    # hiss goes, the body from 60 to 250 Hz is lifted
    d=filt(d,lambda f:(1/(1+(28/np.maximum(f,1))**4))*(1/(1+(f/cut_hi)**4))*(1+deep*np.exp(-((f-110)/90)**2)))
    t=np.arange(len(d))/R
    # the pressure wave itself: a falling thump and the rumble that rolls away
    f0,f1,dec=sub; ph=2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-t*9))/R
    d=d/np.abs(d).max()+0.75*np.sin(ph)*np.exp(-t/dec)*(1-np.exp(-t*400))
    rum=filt(rng.normal(size=len(d)),lambda f:np.exp(-((f-55)/35)**2)); rum/=np.abs(rum).max(); d+=0.4*rum*np.exp(-t/(dec*2.4))*(1-np.exp(-t*12))
    if crack: c=filt(rng.normal(size=len(d)),lambda f:1/(1+(900/np.maximum(f,1))**4)); d+=crack*c/np.abs(c).max()*np.exp(-t/0.018)
    return end(np.tanh(d*1.35),0.45)
def end(d,part):
    n=int(len(d)*part); d=d.copy(); d[-n:]*=np.linspace(1,0,n)**1.6; return d/np.abs(d).max()*0.94
def save(name,d,k=56):
    with wave.open('_o.wav','wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(R);w.writeframes((d*32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg','-v','error','-y','-i','_o.wav','-b:a',f'{k}k',f'out/{name}.mp3'],check=True)
    e=[np.sqrt((d[i:i+R//10]**2).mean()) for i in range(0,len(d)-R//10,R//10)]
    S=np.abs(np.fft.rfft(d))**2;f=np.fft.rfftfreq(len(d),1/R);print(f'{name:9}',f'{len(d)/R:.1f}s',os.path.getsize(f'out/{name}.mp3')//1000,'kB low<150 %d%%'%(100*S[f<150].sum()/S.sum()),''.join(' .:-=+*#%@'[min(9,int(x/max(e)*9.99))] for x in e))
os.makedirs('out',exist_ok=True)
save('dd-1',gun(cut('161341',0,1.5),1.4,.6,(95,48,.12),11000,.35)); save('dd-2',gun(cut('168707',0,1),1.1,.6,(100,50,.12),11000,.3)); save('dd-3',gun(cut('187767',.3,2.5),1.8,.8,(92,46,.13),10000,.3))
# The heavy guns are the same recordings slowed down (a bigger gun is a deeper and longer one), with more of the wave.
save('ca-1',gun(cut('161341',0,1.5,.74),3,1.1,(74,36,.28),8500,.3)); save('ca-2',gun(cut('168707',0,1,.7),3,1.1,(70,35,.3),8500,.3)); save('ca-3',gun(cut('187767',.3,3.2,.76),3,1.2,(72,34,.3),8000,.3))
save('bb-1',gun(cut('187767',.3,3.2,.55),4.6,1.8,(58,24,.55),6500,.35)); save('bb-2',gun(cut('161341',0,1.5,.52),4.4,1.7,(55,23,.56),6500,.35)); save('bb-3',gun(cut('168707',0,1,.5),4.4,1.7,(56,22,.54),6500,.35))
def far(d,secs,seed):
    # Far away the crack is gone, and the sound comes over the water more than once.
    r=np.random.default_rng(seed); n=int(secs*R); d=np.pad(d,(0,max(0,n-len(d))))[:n]; d=d/np.abs(d).max(); out=np.zeros(n)
    for at,loud in [(0,1),(.16+r.random()*.1,.55),(.42+r.random()*.2,.4),(.9+r.random()*.3,.25)]: k=int(at*R); out[k:]+=loud*d[:n-k]
    t=np.arange(n)/R; roll=filt(r.normal(size=n),lambda f:np.exp(-((f-70)/45)**2)); out+=.35*roll/np.abs(roll).max()*np.exp(-t/1.3)*(1-np.exp(-t*5))
    out=filt(out,lambda f:(1/(1+(f/700)**4))*(1/(1+(30/np.maximum(f,1))**4))); return end(np.tanh(out/np.abs(out).max()*1.2),.45)
save('far-1',far(cut('187767',.3,3.2,.6),4.8,4),40); save('far-2',far(cut('161341',0,1.5,.56),4.6,9),40)
save('splash',end(cut('442773',0,2.17),.4),48)
def whistle(secs,hi,lo,seed):
    # A shell that passes: noise in a narrow band which falls as it goes by, loudest just before it is overhead. Made, not recorded.
    r=np.random.default_rng(seed); n=int(secs*R); t=np.arange(n)/R; near=secs*.55; x=r.normal(size=n); f=lo+(hi-lo)/(1+np.exp((t-near)*7)); out=np.zeros(n)
    for wide,loud in [(.05,1),(.22,.8)]:
        y1=y2=0.; q=np.exp(-np.pi*f*wide/R); k=2*q*np.cos(2*np.pi*f/R); g=(1-q); o=np.zeros(n)
        for i in range(n): y=g[i]*x[i]+k[i]*y1-q[i]*q[i]*y2; o[i]=y; y2=y1; y1=y
        out+=loud*o/np.abs(o).max()
    flutter=1+.25*filt(r.normal(size=n),lambda f:np.exp(-((f-24)/14)**2))/.03; flutter=np.clip(flutter,.5,1.5)
    return end(out*flutter*np.where(t<near,np.exp((t-near)*3.2),np.exp((near-t)*4.5)),.2)
for i,(secs,hi,lo) in enumerate([(1.8,1500,520),(2,1250,430),(2.2,1050,360)]): save(f'over-{i+1}',whistle(secs,hi,lo,20+i),40)
save('hit-1',gun(cut('187767',6.6,8.4),1.5,.8,(120,45,.14),9000,.5)); save('hit-2',gun(cut('161343',0,.8),.8,.6,(130,50,.1),9000,.5))
