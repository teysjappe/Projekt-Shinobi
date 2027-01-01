from playwright.sync_api import sync_playwright
from pathlib import Path
import sys, shutil

lab = "--lab" in sys.argv
course = "--course" in sys.argv
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=shutil.which("chromium"),
        args=["--enable-unsafe-swiftshader", "--no-sandbox"],
    )
    p = b.new_page(viewport={"width": 320, "height": 320})
    errors = []
    p.on("pageerror", lambda error: errors.append(error))
    p.on(
        "console", lambda msg: errors.append(msg.text) if msg.type == "error" else None
    )
    p.route(
        "https://cdn.jsdelivr.net/npm/three@0.170.0/**",
        lambda r: r.fulfill(
            path="node_modules/three/" + r.request.url.split("0.170.0/")[1],
            headers={"Access-Control-Allow-Origin": "*"},
        ),
    )
    p.route(
        "**/shinobi3d.js*",
        lambda r: r.fulfill(
            content_type="application/javascript",
            body=Path("shinobi3d.js").read_text() + """
window.test=()=>({imported,player,renderer,scene,camera,THREE,frame,keys,moveX,moveZ,phase,labErrors,labTime,labFrames,courseStage,stageTime,stats,locomotion,stages,animateImported});
""",
        ),
    )
    p.add_init_script("window.requestAnimationFrame=()=>0")
    p.route(
        "http://127.0.0.1:8173/**",
        lambda r: (
            r.fulfill(path=r.request.url.split("8173/")[1].split("?")[0])
            if "shinobi3d.js" not in r.request.url
            else r.fallback()
        ),
    )
    p.goto(
        "http://127.0.0.1:8173/shinobi3d.html"
        + ("?lab=course&view=side" if course else "?lab=1" if lab else "")
    )
    p.wait_for_function("window.test?.().imported", polling=100, timeout=12000)
    assert p.evaluate("typeof test().animateImported==='function'")
    print(
        p.evaluate(
            """()=>{let {imported:c,THREE:T,renderer:r,scene:s,camera:a,player:h,keys}=test();
 if(!location.search.includes("course"))for(const o of s.children)if(o!==h&&!o.isLight&&!o.geometry?.isPlaneGeometry&&o.geometry?.type!=="PlaneGeometry")o.visible=false;
 window.draw=r.render.bind(r);r.render=()=>{};r.shadowMap.enabled=false;
 window.step=(n)=>{while(n--)test().frame(window.time+=1000/60)};window.time=1;
 window.snap=(side)=>{a.position.copy(h.position).add(new T.Vector3(1.95*Math.sin(side),.87,1.95*Math.cos(side)).applyQuaternion(h.quaternion));a.lookAt(h.position.x,h.position.y+.88,h.position.z);draw(s,a);return r.domElement.toDataURL()};
 return c.info.bones.filter(n=>!n.endsWith('_r')).join(' ')}"""
        )
    )
    import base64
    from PIL import Image
    import io

    if course:
        times = [
            1.8,
            1,
            0.95,
            0.8,
            0.6,
            1,
            0.29,
            0.15,
            0.13,
            0.8,
            0.66,
            0.55,
            0.72,
            1,
            0.78,
            0.68,
            0.44,
            0.82,
        ]
        out = Image.new("RGB", (900, 720))
        for i, t in enumerate(times):
            result = p.evaluate(
                """([i,t])=>{
              for(let n=0;n<360;n++){
                step(1)
                const s=test()
                if(s.courseStage===i&&s.stageTime>=t){
                  draw(s.scene,s.camera)
                  return [s.renderer.domElement.toDataURL(),s.stages[i][0],s.player.position.toArray(),s.locomotion.action,s.locomotion.climb,s.locomotion.water]
                }
              }
              throw Error('missing stage '+i)
            }""",
                [i, t],
            )
            print(result[1:], flush=True)
            _, name, position, action, climb, water = result
            if name in ["Rul", "Undvigelse", "Dash"]:
                assert (
                    action
                    == {"Rul": "roll", "Undvigelse": "dodge", "Dash": "dash"}[name]
                )
            if name == "Dobbelthop":
                assert position[1] > 1.7
            if name == "Gren":
                assert abs(position[1] - 2.6) < 0.01
            if name in ["Væg", "Stamme", "Vægløb"]:
                assert climb > 0
            if name == "Vand":
                assert water
            if name == "Afsæt":
                assert position[2] > -3 and position[1] > 2
            if name == "Bom":
                assert position[1] > 0.74 and abs(position[2] + 3) < 0.4
            out.paste(
                Image.open(
                    io.BytesIO(base64.b64decode(result[0].split(",")[1]))
                ).resize((180, 180)),
                (i % 5 * 180, i // 5 * 180),
            )
        out.save(sys.argv[1])
        print(p.evaluate("test().stats"))
        assert p.evaluate(
            "test().labErrors===0 && test().stats.samples>0 && Number.isFinite(test().stats.knee)"
        )
        assert not errors, errors
        sys.exit(0)
    if lab:
        out = Image.new("RGB", (1280, 600))
        previous = 0
        for i, t in enumerate([2, 6, 12, 12.25, 16.23, 20.42, 20.99, 24.1]):
            frame = round(t * 60)
            p.evaluate("step(" + str(frame - previous) + ")")
            previous = frame
            for j, angle in enumerate([0, 1.57, 3.8]):
                data = p.evaluate("snap(" + str(angle) + ")")
                im = Image.open(io.BytesIO(base64.b64decode(data.split(",")[1])))
                out.paste(
                    im.crop((32, 0, 288, 320)).resize((160, 200)), (160 * i, 200 * j)
                )
        out.save(sys.argv[1])
        print(p.inner_text("#labStatus"))
        assert p.evaluate("test().labTime>=24 && test().labErrors===0")
        assert not errors, errors
        sys.exit(0)
    out = Image.new("RGB", (960, 400))
    for i, (key, n) in enumerate(
        [("", 80), ("w", 100), ("", 15), ("shift", 90), ("", 8), (" ", 16)]
    ):
        print(
            p.evaluate(
                "([k,n])=>{if(k)test().keys.add(k);step(n);return [test().phase,Math.hypot(test().moveX,test().moveZ)]}",
                [key, n],
            )
        )
        for j in range(2):
            im = Image.open(
                io.BytesIO(
                    base64.b64decode(
                        p.evaluate("snap(" + str(j * 1.57) + ")").split(",")[1]
                    )
                )
            )
            out.paste(im.crop((32, 0, 288, 320)).resize((160, 200)), (160 * i, 200 * j))
    out.save(sys.argv[1] if len(sys.argv) > 1 else "motion.png")
    print(p.evaluate("""()=>{
  const {keys,imported,player}=test()
  let frames=0
  for(const fps of [30,60,120]){
   for(const action of ['idle','walk','sprint','jump','stop']){
    keys.clear()
    if(['walk','sprint','jump'].includes(action)) keys.add('w')
    if(action==='sprint') keys.add('shift')
    if(action==='jump') keys.add(' ')
    let peak=0
    for(let i=0;i<fps*2;i++){
     test().frame(window.time+=1000/fps)
     frames++
     peak=Math.max(peak,player.position.y)
     imported.model.traverse(o=>{
      if(o.isBone && !(Math.abs(o.quaternion.lengthSq()-1)<1e-5)) throw Error(o.name)
     })
     if(!Number.isFinite(imported.model.position.y)) throw Error('root')
    }
    const speed=Math.hypot(test().moveX,test().moveZ)
    const expected=action==='sprint'?7:keys.has('w')?1.55:0
    if(Math.abs(speed-expected)>.001) throw Error(action+' '+speed)
    if(action==='jump' && !(peak>1 && peak<1.05 && player.position.y===0)) throw Error('jump')
   }
  }
  return frames+' frames passed'
 }"""))
    assert not errors, errors
