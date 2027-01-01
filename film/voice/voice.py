import sherpa_onnx as so,json,soundfile as sf,numpy as np,glob,os,re,sys,tempfile,difflib
d='kokoro-multi-lang-v1_0/'
if not os.path.exists('lex.orig'): open('lex.orig','w').write(open(d+'lexicon-us-en.txt').read())
base=open('lex.orig').read(); L={l.split(' ',1)[0]:l.split(' ',1)[1] for l in base.splitlines() if ' ' in l}
EX={'sabarimala':'ʃ ˌ ʌ b ə ɹ i m ˈ ɑ l ə','ayyappa':'ˌ I j ˈ ɑ p ə','kerala':'k ˈ ɛ ɹ ə l ə','ravi':'ɹ ˈ ʌ v i','lakshmi':'l ˈ ʌ k ʃ m i','amma':'ˈ ɑ m ɑ','pavan':'p ˈ ʌ v ə n','optimiser':'ˈ ɑ p t ə m ˌ I z ɚ','annealing':'ə n ˈ i l ɪ ŋ','manjunath':'m ˌ ʌ n ʤ u n ˈ ɑ t'}
S=json.load(open('../script.json')); words={w for _,q in S for s in q for w in re.findall(r"[a-z']+",re.sub(r'^[RL]:','',s).lower())}
def sfx(p): 
    e=p.split()[-1]; return p+(' s' if e in 'p t k f θ'.split() else ' ᵻ z' if e in 's z ʃ ʧ ʤ ʒ'.split() else ' z')
for w in sorted(words):
    if w in L or w in EX: continue
    b=w[:-2] if w.endswith("'s") else None
    c=[]
    if b: c=[(b,sfx)]
    elif w.endswith('ies'): c=[(w[:-3]+'y',sfx)]
    elif w.endswith('es') and w[:-1] in L: c=[(w[:-1],sfx)]
    elif w.endswith('es'): c=[(w[:-2],sfx)]
    elif w.endswith('s'): c=[(w[:-1],sfx)]
    elif w.endswith('ed'): c=[(w[:-2],lambda p:p+(' ᵻ d' if p.split()[-1] in('t','d') else ' t' if p.split()[-1] in 'p k f s ʃ ʧ θ'.split() else ' d')),(w[:-1],lambda p:p+(' ᵻ d' if p.split()[-1] in('t','d') else ' d'))]
    elif w.endswith('ing'): c=[(w[:-3],lambda p:p+' ɪ ŋ'),(w[:-3]+'e',lambda p:p+' ɪ ŋ')]
    for a,f in c:
        p=EX.get(a) or L.get(a)
        if p: EX[w]=f(p); break
    else: print('UNKNOWN',w)
open(d+'lexicon-us-en.txt','w').write(base.rstrip()+'\n'+''.join(f'{w} {p}\n' for w,p in EX.items()))
t=so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(model=d+'model.onnx',voices=d+'voices.bin',tokens=d+'tokens.txt',data_dir=d+'espeak-ng-data',lexicon=d+'lexicon-us-en.txt'),num_threads=2)))
os.makedirs('w',exist_ok=True); ONLY=set(sys.argv[1:]); [os.remove(x) for x in glob.glob('w/*') if not ONLY]; out=json.load(open('len.json')) if ONLY else {}
for n,q in S:
  if ONLY and n not in ONLY: continue
  for i,s in enumerate(q):
    sid,sp=(33,.95) if s[:2]=='R:' else (32,.84) if s[:2]=='L:' else (3,.99 if n in('green','agents') else .92); x=re.sub(r'^[RL]:','',s).replace('EqualView','Equal View').replace('2026','twenty twenty six')
    a=t.generate(x,sid=sid,speed=sp); y=np.array(a.samples,dtype=np.float32); k=np.where(np.abs(y)>.006)[0]; y=y[max(0,k[0]-600):k[-1]+2400]; y*= .5/max(1e-4,np.sqrt((y[np.abs(y)>.02]**2).mean()))*.22; sf.write(f'w/{n}_{i}.wav',y,24000); out[f'{n}_{i}']=round(len(y)/24000,3)
json.dump(out,open('len.json','w')); print('speech',round(sum(out.values()),1))
g=lambda p:[x for x in glob.glob(p)][0]
r=so.OfflineRecognizer.from_whisper(encoder=g('*whisper*/*encoder.int8.onnx'),decoder=g('*whisper*/*decoder.int8.onnx'),tokens=g('*whisper*/*tokens.txt'))
N=lambda s:re.findall(r'[a-z]+',s.lower())
for n,q in S:
  if ONLY and n not in ONLY: continue
  for i,s in enumerate(q):
    y,sr=sf.read(f'w/{n}_{i}.wav',dtype='float32'); z=r.create_stream(); z.accept_waveform(sr,y); r.decode_stream(z); h=z.result.text; ra=difflib.SequenceMatcher(None,N(re.sub(r'^[RL]:','',s)),N(h)).ratio()
    if ra<.93: print('CHECK',n,i,round(ra,2),'|',h.strip())
