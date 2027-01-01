import asyncio,sys,subprocess,os,json
from playwright.async_api import async_playwright
F=30; TL=json.load(open('tl.json')); ENC=['-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','-r','30','-video_track_timescale','15360']
async def main(names,still):
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--no-proxy-server'])
    pg=await b.new_page(viewport={'width':1920,'height':1080}); pg.on('pageerror',lambda e:print('E',e)); pg.on('console',lambda m:print('C',m.text[:200]) if m.type=='error' else None)
    await pg.goto('http://127.0.0.1:8200/film.html'); await pg.wait_for_function('window.ready',timeout=40000)
    for n in names:
      D=TL[n]['D']
      if still:
        ts=[c['s']+min(1.9,(c['e']-c['s'])*.8) for c in TL[n]['c']]
        for i,t in enumerate(ts): await pg.evaluate(f"frame('{n}',{t})"); await pg.screenshot(path=f'f_{n}_{i}.jpg',type='jpeg',quality=85)
        continue
      tmp=f'tmp_{n}.mp4'; ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-',*ENC,tmp],stdin=subprocess.PIPE)
      for i in range(round(D*F)): await pg.evaluate(f"frame('{n}',{i/F})"); ff.stdin.write(await pg.screenshot(type='jpeg',quality=92))
      ff.stdin.close()
      if ff.wait()==0: os.rename(tmp,f'v_{n}.mp4'); print('done',n,flush=True)
    await b.close()
a=sys.argv[1:]; asyncio.run(main(a[1:] if a[0]=='@' else a,a[0]=='@'))
