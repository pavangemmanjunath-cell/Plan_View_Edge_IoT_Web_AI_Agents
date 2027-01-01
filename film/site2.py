import asyncio,sys,subprocess,os,json
from playwright.async_api import async_playwright
sys.argv_=sys.argv; F=30
ENC=['-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','-r','30','-video_track_timescale','15360']
INIT="""(()=>{let q=[],now=0,id=0;window.requestAnimationFrame=f=>{q.push([++id,f]);return id};window.cancelAnimationFrame=i=>{q=q.filter(x=>x[0]!==i)};window.__step=ms=>{now+=ms;const r=q;q=[];r.forEach(x=>x[1](now))};})()"""
UI="""()=>{const b=document.createElement('div');b.id='fbar';b.style.cssText='position:fixed;left:0;right:0;bottom:0;height:86px;background:#2b1018;color:#fff6e4;z-index:99999;display:flex;align-items:center;padding:0 44px;font:600 28px/1.2 "Inter Display",Inter,sans-serif;letter-spacing:-.01em';document.body.append(b);const tb=document.createElement('div');tb.style.cssText='position:fixed;left:0;right:0;top:0;height:42px;background:#2a2326;z-index:99998;display:flex;align-items:center;gap:8px;padding:0 18px';tb.innerHTML='<i style="width:11px;height:11px;border-radius:9px;background:#e4685f"></i><i style="width:11px;height:11px;border-radius:9px;background:#e6b94f"></i><i style="width:11px;height:11px;border-radius:9px;background:#6fbf6a"></i><span style="margin-left:14px;flex:1;max-width:560px;background:#40373b;color:#f3e7d8;border-radius:8px;padding:4px 16px;font:500 14px/1.5 Inter">'+location.host+'</span>';document.body.append(tb);
const c=document.createElement('div');c.id='fcur';c.style.cssText='position:fixed;left:0;top:0;z-index:99999;width:26px;height:26px;pointer-events:none';c.innerHTML='<svg viewBox="0 0 24 24" width="30"><path d="M4 2l15 11-7 1-4 7z" fill="#111" stroke="#fff" stroke-width="1.6"/></svg>';document.body.append(c);window.__cap=(t,o)=>{b.innerHTML='<span></span>';b.firstChild.textContent=t;b.firstChild.style.opacity=o};window.__cur=(x,y,k)=>{c.style.transform=`translate(${x}px,${y}px) scale(${k||1})`};}"""
ease=lambda x:0 if x<0 else 1 if x>1 else x*x*(3-2*x)
class Film:
  def __init__(s,pg,name): s.pg=pg;s.name=name;s.i=0;s.cur=(1050,560);s.cap='';s.capi=0;s.ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-',*ENC,f'tmp_{name}.mp4'],stdin=subprocess.PIPE)
  async def frame(s):
    await s.pg.evaluate(f"__step({1000/F*getattr(s,'rate',1)});__cap({json.dumps(s.cap)},{min(1,(s.i-s.capi)/8)});__cur({s.cur[0]},{s.cur[1]},{getattr(s,'k',1)})"); s.ff.stdin.write(await s.pg.screenshot(type='jpeg',quality=92)); s.i+=1
  async def hold(s,t):
    for _ in range(round(t*F)): await s.frame()
  def say(s,t): s.cap=t; s.capi=s.i
  async def box(s,sel):
    e=s.pg.locator(sel).first; b=await e.bounding_box(); return b['x']+b['width']*.5,b['y']+b['height']*.55
  async def move(s,sel,t=.7):
    x,y=await s.box(sel); a=s.cur; n=round(t*F)
    for i in range(n): k=ease((i+1)/n); s.cur=(a[0]+(x-a[0])*k,a[1]+(y-a[1])*k); await s.frame()
  async def click(s,sel,t=.7):
    await s.move(sel,t); s.k=.8; await s.frame(); await s.frame(); await s.pg.locator(sel).first.dispatch_event('click'); s.k=1; await s.pg.wait_for_timeout(120); await s.frame()
  async def scroll(s,dy,t=.8):
    y0=await s.pg.evaluate('scrollY'); n=round(t*F)
    for i in range(n): await s.pg.evaluate(f"window.scrollTo({{top:{y0+dy*ease((i+1)/n)},behavior:'instant'}})"); await s.frame()
  async def type(s,sel,txt,cps=26):
    for i in range(1,len(txt)+1):
      await s.pg.locator(sel).first.fill(txt[:i])
      for _ in range(max(1,round(F/cps))): await s.frame()
  def end(s):
    s.ff.stdin.close(); assert s.ff.wait()==0; os.rename(f'tmp_{s.name}.mp4',f'v_{s.name}.mp4'); print('done',s.name,s.i/F,flush=True)
async def top(pg,sel): await pg.evaluate(f"(()=>{{const e=document.querySelector('{sel}');window.scrollTo({{top:e.getBoundingClientRect().top+scrollY-42,behavior:'instant'}})}})()")
exec(open('shots2.py').read())
async def main(names):
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--no-proxy-server'])
    for n in names:
      ctx=await b.new_context(viewport={'width':1120,'height':630},device_scale_factor=1920/1120); await ctx.add_init_script(INIT); pg=await ctx.new_page(); pg.on('pageerror',lambda e:print('E',e)); await globals()['shot_'+n](pg); await ctx.close()
    await b.close()
if __name__=='__main__': asyncio.run(main(sys.argv[1:]))
