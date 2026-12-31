const { _electron: electron } = require('playwright')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const out=path.resolve('demo-recordings'); fs.mkdirSync(out,{recursive:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms))
async function main(){
 const app=await electron.launch({args:['--user-data-dir='+fs.mkdtempSync(path.join(os.tmpdir(),'repro-demo-')), '.'],timeout:60000})
 try {
  const w=await app.firstWindow(); w.setDefaultTimeout(90000)
  w.on('pageerror',e=>console.error('page',e.message))
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setBounds({x:0,y:0,width:1480,height:940}))
  await w.getByText('Explore demo').waitFor()
  await w.emulateMedia({reducedMotion:'no-preference'})
  // A pointer indicator is only a recording overlay. All interactions are actual Playwright mouse events.
  await w.evaluate(()=>{
    let cursor=document.createElement('div')
    cursor.style.cssText='position:fixed;left:0;top:0;width:22px;height:26px;pointer-events:none;z-index:2147483647;filter:drop-shadow(0 1px 2px #000);transform:translate(-2px,-2px);opacity:0'
    cursor.innerHTML='<svg viewBox="0 0 22 26" width="22" height="26"><path d="M2 2L19 15L11 16L8 24Z" fill="#fff" stroke="#151713" stroke-width="1.8" stroke-linejoin="round"/></svg>'
    document.body.append(cursor)
    let ring=document.createElement('div')
    ring.style.cssText='position:fixed;z-index:2147483646;width:28px;height:28px;pointer-events:none;border:2px solid #c3f450;border-radius:50%;opacity:0'
    document.body.append(ring)
    document.addEventListener('pointermove',e=>{cursor.style.left=e.clientX+'px';cursor.style.top=e.clientY+'px';cursor.style.opacity='1'},{passive:true})
    document.addEventListener('pointerdown',e=>{ring.style.left=(e.clientX-14)+'px';ring.style.top=(e.clientY-14)+'px';ring.animate([{opacity:.9,transform:'scale(.55)'},{opacity:0,transform:'scale(1.75)'}],{duration:380,easing:'ease-out'})},{passive:true})
  })
  let xy={x:730,y:690}
  async function move(x,y){const start=xy;for(let i=1;i<=26;i++){let p=i/26,e=p*p*(3-2*p);await w.mouse.move(start.x+(x-start.x)*e,start.y+(y-start.y)*e-32*Math.sin(Math.PI*p));await pause(12)}xy={x,y}}
  async function click(loc){await loc.waitFor({state:'visible'});await loc.scrollIntoViewIfNeeded();const b=await loc.boundingBox();if(!b)throw Error('Target missing');await move(b.x+b.width/2,b.y+b.height/2);await loc.click();await pause(250)}
  const btn=n=>w.getByRole('button',{name:n,exact:true}).first()
  async function rec(name,run){
    console.log('Recording',name)
    let p=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','x11grab','-draw_mouse','0','-framerate','30','-video_size','1480x940','-i',process.env.DISPLAY+'+0,0','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p',path.join(out,name+'.mp4')],{stdio:['pipe','ignore','inherit']})
    let exited=new Promise((res,rej)=>{p.on('exit',c=>c===0?res():rej(Error('ffmpeg '+c)));p.on('error',rej)})
    try {await pause(450);await run();await pause(800)}
    finally {if(p.exitCode===null){p.stdin.write('q\n');p.stdin.end()}await exited}
    await w.screenshot({path:path.join(out,name+'.png')})
  }
  await rec('01-open',async()=>{
   let dismiss=btn('Dismiss extension suggestion');if(await dismiss.isVisible().catch(()=>false))await click(dismiss)
   await click(w.getByText('Explore demo',{exact:true}));await w.locator('.screen img').nth(2).waitFor();await w.getByText('footer#journal',{exact:true}).waitFor();await pause(900)
  })
  await rec('02-workspace',async()=>{
   await move(620,380);await pause(300)
   const focus=w.locator('button[title="Focus view"]').first()
   await click(focus);await pause(400);await click(focus);await w.locator('.stage article:visible').nth(2).waitFor()
  })
  await click(btn('Find bugs'))
  const finder=w.getByRole('dialog',{name:'Find bugs'})
  await click(finder.getByRole('button',{name:'chromium'}));await click(finder.getByRole('button',{name:'webkit'}));await click(finder.getByRole('button',{name:'en-US'}))
  await finder.getByLabel('from').fill('374');await finder.getByLabel('to',{exact:true}).fill('413')
  await rec('03-scan',async()=>{await click(btn('Run scan'));await pause(1500)})
  const group=finder.locator('.hunt-row').filter({hasText:'button#read-journal'})
  await group.getByText(/375–412px/).waitFor()
  await rec('04-proof',async()=>{await click(group.getByText('Inspect element'));await finder.getByText('Reproduced',{exact:true}).waitFor();await finder.locator('.proof img').waitFor();await pause(750)})
  await click(btn('CSS Detective'))
  const fixes=w.getByRole('dialog',{name:'CSS Detective'})
  await fixes.locator('.fx-list').waitFor()
  await rec('05-fix',async()=>{
   await click(fixes.locator('.fx-list button').filter({hasText:'width: 96px'}).first());await fixes.getByLabel('CSS value').fill('auto');await click(btn('Test in 3 browsers'));await fixes.locator('.fx-results img').nth(2).waitFor({timeout:95000});await pause(600)
  })
  try { await rec('06-patch',async()=>{await click(btn('Review Git Patch'));await fixes.locator('.fx-export pre').waitFor({state:'attached',timeout:6000});await fixes.locator('.fx-export pre').scrollIntoViewIfNeeded();await pause(800)}) } catch(e) { console.log('Optional Git patch not recorded:', e.message); fs.rmSync(path.join(out,'06-patch.mp4'),{force:true}) }
  await click(btn('Close CSS Detective'));await click(btn('Close finder'))
  await rec('07-studio',async()=>{
   await click(btn('Studio'));const studio=w.getByRole('dialog',{name:'Repro Studio'});await click(btn('Compare browsers'));await studio.locator('.st-map').waitFor()
   await click(btn('Ghost Overlay'));await click(btn('Split'));await pause(650);await click(btn('DOM Diff'));await studio.getByPlaceholder('Filter by selector, status or property').waitFor();await pause(450)
  })
  await click(btn('Close Studio'))
  await rec('08-record',async()=>{
    await click(btn('Record'));await click(w.locator('.panel button').first());const b=await w.locator('.screen img').first().boundingBox();await move(b.x+b.width/2,b.y+b.height/2);await w.mouse.wheel(0,250);await w.getByText('1 · scroll').waitFor();await click(w.locator('.panel button').first());await click(btn('Replay selected'));await w.getByText(/View 1 · Passed/).waitFor()
  })
  await rec('09-compare',async()=>{
    await click(btn('Compare'));await click(btn('Save baseline'));await w.getByText('Baseline saved').waitFor();await click(w.locator('.panel .primary'));await w.getByText(/pixels changed/).waitFor()
  })
  await rec('10-reports',async()=>{
   await click(btn('Inspect'));await w.getByText('Findings',{exact:false}).first().waitFor();await click(btn('Reports'));await w.getByText(/#1 · demo/).waitFor();await pause(850)
  })
  console.log('Finished live recordings')
 } finally {await app.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
