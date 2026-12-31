from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np, subprocess, sys, math, wave, os
from pathlib import Path
from functools import lru_cache
R=Path(__file__).parent; C=R/'captures'
W,H,FPS=1920,1080,60
DARK='#111614'; INK='#161b17'; LIME='#c3f450'; PAPER='#f1f3e8'; SAGE='#d0dfc9'; FOREST='#234032'; MUTED='#b1c1b0'; WHITE='#f5f7f0'
BOLD='/usr/share/fonts/truetype/artifacts/manrope/Manrope_700Bold.ttf'
REG='/usr/share/fonts/truetype/artifacts/inter/Inter_400Regular.ttf'
SIZES=[2.4,4.4,4.8,3.9,4.0,4.8,4.0,4.8,3.8,3.6,2.6]
# native scene captures are 1480x940; coordinates here are normalized to 960x610.
def clamp(v):return max(0,min(1,v))
def sstep(v):v=clamp(v);return v*v*(3-2*v)
def out(v):return 1-(1-clamp(v))**3
def spring(v):v=clamp(v);return 1+(2.1*(v-1)**3+1.1*(v-1)**2)
def tween(a,b,v):return a+(b-a)*v
def ease(t,a,b):return out((t-a)/(b-a))
def fade(t,a,b):return sstep((t-a)/(b-a))
@lru_cache(maxsize=120)
def font(sz,regular=False):return ImageFont.truetype(REG if regular else BOLD,sz)
@lru_cache(maxsize=64)
def txtpic(s,sz,color,regular=False):
 f=font(sz,regular); bb=f.getbbox(s); im=Image.new('RGBA',(bb[2]-bb[0]+12,bb[3]-bb[1]+12));d=ImageDraw.Draw(im)
 d.text((6-bb[0],6-bb[1]),s,font=f,fill=color)
 return im
def label(base,t,s,x,y,sz=70,color=WHITE,delay=0,align='left',pill=None,regular=False):
 p=out((t-delay)/.52);a=fade(t,delay,delay+.28)
 if a<=0:return
 im=txtpic(s,sz,color,regular)
 if pill:
  pimg=Image.new('RGBA',(im.width+42,im.height+12));d=ImageDraw.Draw(pimg);d.rounded_rectangle((0,0,pimg.width-1,pimg.height-1),radius=18,fill=pill);pimg.alpha_composite(im,(21,6));im=pimg
 if a<.999:
  im=im.copy();im.putalpha(im.getchannel('A').point(lambda x:int(x*a)))
 if align=='center':x-=im.width/2
 elif align=='right':x-=im.width
 base.paste(im,(int(x),int(y+40*(1-p))),im)
@lru_cache(maxsize=12)
def bg(kind):
 # Flat, high-contrast brand fields with extremely restrained light falloff.
 colors={'dark':(DARK,'#1b3024'), 'paper':(PAPER,'#e1e9d9'),'lime':(LIME,'#d7f99a'),'sage':(SAGE,'#b5ccb1'),'forest':(FOREST,'#142219')}
 c1,c2=colors[kind];a=np.array(Image.new('RGB',(1,1),c1))[0,0];b=np.array(Image.new('RGB',(1,1),c2))[0,0]
 xx,yy=np.meshgrid(np.linspace(0,1,480),np.linspace(0,1,270)); z=np.clip((xx*.45+yy*.55)*.75,0,1)[...,None]
 pix=(a*(1-z)+b*z).astype('uint8');return Image.fromarray(pix).resize((W,H),Image.Resampling.BILINEAR)
def base(kind):return bg(kind).copy()
def crop(im,coords):
 x1,y1,x2,y2=coords
 return im.crop(tuple(round(v*dim/ref) for v,dim,ref in [(x1,im.width,960),(y1,im.height,610),(x2,im.width,960),(y2,im.height,610)]))
@lru_cache(maxsize=30)
def still(name,coords=None):
 im=Image.open(C/(name+'.png')).convert('RGB');return crop(im,coords) if coords else im
@lru_cache(maxsize=256)
def mask(w,h,r):
 m=Image.new('L',(w,h));ImageDraw.Draw(m).rounded_rectangle((0,0,w-1,h-1),radius=r,fill=255);return m
@lru_cache(maxsize=128)
def shade(w,h,r,deep):
 s=Image.new('RGBA',(w+80,h+80));ImageDraw.Draw(s).rounded_rectangle((32,28,w+47,h+53),radius=r+7,fill=(3,15,7,112 if deep else 72))
 return s.filter(ImageFilter.GaussianBlur(14))
def panel(b,im,x,y,w,h=None,scale=1,angle=0,alpha=1,r=24,outline=None,deep=False,stretch=False):
 if alpha<=0 or scale<=.03:return
 if h is None:h=w*im.height/im.width
 if not stretch:
  # box is relative to content; preserve proportions and never stretch UI.
  sh=min(w/im.width,h/im.height);ww=im.width*sh;hh=im.height*sh
 else:ww=w;hh=h
 w=max(4,int(ww*scale/4)*4);h=max(4,int(hh*scale/4)*4);r=min(r,w//5,h//5)
 rim=im.resize((w,h),Image.Resampling.BILINEAR).convert('RGBA');rim.putalpha(mask(w,h,r))
 if outline:
  ImageDraw.Draw(rim).rounded_rectangle((1,1,w-2,h-2),radius=r,outline=outline,width=2)
 canvas=Image.new('RGBA',(w+80,h+80))
 canvas.alpha_composite(shade(w,h,r,deep));canvas.alpha_composite(rim,(40,40))
 if abs(angle)>.08:canvas=canvas.rotate(angle,resample=Image.Resampling.BICUBIC,expand=True)
 if alpha<.995:canvas.putalpha(canvas.getchannel('A').point(lambda v:int(v*alpha)))
 b.paste(canvas,(int(x-canvas.width/2),int(y-canvas.height/2)),canvas)
def card_entry(b,im,t,target,w,h=None,delay=0,origin=None,rotate=0,deep=False,outline=None):
 p=spring((t-delay)/.82);q=out((t-delay)/.6);a=fade(t,delay,delay+.28)
 if q<=0:return
 ox,oy=origin or (target[0],target[1]+150)
 x=tween(ox,target[0],p);y=tween(oy,target[1],p)
 panel(b,im,x,y,w,h,scale=tween(.78,1,p),angle=rotate*(1-q),alpha=a,deep=deep,outline=outline)
def rule(b,xy1,xy2,color,width=4,t=1):
 q=out(t);x,y=xy1;x2,y2=xy2;ImageDraw.Draw(b).line((x,y,tween(x,x2,q),tween(y,y2,q)),fill=color,width=width)
def chip(b,t,s,x,y,bgcol,fg,delay=0,sz=30):
 label(b,t,s,x,y,sz,fg,delay,'center',bgcol,True)
@lru_cache(maxsize=2)
def logo():
 sc=28;im=Image.new('RGBA',(32*sc,32*sc));d=ImageDraw.Draw(im);d.rounded_rectangle((0,0,32*sc-1,32*sc-1),7*sc,fill=LIME)
 for ps in [[(5,19),(5,5),(19,5),(27,13),(27,27),(13,27),(5,19)],[(5,5),(13,13),(27,13)],[(13,13),(13,27)],[(19,5),(19,19),(5,19)]]:
  pts=[(x*sc,y*sc) for x,y in ps];w=round(3.1*sc);d.line(pts,fill='#161713',width=w,joint='curve')
  for x,y in pts:d.ellipse((x-w/2,y-w/2,x+w/2,y+w/2),fill='#161713')
 return im
def logomotion(b,t,x,y,sz,delay=0,rotate=-18):
 p=spring((t-delay)/.78);a=fade(t,delay,delay+.27)
 if a<=0:return
 n=max(4,int(sz*(.40+.60*p)));im=logo().resize((n,n),Image.Resampling.LANCZOS)
 im=im.rotate(rotate*(1-out((t-delay)/.7)),resample=Image.Resampling.BICUBIC,expand=True)
 if a<.999:im.putalpha(im.getchannel('A').point(lambda i:int(i*a)))
 b.paste(im,(int(x-im.width/2),int(y-im.height/2)),im)
def scene_i(t,fr=None):
 b=base('paper');q=out(t/.8);d=ImageDraw.Draw(b)
 # Mark blooms out of an editorial ribbon, then the wordmark locks into place.
 rad=35+150*q;cx=W/2;cy=H/2-50
 d.rounded_rectangle((cx-rad,cy-rad,cx+rad,cy+rad),radius=int(rad*.26),fill='#d9e5ce')
 logomotion(b,t,960,470,204,.02)
 label(b,t,'Repro',960,617,145,INK,.42,'center')

 return b
def scene_url(t,fr=None):
 b=base('forest')
 label(b,t,'One URL.',120,238,136,WHITE,.02)
 label(b,t,'Every viewport.',120,388,93,INK,.28,pill=LIME)
 label(b,t,'Real browsers. Real results.',126,545,36,'#cbdccc',.65,regular=True)
 if fr is None:fr=still('01-open')
 # Zoomed, real address-bar interaction from the live welcome screen.
 card=crop(fr,(218,308,742,436)); card_entry(b,card,t,(1370,392),965,315,.22,(1980,570),-10,True,'#516457')
 # Genuine responsive engine setup strip (recorded from the same application).
 if t>1.55:
  for i,box in enumerate([(10,53,317,409),(325,53,634,409),(642,53,950,409)]):
   ui=still('02-workspace',box);target=(1080+i*295,777)
   card_entry(b,ui,t,target,260,300,1.55+.12*i,(1370,1070),(-8,0,8)[i],True)
   rule(b,(1370,530),(target[0],590),'#7d9d79',3,(t-1.73-.10*i)/.44)
 return b
def scene_views(t,fr=None):
 b=base('sage')
 label(b,t,'One site.',120,88,103,INK,.04)
 label(b,t,'Every screen.',120,210,103,INK,.24)
 # Each floating device view is a real crop from the completed cross-browser workspace.
 boxes=[(10,53,317,409),(325,53,634,409),(642,53,950,409)]
 goals=[(392,678),(960,660),(1528,678)]
 for i,box in enumerate(boxes):
  im=still('02-workspace',box)
  # A staggered fan-out, then tiny physical spring settle.
  delay=.35+i*.17;p=spring((t-delay)/.95);a=fade(t,delay,delay+.26)
  if a<=0:continue
  x=tween(960,goals[i][0],p);y=tween(914,goals[i][1],p)
  pulse=1+.025*math.sin((t-.8)*1.9+i*.9)*fade(t,1.0,1.5)
  panel(b,im,x,y,530,615,scale=(.68+.32*p)*pulse,angle=(i-1)*12*(1-out((t-delay)/.8)),alpha=a,outline='#6e9270')
  chip(b,t,['Chromium','Firefox','WebKit'][i],goals[i][0],973,'#b5cdb1',INK,1.15+i*.16,27)
 return b
def scene_scan(t,fr=None):
 b=base('paper')
 label(b,t,'Find the',116,135,104,INK,.06)
 label(b,t,'breakpoint.',116,257,96,INK,.22,pill=LIME)
 label(b,t,'Scan real browser sessions.',122,420,35,FOREST,.65,regular=True)
 if fr is None:fr=still('03-scan')
 live=crop(fr,(181,197,779,414))
 card_entry(b,live,t,(1190,670),1180,475,.2,(1850,850),-7,False,'#68786a')
 # Visually connect the scan to the actual viewport under test.
 phone=still('02-workspace',(10,53,317,409))
 q=out((t-.45)/.9);panel(b,phone,295,805-80*q,360,420,scale=.8+.2*q,angle=-5*(1-q),alpha=fade(t,.45,.8),outline='#7f9977')
 rule(b,(485,733),(620,733),'#78996b',4,(t-1.15)/.5)
 return b
def scene_proof(t,fr=None):
 b=base('dark')
 label(b,t,'Reproduce it.',960,64,100,WHITE,.02,'center')
 if fr is None:fr=still('04-proof')
 live=crop(fr,(180,49,780,560))
 p=out((t-.15)/.64)
 if t<2.35:
  # Actual proof dialog enlarges in a focused camera push as it completes.
  panel(b,live,960,626,1050,824,scale=.76+.25*p,angle=-3*(1-p),alpha=fade(t,.12,.33),deep=True,outline='#405247')
 else:
  # The real proof panel splits into the evidence and the actual viewport crop.
  q=spring((t-2.35)/.7); a=fade(t,2.35,2.65)
  if a<1:panel(b,live,960,626,1050,824,alpha=1-a,deep=True)
  left=still('04-proof',(183,51,483,558));right=still('04-proof',(488,103,762,544))
  panel(b,left,tween(770,605,q),620,560,790,scale=.88+.12*q,alpha=a,deep=True)
  panel(b,right,tween(1170,1347,q),620,595,800,scale=.85+.15*q,alpha=a,deep=True)
  rule(b,(885,621),(1043,621),LIME,5,(t-2.65)/.4)
  chip(b,t,'Reproduced at 375px',960,978,LIME,INK,2.85,30)
 return b
def scene_fix(t,fr=None):
 b=base('paper')
 label(b,t,'Fix the cause.',960,63,102,INK,.03,'center')
 # Real CSS Detective and live input change, then a side-by-side focus on the actual rules and sandbox.
 if fr is None:fr=still('05-fix')
 live=crop(fr,(128,35,831,577))
 if t<2.8:
  p=out((t-.12)/.72);panel(b,live,960,622,1270,815,scale=.85+.15*p,angle=2*(1-p),alpha=fade(t,.1,.3),outline='#a4b39e')
 else:
  q=spring((t-2.8)/.70);a=fade(t,2.8,3.1)
  if a<1:panel(b,live,960,622,1270,815,alpha=1-a)
  l=still('05-fix',(143,85,474,316)); rr=still('05-fix',(482,85,811,316))
  panel(b,l,tween(680,520,q),605,780,610,scale=.85+.15*q,alpha=a)
  panel(b,rr,tween(1240,1400,q),605,780,610,scale=.85+.15*q,alpha=a)
  chip(b,t,'width: 96px',520,914,'#d7e4ce',INK,3.1,32);chip(b,t,'width: auto',1400,914,LIME,INK,3.27,32)
  rule(b,(916,605),(1004,605),'#53774f',5,(t-3.4)/.45)
 return b
def scene_engines(t,fr=None):
 b=base('lime')
 label(b,t,'Verify in',960,94,103,INK,.04,'center')
 label(b,t,'three real engines.',960,215,100,INK,.23,'center')
 crops=[(145,325,363,558),(369,325,586,558),(592,325,808,558)]
 for i,c in enumerate(crops):
  u=out((t-2.55)/.68)
  target=(396+564*i,686-175*u)
  card_entry(b,still('05-fix',c),t,target,500-118*u,555-145*u,.48+i*.15,(960,1050),(-10,0,10)[i],False,'#263f22')
 if t>2.55:
  q=spring((t-2.55)/.65);a=fade(t,2.55,2.9)
  # The patch is an actual captured source diff; after the cards make room, bring it up as a separate layer.
  patch=still('06-patch',(144,398,813,554))
  panel(b,patch,960,1090-200*q,1320,290,scale=.88+.12*q,alpha=a,outline='#34482b')
 return b
def scene_studio(t,fr=None):
 b=base('forest')
 label(b,t,'Spot the',115,168,103,WHITE,.04)
 label(b,t,'difference.',115,296,103,INK,.2,pill=LIME)
 chip(b,t,'Ghost Overlay',350,555,'#38523c',WHITE,.7,31)
 chip(b,t,'DOM Diff',350,635,'#38523c',WHITE,1.15,31)
 if fr is None:fr=still('07-studio')
 # Actual Studio screen is cropped to the main tool, not placed in a generic laptop mockup.
 content=crop(fr,(200,64,879,584))
 p=out((t-.28)/.8)
 panel(b,content,1300+220*(1-p),592,1080,835,scale=.83+.17*p,angle=-5*(1-p),alpha=fade(t,.25,.5),deep=True,outline='#5d725e')

 return b
def scene_replay(t,fr=None):
 b=base('sage')
 label(b,t,'Record.',135,164,140,INK,.02)
 label(b,t,'Replay.',135,322,140,INK,.32,pill=LIME)
 label(b,t,'Turn interactions into a test.',145,556,36,FOREST,.65,regular=True)
 if fr is None:fr=still('08-record')
 upper=crop(fr,(10,51,318,262))
 lower=crop(fr,(6,273,950,426))
 card_entry(b,upper,t,(1370,400),680,590,.22,(1850,140),10,False)
 p=spring((t-.85)/.9)
 panel(b,lower,1300,835+210*(1-p),1110,260,scale=.72+.28*p,alpha=fade(t,.85,1.18),outline='#53704d')
 return b
def scene_report(t,fr=None):
 b=base('dark')
 label(b,t,'Ship with proof.',960,88,108,WHITE,.02,'center')
 if fr is None:fr=still('10-reports')
 report=crop(fr,(4,272,655,580))
 p=spring((t-.15)/.85)
 panel(b,report,630,660+180*(1-p),1050,665,scale=.74+.26*p,alpha=fade(t,.12,.38),deep=True,outline='#536755')
 # Isolated export controls are genuine UI from the report screen; format names are editorial callouts.
 labels=[('JSON',1375,470),('HTML',1640,470),('PDF',1375,610),('Playwright',1640,610),('Bug DNA',1508,750)]
 for i,(s,x,y) in enumerate(labels):
  chip(b,t,s,x,y,LIME if s=='Playwright' else '#314739',INK if s=='Playwright' else WHITE,.65+i*.13,33)
 rule(b,(1160,660),(1230,660),LIME,4,(t-1.05)/.6)
 return b
def scene_out(t,fr=None):
 b=base('lime');q=out(t/.8);d=ImageDraw.Draw(b)
 # An open circular orbit and a fast brand lockup, not a static end card.
 cx,cy=960,420;rad=int(154+260*q)
 d.arc((cx-rad,cy-rad,cx+rad,cy+rad),start=int(-85+130*q),end=int(55+330*q),fill='#a9d83c',width=3)
 logomotion(b,t,960,414,198,.03,12)
 label(b,t,'Repro',960,570,151,INK,.32,'center')
 label(b,t,'Test. Reproduce. Ship.',960,751,51,FOREST,.58,'center')
 chip(b,t,'github.com/The3ePe1r/Repro',960,873,INK,WHITE,.9,29)
 return b
FUN=[scene_i,scene_url,scene_views,scene_scan,scene_proof,scene_fix,scene_engines,scene_studio,scene_replay,scene_report,scene_out]
VIDEO=[None,('01-open',0,3.2),None,('03-scan',0,3.55),('04-proof',0,4.05),('05-fix',0,5.2),('06-patch',0,2.85),('07-studio',1.4,6.55),('08-record',0,4.85),('10-reports',0,3.7),None]
def readframes(v,seconds):
 if not v:
  for _ in range(math.ceil(seconds*30)):yield None
  return
 name,a,b=v
 # decode and retime native footage independently of motion graphics.
 p=subprocess.Popen(['ffmpeg','-nostdin','-v','error','-ss',str(a),'-i',str(C/(name+'.mp4')),'-t',str(seconds),'-an','-vf',f'trim=duration={b-a:.5f},setpts=PTS*{seconds/(b-a):.6f},fps=30','-threads','2','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=subprocess.PIPE)
 prev=None
 for i in range(math.ceil(seconds*30)):
  d=p.stdout.read(1480*940*3)
  if len(d)==1480*940*3:prev=Image.frombytes('RGB',(1480,940),d)
  if prev is None:prev=still(name)
  yield prev
 p.stdout.close();p.terminate();p.wait()
def endframe(i):
 v=VIDEO[i];f=still(v[0]) if v else None
 return FUN[i](SIZES[i]-.015,f)
def wipe(old,new,t,i):
 # Shape-led transitions from the relevant edge, with a brief moving accent outline.
 p=sstep(t/.52)
 if p>=1 or old is None:return new
 m=Image.new('L',(W,H));d=ImageDraw.Draw(m)
 if i%3==1:
  # expanding rounded square based on Repro's mark.
  w=int(70+2450*p);h=int(70+1550*p);x=960;y=540
  d.rounded_rectangle((x-w//2,y-h//2,x+w//2,y+h//2),radius=max(1,int(36+140*(1-p))),fill=255)
 elif i%3==2:
  xx=-240+int(2400*p);d.rounded_rectangle((-300,-60,xx+80,H+60),radius=170,fill=255)
 else:
  x,y=(1450,555) if i%2 else (650,520);r=int(40+1800*p);d.ellipse((x-r,y-r,x+r,y+r),fill=255)
 return Image.composite(new,old,m)
def render(part):
 ranges=[range(0,5),range(5,8),range(8,11)]
 ids=ranges[part];path=R/f'part{part}.mp4'
 enc=subprocess.Popen(['ffmpeg','-nostdin','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','veryfast','-threads','3','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',str(path)],stdin=subprocess.PIPE)
 old=endframe(ids.start-1) if ids.start else None
 for i in ids:
  print('scene',i,flush=True);fs=iter(readframes(VIDEO[i],SIZES[i]));fr=None;last=None
  for n in range(round(SIZES[i]*FPS)):
   if n%2==0:fr=next(fs,fr)
   t=n/FPS
   k=FUN[i](t,fr);last=k
   if n<32 and i>0:k=wipe(old,k,t,i)
   enc.stdin.write(k.tobytes())
  old=last
 enc.stdin.close();assert enc.wait()==0
 print('DONE',part,flush=True)
def score(total):
 # Original, rhythmically timed soundtrack. No music or samples from reference.
 sr=48000;N=round(total*sr);x=np.zeros(N,dtype=np.float64);rng=np.random.default_rng(1285);beat=.48
 def add(start,sec,func):
  i=int(start*sr);n=min(N-i,int(sec*sr))
  if n>0:
   t=np.arange(n)/sr;x[i:i+n]+=func(t)
 def ev(t,a,d):return np.minimum(t/a,1)*np.exp(-t/d)
 def hz(n):return 440*2**((n-69)/12)
 chords=[(45,52,57,60),(43,50,55,59),(48,55,60,64),(46,53,57,62)]
 for k,st in enumerate(np.arange(0,total,4*beat)):
  root,*notes=chords[k%4]
  for note in notes:
   add(st,2.12,lambda t,n=note:.035*(np.sin(2*np.pi*hz(n)*t)+.12*np.sin(2*np.pi*hz(n)*2.006*t))*np.minimum(t/.10,1)*np.clip((2.12-t)/.49,0,1))
  for offset in [0,1.5,2.5,3.25]:
   add(st+beat*offset,.47,lambda t,n=root:.105*(np.sin(2*np.pi*hz(n-12)*t)+.09*np.sin(2*np.pi*hz(n)*t))*ev(t,.009,.18))
  for j,offset in enumerate([.5,1.25,1.75,2.25,3.5]):
   n=notes[(k+j)%3]+12
   add(st+beat*offset,.35,lambda t,n=n:.046*(np.sin(2*np.pi*hz(n)*t)+.16*np.sin(2*np.pi*hz(n)*2*t))*ev(t,.005,.105))
 for k,st in enumerate(np.arange(0,total,beat)):
  if k%2==0:add(st,.25,lambda t:.125*np.sin(2*np.pi*(48*t+64*.026*(1-np.exp(-t/.026))))*ev(t,.0025,.073))
  else:add(st,.12,lambda t:.038*rng.normal(size=len(t))*ev(t,.002,.038))
  add(st+beat*.5,.055,lambda t:.018*rng.normal(size=len(t))*ev(t,.003,.019))
 # Distinct short synthesized transition accents placed at each visual cut.
 st=0
 for sec in SIZES[:-1]:
  st+=sec
  add(st-.1,.37,lambda t:.035*np.sin(2*np.pi*(170*t+1250*t*t))*ev(t,.025,.105))
  add(st,.16,lambda t:.06*np.sin(2*np.pi*(240*t+180*t*t))*ev(t,.003,.042))
 fade=np.clip(np.arange(N)/(sr*.35),0,1)*np.clip((N-np.arange(N))/(sr*.9),0,1)
 x=.78*np.tanh(x*2)*fade
 # very subtle stereo spread for plucks/atmosphere by 7ms delay.
 y=np.roll(x,336);y[:336]=0
 st=np.column_stack((x,.89*x+.11*y))
 with wave.open(str(R/'score.wav'),'w') as f:f.setparams((2,2,sr,0,'NONE','not compressed'));f.writeframes((st*32767).astype('<i2').tobytes())
def finish():
 p=R/'join.txt';p.write_text(''.join(f"file 'part{i}.mp4'\n" for i in range(3)))
 subprocess.check_call(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',str(p),'-c','copy',str(R/'silent.mp4')])
 score(sum(SIZES))
 subprocess.check_call(['ffmpeg','-v','error','-y','-i',str(R/'silent.mp4'),'-i',str(R/'score.wav'),'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart','-shortest',str(R/'Repro-Motion-Demo-v2.mp4')])
def preview():
 for i,f in enumerate(FUN):
  v=VIDEO[i];fr=still(v[0]) if v else None
  if i==1:
   # first source screen rather than final workspace for a faithful preview
   fr=Image.open(R/'01-open-0.1.png').convert('RGB')
  f(SIZES[i]*.68,fr).resize((960,540)).save(R/f'preview-{i:02d}.png')
if __name__=='__main__':
 arg=sys.argv[1]
 if arg=='preview':preview()
 elif arg=='finish':finish()
 else:render(int(arg))
