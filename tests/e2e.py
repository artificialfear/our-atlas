# Two pretend phones share one backend. Run after `npm run build`.
import subprocess,time,json,os,urllib.request
from PIL import Image
from playwright.sync_api import sync_playwright
D=os.path.dirname(os.path.abspath(__file__));S=D+'/shots/';os.makedirs(S,exist_ok=True)
Image.new('RGB',(2400,1800),(200,90,60)).save(S+'p1.jpg');Image.new('RGB',(900,1200),(60,130,190)).save(S+'p2.jpg')
srv=subprocess.Popen(['node',D+'/server.mjs']);time.sleep(1);errs=[]
def ok(n,c): print(('ok   ' if c else 'FAIL ')+n); (c or errs.append(n))
try:
 with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  def phone(q=''):
   c=b.new_context(viewport={'width':390,'height':760},has_touch=True,is_mobile=True,reduced_motion='reduce');g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)) or print('ERR',e))
   g.goto('http://localhost:8124/'+q);g.wait_for_function('window.__atlas&&!__atlas.fly',timeout=60000);return g
  A=phone('?api=http://localhost:8124/exec');A.wait_for_timeout(800);A.screenshot(path=S+'m1.png')
  A.evaluate("()=>{__atlas.begin(__atlas.G.byId.get('US-GA'))}");A.wait_for_function('!__atlas.fly');A.wait_for_timeout(700)
  q=A.evaluate("()=>__atlas.G.project(__atlas.G.regions[__atlas.G.byId.get('US-GA')].c)");x,y=q[0],q[1]
  A.mouse.move(x-90,y-120);A.mouse.down();A.screenshot(path=S+'m2.png')
  def sweep():
   for i in range(17): A.mouse.move(x+(115 if i%2==0 else -115),y-135+i*17,steps=4)
  sweep();f1=A.evaluate('__atlas.G.done/__atlas.G.total');A.screenshot(path=S+'m3b.png');ok(f'one pass only scuffs it ({f1:.2f})',.1<f1<.6 and not A.evaluate('!!__atlas.S.get("US-GA")'))
  n=1
  while n<12 and not A.evaluate('!!__atlas.S.get("US-GA")'): sweep();n+=1
  print('passes to clear:',n)
  A.mouse.up();ok('rubbing by hand scratches Georgia off',A.evaluate('!!__atlas.S.get("US-GA")?.on'))
  A.wait_for_selector('#card h2');A.fill('#when','June 2023');A.fill('#note','Tybee at sunset');A.set_input_files('#addph',[S+'p1.jpg',S+'p2.jpg']);A.wait_for_selector('.ph button:nth-of-type(2) img');A.wait_for_timeout(1200);A.screenshot(path=S+'m3.png')
  A.click('text=Pin a restaurant or spot');A.fill('#pq','The Grey');A.route('**/nominatim*/**',lambda r:r.fulfill(json=[{'lat':'32.0791','lon':'-81.0967','name':'The Grey','display_name':'The Grey, Savannah, Georgia'}],headers={'Access-Control-Allow-Origin':'*'}));A.click('.btn');A.click('.res button');A.wait_for_selector('#pname');A.wait_for_timeout(900);A.screenshot(path=S+'m4.png')
  ok('pin saved in Georgia',A.evaluate("__atlas.S.all('pin')[0].region")=='US-GA')
  A.click('text=Back to Georgia');A.click('text=Pin a restaurant or spot');A.click('text=Tap the spot on the globe instead');A.wait_for_timeout(500);A.touchscreen.tap(x,y);A.wait_for_selector('#pname');ok('tapping drops a pin',A.evaluate("__atlas.S.all('pin').length")==2);A.fill('#pname','Fishing spot');A.click('#card .x')
  A.click('#lnk');A.fill('#pass','wrong');A.click('.btn');A.wait_for_function("__atlas.S.status.mode==='off'&&__atlas.S.status.msg.includes('work')");ok('wrong passcode refused',True)
  A.fill('#pass','test-pass');A.click('.btn');A.wait_for_function("__atlas.S.status.mode==='on'",timeout=20000)
  B=phone('?api=http://localhost:8124/exec');ok('second phone starts empty',B.evaluate('__atlas.S.recs.size')==0);B.click('#lnk');B.fill('#pass','test-pass');B.click('.btn');B.wait_for_function("__atlas.S.status.mode==='on'",timeout=20000)
  ok('second phone gets the place, pins and photos',B.evaluate("[__atlas.S.get('US-GA').note,__atlas.S.all('pin').length,__atlas.S.photosOf('US-GA').length]")==['Tybee at sunset',2,2])
  ok('photo bytes survive',B.evaluate("(async()=>{const x=await createImageBitmap(await __atlas.S.photo(__atlas.S.photosOf('US-GA')[0].id));return [x.width,x.height]})()")==[1600,1200])
  B.evaluate("(async()=>{await __atlas.S.put({id:'US-GA',note:'Edited by the other phone'});await __atlas.S.put({id:'C-392',t:'place',on:true});await __atlas.S.put({id:__atlas.S.photosOf('US-GA')[1].id,del:true});await __atlas.S.sync()})()");B.wait_for_timeout(1500);A.evaluate('__atlas.S.sync()');A.wait_for_timeout(1500)
  ok('edits come back to the first phone',A.evaluate("[__atlas.S.get('US-GA').note,!!__atlas.S.get('C-392')?.on,__atlas.S.photosOf('US-GA').length]")==['Edited by the other phone',True,1])
  ok('deleted photo leaves Drive',len([f for f in json.load(urllib.request.urlopen('http://localhost:8124/files')) if f[0].endswith('.jpg')])==1)
  t=time.time();A.evaluate("__atlas.S.put({id:'US-OH',t:'place',on:true})");B.wait_for_function("__atlas.S.get('US-OH')?.on",timeout=20000);d=time.time()-t;ok(f'a scratch reaches the other phone by itself in {d:.1f}s',d<6);A.evaluate("__atlas.S.put({id:'US-OH',on:false})");A.wait_for_timeout(1200)
  P=phone('?api=http://localhost:8124/exec%3Fslow');P.evaluate("__atlas.S.connect('test-pass')");P.wait_for_timeout(1500);P.click('#us');P.set_input_files('#uspick',S+'p1.jpg');P.wait_for_timeout(700);t=time.time();P.evaluate("__atlas.S.put({id:'US-UT',t:'place',on:true})");A.wait_for_function("__atlas.S.get('US-UT')?.on",timeout=20000);d=time.time()-t;ok(f'a slow photo does not hold up a scratch ({d:.1f}s)',d<5);P.evaluate("__atlas.S.put({id:'US-UT',on:false})");P.wait_for_timeout(8000);ok('and the photo still arrives',A.evaluate("__atlas.S.photosOf('logo').length")==1);P.evaluate("__atlas.S.put({id:__atlas.S.photosOf('logo')[0].id,del:true})");P.wait_for_timeout(2500);P.context.close()
  A.reload();A.wait_for_function('window.__atlas');ok('still there after reload','1 of 50 states, 1 other country' in A.inner_text('#count'))
  A.click('#us');A.set_input_files('#uspick',S+'p1.jpg');A.wait_for_selector('#ourpic');A.wait_for_timeout(600);A.set_input_files('#uspick',S+'p2.jpg');A.wait_for_timeout(1500);A.click('#card .x');A.evaluate('__atlas.S.sync()');A.wait_for_timeout(1500);B.evaluate('__atlas.S.sync()');B.wait_for_timeout(1500)
  ok('our photo reaches the second phone, replaced once',B.evaluate("__atlas.S.photosOf('logo').length===1&&document.querySelector('#us img').src.startsWith('blob:')"))
  A.click('#trips');A.click('.btn.sea')
  for c in ['Miami','Nassau','Cozumel','Miami']: A.fill('#stop',c);A.wait_for_selector('.res button');A.press('#stop','Enter');A.wait_for_timeout(200)
  A.wait_for_timeout(1500);A.screenshot(path=S+'m2.png');ok('cruise named as a round trip','Round trip from Miami' in A.inner_text('#card h2'));A.evaluate('__atlas.S.sync()');A.wait_for_timeout(1000);B.evaluate('__atlas.S.sync()');B.wait_for_timeout(1000)
  ok('cruise reaches the second phone',B.evaluate("(__atlas.S.all('trip')[0]?.stops||[]).map(s=>s.n).join()")=='Miami,Nassau,Cozumel,Miami')
  for n,s in {'Panama Canal':[[25.77,-80.19],[34.05,-118.24]],'Suez':[[37.94,23.65],[25.27,55.3]],'Baltic':[[55.68,12.57],[59.93,30.34]]}.items(): ok('ships find a way: '+n,A.evaluate("s=>__atlas.path({mode:'cruise',stops:s.map(c=>({lat:c[0],lon:c[1]}))}).ok",s))
  A.click('#card .x');A.click('#find');A.fill('#q','cote d');ok('search ignores accents',"d'Ivoire" in A.inner_text('.res'));A.fill('#q','georgia');A.screenshot(path=S+'m5.png');A.click('#list .x')
  picks={'Atlanta':(-84.4,33.7,'US-GA'),'Paris':(2.35,48.85,'C-250'),'Moscow':(37.6,55.7,'C-643'),'Chukotka':(-175,66.5,'C-643'),'South Pole':(30,-88,'C-010'),'Suva side':(178.2,-17.8,'C-242'),'Lesotho':(28.3,-29.6,'C-426'),'Vatican':(12.45,41.9,None),'Toronto':(-79.5,44,'C-124'),'Fairbanks':(-147.7,64.8,'US-AK')}
  for n,(lo,la,w) in picks.items():
   if w: g=A.evaluate("([a,b])=>{const r=Math.PI/180,G=__atlas.G,i=G.regionAt([Math.cos(b*r)*Math.cos(a*r),Math.sin(b*r),-Math.cos(b*r)*Math.sin(a*r)]);return G.regions[i]?.id}",[lo,la]);ok(f'{n} is {w} ({g})',g==w)
  n=A.evaluate("()=>{let bad=[];const G=__atlas.G;G.regions.forEach((r,i)=>{G.startScratch(i);if(!(G.total>2)&&r.R>.002)bad.push(r.name+G.total)});G.endScratch();return bad}");ok('every place can be scratched '+str(n),not n)
  C=b.new_page(viewport={'width':1200,'height':800},reduced_motion='reduce');C.goto('http://localhost:8124/');C.wait_for_function('window.__atlas&&!__atlas.fly',timeout=60000)
  C.evaluate('navigator.serviceWorker.ready.then(()=>1)');C.context.set_offline(True);C.reload();C.wait_for_function('window.__atlas&&!__atlas.fly',timeout=60000);ok('opens with no signal','of 50 states' in C.inner_text('#count'));C.context.set_offline(False)
  C.evaluate("(async()=>{for(const i of ['US-GA','US-FL','US-SC','US-NC','US-TN','US-CA','US-NY','US-CO','US-NV','US-AZ','US-TX','US-MI','C-484','C-044','C-250','C-380','C-392','C-818','C-124'])await __atlas.S.put({id:i,t:'place',on:true})})()");C.wait_for_timeout(1500);C.screenshot(path=S+'d1.png')
  C.evaluate("()=>{__atlas.flyTo(10,44,1.9,1)}");C.wait_for_timeout(1500);C.screenshot(path=S+'d2.png')
  C.evaluate("()=>{__atlas.flyTo(170,60,2.4,1);__atlas.S.put({id:'C-643',t:'place',on:true})}");C.wait_for_timeout(1500);C.screenshot(path=S+'d3.png')
  C.evaluate("()=>{__atlas.flyTo(0,-85,2.4,1);__atlas.S.put({id:'C-010',t:'place',on:true})}");C.wait_for_timeout(1500);C.screenshot(path=S+'m1.png')
finally: srv.kill()
print('FAILED' if errs else 'ALL PASSED',errs)
