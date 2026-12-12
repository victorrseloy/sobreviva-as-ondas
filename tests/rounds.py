"""Simula várias ondas com relógio virtual e semente fixa no navegador."""
import sys
sys.dont_write_bytecode = True
from play import FAKE_PADS, ROOT, OUT
from playwright.sync_api import sync_playwright

# Avança uma partida real com comandos de controle, sem alterar vidas ou pontuação.
CLOCK = """
window.requestAnimationFrame = f => {window.frame=f;return 1};
window.seed=n=>{let s=n;Math.random=()=>{s=s*48271%2147483647;return s/2147483647}};
seed(23);
"""
HELPERS = """
// Só desenha os quadros que vão para as capturas, poupando a GPU no teste longo.
window.draw=Art.draw;
Art.draw=()=>{};
window.step=(n=1)=>{
    if(!window.now) window.now=performance.now();
    for(let i=0;i<n;i++) frame(now+=50);
    return gameState()
};
window.paint=()=>{
    Art.draw=draw;
    window.dispatchEvent(new Event('resize'));
    frame(now+=1);
    Art.draw=()=>{};
};
window.begin=(count=1,s=5)=>{
    seed(s);connect(count);step();
    document.getElementById(count===1?'solo':'duo').click();
    step();
};
window.auto=(number,on=true)=>pads[number].buttons[7].pressed=on;
window.run=(end,limit=2600)=>{
  let state=gameState();
  for(let i=0;i<limit&&state.mode==='playing'&&!end(state);i++) state=step();
  return state;
};
"""


def run(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script(FAKE_PADS + CLOCK)
    page.goto((ROOT / "index.html").as_uri())
    page.evaluate("document.fonts.ready")
    ev = page.evaluate
    ev(HELPERS)

    def capture(name):
        ev("paint()")
        page.screenshot(path=OUT / (name + ".png"))

    try:
        # J1 parado, J2 afasta-se e se defende.
        down = ev("""begin(2);auto(1);pads[1].axes[0]=1;step(29);pads[1].axes[0]=0;
            run(s=>s.players[0].hp===0 || s.players[1].hp===0)""")
        assert down["mode"] == "playing" and down["players"][0]["hp"] == 0
        ev("pads[1].axes[0]=-1;run(s=>s.players[1].x<-.76);pads[1].axes[0]=0")
        progress = ev("run(s=>s.players[0].revive>.55,70)")
        assert progress["players"][0]["revive"] > 0
        capture("resgate")
        revived = ev("run(s=>s.players[0].hp>0,115)")
        assert revived["players"][0]["hp"] == 60
        over = ev("auto(1,false);run(s=>false)")
        assert over["mode"] == "over" and all(p["hp"] == 0 for p in over["players"])
        assert over["score"] > 0 and over["score"] == int(ev("localStorage.getItem('ondas-recorde')"))
        capture("fim")
        restart = ev("pads[0].buttons[0].pressed=true;step();pads[0].buttons[0].pressed=false;step()")
        assert restart["count"] == 2 and restart["mode"] == "playing"
        assert restart["score"] == 0 and restart["wave"] == 1
        assert all(p["hp"] == 100 for p in restart["players"])
        assert restart["best"] == over["score"]
        ev("pads[0].buttons[9].pressed=true;step();document.getElementById('home').click()")
        boss = ev("""begin(2);auto(0);auto(1);
            run(s=>s.wave===5&&s.bubbles>5,1800)""")
        assert boss["wave"] == 5 and any(e["type"]=="king" for e in boss["targets"])
        ev('step(15)')
        capture("chefe")
        ev("pads[0].buttons[9].pressed=true;step();document.getElementById('home').click()")
        item = ev('begin(1);auto(0);run(s=>s.items.length>0 || s.players[0].power)')
        assert item["wave"] == 1
        boosted = ev('''run(s=>{
          const p=s.players[0],item=s.items[0];
          if (p.power||!item) return true;
          const d=Math.hypot(item.x-p.x,item.z-p.z);
          pads[0].axes=[(item.x-p.x)/d,(item.z-p.z)/d,0,0];
          return false;
        },75)''')
        assert boosted["players"][0]["power"] == "triple"
        ev('pads[0].axes=[0,0,0,0];step(8)')
        capture("bonus")
        print('Resgate, fim em dupla, recorde, reinício, chefe e bônus OK')
    finally:
        if errors:
            raise AssertionError(errors)
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        run(browser)
        browser.close()
