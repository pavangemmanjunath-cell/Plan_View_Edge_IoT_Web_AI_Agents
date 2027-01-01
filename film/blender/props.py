import sys; sys.path.insert(0,'.'); from kit import *
from mathutils import Vector
import bmesh
rd=random.Random(5)
def box(w,d,h,m,x,y,z,bev=.0,rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z+h/2),rotation=(0,0,rot)); o=bpy.context.object; o.scale=(w,d,h); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3
    return o
def cyl(r,h,m,x,y,z,r2=None,seg=24,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cone_add(radius1=r,radius2=r if r2 is None else r2,depth=h,vertices=seg,location=(x,y,z+h/2),rotation=rot); o=bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth_by_angle(angle=.7); return o
def sph(r,m,x,y,z,s=(1,1,1),seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=seg,ring_count=seg//2,location=(x,y,z)); o=bpy.context.object; o.scale=s; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def quads(name,qs,m):
    v=[p for q in qs for p in q]; me=bpy.data.meshes.new(name); me.from_pydata(v,[],[[i*4,i*4+1,i*4+2,i*4+3] for i in range(len(qs))]); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); return o
def merged(parts,m,name='mm'):
    """parts: list of (w,d,h,x,y,z) boxes in one mesh"""
    vs=[];fs=[]
    for w,d,h,x,y,z in parts:
        b=len(vs)
        for dz in(0,h):
            for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1)): vs.append((x+sx*w/2,y+sy*d/2,z+dz))
        fs+=[[b,b+3,b+2,b+1],[b+4,b+5,b+6,b+7]]+[[b+i,b+(i+1)%4,b+4+(i+1)%4,b+4+i] for i in range(4)]
    me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); return o
def temple():
    st=bump(mat('st',rgb('b99a6c'),.92),6,.05,.7,10,.25); dk=bump(mat('dk',rgb('6d4a30'),.95),9,.04,.6); tr=bump(mat('tr',rgb('c8ab78'),.9),12,.02,.5); go=mat('go',rgb('c08a2a'),.3,Metallic=.9)
    B=[];D=[];Tr=[]; z=0
    for (w,d,h) in((17,10,.7),(16.2,9.4,.6),(15.4,8.8,.8)): B.append((w,d,h,0,0,z)); z+=h
    W,Dp=14.4,7.8; h0=5.2; B+= [((W-3.4)/2,Dp,h0,s*(3.4+(W-3.4)/2)/2,0,z) for s in(-1,1)]; B.append((3.4,Dp,.9,0,0,z+h0-.9)); D.append((3.4,.3,h0-.9,0,1.5,z))
    for s in(-1,1):
        for q in range(6): x=s*(2.0+q*1.02); Tr.append((.26,.4,h0-.5,x,-Dp/2-.12,z)); Tr.append((.42,.55,.25,x,-Dp/2-.16,z+h0-.75)); Tr.append((.42,.55,.3,x,-Dp/2-.16,z))
        for q in range(5): x=s*(2.5+q*1.02); D.append((.5,.16,2.4,x,-Dp/2-.02,z+1.2)); Tr.append((.7,.3,.16,x,-Dp/2-.12,z+3.7)); Tr.append((.7,.3,.16,x,-Dp/2-.12,z+1.05))
    z+=h0
    for i in range(9):
        f=1-i*.083; w=W*f*.98; d=Dp*(1-i*.075)*.95; h=1.78*(1-i*.045)
        Tr.append((w+.75,d+.75,.16,0,0,z)); Tr.append((w+1.05,d+1.05,.13,0,0,z+.16)); Tr.append((w+.6,d+.6,.12,0,0,z+.29)); z+=.41; B.append((w-.5,d-.5,h,0,0,z))
        n=max(5,int(w/.92)); n+=1-n%2
        for q in range(n):
            x=(q-(n-1)/2)*(w-.7)/(n-1) if n>1 else 0; big=q==n//2; ww=.62 if not big else 1.5
            if big: D.append((.95,.3,h*.72,0,-d/2+.12,z)); Tr.append((.18,.4,h*.78,-.62,-d/2+.1,z)); Tr.append((.18,.4,h*.78,.62,-d/2+.1,z)); Tr.append((1.55,.5,.14,0,-d/2+.08,z+h*.78))
            else: Tr.append((.13,.32,h*.7,x-.24,-d/2+.12,z)); Tr.append((.13,.32,h*.7,x+.24,-d/2+.12,z)); D.append((.36,.2,h*.55,x,-d/2+.16,z+.05)); Tr.append((ww,.42,.1,x,-d/2+.1,z+h*.7))
            sph(.30 if not big else .5,tr,x,-d/2+.12,z+h*.86,(1.05,.75,.72),14); cyl(.05,.22,tr,x,-d/2+.12,z+h*.86+(.2 if not big else .34),0.01,8)
        for s in(-1,1):
            for q in range(4): yy=(q-1.5)*(d-.8)/3.2; Tr.append((.32,.13,h*.7,s*(w/2-.12),yy-.24,z)); sph(.28,tr,s*(w/2-.1),yy,z+h*.86,(.75,1.05,.72),12)
        z+=h
    w=W*.27; Tr.append((w+1.3,3.3,.2,0,0,z)); z+=.2; o=cyl(1.5,w+.5,st,0,0,z-(w+.5)/2+.75,seg=48,rot=(0,math.pi/2,0)); o.scale=(1.15,.95,1)
    for s in(-1,1): o=cyl(1.72,.2,tr,s*(w/2+.2),0,z+.65,seg=48,rot=(0,math.pi/2,0)); o.scale=(1.18,.98,1)
    for q in range(7): x=(q-3)*w/6.4; zz=z+2.42; sph(.2,go,x,0,zz+.12,(1,1,.85),18); cyl(.1,.2,go,x,0,zz+.25,.05,12); sph(.11,go,x,0,zz+.52,seg=14); cyl(.045,.42,go,x,0,zz+.58,.004,10)
    merged(B,st); merged(D,dk); merged(Tr,tr)
    for s in(-1,1): merged([(30,.8,3.4,s*23.3,1.2,0),(30.2,1.1,.25,s*23.3,1.2,3.4)]+[(.5,1,.45,s*(8.8+q*1.0),1.2,3.65) for q in range(30)]+[(.25,.95,3.2,s*(9+q*2),1.1,0) for q in range(15)],st)
    lp=mat('lp',(1,.6,.25),.5,Emission_Color=(1,.55,.2,1),Emission_Strength=5.)
    for s in(-1,1):
        for q in range(6): sph(.07,lp,s*(1.95+q*1.02),-Dp/2-.5,3.6,seg=10)
    sph(.35,lp,0,-1,4.4)
def palm(seed,h,lean):
    r=random.Random(seed); bk=bump(mat('bk',rgb('5b4632'),.95),18,.05,1.); gn=mat('gn',rgb('3d5a22'),.55,Transmission_Weight=.0,Subsurface_Weight=.15); pts=[]; n=26
    for i in range(n+1): t=i/n; pts.append(Vector((lean*t*t*h*.5+.08*math.sin(t*5+seed),0,h*t)))
    vs=[];fs=[];sg=14
    for i,p in enumerate(pts):
        t=i/n
        for lay in(0,1):
            rr=(.20-.09*t+.10*max(0,1-t*9))*(1.0 if lay else 1.12)
            for a in range(sg): vs.append((p.x+rr*math.cos(a/sg*6.283),p.y+rr*math.sin(a/sg*6.283),p.z+lay*.02))
    rows=(n+1)*2
    for j in range(rows-1):
        for a in range(sg): b=j*sg; fs.append((b+a,b+(a+1)%sg,b+sg+(a+1)%sg,b+sg+a))
    me=bpy.data.meshes.new('tr'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('tr',me); bpy.context.scene.collection.objects.link(o); me.materials.append(bk); top=pts[-1]; Q=[]
    for k in range(34):
        az=k*2.399+r.uniform(-.2,.2); up=1.25-1.9*(k/34)+r.uniform(-.1,.1); L=r.uniform(2.6,3.5); d=Vector((math.cos(az),math.sin(az),0)); P=[];p=Vector(top); ang=up
        for i in range(31): P.append(Vector(p)); st=L/30; p=p+(d*math.cos(ang)+Vector((0,0,math.sin(ang))))*st; ang-=.05+.028*(i/10)
        sd=d.cross(Vector((0,0,1)))
        for i in range(30): w=.035*(1-i/31)+.006; Q.append((P[i]-sd*w,P[i]+sd*w,P[i+1]+sd*w*.95,P[i+1]-sd*w*.95))
        for i in range(3,31):
            t=i/30; ll=.72*math.sin(math.pi*min(1,.18+t*.86))**.7+.06; tan=(P[i]-P[i-1]).normalized()
            for s in(-1,1):
                for h2 in(0,.5):
                    b=P[i]-tan*(L/30)*h2; dr=(sd*s*.86+tan*.55+Vector((0,0,-.28-.5*t+r.uniform(-.12,.12)))).normalized(); e=b+dr*ll*r.uniform(.85,1.05); m=b+dr*ll*.5+Vector((0,0,.03)); ww=tan*.028; Q.append((b-ww*.5,b+ww*.5,m+ww,m-ww)); Q.append((m-ww,m+ww,e+Vector((0,0,-.10))+ww*.1,e+Vector((0,0,-.10))-ww*.1))
    quads('fr',Q,gn); nut=mat('nut',rgb('5a5a24'),.6)
    for k in range(9): a=k*.7; sph(.12,nut,top.x+.25*math.cos(a),.25*math.sin(a),top.z-.25-.1*(k%3),(1,1,1.2),14)
def tree(seed,h=9):
    r=random.Random(seed); bk=bump(mat('bk',rgb('4a3524'),.95),12,.06,1.); gn=mat('gn',rgb('2f4a1c'),.6,Subsurface_Weight=.1); L=[]; segs=[]
    def br(p,d,l,rad,lv):
        q=Vector(p)
        for i in range(4):
            n=q+d*l/4; segs.append((Vector(q),Vector(n),rad*(1-i*.12))); q=n; d=(d+Vector((r.uniform(-.2,.2),r.uniform(-.2,.2),r.uniform(-.02,.12)))).normalized()
        if lv==0: L.append(q); return
        for k in range(3 if lv>1 else 4): a=r.uniform(0,6.283); br(q,(d*.55+Vector((math.cos(a)*.75,math.sin(a)*.75,r.uniform(.05,.5)))).normalized(),l*.62,rad*.55,lv-1)
    br((0,0,0),Vector((0,0,1)),h*.36,.26,3)
    for a,b,rad in segs:
        if rad<.03: continue
        d=b-a; bpy.ops.mesh.primitive_cone_add(radius1=rad,radius2=rad*.88,depth=d.length*1.04,vertices=9,location=(a+b)/2,rotation=d.to_track_quat('Z','Y').to_euler()); bpy.context.object.data.materials.append(bk)
    Q=[]
    for c in L:
        for k in range(190):
            p=c+Vector((r.gauss(0,.85),r.gauss(0,.85),r.gauss(-.1,.7))); a=Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(0,.6))).normalized()*r.uniform(.09,.16); b=a.cross(Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(0,1)))).normalized()*a.length*.5; Q.append((p-a,p+b,p+a,p-b))
    quads('lv',Q,gn)
def bus(col):
    bd=mat('bd',col,.28,Metallic=.1,Coat_Weight=.6); cr=mat('cr',rgb('e6dcc6'),.35,Coat_Weight=.4); gl=mat('gl',(.02,.025,.03),.06); rb=mat('rb',(.02,.02,.02),.8); rl=mat('rl',(.6,.02,.01),.3,Emission_Color=(1,.06,.02,1),Emission_Strength=6.); mt=mat('mt',(.4,.4,.4),.35,Metallic=.9)
    box(2.5,10.5,1.25,bd,0,0,.45,.12); box(2.5,10.5,1.35,cr,0,0,1.68,.16); box(2.42,10.3,.16,cr,0,0,2.98,.07); box(2.53,10.52,.1,mt,0,0,1.66)
    for s in(-1,1):
        for q in range(7): box(.03,1.16,.82,gl,s*1.245,-4.3+q*1.36,1.86,.05)
        for y in(-3.2,3.3): cyl(.48,.3,rb,s*1.12,y,.33,seg=36,rot=(0,math.pi/2,0)); cyl(.24,.32,mt,s*1.14,y,.32,seg=24,rot=(0,math.pi/2,0))
    box(1.95,.04,.85,gl,0,-5.24,1.85,.06); box(2.3,.12,.24,mt,0,-5.28,.48,.05)
    for s in(-1,1): box(.16,.05,.34,rl,s*1.05,-5.26,1.05,.03); box(.2,.05,.2,mat('am',(.8,.3,.02),.3),s*1.05,-5.26,.82,.03)
    box(.7,.03,.17,mat('pl',(.75,.6,.1),.5),0,-5.35,.72)
    for q in range(5): box(.05,.05,.3,mt,-1.0+q*.5,-4.6,3.1); box(.05,.05,.3,mt,-1.0+q*.5,1.4,3.1)
    for s in(-1,1): box(.05,6.1,.05,mt,s*1.0,-1.6,3.36)
    for q in range(12): box(rd.uniform(.4,.7),rd.uniform(.5,.9),rd.uniform(.25,.5),bump(mat('lg',rd.choice([rgb('6a4a2c'),rgb('2d3a4a'),rgb('7a2f28'),rgb('4a4a3a')]),.9),8,.05,.6),rd.uniform(-.7,.7),-4.2+q*.46,3.12,.08)
def podm(col,riders):
    wh=mat('wh',rgb('ece4d4'),.3,Coat_Weight=.5); bd=mat('bd',col,.25,Metallic=.15,Coat_Weight=.8); dk=mat('dk',(.03,.03,.035),.5); wd=bump(mat('wd',rgb('7a5230'),.5),7,.01,.3); mt=mat('mt',(.55,.55,.55),.28,Metallic=.95); fb=bump(mat('fb',rgb('e8dcc2'),.95),50,.004,.4); se=bump(mat('se',rgb('6b2230'),.8),30,.006,.5)
    box(2.7,1.7,.16,dk,0,0,.34,.05); box(2.64,1.64,.05,wd,0,0,.5); box(2.7,.09,.62,bd,0,-.82,.42,.04); box(2.7,.09,.98,bd,0,.82,.42,.04)
    for s in(-1,1): box(.09,1.7,.78,bd,s*1.32,0,.42,.04)
    box(2.76,.12,.07,mt,0,-.82,1.03,.03); box(2.4,.55,.42,se,0,.35,.52,.09); box(2.4,.16,.62,se,0,.68,.88,.08)
    for sx in(-1,1):
        for sy in(-1,1): cyl(.035,1.75,mt,sx*1.25,sy*.76,.95,seg=16)
    n=22;vs=[];fs=[]
    for i in range(n+1):
        a=(i/n-.5)*2
        for j in range(9): b=(j/8-.5)*2; vs.append((a*1.55,b*1.05,2.68+.42*(1-a*a)*(1-.35*b*b)-.05*b*b))
    for i in range(n):
        for j in range(8): q=i*9+j; fs.append((q,q+1,q+10,q+9))
    me=bpy.data.meshes.new('cn'); me.from_pydata(vs,[],fs); me.polygons.foreach_set('use_smooth',[True]*len(fs)); o=bpy.data.objects.new('cn',me); bpy.context.scene.collection.objects.link(o); me.materials.append(fb); d=o.modifiers.new('s','SOLIDIFY'); d.thickness=.03
    for s in(-1,1):
        for y in(-.5,.5): cyl(.17,.1,dk,s*.85,y,.1,seg=28,rot=(math.pi/2,0,0))
    cam_=mat('cm',(.02,.02,.02),.2)
    for s in(-1,1): sph(.06,cam_,s*1.25,-.86,2.62)
    sph(.05,mat('btn',(.8,.03,.02),.3,Emission_Color=(1,.05,.02,1),Emission_Strength=2.),1.27,-.88,.95)
    for i,(k,l,h) in enumerate(riders): person(k,0,l,h,(-.85+i*.56,.28,.62+(.0 if h>1.4 else .02)),turn=-.0,seated=True)
def fort():
    st=bump(mat('st',rgb('b08d62'),.93),5,.07,.8,12,.35); dk=mat('dk',rgb('2a1a12'),.95); tr=bump(mat('tr',rgb('c4a374'),.9),9,.03,.6)
    def bastion(x,y,r,h):
        cyl(r*1.08,h,st,x,y,0,r*.94,56); cyl(r*1.03,.35,tr,x,y,h*.62,seg=56); cyl(r*1.12,.5,tr,x,y,h-.1,seg=56); n=int(r*6)
        for q in range(n): a=q/n*6.283; box(.62,.42,.85,st,x+math.cos(a)*r*1.02,y+math.sin(a)*r*1.02,h+.4,.05,a+math.pi/2)
        for q in range(9): a=-math.pi*(q+.5)/9; box(.16,.5,1.0,dk,x+math.cos(a)*r*.99,y+math.sin(a)*r*.99,h*.72,0,a+math.pi/2)
    for s in(-1,1): bastion(s*6.4,0,2.9,11.5); bastion(s*24,2,2.4,8.6); bastion(s*43,4,2.4,8.0)
    # gate block with a pointed arch
    N=26; outer=[]; pts=[]; w,sp=2.1,4.6
    for i in range(N+1): t=i/N; x=-w+2*w*t; pts.append((x,sp+2.5*(1-abs(2*t-1)**1.7)))
    vs=[];fs=[]; X=4.2; HH=11.0
    prof=[(-w,0)]+pts+[(w,0)]
    for y in(-1.7,1.7):
        for (x,z) in prof: vs.append((x,y,z))
        for (x,z) in prof: vs.append((X*(-1 if x<0 else 1) if abs(x)>w*.98 else x/w*X,y,z if z==0 else HH))
    m=len(prof)
    for i in range(m-1): fs.append((i,i+1,m+i+1,m+i)); fs.append((2*m+i,3*m+i,3*m+i+1,2*m+i+1)); fs.append((i,2*m+i,2*m+i+1,i+1)); fs.append((m+i,m+i+1,3*m+i+1,3*m+i))
    me=bpy.data.meshes.new('g'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('g',me); bpy.context.scene.collection.objects.link(o); me.materials.append(st); box(9,3.8,.5,tr,0,0,HH,.05); box(8.6,.5,.3,tr,0,-1.75,8.4,.04)
    for q in range(9): box(.62,.5,.85,st,-3.8+q*.95,-1.5,HH+.5,.05)
    for q in range(7): x=-3.0+q*1.0; box(.5,.2,1.1,dk,x,-1.72,9.1); box(.66,.3,.12,tr,x,-1.78,10.25)
    for s in(-1,1): cyl(.16,3.0,tr,s*2.2,0,HH+.5,seg=20); cyl(.16,3.0,tr,s*2.2,-1.1,HH+.5,seg=20); cyl(.16,3.0,tr,0,0,HH+.5,seg=20)
    box(5.8,3.0,.3,tr,0,-.4,HH+3.4,.05); box(5.0,2.4,.35,st,0,-.4,HH+3.7,.08)
    parts=[]
    for s in(-1,1): parts+=[(15,1.6,7.0,s*15.8,1.2,0),(15.2,1.9,.35,s*15.8,1.2,6.4)]+[(.62,.5,.85,s*(8.8+q*1.0),.6,7.0) for q in range(15)]+[(16,1.6,6.6,s*34,3,0)]+[(.62,.5,.85,s*(26.6+q*1.0),2.4,6.6) for q in range(15)]
    merged(parts,st); merged([(12+q*1.4,1.0,.24,0,-2.4-q*.9,1.3-q*.24-.24) for q in range(6)],tr)
    o=sph(18,bump(mat('hl',rgb('4a4a2a'),.98),1.2,.5,1.),0,26,-9,(4.2,1,1.0),64)
    lp=mat('lp',(1,.6,.25),.5,Emission_Color=(1,.55,.2,1),Emission_Strength=8.)
    for s in(-1,1): sph(.13,lp,s*2.7,-1.95,3.6,seg=12)
def arch(front):
    wh=mat('wh',rgb('dfe3e4'),.3,Metallic=.2,Coat_Weight=.4); dk=mat('dk',(.03,.035,.04),.35); gl=mat('gl',(.1,.9,.5),.3,Emission_Color=(.15,1,.55,1),Emission_Strength=7.); y=-1.55 if front else 1.55
    for s in(-1,1): box(.34,.42,3.9,wh,s*1.75,y,0,.07); box(.08,.03,3.0,gl,s*1.75,y-.215,.45,.01); box(.5,.6,.14,dk,s*1.75,y,0,.03)
    box(4.1,.5 if front else 3.3,.5,wh,0,y if front else .1,3.75,.08); box(3.1,.03,.07,gl,0,y-.26,3.95,.01)
    if not front:
        box(3.1,.08,2.9,mat('pn',(.05,.07,.08),.25),0,y+.1,.5,.03)
        for q in range(7): box(.05,.02,2.6,gl,-1.2+q*.4,y+.04,.65)
def solar():
    pv=mat('pv',(.012,.028,.075),.12,Metallic=.3,Coat_Weight=1.); fr=mat('fr',(.6,.6,.62),.3,Metallic=.9); gd=bump(mat('gd',rgb('6a6238'),.98),3,.12,1.,12,.5)
    bpy.ops.mesh.primitive_plane_add(size=600,location=(0,200,0)); bpy.context.object.data.materials.append(gd)
    A=[];B=[]; t=math.radians(24)
    P=[];Fm=[]
    def tilt(x,y,w,h,z0,up): c,s=math.cos(t),math.sin(t); return [(x-w/2,y-h/2*c-up*s,z0-h/2*s+up*c),(x+w/2,y-h/2*c-up*s,z0-h/2*s+up*c),(x+w/2,y+h/2*c-up*s,z0+h/2*s+up*c),(x-w/2,y+h/2*c-up*s,z0+h/2*s+up*c)]
    for r in range(16):
        for q in range(-26,27):
            x=q*1.72+(r%2)*.3; y=5+r*6.2; Fm.append(tilt(x,y,1.68,3.3,1.55,0)); 
            for a in range(6):
                for b in range(3): pass
            for a in(-1,1):
                for b in(-1,1):
                    c,s=math.cos(t),math.sin(t); P.append(tilt(x+a*.41,y+b*.8*c,.78,1.54,1.55+b*.8*s,.02))
    quads('pv',P,pv); quads('fm',Fm,fr); merged([(.07,.07,1.6,q*3.44,5+r*6.2+.2,0) for r in range(16) for q in range(-13,14)],fr)
def tower(): w=mat('w',(.86,.86,.85),.35); cyl(.42,20,w,0,0,0,.2,40); box(.75,1.7,.75,w,0,.4,19.8,.2)
def rotor():
    w=mat('w',(.86,.86,.85),.35); sph(.42,w,0,0,0,(1,1.2,1))
    for k in range(3):
        a=k*2.0944; vs=[];fs=[]; n=20
        for i in range(n+1):
            t=i/n; r=.3+t*9.2; c=(.42+.5*min(1,t*6)*(1-t)**.8) if t<.98 else .1; th=.16*(1-t)+.02; tw=.5*(1-t)
            for (u,vv) in((-.35*c,0),(.1*c,th),(.65*c,0),(.1*c,-th)): x=u*math.cos(tw); y=u*math.sin(tw)+vv; vs.append((x*math.cos(a)-r*math.sin(a),y,x*math.sin(a)+r*math.cos(a)))
        for i in range(n):
            for j in range(4): b=i*4; fs.append((b+j,b+(j+1)%4,b+4+(j+1)%4,b+4+j))
        me=bpy.data.meshes.new('b'); me.from_pydata(vs,[],fs); me.polygons.foreach_set('use_smooth',[True]*len(fs)); o=bpy.data.objects.new('b',me); bpy.context.scene.collection.objects.link(o); me.materials.append(w); o.modifiers.new('u','SUBSURF').render_levels=1
def staff(x): person(('male','young',.1),0,dict(skin=SKIN[x],top=rgb('1f6a68'),bottom=rgb('23262e'),hair=hr),1.74,amp=.05,arms=.1,turn=.5 if x else -.5)
SUN=dict(az=-.45,el=.32,power=6.5,col=(1,.66,.38),world=(.40,.27,.20),ws=.75)
J={
 'archF':lambda:(arch(1),cam((0,-20,2.6),(0,0,2.2),50,(1200,1200),ortho=5.0)),
 'archB':lambda:(arch(0),cam((0,-20,2.6),(0,0,2.2),50,(1200,1200),ortho=5.0)),
 'solar':lambda:(solar(),cam((-6,-9,6.5),(3,40,-2.2),34,(2560,1440))),
 'tower':lambda:(tower(),cam((0,-60,9),(0,0,10.4),50,(300,1600),ortho=21.6)),
 'rotor':lambda:(rotor(),cam((0,-60,0),(0,0,0),50,(1100,1100),ortho=20)),
 'staff0':lambda:(staff(0),cam((0,-14,1.4),(0,0,1.0),50,(400,800),ortho=2.05)),
 'staff1':lambda:(staff(1),cam((0,-14,1.4),(0,0,1.0),50,(400,800),ortho=2.05)),
 'fort':lambda:(fort(),cam((0,-120,1.8),(0,0,9.2),50,(3000,900),ortho=74)),
 'temple':lambda:(temple(),cam((0,-90,1.8),(0,0,11.2),50,(2400,1500),ortho=44)),
 'bus0':lambda:(bus(rgb('8e2430')),cam((-7.5,-17,2.6),(0,-1,1.55),50,(1100,800),ortho=7.6)),
 'bus1':lambda:(bus(rgb('1f6a68')),cam((-7.5,-17,2.6),(0,-1,1.55),50,(1100,800),ortho=7.6)),
 'bus2':lambda:(bus(rgb('c07a1c')),cam((-7.5,-17,2.6),(0,-1,1.55),50,(1100,800),ortho=7.6)),
 'palm0':lambda:(palm(1,11,.10),cam((0,-60,7),(0.6,0,6.9),50,(1000,1500),ortho=15.4)),
 'palm1':lambda:(palm(4,9.5,-.14),cam((0,-60,6),(-.6,0,6.0),50,(1000,1400),ortho=13.6)),
 'palm2':lambda:(palm(9,13,.05),cam((0,-60,8),(.3,0,8.0),50,(900,1500),ortho=17.6)),
 'tree0':lambda:(tree(2,10),cam((0,-60,5),(0,0,5.0),50,(1200,1200),ortho=11.5)),
 'tree1':lambda:(tree(7,9),cam((0,-60,5),(0,0,5.0),50,(1200,1200),ortho=11.5)),
 'podfam':lambda:(podm(rgb('c98f22'),[FAM['boy'],FAM['ravi'],FAM['lakshmi'],FAM['girl']]),cam((0,-20,2.6),(0,0,1.62),50,(1400,1400),ortho=3.7)),
 'podback':lambda:(podm(rgb('c98f22'),[FAM['boy'],FAM['ravi'],FAM['lakshmi'],FAM['girl']]),cam((0,20,2.9),(0,0,1.62),50,(1400,1400),ortho=3.7)),
 'podb1':lambda:(podm(rgb('1f6a68'),R1),cam((0,20,2.9),(0,0,1.62),50,(1000,1000),ortho=3.7)),
 'pod1':lambda:(podm(rgb('1f6a68'),R1),cam((0,-20,2.6),(0,0,1.62),50,(1200,1200),ortho=3.7)),
 'pod2':lambda:(podm(rgb('8e2430'),R2),cam((0,-20,2.6),(0,0,1.62),50,(1200,1200),ortho=3.7)),
}
hr=rgb('0b0807'); gr=rgb('9a948c')
R1=[(('male','old',.3),dict(skin=SKIN[1],top=rgb('d8cfbd'),bottom=rgb('d8cfbd'),hair=gr),1.65),(('female','young',0),dict(skin=SKIN[2],top=rgb('3a5a8a'),bottom=rgb('3a5a8a'),hair=hr,bun=1),1.58),(('male','young',0),dict(skin=SKIN[0],top=rgb('5a6a4a'),bottom=rgb('2a2a30'),hair=hr),1.7)]
R2=[(('female','old',.2),dict(skin=SKIN[0],top=rgb('5a2a55'),bottom=rgb('6a3562'),hair=gr,bun=1),1.52),(('male','child',0),dict(skin=SKIN[2],top=rgb('b8601f'),bottom=rgb('2a2a30'),hair=hr),1.2),(('male','young',.4),dict(skin=SKIN[1],top=rgb('c9c2b2'),bottom=rgb('2a2a30'),hair=hr),1.72)]
if __name__=='__main__':
    for n in sys.argv[1:]:
        clear(); s=dict(SUN)
        if n.startswith(('pod','arch','solar','tower','rotor','staff')): s.update(az=(.6 if n.startswith('podb') else -2.5),el=.62,power=4.2,col=(1,.84,.66),world=(.62,.66,.72),ws=.8)
        J[n](); light(**s); shoot(f'out/{n}.png',48 if n not in('temple','fort') else 40); print('DONE',n,flush=True)
