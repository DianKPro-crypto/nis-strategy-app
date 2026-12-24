"""Edit "Huile d'Argan" to the film (bar-accurate, two joins) and export the energy the visuals follow."""
import numpy as np, scipy.signal as S, json, subprocess
sr=48000; x=np.load('song/st.npy').astype(np.float64); m=x.mean(1); BAR=2.10546; B=lambda n:0.05009+n*BAR
dist=np.load('song/dist.npy')
for i,j in ((61,32),(61,33),(61,31),(50,72),(49,71)): print('join',i,'->',j,'cost %.2f'%(dist[i+1,j]+dist[i,j-1]))
env=lambda a:S.sosfilt(S.butter(2,60,'lp',fs=sr,output='sos'),np.abs(a))
def align(i,j,win=1.6,r=0.05):   # shift of the entry so its hits fall where the expected ones were
    a=env(m[int((B(i+1)-.3)*sr):int((B(i+1)+win)*sr)])[::48]; best=None
    for d in np.arange(-r,r+1e-9,.001):
        b=env(m[int((B(j)-.3+d)*sr):int((B(j)+win+d)*sr)])[::48]; n=min(len(a),len(b)); c=np.corrcoef(a[:n],b[:n])[0,1]
        if best is None or c>best[0]: best=(c,d)
    return best
j1,j2=align(61,32),align(50,72); print('align',j1,j2)
seg=[(B(48),B(62)),(B(32)+j1[1],B(51)+0),(B(72)+j2[1] if j2[0]>.35 else B(72),161.2)]
xf=int(.045*sr); out=None; marks=[]
for a,b in seg:
    s=x[int(a*sr)-(xf if out is not None else 0):int(b*sr)].copy()
    if out is None: out=s
    else:
        k=np.linspace(0,np.pi/2,xf)[:,None]; out[-xf:]=out[-xf:]*np.cos(k)+s[:xf]*np.sin(k); marks.append(len(out)/sr); out=np.vstack([out,s[xf:]])
n=int(.02*sr); out[:n]*=np.linspace(0,1,n)[:,None]
D=len(out)/sr; print('joins at',marks,'total',D)
DUR=round(np.floor(D*30)/30,4); out=out[:int(DUR*sr)]; k=int(1.0*sr); out[-k:]*=np.cos(np.linspace(0,np.pi/2,k))[:,None]
out*=10**(0.2/20); print('peak',20*np.log10(np.abs(out).max()),'dur',DUR,'bars',DUR/BAR)
p=subprocess.run(f'ffmpeg -v error -y -f f32le -ar {sr} -ac 2 -i - -c:a aac -b:a 256k une-goutte/assets/musique.m4a'.split(),input=out.astype(np.float32).tobytes())
# ---- features at 30 fps
mm=out.mean(1); N=int(DUR*30)+1; f,t,Z=S.stft(mm,sr,nperseg=2048,noverlap=2048-400); M=np.abs(Z)
def track(a,b,rel):
    e=M[(f>=a)&(f<b)].sum(0); e=e/np.percentile(e,97); e=np.interp(np.arange(N)/30,t,e); o=np.zeros(N); v=0
    for i,q in enumerate(e): v=max(min(q,1.15),v*rel); o[i]=v
    return o
E=dict(k=track(35,120,.80),m=track(300,2500,.82),h=track(5000,12000,.74))
ed=np.geomspace(90,9000,21); sp=np.stack([track(a,b,.8) for a,b in zip(ed,ed[1:])],1)
lo=np.convolve(np.pad(E['m'],15,mode='edge'),np.ones(31)/31,'valid')
json_=dict(k=[round(float(v),3) for v in E['k']],m=[round(float(v),3) for v in E['m']],h=[round(float(v),3) for v in E['h']],e=[round(float(v),3) for v in lo],s=[[round(float(v),2) for v in r] for r in sp],bar=BAR)
open('une-goutte/assets/beat.js','w').write('window.BEAT='+json.dumps(json_,separators=(',',':'))+';')
r=[20*np.log10(np.sqrt((mm[int(i*BAR*sr):int((i+1)*BAR*sr)]**2).mean())+1e-9) for i in range(int(DUR/BAR))]; print('bar level dB',' '.join(f'{i}:{v:.0f}' for i,v in enumerate(r)))
json.dump(dict(DUR=DUR,BAR=BAR),open('song/edit.json','w'))
# how unusual is each join compared with ordinary bar lines (spectral flux at the downbeat)
fl=np.maximum(0,np.diff(np.log1p(200*M),axis=1)).sum(0); at=lambda s:fl[(t[1:]>s-.06)&(t[1:]<s+.06)].max()
nat=[at(i*BAR) for i in range(1,int(DUR/BAR))]; print('flux at joins',[round(at(q)) for q in marks],'natural bars p10/50/90',np.percentile(nat,[10,50,90]).round())
