"""Run with Python Playwright and Chromium, from the project root."""
import shutil
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

server = ThreadingHTTPServer(('127.0.0.1', 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page(viewport={'width':375,'height':812},is_mobile=True,has_touch=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    def enter():
        # The title screen covers the game on every load. With a save it offers
        # つづきから; without one, はじめから opens the game with no reset.
        page.wait_for_timeout(300)
        assert page.locator('#title').is_visible()
        resume = page.locator('#title-resume')
        (resume if resume.is_visible() else page.locator('#title-start')).click()
        assert not page.locator('#title').is_visible()
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.wait_for_timeout(300)
    assert not errors, errors
    assert not page.locator('#title-resume').is_visible()
    enter()
    assert page.locator('.ability').count()==4
    page.evaluate("s.pending.chest=4; s.fatigue.chest=68; render()")
    chest=page.locator('.ability').first.inner_text()
    assert 'Lv.5 / 100' in chest and '睡眠後 Lv.9' in chest and '疲労 68%' in chest
    page.screenshot(path='/tmp/mobile.png',full_page=True)
    page.reload()
    enter()
    for width in [320,390,1024]:
        page.set_viewport_size({'width':width,'height':850})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.screenshot(path='/tmp/desktop.png')
    page.set_viewport_size({'width':390,'height':844})
    page.get_by_text('ベンチプレス',exact=False).first.tap()
    page.wait_for_timeout(500)
    assert page.evaluate('task.k')=='bench'
    page.get_by_text('中止',exact=False).tap()
    page.get_by_text('飛行',exact=True).tap()
    page.get_by_text('滑空部門',exact=False).tap()
    page.get_by_text('連続滑空').tap()
    assert page.evaluate('auto')
    page.wait_for_function('flight===null',timeout=20000)
    assert page.evaluate('s.glide>45')
    page.reload()
    page.wait_for_timeout(300)
    assert page.locator('#title-resume').is_visible()
    enter()
    assert page.evaluate('s.glide>45')
    assert not errors, errors
    page.evaluate("""() => {
      const sheet=document.createElement('canvas')
      sheet.width=960;sheet.height=900
      const ctx=sheet.getContext('2d')
      for (let [i,k] of ['idle','bench','pull','squat','run','meal','sleep','work','protein','event','upgrade','upgrade','upgrade','glide','lift'].entries()){
        s=fresh();migrate();s.type=i%2?'heavy':'skinny';s.wing=Math.max(1,Math.min(4,i-9))
        s.chest=s.back=s.legs=i===0?100:32
        task=flight=null;tab=0
        if(cfg[k]){start(k);task.t=task.a[3]*(k==='upgrade'?.9:k==='meal'?.12:k==='bench'||k==='squat'?1/(2*task.n):.5)}
        if(i>12)fly(i-13)
        draw()
        ctx.drawImage(c,i%3*320,Math.floor(i/3)*180,320,180)
      }
      for(let i=0;i<9;i++){
        s=fresh();migrate();s.type='skinny';task=flight=null
        start(i<3?'run':'event')
        task.t=(i>=6?8:0)+i%3*.15
        draw()
        ctx.drawImage(c,i%3*320,Math.floor(i/3)*180,320,180)
      }
      task=flight=null;document.body.prepend(sheet)
    }""")
    page.set_viewport_size({'width':1024,'height':950})
    page.locator('canvas').first.screenshot(path='/tmp/sheet.png')
    assert not errors, errors
    browser.close()
server.shutdown()
