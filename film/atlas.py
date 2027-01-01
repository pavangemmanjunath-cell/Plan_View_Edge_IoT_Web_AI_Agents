from PIL import Image; import sys,glob
B='/home/claude/blend/out/'
def at(names,w,h,out,n=12):
    A=Image.new('RGBA',(w*n,h*len(names)))
    for j,k in enumerate(names):
        for i in range(n): A.paste(Image.open(f'{B}{k}_{i:02d}.png').resize((w,h),Image.LANCZOS),(i*w,j*h))
    A.save(out,compress_level=1)
if 'fam' in sys.argv: at(['ravi','lakshmi','boy','girl'],400,800,'img/fam.png')
if 'ex' in sys.argv: at([f'ex{j}' for j in range(8)],256,512,'img/ex.png')
if 'props' in sys.argv:
    for n in 'fort solar tower rotor archF archB staff0 staff1 bus0 bus1 bus2 pod1 pod2 podfam palm0 palm1 palm2 tree0 tree1'.split(): Image.open(f'{B}{n}.png').save(f'img/{n}.png',compress_level=1)
