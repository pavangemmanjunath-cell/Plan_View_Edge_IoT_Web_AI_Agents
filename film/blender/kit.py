import bpy,numpy as np,math,random
import human as H
S=bpy.context.scene
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; r=s.render; r.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=40; s.cycles.use_denoising=True; s.cycles.max_bounces=5; r.film_transparent=True; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; s.view_settings.view_transform='AgX'; r.use_persistent_data=True; return s
def mat(name,col,rough=.75,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m
def rgb(h): return tuple(((int(h[i:i+2],16)/255)**2.2) for i in(0,2,4))
def bump(m,scale=60,dist=.01,strength=.4,detail=8,vary=0):
    t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; c=t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'],n.inputs['Vector']); u=t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value=strength; u.inputs['Distance'].default_value=dist; t.links.new(n.outputs[0],u.inputs['Height']); t.links.new(u.outputs[0],b.inputs['Normal'])
    if vary:
        x=t.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; col=b.inputs['Base Color'].default_value[:]; x.inputs[6].default_value=[c*(1-vary) for c in col[:3]]+[1]; x.inputs[7].default_value=[min(1,c*(1+vary)) for c in col[:3]]+[1]; t.links.new(n.outputs[0],x.inputs[0]); t.links.new(x.outputs[2],b.inputs['Base Color'])
    return m
def mesh(name,v,f,m,smooth=True,sub=0,solid=0):
    used=sorted({i for q in f for i in q}); mp={a:i for i,a in enumerate(used)}; me=bpy.data.meshes.new(name); me.from_pydata([tuple(v[i]) for i in used],[],[[mp[i] for i in q] for q in f]); me.update(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if solid: d=o.modifiers.new('s','SOLIDIFY'); d.thickness=solid; d.offset=1
    if sub: d=o.modifiers.new('u','SUBSURF'); d.levels=d.render_levels=sub
    return o
def zup(v): return np.stack([v[:,0],-v[:,2],v[:,1]],1)*.1
def person(kind,ph,look,height=None,loc=(0,0,0),turn=0,amp=1.,seated=False,sub=1,arms=1.):
    """look: skin, top, bottom, hair, border, shirt(bool), wrap(bool), bag(bool)"""
    sex,age,fat=kind; v0=H.shape(sex,age,fat); rot=H.walk(ph,amp,arms)
    if seated:
        for sd,k in(('L',1),('R',-1)): rot['upperleg01.'+sd]=H.R('x',-1.45)@H.R('z',-.08*k); rot['lowerleg01.'+sd]=H.R('x',1.45); rot['upperarm01.'+sd]=H.R('x',-.35)@H.R('z',-.78*k); rot['lowerarm01.'+sd]=H.R('x',-.75)
    v=H.pose(v0,rot); n=H.normals(v,H.F); y0=v[H.BODY[0]].mean(); lo=min(v[f].min(0)[1] for f in H.BODY); hi=max(v[f].max(0)[1] for f in H.BODY); rest=v0; top_y=rest[[i for f in H.BODY for i in f]][:,1].max(); bot_y=rest[[i for f in H.BODY for i in f]][:,1].min(); hh=(rest[:,1]-bot_y)/(top_y-bot_y)
    k=(height or 1.68)/((top_y-bot_y)*.1); col=bpy.data.objects.new('p',None); bpy.context.scene.collection.objects.link(col); parts=[]
    skin=mat('skin',look['skin'],.55,Subsurface_Weight=.12); bump(skin,180,.002,.25)
    def P(vv,f,m,**kw): o=mesh('m',zup(vv),f,m,**kw); o.parent=col; parts.append(o); return o
    P(v,H.sel('body',~((hh>.13)&(hh<.445)&~H.limb)),skin,sub=sub)
    # upper cloth
    if look.get('shirt',1):
        nk=np.linalg.norm(v0[:,[0,2]]-v0[H.hd][:,[0,2]].mean(0),axis=1); msk=(hh>.455)&(hh<.87)&~H.limb&~((hh>.825)&(nk<.95*look.get('neck',1.)))&~(H.hd&(hh>.845))
        cl=v+n*(.13+.10*np.clip((.62-hh)/.2,0,1))[:,None]; w=np.sin(v0[:,1]*4.1+v0[:,0]*2.3)*.035+np.sin(v0[:,0]*6+v0[:,1]*1.7)*.03; cl=cl+n*w[:,None]
        P(cl,H.sel('body',msk),bump(mat('top',look['top'],.9),260,.002,.5),sub=sub,solid=.006)
    # skirt or dhoti with folds
    if not seated:
        sk=H.sel('helper-skirt'); ids=np.array(sorted({i for f in sk for i in f})); c=v.copy(); cen=c[ids][:,[0,2]].mean(0); y=v0[ids][:,1]; t=(y.max()-y)/(y.max()-y.min()); d=c[ids][:,[0,2]]-cen; a=np.arctan2(d[:,1],d[:,0]); fold=(np.sin(a*17+t*1.4)*.5+np.sin(a*29+2-t)*.3)*.34*t**.8
        leng=look.get('len',1.); r=np.linalg.norm(d,axis=1); swing=math.sin(ph)*.35*t*amp; rad=(1+.10*t-.06*t*look.get('slim',1))+fold/np.maximum(r,.5); c[ids,0]=cen[0]+d[:,0]*rad; c[ids,2]=cen[1]+d[:,1]*rad+swing*np.sign(d[:,0]); yy=c[ids,1]; ymx=yy.max(); c[ids,1]=ymx-(ymx-yy)*leng
        cl=bump(mat('bot',look['bottom'],.9),260,.002,.5); P(c,sk,cl,sub=sub,solid=.008)
        if look.get('border'):
            tt=np.zeros(len(v)); tt[ids]=t; P(c+H.normals(c,sk)*.06,H.sel('helper-skirt',tt>.9),mat('bd',look['border'],.6),sub=sub,solid=.006)
    else:
        msk=(hh<.52)&(hh>.07)&~H.limb; P(v+n*.3,H.sel('body',msk),bump(mat('bot',look['bottom'],.9),260,.002,.5),sub=sub,solid=.008)
    # shawl over one shoulder
    if look.get('wrap'):
        x=v0[:,0]*look.get('side',1); line=(hh-.63)*9.0*((top_y-bot_y)/16.5); msk=~H.limb&(hh>.43)&(hh<.865)&(nk>.8)&(x>-line-1.5)&(x<2.1); cl=v+n*(.36+.05*np.sin(v0[:,1]*5+x*7))[:,None]; f=H.sel('body',msk)
        if f: P(cl,f,bump(mat('wrap',look['wrap'],.85),260,.002,.5),sub=sub,solid=.008)
    # hair: the back and top of the head
    hy=hh>(.892 if sex=='male' else .885); z=v0[:,2]; face=(z>(.62 if age!='child' else .55)*z[H.hd].max())&(hh<.965); ear=(np.abs(v0[:,0])>.80*np.abs(v0[H.hd,0]).max())&(hh<.955); msk=H.hd&hy&~face&~ear; rs=np.random.RandomState(3); ht=.055+.02*np.sin(v0[:,0]*23)*np.sin(v0[:,1]*19+z*17); hm=bump(mat('hair',look['hair'],.85),120,.012,1.,12); P(v+n*ht[:,None],H.sel('body',msk),hm,sub=sub+0)
    J=H.pose(v0,rot); headc=v[H.hd].mean(0); topp=v[H.hd][:,1].max()
    if look.get('bun'):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.052,segments=28,ring_count=16,location=zup((headc+np.array([0,.35,-1.05]))[None])[0]); o=bpy.context.object; o.scale=(1.1,.8,1); o.data.materials.append(hm); o.parent=col; bpy.ops.object.shade_smooth()
    if look.get('pack'):
        b=v[H.sel('body',(hh>.66)&(hh<.74)&~H.limb)[0]].mean(0); tz=v[[i for f in H.sel('body',(hh>.62)&(hh<.76)&~H.limb) for i in f]]; back=tz[:,2].min(); bpy.ops.mesh.primitive_cube_add(size=1,location=(tz[:,0].mean()*.1,-back*.1+.10,tz[:,1].mean()*.1-.03)); o=bpy.context.object; o.scale=(.31,.2,.46); bv=o.modifiers.new('b','BEVEL'); bv.width=.07; bv.segments=5; o.data.materials.append(bump(mat('pk',look['pack'],.85),30,.01,.6)); o.parent=col; bpy.ops.object.shade_smooth()
    if look.get('bag'):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.12,segments=40,ring_count=24,location=(headc[0]*.1,-headc[2]*.1,topp*.1+.055)); o=bpy.context.object; o.scale=(1.35,.85,.62); o.data.materials.append(bump(mat('bag',look['bag'],.95),14,.05,.9)); o.parent=col; bpy.ops.object.shade_smooth(); d=o.modifiers.new('d','DISPLACE'); tx=bpy.data.textures.new('c','CLOUDS'); tx.noise_scale=.08; d.texture=tx; d.strength=.03
    col.scale=(k,k,k); col.rotation_euler=(0,0,turn); col.location=(loc[0],loc[1],loc[2]-lo*.1*k); return col
def cam(loc,look,lens=50,res=(1920,1080),ortho=None):
    from mathutils import Vector
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); s=bpy.context.scene; s.collection.objects.link(o); o.location=loc; d=Vector(look)-Vector(loc); o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); c.lens=lens; c.clip_end=5000
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    s.camera=o; s.render.resolution_x,s.render.resolution_y=res; return o
def light(az,el,power,col,size=.02,world=(.32,.2,.14),ws=.6):
    from mathutils import Vector
    l=bpy.data.lights.new('sun','SUN'); l.energy=power; l.color=col; l.angle=size; o=bpy.data.objects.new('sun',l); s=bpy.context.scene; s.collection.objects.link(o); d=Vector((math.sin(az)*math.cos(el),math.cos(az)*math.cos(el),math.sin(el))); o.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; b=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); b.inputs[0].default_value=(*world,1); b.inputs[1].default_value=ws
def shoot(path,samples=None):
    s=bpy.context.scene
    if samples: s.cycles.samples=samples
    s.render.filepath=path; bpy.ops.render.render(write_still=True)
SKIN=[rgb('7a4a30'),rgb('5d3722'),rgb('8f5b3c')]; BLK=rgb('17161b'); 
FAM=dict(ravi=(('male','young',0),dict(skin=SKIN[0],top=rgb('d9b25a'),bottom=rgb('e9e0cd'),hair=rgb('0c0908'),border=rgb('8a6a1e'),shirt=1),1.74),
 lakshmi=(('female','old',.35),dict(skin=SKIN[2],top=rgb('8a2338'),bottom=rgb('a32b43'),hair=rgb('b9b3aa'),border=rgb('d0a040'),wrap=rgb('a32b43'),bun=1),1.53),
 boy=(('male','child',0),dict(skin=SKIN[0],top=rgb('2f7f7a'),bottom=rgb('e6dcc6'),hair=rgb('0c0908'),shirt=1),1.22),
 girl=(('female','child',0),dict(skin=SKIN[2],top=rgb('d9772f'),bottom=rgb('c4562a'),hair=rgb('0c0908'),border=rgb('e0b050'),bun=1),1.05))
