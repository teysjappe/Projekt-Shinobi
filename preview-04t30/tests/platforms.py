"""Run from repository root. Chromium emulation, no physical devices required."""

import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

output = Path(sys.argv[1])
output.mkdir(parents=True, exist_ok=True)
base = "http://127.0.0.1:8173/"
errors = []


def local(route):
    url = route.request.url.split("?")[0]
    if url.startswith(base):
        name = url[len(base) :]
        if name == "shinobi3d.js":
            source = Path(name).read_text() + """
window.resetYaw=()=>{yaw=0};window.probe=()=>({imported,player,frame,renderer,moveX,moveZ,yaw,aura,shoulder,locomotion,camera});
"""
            return route.fulfill(content_type="application/javascript", body=source)
        if name == "favicon.ico":
            return route.fulfill(status=204)
        return route.fulfill(path=name)
    if "cdn.jsdelivr.net/npm/three@0.170.0/" in url:
        return route.fulfill(
            path="node_modules/three/" + url.split("0.170.0/")[1],
            headers={"Access-Control-Allow-Origin": "*"},
        )
    route.abort()


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--enable-unsafe-swiftshader"]
    )
    for label, w, h, touch in [
        ("phone", 844, 390, True),
        ("tablet", 820, 1180, True),
        ("desktop", 1280, 720, False),
    ]:
        page = browser.new_page(
            viewport=dict(width=w, height=h), has_touch=touch, is_mobile=touch
        )
        page.route("**/*", local)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script("""window.requestAnimationFrame=()=>0;
        window.pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
        navigator.getGamepads=()=>[null,pad];""")
        page.goto(base + "shinobi3d.html")
        page.wait_for_function("window.probe?.().imported", polling=100)
        page.evaluate("""()=>{
          const {renderer:r}=probe();r.shadowMap.enabled=false;
          const draw=r.render.bind(r);r.render=()=>{};
          let time=1;
          window.step=(n,fps=60)=>{for(let i=0;i<n;i++)probe().frame(time+=1000/fps);
            return Math.hypot(probe().moveX,probe().moveZ)};
          window.draw=()=>{r.render=draw;step(1);r.render=()=>{}};
          step(50);window.draw()
        }""")
        page.screenshot(path=output / (label + ".png"))
        if touch:
            assert page.locator("header").bounding_box()["height"] < 65
            page.tap("summary")
            assert page.locator("#assetStatus").is_visible()
            page.tap("summary")
            stick = page.locator("#joystick").bounding_box()
            session = page.context.new_cdp_session(page)

            def send(kind, points):
                session.send(
                    "Input.dispatchTouchEvent", dict(type=kind, touchPoints=points)
                )

            send("touchStart", [dict(x=stick["x"] + 68, y=stick["y"] + 68)])
            send("touchMove", [dict(x=stick["x"] + 68, y=stick["y"] + 10)])
            assert abs(page.evaluate("step(100)") - 1.55) < 0.001
            send("touchEnd", [])
            assert page.evaluate("step(100)") < 0.001
        print(
            label,
            page.evaluate("""()=>{
          function check(ok,msg){if(!ok)throw Error(msg)}
          // Approach the wall squarely, then use a clear lane for speed tests.
          probe().player.position.set(5,0,-2)
          pad.axes=[0,-1,0,0];pad.buttons[10].pressed=true
          step(60)
          check(probe().player.position.z>=-3.46&&probe().locomotion.speed===0,'wall stop')
          pad.buttons[10].pressed=false
          for(const fps of [30,60,120]){
            probe().player.position.set(0,0,0)
            pad.axes=[.06,.08,0,0];check(step(fps*2,fps)<.001,'drift')
            pad.axes=[.6,-.8,0,0];check(Math.abs(step(fps*2,fps)-1.55)<.001,'walk')
            resetYaw();probe().player.position.set(0,0,6)
            pad.axes=[0,-1,0,0]
            pad.buttons[10].pressed=true
            check(Math.abs(step(fps*2,fps)-7)<.001,"sprint "+fps+" "+JSON.stringify(probe().player.position))
            pad.buttons[10].pressed=false
            pad.axes=[0,0,.5,0];const yaw=probe().yaw
            pad.buttons[0].pressed=pad.buttons[4].pressed=true
            step(Math.round(fps*.4),fps)
            check(probe().player.position.y>1&&probe().aura.visible&&probe().yaw<yaw,'jump / aura / look')
            pad.buttons[0].pressed=pad.buttons[4].pressed=false
            pad.axes=[0,0,0,0];step(fps,fps)
            check(probe().player.position.y===0&&!probe().aura.visible,'landing')
          }
          probe().player.position.set(0,0,0)
          pad.buttons[5].pressed=true;step(35)
          check(probe().shoulder<-.3,'shoulder swap')
          pad.buttons[5].pressed=false;pad.buttons[2].pressed=true;step(4)
          check(probe().locomotion.action==='dash'&&probe().camera.fov>55,'dash and FOV')
          pad.buttons[2].pressed=false;step(90)
          navigator.getGamepads=()=>{throw new Error('denied')}
          dispatchEvent(new KeyboardEvent('keydown',{key:'w'}))
          check(Math.abs(step(120)-1.55)<.001,'keyboard fallback')
          return 'input OK'
        }"""),
            flush=True,
        )
        page.close()
    assert not errors, errors
    page = browser.new_page(viewport=dict(width=1280, height=800))
    page.route("**/*", local)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console", lambda msg: errors.append(msg.text) if msg.type == "error" else None
    )
    for route, button, status in [
        ("character", "save", "result"),
        ("index", "auto", "stats"),
        ("duel", "start", "status"),
        ("raid", "start", "status"),
    ]:
        page.goto(base + route + ".html")
        if route == "character":
            page.get_by_placeholder("Shinobi-navn").fill("Testspiller")
        page.locator("#" + button).click()
        if route == "raid":
            page.click("#attack")
            page.click("#dodge")
        page.wait_for_timeout(900)
        message = page.inner_text("#" + status)
        print(route, message[:90], flush=True)
        assert message
        if route == "character":
            assert "gemt" in message
            page.reload()
            assert (
                page.get_by_placeholder("Shinobi-navn").input_value() == "Testspiller"
            )
        if route == "index":
            assert "Spilfejl" not in page.inner_text("#msg")
        page.screenshot(path=output / (route + ".png"))
    assert not errors, errors
