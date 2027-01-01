# Film figures from the MakeHuman base mesh and targets (CC0), posed and dressed here.
import numpy as np,json,math
D='/home/claude/ext/mh/makehuman/data/'
V=[];F=[];FG=[];g=''
for l in open(D+'3dobjs/base.obj'):
    if l[:2]=='v ': V.append([float(x) for x in l.split()[1:4]])
    elif l[:2]=='g ': g=l.split()[1]
    elif l[:2]=='f ': F.append([int(x.split('/')[0])-1 for x in l.split()[1:]]); FG.append(g)
V=np.array(V); FG=np.array(FG); SK=json.load(open(D+'rigs/default.mhskel')); WT=json.load(open(D+'rigs/default_weights.mhw'))['weights']
def tgt(n):
    d=np.zeros_like(V)
    for l in open(D+'targets/macrodetails/'+n+'.target'):
        if l[0]!='#' and l.strip(): a=l.split(); d[int(a[0])]=[float(x) for x in a[1:4]]
    return d
_c={}
def T(n):
    if n not in _c: _c[n]=tgt(n)
    return _c[n]
def shape(sex,age,fat=0.):
    v=V.copy()
    for r,w in(('caucasian',.4),('asian',.35),('african',.25)): v+=w*T(f'{r}-{sex}-{age}')
    v+=(1-abs(fat))*T(f'universal-{sex}-{age}-averagemuscle-averageweight')+abs(fat)*T(f'universal-{sex}-{age}-averagemuscle-{"max" if fat>0 else "min"}weight'); return v
bones=SK['bones']; names=[]
def order(n):
    if n in names: return
    p=bones[n]['parent']
    if p: order(p)
    names.append(n)
for n in bones: order(n)
W=np.zeros((len(V),len(names)),np.float32)
for i,n in enumerate(names):
    for a,b in WT.get(n,[]): W[a,i]=b
s=W.sum(1); W[s==0,names.index('root')]=1; W/=W.sum(1,keepdims=True); IX={n:i for i,n in enumerate(names)}
def R(ax,a):
    c,s=math.cos(a),math.sin(a); return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax])
def pose(v,rot):
    J={k:v[ix].mean(0) for k,ix in SK['joints'].items()}; M=[None]*len(names)
    for i,n in enumerate(names):
        b=bones[n]; h=J[b['head']]; m=np.eye(4)
        if n in rot: r=rot[n]; m[:3,:3]=r; m[:3,3]=h-r@h
        M[i]=(M[IX[b['parent']]] if b['parent'] else np.eye(4))@m
    M=np.array(M); q=np.einsum('vb,bij->vij',W,M); return np.einsum('vij,vj->vi',q[:,:3,:3],v)+q[:,:3,3]
def walk(ph,amp=1.,arms=1.,hold=None):
    s=math.sin(ph); c=math.cos(ph); r={}
    for sd,k in(('L',1),('R',-1)):
        r['upperleg01.'+sd]=R('x',-.36*amp*s*k)@R('z',-.115*k); r['lowerleg01.'+sd]=R('x',amp*(.12+.5*max(0,c*k))); r['foot.'+sd]=R('x',.12*amp*s*k)@R('z',.06*k)
        r['upperarm01.'+sd]=R('x',.30*amp*arms*s*k)@R('z',-.74*k); r['lowerarm01.'+sd]=R('x',-.22-.15*max(0,-s*k)*arms)
    r['spine03']=R('y',.05*amp*s)@R('x',.03); r['spine05']=R('z',.018*amp*s)
    if hold=='head':
        for sd,k in(('R',-1),): r['upperarm01.'+sd]=R('x',-.5)@R('z',.95*k*-1*-1); r['lowerarm01.'+sd]=R('x',-1.9)
    return r
dom=W.argmax(1); limb=np.isin(dom,[i for n,i in IX.items() if n.startswith(('lowerarm','wrist','finger','metacarpal','upperarm02'))]); up=np.isin(dom,[i for n,i in IX.items() if n.startswith(('spine','clavicle','shoulder','breast','upperarm','pelvis','root'))]); hd=np.isin(dom,[i for n,i in IX.items() if n.startswith(('head','neck','special','temporalis','oculi','orbi','levator','oris','jaw','risorius','eye'))])
FL=[np.array(f) for f in F]
def sel(gr,mask=None): return [f for f,g in zip(F,FG) if g==gr and (mask is None or all(mask[i] for i in f))]
BODY=sel('body')
def normals(v,faces):
    n=np.zeros_like(v)
    for f in faces: a=np.cross(v[f[1]]-v[f[0]],v[f[2]]-v[f[0]]); n[f]+=a
    return n/np.maximum(1e-9,np.linalg.norm(n,axis=1,keepdims=True))
