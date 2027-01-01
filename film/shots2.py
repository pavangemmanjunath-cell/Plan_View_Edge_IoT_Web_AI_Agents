# Real website shots, cut to the narration in tl.json
TL=json.load(open('tl.json')); W='http://127.0.0.1:8080/'
class V(Film):
  def __init__(s,pg,n): super().__init__(pg,n); s.n=n; s.c=TL[n]['c']; s.D=TL[n]['D']; s.capi=-99
  async def frame(s):
    if s.i>=round(s.D*F): return
    t=s.i/F; q=next((c for c in s.c if c['s']-.08<=t<c['e']+.34),None); s.cap=q['x'] if q else ''; s.capi=-99; await super().frame()
  async def to(s,t):
    while s.i/F<t and s.i<round(s.D*F): await s.frame()
  async def cue(s,i,o=0): await s.to(s.c[i]['s']+o)
  async def fin(s): await s.to(s.D); s.end()
async def warm(pg,n=60,ms=60):
  for _ in range(n): await pg.evaluate(f'__step({ms})')
async def ui(pg):
  await pg.evaluate(UI); await pg.evaluate("document.querySelector('#fbar').style.cssText+=';height:92px;font-size:25px;padding:0 60px'")
async def shot_queue(pg):
  await pg.goto(W+'#queue'); await pg.wait_for_timeout(6500); await ui(pg); await top(pg,'.tabs'); f=V(pg,'queue'); await f.cue(1); await f.click('.days button:nth-child(4)'); await f.to(f.c[1]['s']+2.2); await f.scroll(300,1)
  await f.cue(2,-.5); await f.click('.vq .hours ~ .row button'); await f.scroll(270,1); await f.to(f.c[2]['s']+3.1); await f.move('.trip input',.6); await f.type('.trip input','180',5); await f.cue(3,.8); await f.move('.pass b',.9); await f.fin()
async def shot_bus(pg):
  await pg.goto('http://localhost:8081/'); await pg.wait_for_timeout(2500); await ui(pg); f=V(pg,'bus'); f.cur=(1000,300); await f.cue(1); await f.move('#chart i:nth-child(6)',1); await f.cue(2,.2); await f.click('#f button',.8); await f.fin()
async def shot_pods(pg):
  await pg.goto(W); await pg.wait_for_timeout(7000); await warm(pg,240,90); await ui(pg); await top(pg,'.stage'); f=V(pg,'pods'); f.cur=(700,600); await f.to(2.6); await pg.locator('.bar .seg button',has_text='Gallery').first.dispatch_event('click'); await f.fin()
async def shot_chart(pg):
  await pg.goto(W); await pg.wait_for_timeout(7000); await ui(pg); await top(pg,'.queue'); f=V(pg,'chart'); f.cur=(1100,520); await f.cue(1); await f.move('.queue .chart .walkin',1); await f.cue(2); await f.move('.queue .chart .booked',1.2); await f.fin()
async def shot_energy(pg):
  await pg.goto(W+'#control'); await pg.wait_for_timeout(7000); await warm(pg,200,90); await ui(pg); await top(pg,'.energy'); f=V(pg,'energy'); f.cur=(980,420); await f.move('.ebars i:nth-child(5)',1.6); await f.cue(1); y=await pg.evaluate("document.querySelector('.supply').getBoundingClientRect().top-24"); await f.to(f.c[1]['s']+3.6); await f.scroll(y,1.1); await f.move('.sbars i:nth-child(8)',1); await f.cue(2,-.3); y=await pg.evaluate("document.querySelector('.cut').getBoundingClientRect().top-24"); await f.scroll(y,1); await f.to(f.c[2]['s']+2.2); await f.click('.cut .row button',.7); await pg.wait_for_timeout(300); await top(pg,'.stage'); await f.fin()
async def shot_control(pg):
  await pg.goto(W+'#control'); await pg.wait_for_timeout(7000); await warm(pg,240,90); await ui(pg); await pg.locator('.room .seg button',has_text='Suggest only').first.dispatch_event('click'); await pg.wait_for_timeout(300); await top(pg,'.alarm'); f=V(pg,'control'); f.cur=(900,300); await f.click('.alarm button.solid',.8); await f.cue(1,.7); await f.click('.alarm .two > div:nth-child(2) button.solid',.8); await f.fin()

async def shot_plan(pg):
  await pg.goto(W+'#control'); await pg.wait_for_timeout(9000); await warm(pg,200,90); await ui(pg); await pg.wait_for_timeout(1500); y=await pg.evaluate("document.querySelector('.boarding').getBoundingClientRect().top+scrollY+(innerWidth>900?18:0)"); await pg.evaluate(f"window.scrollTo({{top:{y},behavior:'instant'}})"); f=V(pg,'plan'); f.cur=(900,250); await f.to(2.2); await f.move('.pbars i:nth-child(9)',1); await f.to(f.c[0]['s']+4.3); await f.move('.two.even > div:nth-child(2) .pbars i:nth-child(6)',1); await f.cue(1,-.3); y=await pg.evaluate("document.querySelector('.boarding .book').getBoundingClientRect().top-250"); await f.scroll(y,1); await f.move('.boarding tr:nth-child(3) td:nth-child(2)',.9); await f.cue(2); await f.move('.boarding .row button',1); await f.fin()

async def shot_agents(pg):
  await pg.goto(W+'#agents'); await pg.wait_for_timeout(8000); await ui(pg); await pg.add_style_tag(content='.route{min-height:0!important}.route li:not(.now){display:none}.route li.now{font-size:21px;padding:10px 0 10px 16px}.amap h2,.amap>p:first-of-type{display:none}.asks button:nth-child(n+4){display:none}.amap svg[role=img]{max-height:452px}'); await top(pg,'.amap'); f=V(pg,'agents'); f.cur=(760,420); await f.to(f.c[0]['s']+3.4); await f.click('.asks button:nth-child(1)',1); await f.fin()
async def shot_spot(pg):
  await pg.goto(W+'#queue'); await pg.wait_for_timeout(6500); await ui(pg); y=await pg.evaluate("document.querySelector('.vq form.find').getBoundingClientRect().top+scrollY-230"); await pg.evaluate(f"window.scrollTo({{top:{y},behavior:'instant'}})"); f=V(pg,'spot'); f.cur=(760,330); await f.to(2.6); await f.click('.vq form.find button',.9); await f.to(f.c[0]['s']+5.2); await f.click('.vq div[role=status] button',.9); await f.fin()
async def shot_cams(pg):
  await pg.goto(W); await pg.wait_for_timeout(7000); await warm(pg,260,90); await pg.evaluate("location.hash='pods'"); await pg.wait_for_timeout(1200); await ui(pg); await warm(pg,20,40); await pg.wait_for_timeout(900); await top(pg,'.pod .head'); await pg.evaluate("window.scrollBy({top:-14,behavior:'instant'})"); f=V(pg,'cams'); f.cur=(620,140); await f.to(1.2); await f.move('.sides figure:nth-child(1)',.8); await f.move('.sides figure:nth-child(4)',1.4); await f.cue(1,-.2); await f.move('.seats',.9); await f.fin()

async def shot_queue(pg):
  await pg.goto(W+'#queue'); await pg.wait_for_timeout(6500); await ui(pg); await top(pg,'.vq'); f=V(pg,'queue'); f.cur=(640,300); await f.click('.days button:nth-child(4)',.7); await f.cue(1,-.75); await f.scroll(250,.6); await f.click('.vq .hours ~ .row button',.5); await f.scroll(330,.7); await f.move('.pass .when',.6); await f.to(f.c[1]['s']+1.7); await f.move('.trip input',.5); await f.type('.trip input','180',7); await f.fin()
async def shot_agents(pg):
  await pg.goto(W+'#agents'); await pg.wait_for_timeout(8000); await ui(pg); await pg.add_style_tag(content='.route{min-height:0!important;margin-top:6px!important}.route li:not(.now){display:none}.route li.now{font-size:19px;padding:6px 0 6px 16px}.amap h2,.amap>p:first-of-type,.amap .note{display:none}.asks button:nth-child(n+3){display:none}.amap{padding-top:12px!important}.amap svg[role=img]{max-height:345px}'); await top(pg,'.amap'); f=V(pg,'agents'); f.cur=(760,420); f.rate=1; await f.click('.asks button:nth-child(1)',.8); f.rate=1.6; await f.fin()
async def shot_plan(pg):
  await pg.goto(W+'#control'); await pg.wait_for_timeout(9000); await warm(pg,200,90); await ui(pg); await pg.wait_for_timeout(1500); y=await pg.evaluate("document.querySelector('.boarding .two').getBoundingClientRect().top+scrollY-62"); await pg.evaluate(f"window.scrollTo({{top:{y},behavior:'instant'}})"); f=V(pg,'plan'); f.cur=(900,250); await f.move('.pbars i:nth-child(9)',.9); await f.to(2.6); await f.move('.two.even > div:nth-child(2) .pbars i:nth-child(6)',.9); await f.to(4.9); await f.move('.boarding tr:nth-child(3) td:nth-child(4)',.8); await f.fin()
