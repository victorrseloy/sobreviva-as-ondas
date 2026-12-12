'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const clamp = (v,min,max)=>Math.max(min,Math.min(max,v));
  const dist = (a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const players = [], enemies = [], shots = [];
  let mode='menu', count=1, score=0, wave=0, best=0, elapsed=0, fired=0;
  let left=0,total=0,killed=0,spawnTime=0,nextWave=0,waveAge=0;
  let chain=0,combo=1,comboTime=0;
  const foam=[0xffffff,0x88faff,0x2ad8ff];
  const sparks=[0xfff8b4,0xffffff,0xff9830];
  const sand=[0xffd68a,0xffedb5];
  try { best=Number(localStorage.getItem('ondas-recorde'))||0; }catch{}
  const keys=new Set(), mouse={x:0,y:0,held:false};
  let pads=[], held=new Set(), buttons=[], selected=0;
  let previousBest=best;
  function assignment(){
    if(count===1) return pads.length?'J1 · Controle 1 ou teclado e mouse':'J1 · Teclado e mouse';
    if(pads.length===2) return 'J1 · Controle 1     /     J2 · Controle 2';
    if(pads.length===1) return 'J1 · Teclado e mouse     /     J2 · Controle 1';
    return 'J1 · Teclado e mouse     /     J2 · Setas e Shift direito';
  }
  function select(index){
    const next=(index+buttons.length)%buttons.length;
    if(next!==selected) Sound.play('tick');
    selected=next;
    buttons.forEach((b,i)=>b.classList.toggle('selected',i===selected));
  }
  function screen(value){
    mode=value;
    document.body.dataset.mode=mode;
    $('menu').hidden=mode!=='menu';
    $('guide').hidden=mode!=='help';
    $('hud').hidden=mode==='menu'||mode==='help';
    $('panel').hidden=!['paused','over'].includes(mode);
    $('best').textContent=best.toLocaleString('pt-BR');
    if(!$('panel').hidden){
      $('heading').textContent=mode==='over'?'Fim de jogo':'Pausa';
      $('reason').hidden=true;
      $('assignment').textContent=assignment();
      $('endwave').textContent=wave;
      $('endscore').textContent=score.toLocaleString('pt-BR');
      const two=n=>String(Math.floor(n)).padStart(2,'0');
      $('endtime').textContent=two(elapsed/60)+':'+two(elapsed%60);
      $('endbest').textContent=score>previousBest?'Novo recorde!':'Recorde · '+best.toLocaleString('pt-BR');
      $('again').textContent=mode==='over'?'Jogar de novo':'Continuar';
    }
    buttons=mode==='menu'?[$('solo'),$('duo'),$('how')]:mode==='help'?[$('close')]:[$('again'),$('home')];
    select(0);
    mouse.held=mouse.tap=mouse.aim=false;
    for(const p of players) p.wantDash=false;
  }
  function clear(list){
    for(const obj of list) obj.view.removeFromParent();
    list.length=0;
  }
  function reset(){
    clear(players); clear(enemies); clear(shots);
    Hud.reset(); Art.reset();
    combo=1; chain=comboTime=0;
  }
  function start(n){
    reset();
    Sound.unlock();
    previousBest=best;
    count=n;
    score=0; wave=0; elapsed=0; fired=0;
    for(let i=0;i<n;i++){
      players.push({id:i,x:n===1?0:i===0?-2:2,z:0,dx:0,dz:1,hp:100,inv:0,fire:0,revive:0,charge:1,dash:0,dashX:0,dashZ:0,walk:0,recoil:0,speed:0,dust:0,shots:0,view:Art.model('player',i)});
    }
    beginWave();
    screen('playing');
  }
  function beginWave(){
    wave++;
    left=total=Math.round((10+wave*3)*(count===1?1:1.55));
    killed=waveAge=nextWave=0;
    spawnTime=.34;
    Sound.play('wave');
    Hud.notice('Onda '+wave,1.35);
  }
  function pause(){
    if(mode==='playing'){screen('paused');Sound.play('pause');}
    else if(mode==='paused'){screen('playing');Sound.play('resume');}
  }
  function home(){reset();screen('menu');}
  $('solo').onclick=()=>start(1);
  $('duo').onclick=()=>start(2);
  $('home').onclick=home;
  $('pause').onclick=pause;
  $('how').onclick=()=>screen('help');
  $('close').onclick=home;
  $('expand').onclick=async()=>{
    try{
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{}
  };
  if(!document.fullscreenEnabled) $('expand').hidden=true;
  $('again').onclick=()=>mode==='paused'?pause():start(count);
  for(const button of document.querySelectorAll('button')){
    button.onpointermove=()=>{if(buttons.includes(button)) select(buttons.indexOf(button));};
  }
  function action(code){
    if(code==='KeyM') $('sound').click();
    if(mode!=='playing'){
      if(['ArrowDown','KeyS'].includes(code)) select(selected+1);
      if(['ArrowUp','KeyW'].includes(code)) select(selected-1);
      if(code==='Escape' && mode==='help') home();
      if(code==='Enter'||code==='Space') buttons[selected].click();
      if((code==='Escape'||code==='KeyP') && mode==='paused') pause();
    }else if(code==='Escape'||code==='KeyP') pause();
    else if(code==='ShiftLeft') players[0].wantDash=true;
    else if(code==='Slash'&&players[1]) players[1].wantDash=true;
  }
  window.addEventListener('keydown',e=>{
    if(e.code==='Space'||e.code.startsWith('Arrow')||e.code==='Enter') e.preventDefault();
    keys.add(e.code);
    if(!e.repeat) action(e.code);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{
    keys.clear(); mouse.held=false;
    if(mode==='playing') pause();
  });
  window.addEventListener('pointermove',e=>{
    mouse.x=e.clientX;mouse.y=e.clientY;
    if(mode==='playing') mouse.aim=true;
  });
  $('game').onpointerdown=e=>{
    if(mode!=='playing') return;
    if(e.button===0){
      mouse.x=e.clientX;mouse.y=e.clientY;
      mouse.held=mouse.aim=mouse.tap=true;
    }else if(e.button===2) players[0].wantDash=true;
  };
  $('game').oncontextmenu=e=>e.preventDefault();
  window.addEventListener('pointerup',e=>{if(e.button===0) mouse.held=false;});
  function controller(i){
    if(count===2&&pads.length===1) return i===1?pads[0]:null;
    return pads[i];
  }
  function pressed(p,i){return p?.buttons[i]?.pressed||p?.buttons[i]?.value>.45;}
  function poll(){
    let connected=[];
    try{
      connected=Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&p.connected!==false).slice(0,2);
    }catch{}
    const lost=pads.some(p=>!connected.some(c=>c.index===p.index));
    const joined=connected.length>pads.length;
    pads=connected;
    if(lost&&mode==='playing') pause();
    if(mode==='paused'&&(lost||joined)){
      $('reason').textContent=lost?'Controle desconectado':'Controle conectado';
      $('reason').hidden=false;
      $('assignment').textContent=assignment();
    }
    if(joined&&mode==='playing') Hud.notice('Controle conectado');
    const label=pads.length?pads.length===1?'1 controle conectado':'2 controles conectados':'Sem controles';
    if($('devices').textContent!==label){
      $('devices').textContent=label;
      document.body.dataset.pads=pads.length;
    }
    for(const player of players){
      const pad=controller(player.id);
      const dash=pressed(pad,0)||pressed(pad,4);
      if(mode==='playing'&&dash&&!player.dashButton) player.wantDash=true;
      player.dashButton=dash;
    }
    const down = new Set();
    for(const p of pads){
      if(pressed(p,12)||p.axes[1]<-.6) down.add('ArrowUp');
      if(pressed(p,13)||p.axes[1]>.6) down.add('ArrowDown');
      if(pressed(p,0)) down.add('Enter');
      if(pressed(p,9)) down.add('Start');
      if(pressed(p,1)) down.add('Escape');
    }
    for(const code of down){
      if(held.has(code)) continue;
      if(code==='Start'){
        if(mode==='menu'||mode==='over') action('Enter');
        else pause();
      }else if(mode!=='playing') action(code);
    }
    if(held.has('Enter')||down.has('Enter')){
      for(const player of players) if(pressed(controller(player.id),0)) player.dashButton=true;
    }
    held=down;
  }
  function nearest(a,list){
    let target=null, min=Infinity;
    for(const b of list){
      if(b.hp<=0) continue;
      const r=dist(a,b);
      if(r<min){min=r;target=b;}
    }
    return target;
  }
  function input(p,dt){
    const first=p.id===0;
    const pad=controller(p.id);
    let x=0,z=0,ax=0,az=0,fire=false,auto=false;
    if(pad){
      x=pad.axes[0]||0; z=pad.axes[1]||0;
      const len=Math.hypot(x,z);
      if(len<.18) x=z=0;
      else {const k=Math.min(1,(len-.18)/.78)/len;x*=k;z*=k;}
      ax=pad.axes[2]||0; az=pad.axes[3]||0;
      if(Math.hypot(ax,az)>.3){
        fire=true;
        if(first) mouse.aim=false;
      }else {ax=az=0;auto=pressed(pad,7);}
    }
    if(first){
      const kx=+keys.has('KeyD')-keys.has('KeyA'), kz=+keys.has('KeyS')-keys.has('KeyW');
      if(kx||kz){x=kx;z=kz;}
      if(keys.has('Space')) auto=true;
      if(mouse.held||mouse.tap||(mouse.aim&&!auto&&!fire)){
        const hit=Art.aim(mouse.x,mouse.y);
        ax=hit.x-p.x;az=hit.z-p.z;
        fire=mouse.held||mouse.tap;
      }
    }else if(!pad){
      x=+keys.has('ArrowRight')-keys.has('ArrowLeft');
      z=+keys.has('ArrowDown')-keys.has('ArrowUp');
      auto=keys.has('ShiftRight');
    }
    const assisted=auto&&!fire;
    if(assisted){
      const e=nearest(p,enemies);
      if(e){ax=e.x-p.x;az=e.z-p.z;}
      fire=true;
    }
    const l=Math.hypot(x,z), a=Math.hypot(ax,az);
    if(a>.01){p.dx=ax/a;p.dz=az/a;}
    else if(l){p.dx=x/l;p.dz=z/l;}
    p.inv=Math.max(0,p.inv-dt);
    p.fire-=dt;
    p.recoil=Math.max(0,p.recoil-9*dt);
    p.charge=Math.min(1,p.charge+dt/1.45);
    if(p.wantDash&&p.charge>=1){
      p.dashX=l?x/l:p.dx;p.dashZ=l?z/l:p.dz;
      p.dash=.166;p.charge=0;p.inv=Math.max(.31,p.inv);
      Sound.vibrate(pad,60,.13,.43);
      Sound.play('dash');
      Art.burst(p,foam,14,1.1,.19);
    }
    p.wantDash=false;
    let vx=x*6.9/Math.max(1,l),vz=z*6.9/Math.max(1,l);
    if(p.dash>0){
      vx=p.dashX*25;vz=p.dashZ*25;
      p.dash=Math.max(0,p.dash-dt);
    }
    p.speed=Math.min(7,Math.hypot(vx,vz));
    p.walk+=dt*p.speed*2.35;
    p.x=clamp(p.x+dt*vx,-15.31,15.31);
    p.z=clamp(p.z+dt*vz,-9.27,9.27);
    p.dust-=dt;
    if(p.speed>.15&&p.dust<=0){
      Art.burst(p,p.dash?foam:sand,p.dash?5:1,p.dash?.91:.59,.08);
      p.dust=p.dash?.02:.11;
    }
    if(fire&&p.fire<=0){
      p.fire=assisted?.185:.125;
      p.recoil=1;
      if(first) mouse.tap=false;
      let dx=p.dx,dz=p.dz;
      // Pequena tolerância angular para o analógico direito.
      if(pad&&!assisted&&!(first&&mouse.held)){
        let dot=.995;
        for(const e of enemies){
          const r=dist(e,p)||1;
          const cos=((e.x-p.x)*p.dx+(e.z-p.z)*p.dz)/r;
          if(cos>dot){dot=cos;dx=(e.x-p.x)/r;dz=(e.z-p.z)/r;}
        }
      }
      const s={x:p.x+dx*.84,z:p.z+dz*.84,dx,dz,view:Art.model('bullet',p.id)};
      shots.push(s); fired++;p.shots++;
      Sound.play('shot',p.id);
      Art.burst({x:p.x+dx*1.53,z:p.z+dz*1.53},first?sparks:foam,3,.54,.67);
    }
  }

  function spawn(){
    let x,z;
    for(let i=0;i<8;i++){
      const angle=Math.random()*Math.PI*2;
      const k=Math.min(16.55/Math.abs(Math.cos(angle)),10.35/Math.abs(Math.sin(angle)));
      x=k*Math.cos(angle);z=k*Math.sin(angle);
      if(players.every(p=>!p.hp||dist({x,z},p)>6)&&enemies.every(e=>dist({x,z},e)>2)) break;
    }
    const e={x,z,dx:0,dz:1,age:0,seed:Math.random()*6,
      hp:2+Math.floor(wave/4),hit:0,kx:0,kz:0,size:1,
      speed:2.08+Math.min(wave*.24,3)+Math.random()*.85,view:Art.model('crab')};
    enemies.push(e);
    Art.burst(e,foam,11,1,.1);
    left--;
  }
  function discard(list,i){
    list[i].view.removeFromParent();
    list.splice(i,1);
  }
  function damage(p,source){
    if(p.inv>0||p.hp<=0) return;
    p.hp=Math.max(0,p.hp-20);
    p.inv=p.hp?1.06:0;
    combo=1;chain=0;
    Sound.vibrate(controller(p.id),220,.82,.59);
    Sound.play(p.hp?'damage':'down');
    Hud.flash();
    Art.burst(p,[0xff3652,0xffffff,0xff9f28],20,1.1);
    source.kx=-source.dx*9;
    source.kz=-source.dz*9;
  }
  function defeat(e,i){
    killed++;
    chain++;comboTime=2.15;
    combo=Math.min(4,1+Math.floor(chain/4));
    Sound.play('pop',combo);
    score+=100*combo;
    Hud.popup(e,'+'+100*combo);
    Art.burst(e,[0xff4626,0xffae15,0xffffff,0x98f6ff],17);
    discard(enemies,i);
  }
  function updateShots(dt){
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i];
      s.x+=dt*s.dx*25;s.z+=dt*s.dz*25;
      const j=enemies.findIndex(e=>dist(s,e)<.18+.605*e.size);
      if(j>=0){
        const e=enemies[j];
        e.hit=.12;
        e.kx=s.dx*2.81;e.kz=s.dz*2.81;
        if(--e.hp<=0) defeat(e,j);
        else {Art.burst(e,sparks,6,.86);Sound.play('hit');}
        discard(shots,i);
      }else if(Math.abs(s.x)>19||Math.abs(s.z)>13) discard(shots,i);
    }
  }
  function updateEnemies(dt){
    for(let i=0;i<enemies.length;i++){
      const e=enemies[i],p=nearest(e,players);
      if(!p) break;
      e.age+=dt;e.hit=Math.max(0,e.hit-dt);
      const r=Math.max(.001,dist(p,e));
      e.dx=(p.x-e.x)/r;e.dz=(p.z-e.z)/r;
      const speed=e.age>.26?e.speed:0;
      e.x+=(e.dx*speed+e.kx)*dt;e.z+=(e.dz*speed+e.kz)*dt;
      e.kx*=Math.exp(-dt*8);e.kz*=Math.exp(-dt*8);
      // Separa as carapaças para preservar a leitura de grupos.
      for(let j=0;j<i;j++){
        const b=enemies[j], d=dist(e,b);
        const limit=.638*(e.size+b.size);
        if(d>0&&d<limit){
          const k=Math.min(.5,dt*11)*(limit-d)/d;
          const sx=(e.x-b.x)*k,sz=(e.z-b.z)*k;
          e.x+=sx;e.z+=sz;b.x-=sx;b.z-=sz;
        }
      }
      if(r<.52+.58*e.size&&e.age>.33) damage(p,e);
    }
  }
  function update(dt){
    elapsed+=dt;waveAge+=dt;
    if((comboTime-=dt)<=0){combo=1;chain=0;}
    if(left>0&&(spawnTime-=dt)<=0){
      const n=Math.min(left,(killed===0&&!enemies.length?4:2)+(count-1));
      for(let i=0;i<n;i++) spawn();
      spawnTime=Math.max(.36,1.23-.077*wave);
    }
    if(left===0&&enemies.length===0){
      if(!nextWave){
        nextWave=elapsed+2.35;
        Sound.play('clear');
        Hud.notice('Onda completa!',1.7);
      }
      if(elapsed>=nextWave) beginWave();
    }
    for(const p of players){
      if(p.hp>0) input(p,dt);
      else {
        const partner=players[1-p.id];
        if(partner?.hp>0 && dist(p,partner)<2.2) p.revive+=dt;
        else p.revive=0;
        if(p.revive>=1.5){
          p.hp=60;p.inv=2;p.revive=0;
          Sound.play('revive');
          Art.burst(p,foam,28,1.4);
          Hud.popup(p,'De volta!','#60ffad');
        }
      }
    }
    updateShots(dt);
    updateEnemies(dt);
    if(players.every(p=>p.hp<=0)){
      best=Math.max(score,best);
      try {localStorage.setItem('ondas-recorde',best);}catch{}
      Sound.play('over');
      screen('over');
    }
  }
  function render(dt){
    const menu=mode==='menu'||mode==='help';
    if(!menu){
      for(const list of [players,enemies,shots]) for(const o of list) Art.pose(o,elapsed);
      Hud.update(players,wave,score,killed,total,combo,dt);
      Art.tick(dt);
    }
    Art.draw(menu,menu?performance.now()*.001:elapsed);
  }
  window.gameState=()=>({mode,count,wave,score,best,fired,elapsed,pads:pads.length,enemies:enemies.length,
    players:players.map(({x,z,hp,dx,dz,shots,charge,revive})=>({x,z,hp,dx,dz,shots,charge,revive}))});
  let last=performance.now();
  function frame(now){
    const dt=Math.max(0,Math.min(.1,(now-last)/1000));
    last=now;
    poll();
    if(mode==='playing'){
      const steps=Math.ceil(dt*60);
      for(let i=0;i<steps&&mode==='playing';i++) update(dt/steps);
    }
    render(mode==='playing'?dt:0);
    requestAnimationFrame(frame);
  }
  screen('menu');
  requestAnimationFrame(frame);
})();
