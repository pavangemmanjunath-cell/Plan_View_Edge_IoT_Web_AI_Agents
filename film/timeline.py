import json,re
S=json.load(open('script.json')); L=json.load(open('tts/len.json')); T={}
LEAD={'dawn':1.9,'title':.6,'lakh':.4,'end':.7,'limit':.3,'why':.3}; TAIL={'plan':.25,'queue':.25,'agents':.25,'green':.35,'other':.35,'scan':.6,'limit':.7,'end':1.0,'dawn':2.0,'title':.6,'lakh':.9}
for n,q in S:
  t=LEAD.get(n,.35); c=[]
  for i,s in enumerate(q):
    d=L[f'{n}_{i}']; who={'R:':'Ravi','L:':'Lakshmi'}.get(s[:2],''); c.append(dict(s=round(t,3),e=round(t+d,3),x=re.sub(r'^[RL]:','',s),who=who)); t+=d+(.32 if i<len(q)-1 else 0)
  D=round((t+TAIL.get(n,.45))*30)/30; T[n]=dict(D=round(D,4),c=c)
T['endc']=T['end']; json.dump(T,open('tl.json','w')); print({n:round(v['D'],1) for n,v in T.items()},round(sum(v['D'] for n,v in T.items() if n!='endc'),1))
