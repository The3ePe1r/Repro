import os, math, sys, json, subprocess, wave, re
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W,H,FPS=1920,1080,60
ROOT=Path(__file__).parent
P=ROOT/'captures'
OUT=ROOT/'Repro-Product-Film.mp4'
LIME='#c3f450'; INK='#111713'; CREAM='#f2f3e8'; SAGE='#d4e4cb'; CHAR='#222a24'; WHITE='#f5f7ef'
FONT='/usr/share/fonts/truetype/open-sans/OpenSans-Bold.ttf'
REG='/usr/share/fonts/truetype/open-sans/OpenSans-Semibold.ttf'
FA='/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf'
FAR='/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf'
fonts={}
def font(size,f=FONT):
 k=(size,f)
 if k not in fonts: fonts[k]=ImageFont.truetype(f,size)
 return fonts[k]
def smooth(t):return max(0,min(1,t))**2*(3-2*max(0,min(1,t)))
def ease(t):return 1-(1-max(0,min(1,t)))**3
def duration(p):return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nk=1:nw=1',str(p)]))
def get_size(p):
 s=subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0:s=x',str(p)]).decode().strip()
 return tuple(map(int,s.split('x')))
def text(draw,xy,string,size,color,anchor='lt',rtl=False,f=None):
 draw.text(xy,string,font=font(size,f or (FA if rtl else FONT)),fill=color,anchor=anchor,direction='rtl' if rtl else 'ltr')
def logo(size):
 p=ROOT/'repro-logo.png'
 if not p.exists():
  sc=32; im=Image.new('RGBA',(32*sc,32*sc)); ds=ImageDraw.Draw(im)
  ds.rounded_rectangle((0,0,32*sc-1,32*sc-1),radius=7*sc,fill=LIME)
  for coords in [[(5,19),(5,5),(19,5),(27,13),(27,27),(13,27),(5,19)],[(5,5),(13,13),(27,13)],[(13,13),(13,27)],[(19,5),(19,19),(5,19)]]:
   pts=[(x*sc,y*sc) for x,y in coords];w=round(3.1*sc);ds.line(pts,fill='#161713',width=w,joint='curve')
   for x,y in pts:ds.ellipse((x-w/2,y-w/2,x+w/2,y+w/2),fill='#161713')
  im.resize((512,512),Image.Resampling.LANCZOS).save(p)
 return Image.open(p).convert('RGBA').resize((size,size),Image.Resampling.LANCZOS)
def background(bg,fg,scene):
 im=Image.new('RGB',(W,H),bg); d=ImageDraw.Draw(im)
 # A subtle page-grid motif traces the product's responsive testing visual language.
 color=('#27342a' if bg==INK else '#dce4d9' if bg==CREAM else '#b4ccaa' if bg==SAGE else '#b2dd46')
 for x in range(56,W,56): 
  for y in range(56,H,56):
   if (x+y)//56%2==0 and (x>1430 or y>850):d.ellipse((x,y,x+2,y+2),fill=color)
 d.line((72,H-64,W-72,H-64),fill=color,width=1)
 text(d,(72,H-55),'repro.',22,fg,f=REG)
 text(d,(W-72,H-55),f'{scene:02d}',22,fg,anchor='rt',f=REG)
 return im
# crop fractions of native UI. Every panel is sampled from actual captured frames.
# 01-10 captured on the real application, no mock data or overlay text within UI.
SCENES=[
 {'id':'01-open','seconds':4.3,'title':['One URL.','Three engines.'],'fa':'یک آدرس، سه مرورگر واقعی','theme':INK,'crop':(0,0,1,1),'layout':'side'},
 {'id':'02-workspace','seconds':4.6,'title':['Test them','side by side.'],'fa':'مقایسه هم‌زمان در هر اندازه','theme':CREAM,'crop':(0,0,1,.84),'layout':'wide'},
 {'id':'03-scan','seconds':3.5,'title':['Find the','breakpoint.'],'fa':'اسکن خودکار خطاهای چیدمان','theme':SAGE,'crop':(.10,.10,.9,.91),'layout':'side'},
 {'id':'04-proof','seconds':4.6,'title':['Reproduce','the bug.'],'fa':'بازتولید مشکل با شواهد واقعی','theme':INK,'crop':(.12,.06,.98,.95),'layout':'side'},
 {'id':'05-fix','seconds':5.3,'title':['Fix it.','Verify it.'],'fa':'بررسی CSS در سه مرورگر','theme':CREAM,'crop':(.08,.06,.94,.98),'layout':'wide'},
 {'id':'06-patch','seconds':3.2,'title':['Review','the patch.'],'fa':'بازبینی تغییرات قبل از اعمال','theme':LIME,'crop':(.1,.08,.92,.95),'layout':'side'},
 {'id':'07-studio','seconds':4.9,'title':['See what','changed.'],'fa':'مقایسه تصویری و ساختار DOM','theme':INK,'crop':(.03,.04,.97,.97),'layout':'wide'},
 {'id':'08-record','seconds':4.0,'title':['Record.','Replay.'],'fa':'ضبط و بازپخش تعاملات','theme':SAGE,'crop':(0,0,1,.98),'layout':'wide'},
 {'id':'09-compare','seconds':3.5,'title':['Every pixel','counts.'],'fa':'مقایسه پیکسلی تصاویر','theme':CREAM,'crop':(0,.08,1,1),'layout':'wide'},
 {'id':'10-reports','seconds':3.7,'title':['Export','the proof.'],'fa':'گزارش تست تکرارپذیر','theme':INK,'crop':(0,.03,1,1),'layout':'wide'},
]
# 44.1s, close to the provided 42.6s reference.
INTRO=2.2; OUTRO=2.6
def rgba_round(img,size,r=22):
 img=img.resize(size,Image.Resampling.BILINEAR).convert('RGBA')
 mask=Image.new('L',size);ImageDraw.Draw(mask).rounded_rectangle((0,0,size[0]-1,size[1]-1),radius=r,fill=255)
 img.putalpha(mask);return img
def card(im,img,box,bg):
 x,y,w,h=box
 shadow=Image.new('RGBA',(w+68,h+68)); ds=ImageDraw.Draw(shadow);ds.rounded_rectangle((24,20,w+43,h+45),radius=34,fill=(0,0,0,90 if bg!=INK else 130))
 shadow=shadow.filter(ImageFilter.GaussianBlur(14))
 im.paste(shadow,(x-34,y-18),shadow)
 cover=rgba_round(img,(w,h),17)
 im.paste(cover,(x,y),cover)
 d=ImageDraw.Draw(im);d.rounded_rectangle((x,y,x+w-1,y+h-1),radius=17,outline='#454f46' if bg==INK else '#a7b49f',width=2)
def src_frames(p,secs,crop):
 sw,sh=get_size(p)
 x0=round(sw*crop[0]/2)*2;y0=round(sh*crop[1]/2)*2;x1=round(sw*crop[2]/2)*2;y1=round(sh*crop[3]/2)*2
 cw,ch=x1-x0,y1-y0
 rawdur=duration(p)
 # Long scans are compressed but the actual response and results remain visible.
 filters=f'crop={cw}:{ch}:{x0}:{y0},setpts=PTS*{secs/max(rawdur,.05):.7f},fps=30'
 cmd=['ffmpeg','-nostdin','-v','error','-i',str(p),'-an','-vf',filters,'-f','rawvideo','-pix_fmt','rgb24','-']
 proc=subprocess.Popen(cmd,stdout=subprocess.PIPE)
 buf=None
 for i in range(math.ceil(secs*30)):
  data=proc.stdout.read(cw*ch*3)
  if len(data)==cw*ch*3:buf=Image.frombytes('RGB',(cw,ch),data)
  if buf is None:raise RuntimeError('No valid frames '+str(p))
  yield buf
 proc.stdout.close();proc.terminate();proc.wait()
def compose_frame(s,idx,frame,t):
 bg=s['theme'];fg=WHITE if bg==INK else INK
 im=background(bg,fg,idx); d=ImageDraw.Draw(im)
 prog=ease(t/.48)
 card_slide=int((1-prog)*100)
 if s['layout']=='side':
  # Left-hand editorial text leaves the feature panel unobstructed.
  y=350+int((1-prog)*30)
  text(d,(90,y-84),f'0{idx}' if idx<10 else str(idx),32, LIME if bg==INK else '#465b3c',f=REG)
  for n,line in enumerate(s['title']): 
   if n==1 and idx in (1,3,5,7):
    f=font(69); bbox=d.textbbox((0,0),line,font=f,anchor='lt');ww=bbox[2]+30
    d.rounded_rectangle((76,y+n*100-8,76+ww,y+n*100+80),radius=15,fill=LIME if bg!=LIME else INK)
    text(d,(90,y+n*100),line,69,INK if bg!=LIME else WHITE)
   else: text(d,(90,y+n*100),line,69,fg)
  text(d,(90,y+230),s['fa'],29,fg,rtl=True,f=FAR)
  maxw,maxh=1212,760; ratio=frame.width/frame.height
  w=int(min(maxw,maxh*ratio));h=int(w/ratio)
  x=650+(maxw-w)//2+card_slide;y=(H-h)//2+8
 else:
  title=' '.join(s['title'])
  text(d,(92,66+int((1-prog)*22)),title,67,fg)
  text(d,(W-92,84),s['fa'],29,fg,anchor='rt',rtl=True,f=FAR)
  ratio=frame.width/frame.height;maxw,maxh=1640,820
  w=int(min(maxw,maxh*ratio));h=int(w/ratio)
  x=(W-w)//2;y=157+(820-h)//2+card_slide//2
 card(im,frame,(x,y,w,h),bg)
 return im
def title_frame(t,total,outro=False):
 bg=INK if outro else LIME;fg=WHITE if outro else INK
 im=Image.new('RGB',(W,H),bg);d=ImageDraw.Draw(im)
 p=ease(t/.65); yy=int(150*(1-p))
 lg=logo(int(174+22*math.sin(math.pi*min(1,t/.8))))
 x=(W-lg.width)//2;y=252+yy
 im.paste(lg,(x,y),lg)
 text(d,(W//2,471+yy),'Repro',135,fg,anchor='mt')
 if outro:
  text(d,(W//2,640),'Test. Reproduce. Ship.',53,LIME,anchor='mt',f=REG)
  text(d,(W//2,738),'github.com/The3ePe1r/Repro',34,WHITE,anchor='mt',f=REG)
 else:
  text(d,(W//2,641+yy),'The browser lab for front-end developers.',39,fg,anchor='mt',f=REG)
 return im
def render():
 available=[s for s in SCENES if (P/(s['id']+'.mp4')).is_file()]
 if len(available)<5:raise RuntimeError('Insufficient live footage to render')
 total=INTRO+OUTRO+sum(s['seconds'] for s in available)
 tmp=ROOT/'film-silent.mp4'
 enc=subprocess.Popen(['ffmpeg','-nostdin','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',str(tmp)],stdin=subprocess.PIPE)
 def send(im):enc.stdin.write(im.tobytes())
 for i in range(round(INTRO*FPS)):send(title_frame(i/FPS,INTRO))
 for idx,s in enumerate(available,1):
  print('Render',s['id'],flush=True)
  frames=iter(src_frames(P/(s['id']+'.mp4'),s['seconds'],s['crop']))
  frame=None
  for i in range(round(s['seconds']*FPS)):
   if i%2==0:frame=next(frames,frame)
   send(compose_frame(s,idx,frame,i/FPS))
 for i in range(round(OUTRO*FPS)):send(title_frame(i/FPS,OUTRO,True))
 enc.stdin.close();assert enc.wait()==0
 print('Rendered video',total,flush=True)
 # Original procedural instrumental: minimalist synthetic pulses, no audio from either reference.
 sr=48000; N=round(total*sr); out=np.zeros(N); rng=np.random.default_rng(20261231)
 beat=60/112
 def add(start,length,signal):
  i=int(start*sr);m=min(int(length*sr),N-i)
  if m<=0:return
  t=np.arange(m)/sr;out[i:i+m]+=signal(t)
 def env(t,atk,dec):return np.minimum(t/atk,1)*np.exp(-t/dec)
 def hz(n):return 440*2**((n-69)/12)
 # evolving mellow harmony, restrained syncopation and muted studio percussion
 chords=[(45,52,55,59),(41,48,53,57),(48,55,59,62),(43,50,53,57)]
 for k,start in enumerate(np.arange(0,total,beat*4)):
  root,*notes=chords[k%4]
  for n in [root+12,*notes]:
   add(start,beat*4+.30,lambda t,n=n:.023*(np.sin(2*np.pi*hz(n)*t)+.19*np.sin(2*np.pi*hz(n)*2.003*t))*np.minimum(t/.12,1)*np.maximum(0,np.minimum(1,(beat*4+.30-t)/.55)))
  for off in [0,1.5,2.5,3.5]:
   add(start+beat*off,.52,lambda t,n=root:.075*np.sin(2*np.pi*hz(n-12)*t)*env(t,.012,.22))
  for j,off in enumerate([.5,1.25,2.25,3]):
   n=notes[(j+k)%len(notes)]+12
   add(start+beat*off,.44,lambda t,n=n:.035*(np.sin(2*np.pi*hz(n)*t)+.25*np.sin(2*np.pi*hz(n)*2*t))*env(t,.008,.135))
 for k,start in enumerate(np.arange(0,total,beat)):
  add(start,.22,lambda t:.085*np.sin(2*np.pi*(54*t+45*.035*(1-np.exp(-t/.035))))*env(t,.004,.065))
  add(start+beat*.5,.073,lambda t:.012*rng.normal(size=len(t))*env(t,.003,.021))
 fade=np.minimum(np.arange(N)/(sr*.55),1)*np.clip((N-np.arange(N))/(sr*.75),0,1)
 out=np.tanh(out*2)*fade*.72
 stereo=np.column_stack([out,out])
 audio=ROOT/'original-score.wav'
 with wave.open(str(audio),'w') as w:w.setparams((2,2,sr,0,'NONE','not compressed'));w.writeframes((stereo*32767).astype('<i2').tobytes())
 subprocess.check_call(['ffmpeg','-v','error','-y','-i',str(tmp),'-i',str(audio),'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart','-shortest',str(OUT)])
 print('Done',OUT,flush=True)
if __name__=='__main__':render()
