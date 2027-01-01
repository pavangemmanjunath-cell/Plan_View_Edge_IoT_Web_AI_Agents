# Sound for the film: voice, effects that belong to each picture, and music only where it helps the story.
# Everything is synthesised or spoken by open voice models, so there are no recordings or tunes of other people in it.
src=open('score.py').read(); exec(src[:src.index("S=lambda")]); from scipy.signal import fftconvolve,sosfilt; import glob
S=lambda n:t0[n]; C=lambda n,i,k='s':t0[n]+TL[n]['c'][i][k]; X=np.zeros((N,2)); MU=M
bp=lambda y,a,b,o=2:sosfilt(butter(o,[a/(R/2),b/(R/2)],'band',output='sos'),y); lp=lambda y,a,o=2:sosfilt(butter(o,a/(R/2),output='sos'),y); hp=lambda y,a,o=2:sosfilt(butter(o,a/(R/2),'high',output='sos'),y)
def fx(y,t,g=1,p=0):
    i=int(t*R)
    if i<0: y=y[-i:]; i=0
    y=y[:max(0,N-i)]
    if len(y): X[i:i+len(y),0]+=y*g*np.sqrt((1-p)/2)*1.41; X[i:i+len(y),1]+=y*g*np.sqrt((1+p)/2)*1.41
nz=lambda s:rng.normal(0,1,int(s*R))
def env(n,a,b): e=np.ones(n); i,j=int(a*R),int(b*R); e[:i]*=np.linspace(0,1,i)**1.5; e[-j:]*=np.linspace(1,0,j)**1.5; return e
def room(y,sec=1.6,dec=3.2,br=5000): k=lp(nz(sec)*np.exp(-np.arange(int(sec*R))/R*dec),br); w=fftconvolve(y,k); return w/np.abs(w).max()
# ---- birds
def whistle(f0,f1,d,vib=0): n=int(d*R);x=np.arange(n)/n; f=f0+(f1-f0)*x**1.4+vib*np.sin(x*d*2*np.pi*27); p=2*np.pi*np.cumsum(f)/R; return (np.sin(p)+.12*np.sin(2*p))*np.sin(np.pi*np.clip(x,0,1))**.7
def dawn_birds(a,b,g,dens=1.):
    L=int((b-a+3)*R); B=np.zeros((L,2)); T=b-a
    def ad(y,t,g,p): i=int(t*R); y=y[:max(0,L-i)]; B[i:i+len(y),0]+=y*g*np.sqrt((1-p)/2)*1.4; B[i:i+len(y),1]+=y*g*np.sqrt((1+p)/2)*1.4
    for (t,p,q) in((.5,-.6,1.),(T*.62,.7,.6)):                       # a rising two-note call, repeated and climbing
        for k in range(5): f=820+k*70; ad(whistle(f,f*1.05,.16),t+k*.72,.32*q*(.5+.13*k),p); ad(whistle(f*1.12,f*1.72,.34),t+.17+k*.72,.40*q*(.5+.13*k),p)
    for _ in range(int(T*3.2*dens)):                                    # small birds: quick chirps and trills
        t=rng.uniform(0,T);p=rng.uniform(-.9,.9);f=rng.uniform(2600,5200);k=rng.integers(0,3)
        if k==0:
            for i in range(rng.integers(3,9)): ad(whistle(f,f*rng.uniform(.78,.9),.055),t+i*.085,.11,p)
        elif k==1:
            for i in range(rng.integers(2,4)): ad(whistle(f*.8,f,.11,120),t+i*.2,.13,p)
        else: ad(whistle(f,f*.7,.22,260),t,.10,p)
    for c in(0,1): B[:,c]=.55*B[:,c]+.35*np.abs(B[:,c]).max()*room(B[:,c],1.4,4.)[:L]
    e=np.ones(L); f=int(.8*R); e[int(T*R):]*=np.linspace(1,0,L-int(T*R))**2; B*=e[:,None]; i=int(a*R); m=min(L,N-i); X[i:i+m]+=B[:m]*g
# ---- people
CR=[]
for f in sorted(glob.glob('tts/crowd/*.wav')): y,s=sf.read(f); CR.append(resample_poly(y,2,1)/max(1e-3,np.abs(y).max()))
def crowd(a,b,g,near=0.,n=34):
    L=int((b-a)*R); B=np.zeros((L,2))
    for k in range(n):
        y=CR[k%len(CR)]; sp=rng.uniform(.88,1.12); y=np.interp(np.arange(0,len(y),sp),np.arange(len(y)),y); y=np.roll(y,rng.integers(len(y))); i=0;p=rng.uniform(-1,1);q=rng.uniform(.4,1)
        while i<L: z=y[:L-i]; B[i:i+len(z),0]+=z*q*np.sqrt((1-p)/2); B[i:i+len(z),1]+=z*q*np.sqrt((1+p)/2); i+=len(y)+int(rng.uniform(.1,.9)*R)
    for c in(0,1): d=bp(B[:,c],180,1500+near*1400); B[:,c]=near*d/np.abs(d).max()+(1.-near*.6)*room(d,1.9,2.6,1900)[:L]
    st=np.zeros(L)
    for _ in range(int((b-a)*26)): i=rng.integers(0,max(1,L-6000)); q=bp(rng.normal(0,1,5200),240,2300)*np.exp(-np.arange(5200)/R*34)*np.clip(np.arange(5200)/400,0,1); st[i:i+5200]+=q*rng.uniform(.2,1)
    st/=np.abs(st).max()+1e-9; e=env(L,min(1.4,(b-a)*.3),min(1.2,(b-a)*.3)); i=int(a*R); m=min(L,N-i); X[i:i+m]+=((B+.30*st[:,None])*e[:,None]*g)[:m]
# ---- buses
def engine(d,rpm0,rpm1,bright=520):
    n=int(d*R);x=np.arange(n)/n; f=(rpm0+(rpm1-rpm0)*x)/60*3*(1+.012*lp(rng.normal(0,1,n),3)*60); p=np.cumsum(f)/R; y=np.zeros(n)
    for h,a in((.5,.5),(1,1),(1.5,.35),(2,.62),(3,.4),(4,.25),(6,.14)): y+=a*np.sin(2*np.pi*h*p+rng.uniform(0,6))
    fire=np.maximum(0,np.sin(2*np.pi*p))**3; y=np.tanh(1.2*y)+.8*bp(rng.normal(0,1,n),90,900)*(.35+fire); y=lp(y,bright,2)+.10*bp(rng.normal(0,1,n),600,2600); return y/np.abs(y).max()
def bus_pass(t,d,g,p0,p1,r0=620,r1=980):
    y=engine(d,r0,r1); n=len(y);x=np.arange(n)/n; dist=np.sqrt(((x-.5)*5.2)**2+1); e=1/dist**1.5*env(n,.5,.7); q=np.interp(np.cumsum(1+.045*np.tanh((.5-x)*6)),np.arange(n),y); p=p0+(p1-p0)*x; i=int(t*R); i0=max(0,-i); i=max(0,i); m=min(n-i0,N-i); z=(q*e*g)[i0:i0+m]; X[i:i+m,0]+=z*np.sqrt((1-p[i0:i0+m])/2)*1.41; X[i:i+m,1]+=z*np.sqrt((1+p[i0:i0+m])/2)*1.41
def hiss(t,g,p): y=hp(nz(.75),1800)*np.exp(-np.arange(int(.75*R))/R*6)*env(int(.75*R),.02,.1); fx(y/np.abs(y).max(),t,g,p)
def horn(t,g,p): n=int(.42*R);x=np.arange(n)/R; y=sum(np.sign(np.sin(2*np.pi*f*x))*.5 for f in(349,440)); y=lp(y,1500)*env(n,.02,.09); y=np.concatenate([y,np.zeros(R)]); fx(room(y,1.6,2.6,1700),t,g,p)
def idle(a,b,g,p): y=engine(b-a,560,600,300); fx(y*env(len(y),1.0,1.0),a,g,p)
# ---- wind, turbines, rail, small sounds
def wind(a,b,g):
    for p in(-.7,.7): y=bp(nz(b-a),130,760,1); m=.55+.45*np.clip(lp(rng.normal(0,1,len(y)),.5)*180,-1,1); y=y/np.abs(y).max()*m; fx(y*env(len(y),1.,1.),a,g,p)
def turbine(a,b,g,p): n=int((b-a)*R);x=np.arange(n)/R; y=bp(rng.normal(0,1,n),170,620)*np.maximum(0,np.sin(2*np.pi*.62*x))**3; fx(y/np.abs(y).max()*env(n,.7,.9),a,g,p)
def rail(a,b,g):
    n=int((b-a)*R);x=np.arange(n)/R; y=.4*np.sin(2*np.pi*98*x)+.25*np.sin(2*np.pi*196.5*x)+.5*bp(rng.normal(0,1,n),110,420)*4
    for k in np.arange(.15,b-a-.2,.62):
        for d in(0,.13): i=int((k+d)*R); q=bp(rng.normal(0,1,3600),420,1900)*np.exp(-np.arange(3600)/R*70)*9; y[i:i+3600]+=q[:max(0,n-i)]
    fx(y/np.abs(y).max()*env(n,.5,.7),a,g,.1)
def bell(f,t,g,p=0,d=1.6): n=int(d*R);x=np.arange(n)/R; fx(sum(a*np.sin(2*np.pi*f*h*x)*np.exp(-x*k) for h,a,k in((1,1,3.2),(2.0,.35,5),(3.01,.16,8)))*np.clip(x/.004,0,1),t,g,p)
def click(t,g=.16): n=int(.05*R);x=np.arange(n)/R; y=bp(rng.normal(0,1,n),1500,6000)*np.exp(-x*160)*3+np.sin(2*np.pi*180*x)*np.exp(-x*90)*.6; fx(y,t,g); fx(y*.6,t+.085,g)
def shimmer(a,b,g,up=1):
    for t in np.arange(a,b,.045): u=(t-a)/(b-a); f=hz(rng.choice([74,76,78,81,83,86,90])+(0 if up else -12)); bell(f,t+rng.uniform(0,.03),g*(.3+.7*u)*rng.uniform(.3,1),rng.uniform(-.8,.8),.5)
def boom(t,g): n=int(2.6*R);x=np.arange(n)/R; fx(np.sin(2*np.pi*np.cumsum(38+34*np.exp(-x*7))/R)*np.exp(-x*1.7)+.12*lp(rng.normal(0,1,n),300)*np.exp(-x*5),t,g)
# ================= scene by scene
# dawn: no music. Birds, footsteps, voices, buses rolling by
wind(0,S('limit')+.6,.035); dawn_birds(0,S('limit')-.6,.40); crowd(.6,S('limit')+.5,.12,.25); idle(0,S('limit')+.3,.05,.6)
bus_pass(-.8,6.,.24,.9,.2); bus_pass(4.6,6.,.20,.95,.1,600,900); hiss(3.5,.035,.7)
# the limit: near silence, a low tone, lights falling into place, one deep beat when the number is passed
a=S('limit'); shimmer(a+.1,a+5.2,.016)
t=a
while t<S('why')-1: put(pad((38,45,50),7.),t,.15); t+=5.2
boom(C('limit',1)+1.2,.16); boom(C('limit',2)-.15,.34); crowd(C('limit',2)-.6,S('why')+.4,.12,.1); put(pad((38,44,50,56),4.6),C('limit',2)-.3,.13)
# three numbers: music stops, the road is loud
crowd(S('why')-.4,S('title')+.7,.13,.35); bus_pass(S('why')-.6,5.2,.27,.9,-.5,640,1050); bus_pass(S('why')+2.8,5.2,.23,.95,-.3); horn(S('why')+.75,.045,.5); hiss(S('why')+4.4,.05,.4)
for k,x in enumerate((0,.62,1.24)): boom(C('why',0)+(TL['why']['c'][0]['e']-TL['why']['c'][0]['s'])*.4+x,.20)
# title: the noise falls away and music begins
q=S('title'); dawn_birds(q+.4,q+4.6,.13,.6); put(pad((50,57,62,66,69),8.5),q+.1,.15)
for j,m in enumerate((50,57,62,66,69,74,78)): put(pluck(hz(m),5.,.35),q+.45+j*.11,.19,(-.3,.3)[j%2])
bt=60/92; pats=[[62,66,69,71,74,71,69,66],[62,64,69,71,74,76,74,69],[59,62,66,69,71,69,66,64],[57,62,64,69,71,69,64,62]]; ch=[(50,57,62,66),(50,57,64,69),(47,54,59,62),(45,52,57,64)]
def groove(a,b,dr=1.,g=1.,sparse=0):
    t=a;i=0
    while t<b-.3:
        m=pats[(i//16)%4][i%8]
        if not(i%8==7 and i%3) and not(sparse and i%2): put(pluck(hz(m),1.7,.40),t,(.13 if i%4==0 else .085)*g*min(1,(b-t)/1.2+.15),(-.3 if i%2 else .3))
        k={0:'ge',3:'na',4:'ge',6:'na',7:'ti'}.get(i%8)
        if dr and k: put(drum(k),t,{'ge':.22,'na':.055,'ti':.025}[k]*g*dr*min(1,(t-a)/3),.1)
        if i%16==0: put(pad(ch[(i//16)%4],bt*9.6),t,.085*g*min(1,(b-t)/3))
        t+=bt/2;i+=1
mel=[(74,1),(76,.5),(78,1.5),(76,.5),(74,.5),(71,1),(69,2)]
def tune(t,g=.045,p=-.12):
    pv=None
    for m,d in mel: d*=bt*1.15; put(flute(hz(m),d*1.02,pv),t,g,p); pv=hz(m); t+=d
groove(S('framework')+.1,S('scan'),0,.85,1)                 # explanation: sparse, no drum
groove(S('queue'),S('green')+.1,.8,.9); tune(S('plan')+.2)                                  # the product: light rhythm
click(S('queue')+.73); click(C('queue',1)+.42); click(S('agents')+.83)
for k in range(6): bell(hz(74+[0,3,5,7,5,12][k]),S('agents')+.95+k*1.625,.055,-.5+k*.2,.9)
bell(hz(81),C('framework',1,'e')-1.0,.08); bell(hz(86),C('framework',1,'e')-.8,.07)
# the arch: rail and a soft tone, music only a breath
rail(S('scan')-.2,S('queue')+.3,.12); crowd(S('scan'),S('queue'),.035,.1,18); put(pad((50,57,62,69),7.5),S('scan')-.3,.14); put(pad((47,54,59,62,69),7.5),C('scan',2)-.8,.15); put(pad((50,57,62,66),7.5),C('scan',3)-.6,.14); tune(C('scan',2)-.2,.045,.1); wind(C('scan',2)-.2,C('scan',3),.03)
groove(C('scan',3)-.1,S('queue'),.6,.8)
bell(hz(86),C('scan',1)+1.7,.055,-.1,1.1); bell(hz(90),C('scan',1)+1.86,.04,-.1,1.1)
q3=TL['scan']['c'][3]; L3=q3['e']-q3['s']
for k,(o,m) in enumerate(((.1,74),(L3*.5,78),(L3*.64,81),(L3*.82,86))): bell(hz(m),C('scan',3)+o,.06,-.5+k*.33,1.)
# sun and wind: open air, flute, no drum
wind(S('green')-.2,S('lakh')+.4,.055); turbine(S('green')-.1,S('lakh')+.2,.085,.5); turbine(S('green')+.5,S('lakh')+.2,.05,-.6); dawn_birds(S('green')+.2,S('lakh')-1.2,.10,.6)
put(pad((50,57,62,66,71),9.),S('green')-.2,.17); tune(S('green')+.5,.05,.1); bell(hz(78),C('green',2)+.2,.06); bell(hz(83),C('green',2)+1.4,.05)
# the test: tension without melody, then real silence, then relief
z=C('lakh',2); shimmer(S('lakh')+.1,S('lakh')+2.6,.014); put(pad((38,45,50),6.),S('lakh')+.4,.14); crowd(S('lakh')+2.6,z-.25,.26,.3)
t=C('lakh',1)-.6;gap=.72
while t<z-.55: put(drum('ge'),t,.30); put(drum('ge'),t+.2,.16); t+=gap; gap=max(.42,gap*.93)
cut=int((z-.42)*R); f=int(.10*R); hold=int((z-.02)*R)
for A in(M,X): A[cut-f:cut]*=np.linspace(1,0,f)[:,None]; A[cut:hold]=0
put(pad((50,57,62,66,69,74),7.5),z,.20)
for j,m in enumerate((62,66,69,74,78)): put(pluck(hz(m),4.,.35),z+.02+j*.12,.17,(-.3,.3)[j%2])
shimmer(z+.5,z+2.6,.008)
groove(S('other')+.05,S('end')+.2,1.,1.05); tune(S('other')+4.8,.05)
# end: last chord, birds again
put(pad((50,57,62,66,69),6),S('end')+.05,.18); dawn_birds(S('end')+.3,T-.9,.16,.7); wind(S('end'),T,.03)
for j,m in enumerate((50,57,62,66,69,74)): put(pluck(hz(m),5.,.35),S('end')+.3+j*.13,.2)
# ================= mix
imp=rng.normal(0,1,(int(1.5*R),2))*np.exp(-np.arange(int(1.5*R))/R*3.6)[:,None]; wet=np.stack([fftconvolve(M[:,c],imp[:,c])[:N] for c in(0,1)],1); wet*=np.abs(M).max()/np.abs(wet).max(); wet[cut:hold]*=np.linspace(1,.0,hold-cut)[:,None]**3; M=.8*M+.28*wet; M/=np.abs(M).max()
V=np.zeros(N)
for n in O:
    for i,c in enumerate(TL[n]['c']):
        y,sr=sf.read(f'tts/w/{n}_{i}.wav'); f=int(.02*sr); y[:f]*=np.linspace(0,1,f); y[-f*2:]*=np.linspace(1,0,f*2); y=resample_poly(y,2,1); i0=int((t0[n]+c['s'])*R); V[i0:i0+len(y)]+=y[:N-i0]
# voice: remove rumble, add warmth and a little presence, even out the level, a touch of room
V=hp(V,75); V=V+.22*bp(V,140,320)+.20*bp(V,2600,5200); e=np.sqrt(np.maximum(lp(V**2,9),1e-8)); th=.09; V*=np.where(e>th,(e/th)**-.42,1.); V=V/np.abs(V).max(); V=V+.035*room(V,.6,9.,4500)[:N]; V*=.74/np.abs(V).max()
act=lp((np.abs(V)>.012).astype(float),2.4,1); act=np.clip(act*1.6,0,1); fade=np.clip(np.arange(N)/R/.8,0,1)*np.clip((T-np.arange(N)/R)/1.0,0,1)
gm=.62-.36*act; gx=1.05-.70*act; bed=(M*gm[:,None]+X*gx[:,None])*fade[:,None]; full=np.tanh((bed+V[:,None])*1.1)/np.tanh(1.1); sf.write('mix.wav',full*.89/np.abs(full).max(),R)
solo=np.tanh((M*.34+X*1.0)*fade[:,None]*1.1); sf.write('music.wav',solo*.89/np.abs(solo).max(),R)
v=np.abs(V)>.012; rms=lambda y:np.sqrt((y**2).mean()); db=lambda a,b:round(20*np.log10(a/b),1)
print('length',round(T,2),'voice over bed',db(rms(V[v]),rms(bed[v])),'dB')
for n in O: a,b=int(t0[n]*R),int((t0[n]+TL[n]['D'])*R); w=v[a:b]; print(n,'bed',db(rms(bed[a:b])+1e-9,1),'voice',db(rms(V[a:b][w]),rms(bed[a:b][w])),'fx/music',db(rms((X*gx[:,None])[a:b])+1e-9,rms((M*gm[:,None])[a:b])+1e-9))
