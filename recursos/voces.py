import sys,json,subprocess,difflib,numpy as np,soundfile as sf,os
os.chdir('/home/claude/voz');sys.path.insert(0,'/home/claude/voz')
from tts import *;from sint import frases,nrm
D='/home/claude/tramoya/publico/demo/';J=json.load(open('/home/claude/tramoya/recursos/voces.json'));V={'d':voz('es_ES-davefx-medium'),'s':voz('es_ES-sharvard-medium')};R=asr()
P={'n':('d',0,1.13,1,''),'rosa':('s',1,1.12,.95,''),'gris':('d',0,1.12,.88,''),'eco':('s',1,1.2,1.12,'highpass=f=260,tremolo=f=5.2:d=0.35,aecho=0.8:0.8:110|230|410:0.5|0.35|0.22,')}
o={}
for k,(q,t) in J.items():
    if len(sys.argv)>1 and k not in sys.argv[1:]:continue
    v,sid,ls,pt,fx=P[q];out=[np.zeros(4400,'float32')];peor=1
    for f in frases(t):
        b=None
        for _ in range(3):
            x,sr=di(V[v],f,sid,ls);x=np.trim_zeros(x);h=oye(R,np.concatenate([np.zeros(3000,'float32'),x,np.zeros(6000,'float32')]),sr);s=difflib.SequenceMatcher(None,''.join(nrm(f)),''.join(nrm(h))).ratio()
            if b is None or s>b[0]:b=(s,x,h)
            if s>.92:break
        peor=min(peor,b[0]);out+=[b[1]*.92,np.zeros(int(.4*sr),'float32')]
        if b[0]<.85:print(k,round(b[0],2),f,'|',b[2])
    a=np.concatenate(out+[np.zeros(9000,'float32')]);sf.write('/tmp/x.wav',a,sr);af=(f'asetrate={sr*pt:.0f},aresample={sr},atempo={1/pt:.4f},' if pt!=1 else '')+fx+'highpass=f=60,loudnorm=I=-17:TP=-1.5'
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/x.wav','-af',af,'-ar','24000','-b:a','56k',D+k+'.mp3'],check=True);o[k]=round(len(a)/sr,1);print(k,o[k],round(peor,2),flush=True)
# ambientes sin costura: el final se funde con el principio
r=np.random.default_rng(4);sr=22050;n=sr*24
def bucle(x,f=sr*3):
    y=x[:-f].copy();w=np.linspace(0,1,f);y[:f]=x[:f]*np.sqrt(w)+x[-f:]*np.sqrt(1-w);return y
from numpy.fft import rfft,irfft,rfftfreq
def ruido(a,b,p): 
    X=rfft(r.standard_normal(n));q=rfftfreq(n,1/sr);X*=((q>a)&(q<b))/np.maximum(q,20)**p;x=irfft(X,n);return x/np.abs(x).max()
t=np.arange(n)/sr;viento=ruido(90,1400,.9)*(.5+.3*np.sin(t*.52)+.2*np.sin(t*1.31+1))+.13*ruido(500,900,0)*(.5+.5*np.sin(t*.8+2))**3
gruta=.35*ruido(40,240,1);
for _ in range(26):
    i=r.integers(0,n-sr);f=r.uniform(700,1700);k=np.arange(sr)/sr;g=np.sin(2*np.pi*f*k*(1+.12*np.exp(-k*40)))*np.exp(-k*16)*r.uniform(.15,.5);gruta[i:i+sr]+=g
    for d,v in ((.23,.4),(.47,.2)):
        j=i+int(d*sr);m=min(sr,n-j);gruta[j:j+m]+=g[:m]*v
c=np.zeros(sr*6)
k=np.arange(len(c))/sr
for f,a,d in ((220,1,1.1),(440.5,.7,1.6),(523,.45,2),(662,.4,2.4),(884,.25,3.4),(1190,.16,5)):c+=a*np.sin(2*np.pi*f*k)*np.exp(-k*d)
for nm,x in (('viento',bucle(viento)),('gotas',bucle(gruta)),('campana',c)):
    sf.write('/tmp/x.wav',x/np.abs(x).max()*.7,sr);subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/x.wav','-b:a','64k',D+nm+'.mp3'],check=True)
