"""Run from the project root with Python Playwright and Chromium."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/test/"
errors = []
# With motion reduced, a new frame should appear only after an interaction.
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"),
                                 args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 390, "height": 844},
                            has_touch=True, is_mobile=True, reduced_motion="reduce")
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    assert not page.evaluate("performance.getEntriesByType('resource').some(r=>r.name.includes('three.module'))")
    assert not page.is_visible("#phoenix-open")
    page.tap("#title-start")
    page.wait_for_function("ready('idle-heavy','idle')")
    def standing(kind):
        return page.evaluate("""kind=>{s.type=kind;g.clearRect(0,0,640,360);
            athlete("idle",0,0);return c.toDataURL()}""",kind)
    assert standing("heavy") != standing("skinny")
    page.evaluate("s.phoenix=true; localStorage.setItem(key,JSON.stringify(s))")
    page.reload()
    save = page.evaluate("JSON.stringify(localStorage)")
    page.tap("#phoenix-open")
    page.wait_for_selector("#phoenix-stage img", state="hidden")
    stage = page.locator("#phoenix-stage canvas")

    def snapshot():
        page.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
        return stage.evaluate("""c=>{
          const {width:w,height:h}=c, data=c.getContext('2d').getImageData(0,0,w,h).data;
          let pixels=0, hash=0, edge=0;
          for(let i=0; i<w*h; i++){
            if(data[4*i+3]<128) continue;
            pixels++;
            if(i%w===0 || i%w===w-1 || i<w || i>=w*(h-1)) edge++;
            hash=(hash*31 + data[4*i] + i)|0;
          }
          return [pixels, hash, edge];
        }""")

    hashes = set()
    for kind in ("idle", "victory", "fly"):
        page.tap(f'[data-pose="{kind}"]')
        pixels, signature, edge = snapshot()
        assert pixels > 4000 and not edge, (kind, pixels, edge)
        hashes.add(signature)
    assert len(hashes) == 3
    page.mouse.move(95, 370)
    page.mouse.down()
    page.mouse.move(210, 425, steps=4)
    page.mouse.up()
    assert snapshot()[1] not in hashes
    page.tap('[data-pose="idle"]')
    normal = snapshot()[0]
    page.tap("#phoenix-zoom")
    assert snapshot()[0] > normal
    page.set_viewport_size({"width": 844, "height": 390})
    page.tap('[data-pose="victory"]')
    assert snapshot()[2] == 0
    page.emulate_media(reduced_motion="no-preference")
    assert snapshot()[1] != snapshot()[1]
    page.tap("#phoenix-close")
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("JSON.stringify(localStorage)") == save
    page.tap("#title-resume")
    for kind in ("evolve", "victory"):
        page.evaluate("kind=>showEvolution(kind)", kind)
        page.wait_for_selector("#evolution.show-model canvas")
        page.tap("#evolution-close")
    assert page.evaluate("""() => {
        s.phoenix=true;
        return ['idle','bench','pull','squat','event','run','sleep','work','meal','protein','birdfood']
          .every(k=>phoenixView.gym(k, 0.5, 1)) && phoenixView.fly({t:1,stroke:1}, 1);
    }""")
    page.close()

    # WebGL unavailable, including when loading an already evolved save.
    page = browser.new_page(viewport={"width": 320, "height": 568})
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
        return kind.startsWith('webgl') ? null : original.call(this,kind,...args);
      };
    """)
    page.goto(url)
    page.evaluate("s.phoenix=true; localStorage.setItem('human-bird-test', JSON.stringify(s))")
    page.reload()
    page.click("#phoenix-open")
    page.wait_for_selector("#phoenix-viewer.unavailable img")
    assert page.locator("#phoenix-stage img").evaluate("el=>el.naturalWidth>0")
    page.click("#phoenix-close")
    page.click("#title-resume")
    page.wait_for_function("s.phoenix && ready('phoenix-stand')")
    page.evaluate("showEvolution()")
    page.wait_for_selector("#evolution img")
    assert not errors, errors
    print("3D poses, drag, zoom, save isolation, celebrations and 2D fallback passed")
    browser.close()
server.shutdown()
