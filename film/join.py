# Joins the scenes. Two versions: music only for the entry, and one with the practice voice.
import json,subprocess as sp
T=json.load(open('tl.json')); O=[n for n,_ in json.load(open('script.json'))]
def join(L,out,wav,lufs):
    for n in L:
        d=float(sp.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'v_{n}.mp4']))
        if abs(d-T[n]['D'])>.05: print('LENGTH',n,d,T[n]['D'])
    open('list.txt','w').write(''.join(f"file 'v_{n}.mp4'\n" for n in L))
    sp.run(['ffmpeg','-v','error','-y','-f','concat','-i','list.txt','-i',wav,'-map','0:v','-map','1:a','-c:v','copy','-af',f'loudnorm=I={lufs}:TP=-3:LRA=11,alimiter=limit=0.7:level=false','-ar','48000','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',out],check=True)
join(O,'/home/claude/equalview-with-voice.mp4','mix.wav',-16); join([n if n!='end' else 'endc' for n in O],'/home/claude/equalview-contest-2min.mp4','music.wav',-22)
