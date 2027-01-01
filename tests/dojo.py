from pathlib import Path
import shutil, sys
from playwright.sync_api import sync_playwright

base = "http://127.0.0.1:8173/"
out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)


def route(r):
    url = r.request.url.split("?")[0]
    if url.startswith(base):
        name = url[len(base) :]
        if name == "dojo.mjs":
            return r.fulfill(
                content_type="application/javascript",
                body=Path(name).read_text() + """
window.lab=()=>({team,step,draw,reset,frame,lock,auto,t,boxes});
window.go=n=>{while(n-->0)step();draw()};
""",
            )
        if name == "favicon.ico":
            return r.fulfill(status=204)
        return r.fulfill(path=name)
    if "cdn.jsdelivr.net/npm/three@0.170.0/" in url:
        return r.fulfill(
            path="node_modules/three/" + url.split("0.170.0/")[1],
            headers={"Access-Control-Allow-Origin": "*"},
        )
    r.abort()


with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--enable-unsafe-swiftshader"]
    )
    p = b.new_page(viewport=dict(width=1000, height=620), has_touch=True)
    p.route("**/*", route)
    errors = []
    p.on("pageerror", lambda e: (print(e), errors.append(str(e))))
    p.on(
        "console",
        lambda msg: print(msg.text[:240], flush=True) if msg.type == "error" else None,
    )
    p.add_init_script("window.requestAnimationFrame=()=>0")
    p.goto(base + "combat.html")
    p.wait_for_function("!!window.go", polling=100, timeout=30000)

    def snap(name):
        p.screenshot(path=out / (name + ".png"))
        print(name, p.inner_text("#result"), flush=True)

    p.evaluate("go(45)")
    snap("idle")
    p.keyboard.press("j")
    p.evaluate("go(8)")
    snap("jab")
    p.keyboard.press("k")
    p.evaluate("go(17)")
    snap("kick")
    p.click("#boxes")
    p.evaluate("go(1)")
    snap("boxes")
    p.select_option("#style", "group")
    p.click("#auto")
    p.evaluate("go(135)")
    snap("group")
    assert p.evaluate("lab().team.length===3&&lab().team.some(f=>f.hp<100)")
    p.click("#auto")
    p.select_option("#style", "target")
    p.click("#boxes")
    p.evaluate("""()=>{
 const buttons=Array.from({length:16},()=>({pressed:false}));
 Object.defineProperty(navigator,'getGamepads',{value:()=>[null,{connected:true,axes:[0,0],buttons}]});
 window.pad=(...ids)=>buttons.forEach((b,i)=>b.pressed=ids.includes(i));
 }""")
    for ids, check in [
        ([3], "p.attack.move.id==='jab'"),
        ([2], "p.attack.move.id==='kick'"),
        ([7, 3], "p.attack.move.id==='heavy'"),
        ([6], "p.guard"),
        ([0], "p.air"),
        ([1], "p.dodge>0"),
        ([10], "p.sprinting"),
        ([11], "!lab().lock"),
    ]:
        assert p.evaluate(
            "ids=>{lab().reset();pad(...ids);lab().step();const p=lab().team[0];return "
            + check
            + "}",
            ids,
        ), ids
    p.evaluate("pad();lab().reset()")
    for width, height in [(844, 390), (820, 1180), (390, 844)]:
        p.set_viewport_size(dict(width=width, height=height))
        p.evaluate("lab().reset();go(30)")
        p.get_by_role("button", name="Slag", exact=True).tap()
        p.evaluate("go(8)")
        assert p.evaluate("lab().team[0].damage===12")
        snap(str(width))
    p.set_viewport_size(dict(width=960, height=600))
    p.evaluate("lab().reset();go(25)")
    p.keyboard.press("h")
    p.evaluate("go(20)")
    snap("heavy")
    p.evaluate("go(60)")
    snap("landing")
    assert "Jordtræf" in p.inner_text("#result")
    p.evaluate("""()=>{lab().reset();const f=lab().team[1];f.z=-5.09;f.kz=-4;f.yaw=0;go(2)}""")
    assert "Vægtræf" in p.inner_text("#result")
    snap("wall")
    p.evaluate("lab().team[1].down=52;go(20)")
    snap("fallen")
    assert not errors, errors
