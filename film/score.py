# Original score and final mix. Everything is synthesised here, so no music rights are involved.
import numpy as np,json,soundfile as sf,re
from scipy.signal import lfilter,butter,resample_poly
R=48000; rng=np.random.default_rng(4); TL=json.load(open('tl.json')); O=[n for n,_ in json.load(open('script.json'))]
t0={};T=0
for n in O: t0[n]=T; T+=TL[n]['D']
N=int((T+.1)*R); M=np.zeros((N,2)); hz=lambda m:440*2**((m-69)/12)
def put(y,t,g=1,p=0):
    i=int(t*R)
    if i<0 or i>=N: return
    y=y[:N-i]; M[i:i+len(y),0]+=y*g*np.sqrt((1-p)/2)*1.41; M[i:i+len(y),1]+=y*g*np.sqrt((1+p)/2)*1.41
def pluck(f,d=2.6,b=.5):
    n=int(d*R);P=int(R/f); x=np.zeros(n); e=rng.uniform(-1,1,P); e=lfilter(*butter(2,b),e); x[:P]=e; a=np.zeros(P+2); a[0]=1; a[P]=-.498*1.0; a[P+1]=-.498; y=lfilter([1],a,x); y*=np.exp(-np.arange(n)/R*1.1); return y/np.abs(y).max()
def flute(f,d,g0=None):
    n=int(d*R);t=np.arange(n)/R; v=1+.0055*np.sin(2*np.pi*5.1*t)*np.clip((t-.25)/.5,0,1); ff=np.full(n,f)*v
    if g0: k=np.clip(t/.16,0,1); ff*= (g0/f)**(1-k)
    p=2*np.pi*np.cumsum(ff)/R; e=np.clip(t/.09,0,1)*np.clip((d-t)/.18,0,1); br=lfilter(*butter(2,[f*1.6/(R/2),min(.95,f*4/(R/2))],'band'),rng.normal(0,1,n))
    return e*(np.sin(p)+.32*np.sin(2*p)+.1*np.sin(3*p)+.09*br)*(.86+.14*np.sin(2*np.pi*5.1*t))
def pad(ns,d):
    n=int(d*R);t=np.arange(n)/R;y=np.zeros(n)
    for m in ns:
        for c in(.997,1,1.0035): y+=np.sin(2*np.pi*hz(m)*c*t+rng.uniform(0,6))+.3*np.sin(4*np.pi*hz(m)*c*t)
    return y/len(ns)/3*np.clip(t/1.8,0,1)*np.clip((d-t)/1.8,0,1)
def drum(k):
    n=int(.5*R);t=np.arange(n)/R
    if k=='ge': return np.sin(2*np.pi*np.cumsum(82+60*np.exp(-t*18))/R)*np.exp(-t*8)
    if k=='na': return (np.sin(2*np.pi*392*t)+.6*np.sin(2*np.pi*588*t))*np.exp(-t*24)+rng.normal(0,.35,n)*np.exp(-t*120)
    return rng.normal(0,.6,n)*np.exp(-t*90)
S=lambda n:t0[n]; END=T
A=(0,S('title')); B=(S('title'),END)
D=38
# drone all through
t=0
while t<END-3:
    for j,m in enumerate((D+7,D+12,D+12,D)): put(pluck(hz(m),3.6,.22),t+j*.9,.13 if t<A[1] else .085,(-.35,.2,.35,0)[j])
    t+=3.6
# problem: slow minor pads, heartbeat, lonely flute
t=0;ch=[(50,53,57),(48,53,55),(46,50,53),(45,50,53)];i=0
while t<A[1]-1: put(pad(ch[i%4],8.4),t,.12); t+=6.8; i+=1
t=S('limit')
while t<A[1]-.6: put(drum('ge'),t,.30); put(drum('ge'),t+.32,.17); t+=1.7
ph=[(74,1.5),(77,.7),(74,.7),(72,1.8),(0,1),(69,1.3),(72,.6),(74,2.2),(0,2.2)]
for st in(1.2,S('limit')+4.6):
    t=st;pv=None
    for m,d in ph:
        if t>A[1]-1: break
        if m: put(flute(hz(m),d*1.02,pv),t,.055,.15); pv=hz(m)
        else: pv=None
        t+=d
# solution: raga Mohanam, plucked pattern with hand drum
bt=60/92;pats=[[62,66,69,71,74,71,69,66],[62,64,69,71,74,76,74,69],[59,62,66,69,71,69,66,64],[57,62,64,69,71,69,64,62]]
def groove(a,b,dr=1,g=1):
    t=a;i=0
    while t<b-.3:
        p=pats[(i//16)%4];m=p[i%8]
        if not(i%8==7 and i%3): put(pluck(hz(m),1.6,.42),t,(.13 if i%4==0 else .09)*g,(-.3 if i%2 else .3))
        if dr:
            k={0:'ge',3:'na',4:'ge',6:'na',7:'ti'}.get(i%8)
            if k: put(drum(k),t,{'ge':.24,'na':.07,'ti':.03}[k]*g*min(1,(t-a)/6),.1)
        if i%32==0: put(pad([(50,57,62,66),(50,57,64,69),(47,54,59,62),(45,52,57,64)][(i//32)%4],bt*17),t,.085*g)
        t+=bt/2;i+=1
groove(B[0]+.3,S('end')+1.2)
mel=[(74,1),(76,.5),(78,1.5),(76,.5),(74,.5),(71,1),(69,2),(0,1),(71,.5),(74,.5),(76,1),(74,1.5),(71,.5),(69,.5),(66,2.4),(0,2)]
for st in(S('title')+.5,S('queue')+.2,S('scan')+.2,S('lakh')+7.6,S('other')+5):
    t=st;pv=None
    for m,d in mel:
        d*=bt*1.15
        if m and t<END-3: put(flute(hz(m),d*1.02,pv),t,.05,-.12); pv=hz(m)
        t+=d
for j,m in enumerate((50,57,62,66,69,74)): put(pluck(hz(m),5.5,.35),S('end')+1.6+j*.13,.2)
put(pad((50,57,62,66,69),7),S('end')+1.2,.14)
# dawn birds: short falling and rising whistles
for q in range(26):
    t=.2+rng.uniform(0,9.5); p=rng.uniform(-.8,.8); b=rng.uniform(2300,3900)
    for w in range(rng.integers(2,6)):
        d=rng.uniform(.05,.12);n=int(d*R);x=np.arange(n)/n; f=b*(1+rng.choice([-1,1])*.18*x+.04*np.sin(x*18)); put(np.sin(2*np.pi*np.cumsum(f)/R)*np.sin(np.pi*x)**1.5,t,.035*rng.uniform(.5,1),p); t+=d+rng.uniform(.03,.09)
# room
imp=rng.normal(0,1,(int(1.5*R),2))*np.exp(-np.arange(int(1.5*R))/R*3.6)[:,None]; from scipy.signal import fftconvolve
wet=np.stack([fftconvolve(M[:,c],imp[:,c])[:N] for c in(0,1)],1); wet*=np.abs(M).max()/np.abs(wet).max(); M=.8*M+.3*wet; M/=np.abs(M).max()
V=np.zeros(N)
for n in O:
    for i,c in enumerate(TL[n]['c']):
        y,sr=sf.read(f'tts/w/{n}_{i}.wav'); f=int(.02*sr); y[:f]*=np.linspace(0,1,f); y[-f*2:]*=np.linspace(1,0,f*2); y=resample_poly(y,2,1); a=int((t0[n]+c['s'])*R); V[a:a+len(y)]+=y[:N-a]
V*=.72/np.abs(V).max()
env=lfilter(*butter(1,2.2/(R/2)),(np.abs(V)>.01).astype(float)); env=np.clip(env*1.5,0,1); g=.40-.27*env; fade=np.clip(np.arange(N)/R/1.5,0,1)*np.clip((T-np.arange(N)/R)/2.2,0,1)
mix=M*g[:,None]*fade[:,None]+V[:,None]; mix=np.tanh(mix*1.15)/np.tanh(1.15); mix*=.89/np.abs(mix).max(); sf.write('mix.wav',mix,R); sf.write('music.wav',(M*.40*fade[:,None]),R)
v=np.abs(V)>.01; print('len',round(T,1),'voice/music dB under speech',round(20*np.log10(np.sqrt((V[v]**2).mean())/np.sqrt(((M*g[:,None])[v]**2).mean())),1),'peak',np.abs(mix).max())
