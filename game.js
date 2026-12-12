'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const clamp = (v,min,max)=>Math.max(min,Math.min(max,v));
  const dist = (a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const players = [], enemies = [], shots = [];
  let mode='menu', count=1, score=0, wave=0, best=0, elapsed=0, fired=0;
  let left=0, spawnTime=0, nextWave=0;
  try { best=Number(localStorage.getItem('ondas-recorde'))||0; }catch{}
  const keys=new Set(), mouse={x:0,y:0,held:false};
  let pads=[], held=new Set(), buttons=[], selected=0;
  function select(index){
    selected=(index+buttons.length)%buttons.length;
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
      $('result').textContent='Onda '+wave+'  ·  '+score+' pontos';
      $('again').textContent=mode==='over'?'Jogar de novo':'Continuar';
    }
    buttons=mode==='menu'?[$('solo'),$('duo'),$('how')]:mode==='help'?[$('close')]:[$('again'),$('home')];
    select(0);
    mouse.held=false;
  }
  function clear(list){
    for(const obj of list) obj.view.removeFromParent();
    list.length=0;
  }
  function reset(){
    clear(players); clear(enemies); clear(shots);
  }
  function start(n){
    reset();
    count=n;
    score=0; wave=0; elapsed=0; fired=0;
    for(let i=0;i<n;i++){
      players.push({id:i,x:n===1?0:i===0?-2:2,z:0,dx:0,dz:1,hp:100,inv:0,fire:0,revive:0,view:Art.model('player',i)});
    }
    beginWave();
    screen('playing');
  }
  function beginWave(){
    wave++;
    left=Math.floor((6+wave*3)*(count===1?1:1.55));
    spawnTime=.6; nextWave=0;
  }
  function pause(){
    if(mode==='playing') screen('paused');
    else if(mode==='paused') screen('playing');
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
    if(mode!=='playing'){
      if(['ArrowDown','KeyS'].includes(code)) select(selected+1);
      if(['ArrowUp','KeyW'].includes(code)) select(selected-1);
      if(code==='Escape' && mode==='help') home();
      if(code==='Enter'||code==='Space') buttons[selected].click();
      if(code==='Escape' && mode==='paused') pause();
    }else if(code==='Escape'||code==='KeyP') pause();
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
  window.addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY;});
  $('game').onpointerdown=e=>{if(e.button===0){mouse.x=e.clientX;mouse.y=e.clientY;mouse.held=true;}};
  window.addEventListener('pointerup',()=>mouse.held=false);
  function pressed(p,i){return p?.buttons[i]?.pressed||p?.buttons[i]?.value>.45;}
  function poll(){
    const connected=Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&p.connected!==false).slice(0,2);
    if(pads.some(p=>!connected.some(c=>c.index===p.index))&&mode==='playing') pause();
    pads=connected;
    const label=pads.length?pads.length===1?'1 controle conectado':'2 controles conectados':'Sem controles';
    if($('devices').textContent!==label){
      $('devices').textContent=label;
      document.body.dataset.pads=pads.length;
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
    const pad=count===2&&pads.length===1?(first?null:pads[0]):pads[p.id];
    let x=0,z=0,ax=0,az=0,fire=false,auto=false;
    if(pad){
      x=pad.axes[0]||0; z=pad.axes[1]||0;
      const len=Math.hypot(x,z);
      if(len<.18) x=z=0;
      else {const k=Math.min(1,(len-.18)/.78)/len;x*=k;z*=k;}
      ax=pad.axes[2]||0; az=pad.axes[3]||0;
      if(Math.hypot(ax,az)>.3) fire=true;
      else {ax=az=0;auto=pressed(pad,7);}
    }
    if(first){
      const kx=+keys.has('KeyD')-keys.has('KeyA'), kz=+keys.has('KeyS')-keys.has('KeyW');
      if(kx||kz){x=kx;z=kz;}
      if(mouse.held){
        const hit=Art.aim(mouse.x,mouse.y);
        ax=hit.x-p.x;az=hit.z-p.z;fire=true;
      }
      if(keys.has('Space')) auto=true;
    }else if(!pad){
      x=+keys.has('ArrowRight')-keys.has('ArrowLeft');
      z=+keys.has('ArrowDown')-keys.has('ArrowUp');
      auto=keys.has('ShiftRight');
    }
    if(auto&&!fire){
      const e=nearest(p,enemies);
      if(e){ax=e.x-p.x;az=e.z-p.z;}
      fire=true;
    }
    const l=Math.max(1,Math.hypot(x,z));
    const a=Math.hypot(ax,az);
    if(a>.01){p.dx=ax/a;p.dz=az/a;}
    else if(x||z){p.dx=x/Math.hypot(x,z);p.dz=z/Math.hypot(x,z);}
    p.x=clamp(p.x+dt*x*6.8/l,-15.45,15.45);
    p.z=clamp(p.z+dt*z*6.8/l,-9.45,9.45);
    p.inv=Math.max(0,p.inv-dt);
    p.fire-=dt;
    if(fire&&p.fire<=0){
      p.fire=.13;
      shots.push({x:p.x+p.dx*.5,z:p.z+p.dz*.5,dx:p.dx,dz:p.dz,view:Art.model('bullet',p.id)});
      fired++;
    }
  }
  function spawn(){
    const angle=Math.random()*Math.PI*2;
    const k=Math.min(17/Math.abs(Math.cos(angle)),11/Math.abs(Math.sin(angle)));
    enemies.push({x:k*Math.cos(angle),z:k*Math.sin(angle),dx:0,dz:1,
      hp:2+Math.floor(wave/4),speed:1.5+Math.min(wave*.24,3)+Math.random()*.85,view:Art.model('crab')});
    left--;
    spawnTime=Math.max(.16,.76-wave*.05)/(count===2?1.4:1);
  }
  function discard(list,i){
    list[i].view.removeFromParent();
    list.splice(i,1);
  }
  function update(dt){
    elapsed+=dt;
    if(left>0&&(spawnTime-=dt)<=0) spawn();
    if(left===0&&enemies.length===0){
      if(!nextWave) nextWave=elapsed+2;
      if(elapsed>=nextWave) beginWave();
    }
    for(const p of players){
      if(p.hp>0) input(p,dt);
      else {
        const partner=players[1-p.id];
        if(partner?.hp>0 && dist(p,partner)<2.2) p.revive+=dt;
        else p.revive=0;
        if(p.revive>1.5){p.hp=60;p.inv=2;p.revive=0;}
      }
    }
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i];
      s.x+=dt*s.dx*25;s.z+=dt*s.dz*25;
      const j=enemies.findIndex(e=>dist(s,e)<.78);
      if(j>=0){
        const e=enemies[j];
        if(--e.hp<=0){score+=100;discard(enemies,j);}
        discard(shots,i);
      }else if(Math.abs(s.x)>19||Math.abs(s.z)>13) discard(shots,i);
    }
    for(const e of enemies){
      const p=nearest(e,players);
      if(!p) break;
      const r=Math.max(.001,dist(p,e));
      e.dx=(p.x-e.x)/r;e.dz=(p.z-e.z)/r;
      e.x+=e.dx*e.speed*dt;e.z+=e.dz*e.speed*dt;
      if(r<1.12&&p.inv<=0){p.hp=Math.max(0,p.hp-20);p.inv=1;}
    }
    if(players.every(p=>p.hp<=0)){
      best=Math.max(score,best);
      try {localStorage.setItem('ondas-recorde',best);}catch{}
      screen('over');
    }
  }
  function render(){
    for(const list of [players,enemies,shots]) for(const o of list){
      o.view.position.set(o.x,0,o.z);
      o.view.rotation.y=Math.atan2(o.dx,o.dz);
      o.view.scale.y=o.hp===0?.25:1;
      o.view.visible=!o.inv||Math.floor(o.inv*12)%2===0;
    }
    if(mode!=='menu'){
      $('wave').textContent='Onda '+wave;
      $('score').textContent=score+' pts';
      for(let i=0;i<2;i++){
        const p=players[i];
        $('p'+(i+1)).textContent=p?'J'+(i+1)+'  '+(p.hp?p.hp+' PV':'Reviver '+Math.floor(100*p.revive/1.5)+'%'):'';
      }
    }
    const menu=mode==='menu'||mode==='help';
    Art.draw(menu,menu?performance.now()*.001:elapsed);
  }
  window.gameState=()=>({mode,count,wave,score,fired,elapsed,pads:pads.length,enemies:enemies.length,
    players:players.map(({x,z,hp,dx,dz})=>({x,z,hp,dx,dz}))});
  let last=performance.now();
  function frame(now){
    const dt=Math.max(0,Math.min(.1,(now-last)/1000));
    last=now;
    poll();
    if(mode==='playing'){
      const steps=Math.ceil(dt*60);
      for(let i=0;i<steps&&mode==='playing';i++) update(dt/steps);
    }
    render();
    requestAnimationFrame(frame);
  }
  screen('menu');
  requestAnimationFrame(frame);
})();
