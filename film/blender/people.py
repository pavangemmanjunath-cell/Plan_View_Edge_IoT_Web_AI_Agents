import sys; sys.path.insert(0,'.'); from kit import *
which=sys.argv[1]; N=12
bl,ind,saf,wh=rgb('15141a'),rgb('1c2747'),rgb('b8601f'),rgb('d8cfbd')
m=('male','young',0); m2=('male','young',.5); m3=('male','young',-.5); o=('male','old',.3); f=('female','old',.3); c=('male','child',0)
hr=rgb('0b0807'); gr=rgb('9a948c')
EX=[(m,dict(skin=SKIN[0],top=rgb('7f8ea3'),bottom=rgb('2a2d36'),hair=hr,pack=rgb('4a2f22')),1.72),(m2,dict(skin=SKIN[1],top=rgb('d2c7b0'),bottom=rgb('d8cfbd'),hair=hr,border=rgb('7a5a1e')),1.68),(m3,dict(skin=SKIN[2],top=rgb('8a4a2c'),bottom=ind,hair=hr,pack=rgb('24303a')),1.76),
(o,dict(skin=SKIN[0],top=wh,bottom=wh,hair=gr),1.64),(m,dict(skin=SKIN[1],top=rgb('3f5a49'),bottom=rgb('3a3230'),hair=hr),1.70),(f,dict(skin=SKIN[2],top=rgb('5a2a55'),bottom=rgb('6a3562'),hair=gr,wrap=rgb('6a3562'),border=rgb('c89a3a'),bun=1),1.52),
(('female','young',.1),dict(skin=SKIN[0],top=rgb('2f6a78'),bottom=rgb('2f6a78'),hair=hr,wrap=rgb('c08a4a'),border=rgb('c89a3a'),bun=1),1.58),(c,dict(skin=SKIN[0],top=rgb('b8803a'),bottom=rgb('2a2d36'),hair=hr),1.25)]
def job(name,p,i,res,sam,h=2.05,front=0):
    clear(); k,l,ht=p; person(k,2*math.pi*i/N,l,ht,(0,0,0),turn=0 if front else math.pi,amp=.85); light(-.45,.32,6.5,(1,.66,.38),world=(.40,.27,.20),ws=.75); cam((0,-14,1.25),(0,0,h/2-.02),50,res,ortho=h); shoot(f'out/{name}_{i:02d}.png',sam)
if which=='ex':
    for j,p in enumerate(EX):
        for i in range(N): job(f'ex{j}',p,i,(256,512),20)
if which=='fam':
    for n,p in FAM.items():
        for i in range(N): job(n,p,i,(540,1080),28)
print('ALLDONE')
