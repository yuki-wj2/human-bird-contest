"""Check the painted exercises and the legacy V7.1 joint animation."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page()
    for root in (Path('.'), Path('ver7'), Path('test')):
        page.goto(f"http://127.0.0.1:{server.server_port}/{root}/index.html")
        count = page.evaluate("""() => {
          const sheet = document.createElement('canvas')
          sheet.width=900; sheet.height=600
          const ctx=sheet.getContext('2d')
          const pixel=(x,y)=>g.getImageData(2*x,2*y,1,1).data.slice(0,3).join()
          const check=(ok,msg)=>{if(!ok)throw Error(msg)}
          // V7.2+ can draw the athlete from artwork. For these frames the
          // bar and plate are in different places than in the vector pose.
          const illustrated = typeof painted === 'function'
          if (illustrated) check(ready('pull-1','pull-2','bench-1','bench-2'), 'missing exercise art')
          const original=limb, originalHead=head
          let chin,footY; const originalShoe=shoe
          shoe=(x,y,d)=>{footY=y;originalShoe(x,y,d)}
          head=(x,y,...args)=>{chin=y+17;originalHead(x,y,...args)}
          let bones=[]
          limb=(a,b,...args)=>{
            if(b[1]===80 && Math.abs(b[0]-320)===53){
              bones.push(Math.hypot(a[0]-b[0],a[1]-b[1]))
            }
            original(a,b,...args)
          }
          let count=0
          for(const type of ['skinny','heavy'])for(const level of [5,100]){
            s.type=type;s.back=s.chest=level;s.fat=0
            for(const k of ['bench','pull'])for(let i=0;i<=20;i++){
              const p=i/20
              g.setTransform(2,0,0,2,0,0)
              rect(0,0,640,360,'white')
              bones=[]
              athlete(k,p,0)
              if(illustrated){
                if(k==="pull"){
                  for(let x of [250,320,390])check(pixel(x,pullBarY)==='19,41,59','bar hidden')
                  // At the top, the head clears the bar and the feet lift.
                  if(i===0 || i===20){
                    check((pixel(320,52)!=='255,255,255')===(i===20),'head height')
                    check((pixel(312,300)!=='255,255,255')===(i===0),'foot height')
                  }
                }else{
                  // The near plate descends from the end of the extended arm
                  // to the chest. The two images overlap during the crossfade.
                  const raised=pixel(350,132)!=='255,255,255'
                  const lowered=pixel(365,185)!=='255,255,255'
                  check(raised || lowered,'plate missing')
                  if(i===0)check(raised && !lowered,'plate not raised')
                  if(i===20)check(!raised && lowered,'plate not lowered')
                }
              }else if(k==="pull"){
                check(footY+7<310 && Math.abs(footY-(298-54*p))<.01,"feet must rise with hips")
                check(bones.length===2&&bones.every(n=>Math.abs(n-37)<.01),'forearm length')
                for(let x of [250,320,390])check(pixel(x,80)==='19,41,59','bar hidden')
                for(let x of [267,373])check(pixel(x,80)!=='19,41,59','grip hidden')
                if(i===20)check(chin<76,'chin too low')
              }else{
                let x=Math.round(259+22*p),y=Math.round(128+(66-(type==='heavy'?14:0)*.68)*p)
                check(pixel(x,y)==='19,41,59','hub missing')
                for(let d of [-1,1]){
                  check(pixel(x+d*12,y)==='19,41,59'&&pixel(x,y+d*12)==='19,41,59','plate rim')
                  check(pixel(x+d*60,y)==='255,255,255','sideways shaft')
                }
              }
              if(level===5&&i%10===0){
                ctx.drawImage(c,340,k==='bench'?160:20,600,300,i/10*300,(type==='heavy'?300:0)+(k==='bench'?0:150),300,150)
              }
              count++
            }
          }
          limb=original;head=originalHead;shoe=originalShoe
          document.body.prepend(sheet)
          return count
        }""")
        print(root, count, 'poses passed')
        page.locator('canvas').first.screenshot(path='/tmp/form.png')
    browser.close()
server.shutdown()
