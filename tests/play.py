"""Teste de ponta a ponta. Execute com python3 tests/play.py."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "screenshots"
OUT.mkdir(exist_ok=True, parents=True)
FAKE_PADS = """
window.pads = [];
window.rumbles = [];
window.connect = n => {
    window.pads = Array.from({length:n}, (_,index) => ({
        index, id:'DualSense simulado', connected:true, mapping:'standard',
        axes:[0,0,0,0],
        vibrationActuator:{
            playEffect:async(type,params)=>rumbles.push({index,type,params})
        },
        buttons:Array.from({length:18},()=>({pressed:false,value:0}))
    }));
};
Object.defineProperty(navigator,'getGamepads',{value:()=>window.pads});
"""


def run(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script(FAKE_PADS)
    page.set_default_timeout(30000)

    def state():
        return page.evaluate("window.gameState()")

    def wait(expr):
        page.wait_for_function("() => {let s=window.gameState();return " + expr + "}")

    def capture(name):
        page.screenshot(path=OUT / (name + ".png"))

    def button(i):
        page.evaluate(f"pads[0].buttons[{i}].pressed=true")
        page.wait_for_function("() => new Promise(resolve=>requestAnimationFrame(()=>resolve(true)))")
        page.evaluate(f"pads[0].buttons[{i}].pressed=false")
        page.wait_for_function("() => new Promise(resolve=>requestAnimationFrame(()=>resolve(true)))")

    try:
        page.goto((ROOT / "index.html").as_uri())
        page.evaluate('document.fonts.ready')
        wait("s.mode==='menu'")
        capture("menu")
        page.locator("#how").click()
        wait("s.mode==='help'")
        assert page.locator("#guide").is_visible()
        assert page.locator("#guide .dialog").bounding_box()["y"] > 69
        page.keyboard.press('Escape')
        wait("s.mode==='menu'")
        page.evaluate("connect(1)")
        wait("s.pads===1")
        button(0)
        wait("s.mode==='playing' && s.players.length===1")
        page.evaluate("pads[0].axes=[.11,0,0,-.08]")
        wait("s.elapsed>.17")
        assert state()['players'][0]['x'] == 0 and state()['fired'] == 0
        page.evaluate("pads[0].axes=[1,0,0,-1]")
        wait("s.players[0].x>1 && s.players[0].dz<-.9 && s.fired>=2")
        page.evaluate("pads[0].axes=[0,0,0,0];pads[0].buttons[7].value=1")
        n = state()['fired']
        wait(f"s.fired>{n} && s.elapsed>2 && s.score>0")
        capture("solo")
        assert state()['score'] > 0
        button(4)
        wait("s.players[0].charge<1")
        assert page.evaluate("rumbles.some(r=>r.type==='dual-rumble'&&r.index===0)")
        button(9)
        wait("s.mode==='paused'")
        t = state()['elapsed']
        page.wait_for_timeout(200)
        assert state()['elapsed'] == t
        page.locator("#home").click()
        page.evaluate("connect(2)")
        wait("s.mode==='menu' && s.pads===2")
        button(13)
        page.wait_for_timeout(500)
        capture("menu-dupla")
        button(0)
        wait("s.mode==='playing' && s.players.length===2")
        page.evaluate("pads[0].axes=[-1,0,-1,0];pads[1].axes=[1,0,1,0]")
        wait("s.players[0].x<-4 && s.players[1].x>4 && s.players[0].dx<0 && s.players[1].dx>0 && s.players.every(p=>p.shots>=3)")
        page.evaluate("pads.forEach(p=>{p.axes=[0,0,0,0];p.buttons[7].pressed=true})")
        wait("s.elapsed>2.2")
        capture("dupla")
        page.evaluate("connect(1)")
        wait("s.mode==='paused' && s.pads===1")
        assert page.locator('#reason').text_content() == 'Controle desconectado'
        capture("pausa")
        page.evaluate("connect(2)")
        wait("s.pads===2")
        button(9)
        wait("s.mode==='playing'")
        button(9)
        wait("s.mode==='paused'")
        page.locator("#home").click()
        page.evaluate("connect(0)")
        wait("s.pads===0")
        page.locator("#solo").click()
        page.keyboard.down('w')
        page.mouse.move(900, 380)
        page.mouse.down()
        wait("s.players[0].z<-1 && s.fired>=2 && s.players[0].dx>.5")
        page.mouse.up()
        page.keyboard.up('w')
        page.keyboard.press('Escape')
        page.locator('#home').click()
        page.evaluate('connect(1)')
        wait("s.mode==='menu' && s.pads===1")
        page.locator('#duo').click()
        page.keyboard.down('d')
        page.evaluate('pads[0].axes=[1,0,1,0]')
        wait("s.players[0].x>0 && s.players[1].x>3 && s.players[1].shots>0")
        page.keyboard.up('d')
        page.evaluate('connect(0)')
        wait("s.mode==='paused' && !s.pads")
        page.keyboard.press('Escape')
        page.keyboard.down('ArrowLeft')
        page.keyboard.down('ShiftRight')
        wait("s.players[1].x<3 && s.players[1].shots>3")
        print('Solo, dupla, mira, esquiva, vibração simulada, pausa, reconexão e teclado OK')
    finally:
        if errors:
            raise AssertionError(errors)
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        run(browser)
        browser.close()
