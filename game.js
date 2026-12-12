'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const players = [],
    enemies = [],
    shots = [],
    bubbles = [],
    items = [];
  let mode = 'menu',
    count = 1,
    score = 0,
    wave = 0,
    best = 0,
    elapsed = 0,
    fired = 0;
  let left = 0,
    total = 0,
    killed = 0,
    spawnTime = 0,
    nextWave = 0;
  let chain = 0,
    combo = 1,
    comboTime = 0,
    drops = 0,
    untilDrop = 4;
  const foam = [0xffffff, 0x88faff, 0x2ad8ff];
  const sparks = [0xfff8b4, 0xffffff, 0xff9830];
  const sand = [0xffd68a, 0xffedb5];
  try {
    best = Number(localStorage.getItem('ondas-recorde')) || 0;
  } catch {}
  const keys = new Set(),
    mouse = { x: 0, y: 0, held: false };
  let pads = [],
    held = new Set(),
    buttons = [],
    selected = 0;
  let previousBest = best,
    selectionTime = 0;
  function assignment() {
    if (count === 1) return pads.length ? 'J1 · Controle 1 ou teclado e mouse' : 'J1 · Teclado e mouse';
    if (pads.length === 2) return 'J1 · Controle 1     /     J2 · Controle 2';
    if (pads.length === 1) return 'J1 · Teclado e mouse     /     J2 · Controle 1';
    return 'J1 · Teclado e mouse     /     J2 · Setas e Shift direito';
  }
  function select(index) {
    const next = (index + buttons.length) % buttons.length;
    if (next !== selected) {
      Sound.play('tick');
      selectionTime = performance.now();
    }
    selected = next;
    buttons.forEach((b, i) => b.classList.toggle('selected', i === selected));
  }
  function screen(value) {
    mode = value;
    document.body.dataset.mode = mode;
    $('menu').hidden = mode !== 'menu';
    $('guide').hidden = mode !== 'help';
    $('hud').hidden = mode === 'menu' || mode === 'help';
    $('panel').hidden = !['paused', 'over'].includes(mode);
    $('best').textContent = best.toLocaleString('pt-BR');
    if (!$('panel').hidden) {
      $('heading').textContent = mode === 'over' ? 'Fim de jogo' : 'Pausa';
      $('reason').hidden = true;
      $('assignment').textContent = assignment();
      $('endwave').textContent = wave;
      $('endscore').textContent = score.toLocaleString('pt-BR');
      const two = (n) => String(Math.floor(n)).padStart(2, '0');
      $('endtime').textContent = two(elapsed / 60) + ':' + two(elapsed % 60);
      $('endbest').textContent =
        score > previousBest ? 'Novo recorde!' : 'Recorde · ' + best.toLocaleString('pt-BR');
      $('again').textContent = mode === 'over' ? 'Jogar de novo' : 'Continuar';
    }
    buttons =
      mode === 'menu'
        ? [$('solo'), $('duo'), $('how')]
        : mode === 'help'
          ? [$('close')]
          : [$('again'), $('home')];
    select(0);
    mouse.held = mouse.tap = mouse.aim = false;
    for (const p of players) p.wantDash = false;
  }
  function clear(list) {
    for (const obj of list) obj.view.removeFromParent();
    list.length = 0;
  }
  function reset() {
    clear(players);
    clear(enemies);
    clear(shots);
    clear(bubbles);
    clear(items);
    drops = 0;
    untilDrop = 4;
    Hud.reset();
    Art.reset();
    combo = 1;
    chain = comboTime = 0;
  }
  function start(n) {
    reset();
    Sound.unlock();
    previousBest = best;
    count = n;
    score = 0;
    wave = 0;
    elapsed = 0;
    fired = 0;
    for (let i = 0; i < n; i++) {
      players.push({
        id: i,
        x: n === 1 ? 0 : i === 0 ? -2 : 2,
        z: 0,
        dx: 0,
        dz: 1,
        hp: 100,
        inv: 0,
        fire: 0,
        revive: 0,
        charge: 1,
        dash: 0,
        dashX: 0,
        dashZ: 0,
        walk: 0,
        recoil: 0,
        speed: 0,
        dust: 0,
        shots: 0,
        power: '',
        powerTime: 0,
        view: Art.model('player', i),
      });
    }
    beginWave();
    if (count === 2 && pads.length < 2) Hud.showInputs(assignment());
    screen('playing');
  }
  function beginWave() {
    wave++;
    left = total = Math.round((10 + wave * 3) * (count === 1 ? 1 : 1.55));
    killed = nextWave = 0;
    spawnTime = 0.34;
    Sound.play('wave');
    if (wave % 5 === 0) {
      left = total = Math.round(total * 0.58);
      Hud.notice('Onda ' + wave + ' · Rei Siri', 1.8);
    } else Hud.notice('Onda ' + wave, 1.35);
  }
  function pause() {
    if (mode === 'playing') {
      screen('paused');
      Sound.play('pause');
    } else if (mode === 'paused') {
      screen('playing');
      Sound.play('resume');
    }
  }
  function home() {
    reset();
    screen('menu');
  }
  $('solo').onclick = () => start(1);
  $('duo').onclick = () => start(2);
  $('home').onclick = home;
  $('pause').onclick = pause;
  $('how').onclick = () => screen('help');
  $('close').onclick = home;
  $('expand').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {}
  };
  if (!document.fullscreenEnabled) $('expand').hidden = true;
  $('again').onclick = () => (mode === 'paused' ? pause() : start(count));
  for (const button of document.querySelectorAll('button')) {
    button.onfocus = button.onpointermove = () => {
      if (buttons.includes(button)) select(buttons.indexOf(button));
    };
  }
  function action(code) {
    if (code === 'KeyM') $('sound').click();
    if (mode !== 'playing') {
      if (['ArrowDown', 'KeyS'].includes(code)) select(selected + 1);
      if (['ArrowUp', 'KeyW'].includes(code)) select(selected - 1);
      if (code === 'Escape' && mode === 'help') home();
      if (code === 'Enter' || code === 'Space') buttons[selected].click();
      if ((code === 'Escape' || code === 'KeyP') && mode === 'paused') pause();
    } else if (code === 'Escape' || code === 'KeyP') pause();
    else if (code === 'ShiftLeft') players[0].wantDash = true;
    else if (code === 'Slash' && players[1]) players[1].wantDash = true;
  }
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Enter') e.preventDefault();
    keys.add(e.code);
    if (!e.repeat) action(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  function suspend() {
    keys.clear();
    mouse.held = false;
    if (mode === 'playing') pause();
  }
  window.addEventListener('blur', suspend);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
  });
  window.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    if (mode === 'playing') mouse.aim = true;
  });
  $('game').onpointerdown = (e) => {
    if (mode !== 'playing') return;
    if (e.button === 0) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.held = mouse.aim = mouse.tap = true;
    } else if (e.button === 2) players[0].wantDash = true;
  };
  $('game').oncontextmenu = (e) => e.preventDefault();
  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) mouse.held = false;
  });
  function controller(i) {
    if (count === 2 && pads.length === 1) return i === 1 ? pads[0] : null;
    return pads[i];
  }
  function pressed(p, i) {
    const button = p?.buttons?.[i];
    return typeof button === 'number' ? button > 0.45 : button?.pressed || button?.value > 0.45;
  }
  function poll() {
    let connected = [];
    try {
      connected = Array.from(navigator.getGamepads?.() || [])
        .filter((p) => p && p.connected !== false)
        .slice(0, 2);
    } catch {}
    const lost = pads.length > connected.length || pads.some((p) => !connected.some((c) => c.index === p.index));
    const joined = connected.length > pads.length;
    pads = connected;
    const stopped = lost && mode === 'playing';
    if (stopped) pause();
    if (mode === 'paused' && (lost || joined)) {
      $('reason').textContent = lost ? 'Controle desconectado' : 'Controle conectado';
      $('reason').hidden = false;
      $('assignment').textContent = assignment();
    }
    if (joined && mode === 'playing') Hud.showInputs('Controle conectado · ' + assignment());
    const label = pads.length
      ? pads.length === 1
        ? '1 controle conectado'
        : '2 controles conectados'
      : 'Sem controles';
    if ($('devices').textContent !== label) {
      $('devices').textContent = label;
      document.body.dataset.pads = pads.length;
    }
    for (const player of players) {
      const pad = controller(player.id);
      const dash = pressed(pad, 0) || pressed(pad, 4);
      if (mode === 'playing' && dash && !player.dashButton) player.wantDash = true;
      player.dashButton = dash;
    }
    const down = new Set();
    for (const p of pads) {
      if (pressed(p, 12) || p.axes[1] < -0.6) down.add('ArrowUp');
      if (pressed(p, 13) || p.axes[1] > 0.6) down.add('ArrowDown');
      if (pressed(p, 0)) down.add('Enter');
      if (pressed(p, 9)) down.add('Start');
      if (pressed(p, 1)) down.add('Escape');
    }
    for (const code of down) {
      if (held.has(code) || stopped) continue;
      if (code === 'Start') {
        if (mode === 'menu' || mode === 'over') action('Enter');
        else pause();
      } else if (mode !== 'playing') action(code);
    }
    if (down.has('Enter')) {
      for (const player of players) if (pressed(controller(player.id), 0)) player.dashButton = true;
    }
    held = down;
  }
  function nearest(a, list) {
    let target = null,
      min = Infinity;
    for (const b of list) {
      if (b.hp <= 0) continue;
      const r = dist(a, b);
      if (r < min) {
        min = r;
        target = b;
      }
    }
    return target;
  }
  function input(p, dt) {
    const first = p.id === 0;
    const pad = controller(p.id);
    let x = 0,
      z = 0,
      ax = 0,
      az = 0,
      fire = false,
      auto = false;
    if (pad) {
      x = pad.axes[0] || 0;
      z = pad.axes[1] || 0;
      const len = Math.hypot(x, z);
      if (len < 0.18) x = z = 0;
      else {
        const k = Math.min(1, (len - 0.18) / 0.78) / len;
        x *= k;
        z *= k;
      }
      ax = pad.axes[2] || 0;
      az = pad.axes[3] || 0;
      if (Math.hypot(ax, az) > 0.3) {
        fire = true;
        if (first) mouse.aim = false;
      } else {
        ax = az = 0;
        auto = pressed(pad, 7);
      }
    }
    if (first) {
      const kx = +keys.has('KeyD') - keys.has('KeyA'),
        kz = +keys.has('KeyS') - keys.has('KeyW');
      if (kx || kz) {
        x = kx;
        z = kz;
      }
      if (keys.has('Space')) auto = true;
      if (mouse.held || mouse.tap || (mouse.aim && !auto && !fire)) {
        const hit = Art.aim(mouse.x, mouse.y);
        ax = hit.x - p.x;
        az = hit.z - p.z;
        fire = mouse.held || mouse.tap;
      }
    } else if (!pad) {
      x = +keys.has('ArrowRight') - keys.has('ArrowLeft');
      z = +keys.has('ArrowDown') - keys.has('ArrowUp');
      auto = keys.has('ShiftRight');
    }
    const assisted = auto && !fire;
    if (assisted) {
      const e = nearest(p, enemies);
      if (e) {
        ax = e.x - p.x;
        az = e.z - p.z;
      }
      fire = true;
    }
    const l = Math.hypot(x, z),
      a = Math.hypot(ax, az);
    if (a > 0.01) {
      p.dx = ax / a;
      p.dz = az / a;
    } else if (l) {
      p.dx = x / l;
      p.dz = z / l;
    }
    p.inv = Math.max(0, p.inv - dt);
    if (p.powerTime > 0) {
      p.powerTime = Math.max(0, p.powerTime - dt);
      if (!p.powerTime) p.power = '';
    }
    p.fire -= dt;
    p.recoil = Math.max(0, p.recoil - 9 * dt);
    p.charge = Math.min(1, p.charge + dt / 1.45);
    if (p.wantDash && p.charge >= 1) {
      p.dashX = l ? x / l : p.dx;
      p.dashZ = l ? z / l : p.dz;
      p.dash = 0.166;
      p.charge = 0;
      p.inv = Math.max(0.31, p.inv);
      Sound.vibrate(pad, 60, 0.13, 0.43);
      Sound.play('dash');
      Art.burst(p, foam, 14, 1.1, 0.19);
      Art.ripple(p, 0x33e7ff, 1.72, 0.24);
    }
    p.wantDash = false;
    let vx = (x * 6.9) / Math.max(1, l),
      vz = (z * 6.9) / Math.max(1, l);
    if (p.dash > 0) {
      vx = p.dashX * 25;
      vz = p.dashZ * 25;
      p.dash = Math.max(0, p.dash - dt);
    }
    p.speed = Math.min(7, Math.hypot(vx, vz));
    p.walk += dt * p.speed * 2.35;
    p.x = clamp(p.x + dt * vx, -15.31, 15.31);
    p.z = clamp(p.z + dt * vz, -9.27, 9.27);
    p.dust -= dt;
    if (p.speed > 0.15 && p.dust <= 0) {
      Art.burst(p, p.dash ? foam : sand, p.dash ? 5 : 1, p.dash ? 0.91 : 0.59, 0.08);
      p.dust = p.dash ? 0.02 : 0.11;
    }
    if (fire && p.fire <= 0) {
      p.fire = (assisted ? 0.185 : 0.125) * (p.power === 'rapid' ? 0.49 : 1);
      p.recoil = 1;
      if (first) mouse.tap = false;
      let dx = p.dx,
        dz = p.dz;
      // Pequena tolerância angular para o analógico direito.
      if (pad && !assisted && !(first && mouse.held)) {
        let dot = 0.995;
        for (const e of enemies) {
          const r = dist(e, p) || 1;
          const cos = ((e.x - p.x) * p.dx + (e.z - p.z) * p.dz) / r;
          if (cos > dot) {
            dot = cos;
            dx = (e.x - p.x) / r;
            dz = (e.z - p.z) / r;
          }
        }
      }
      const spread = p.power === 'triple' ? 1 : 0;
      for (let i = -spread; i <= spread; i++) {
        const a = i * 0.225;
        const sx = dx * Math.cos(a) - dz * Math.sin(a),
          sz = dz * Math.cos(a) + dx * Math.sin(a);
        shots.push({
          x: p.x + sx * 0.84,
          z: p.z + sz * 0.84,
          dx: sx,
          dz: sz,
          view: Art.model('bullet', p.id),
        });
        fired++;
        p.shots++;
      }
      Sound.play('shot', p.id);
      Art.burst({ x: p.x + dx * 1.53, z: p.z + dz * 1.53 }, first ? sparks : foam, 3, 0.54, 0.67);
    }
  }

  function enemyType() {
    const n = total - left;
    if (wave % 5 === 0 && n === 0) return 'king';
    if ((wave >= 4 && n % 7 === 1) || (wave === 3 && (n === 0 || n === 10))) return 'spitter';
    if (wave >= 3 && n % 6 === 2) return 'tank';
    if (wave >= 2 && n % 4 === 0) return 'swift';
    return 'normal';
  }
  function spawn() {
    let x, z;
    for (let i = 0; i < 25; i++) {
      const angle = Math.random() * Math.PI * 2;
      const k = Math.min(16.55 / Math.abs(Math.cos(angle)), 10.35 / Math.abs(Math.sin(angle)));
      x = k * Math.cos(angle);
      z = k * Math.sin(angle);
      if (Math.abs(x) > 13.75 && Math.abs(z) > 7.8) continue;
      if (players.every((p) => !p.hp || dist({ x, z }, p) > 6) && enemies.every((e) => dist({ x, z }, e) > 2))
        break;
    }
    const type = enemyType();
    const growth = Math.floor(wave / 6);
    const pace = Math.min(wave * 0.196, 2.65);
    const e = {
      x,
      z,
      dx: 0,
      dz: 1,
      age: 0,
      seed: Math.random() * 6,
      type,
      attack: 1.75,
      hp: 2 + growth,
      hit: 0,
      kx: 0,
      kz: 0,
      size: 1,
      value: 100,
      speed: 2.08 + pace + Math.random() * 0.85,
      view: Art.model('crab', type),
    };
    if (type === 'swift') Object.assign(e, { size: 0.78, hp: 1 + growth, speed: 4.54 + pace, value: 150 });
    if (type === 'tank')
      Object.assign(e, { size: 1.44, hp: 6 + growth * 2, speed: 1.34 + 0.63 * pace, value: 300 });
    if (type === 'spitter') Object.assign(e, { size: 1.04, hp: 3 + growth, speed: 2.3 + pace, value: 200 });
    if (type === 'king') {
      Object.assign(e, {
        size: 2.26,
        hp: Math.round((25 + wave * 1.72) * (count === 1 ? 1 : 1.65)),
        speed: 1.27 + 0.74 * pace,
        value: 1500,
      });
    }
    e.max = e.hp;
    enemies.push(e);
    Art.burst(e, foam, 11, 1, 0.1);
    Art.ripple(e, 0xeaffff, 1.49, 0.42);
    left--;
  }
  function discard(list, i) {
    list[i].view.removeFromParent();
    list.splice(i, 1);
  }
  function damage(p, source) {
    if (p.inv > 0 || p.hp <= 0) return;
    const partner = players[1 - p.id];
    if (partner?.revive > 0) partner.revive = 0;
    p.hp = Math.max(0, p.hp - 20);
    p.inv = p.hp ? 1.06 : 0;
    combo = 1;
    chain = 0;
    Sound.vibrate(controller(p.id), 220, 0.82, 0.59);
    Sound.play(p.hp ? 'damage' : 'down');
    Hud.flash();
    Art.shake(4);
    Art.ripple(p, 0xff3d46, 2.1, 0.28);
    Art.burst(p, [0xff3652, 0xffffff, 0xff9f28], 20, 1.1);
    source.kx = -source.dx * 9;
    source.kz = -source.dz * 9;
  }
  function drop(e) {
    const injured = players.some((p) => p.hp && p.hp < 100);
    const bonus = injured && (drops % 3 === 2 || e.type === 'king') ? 'heal' : drops % 2 ? 'rapid' : 'triple';
    const x = clamp(e.x, -13.7, 13.7),
      z = clamp(e.z, -8, 8);
    items.push({ bonus, x, z, dx: 0, dz: 1, ttl: 12, seed: drops, view: Art.model('pickup', bonus) });
    drops++;
    untilDrop = count === 1 ? 8 : 9;
    Art.burst({ x, z }, foam, 10, 0.9);
  }
  function updateItems(dt) {
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if ((item.ttl -= dt) <= 0) {
        discard(items, i);
        continue;
      }
      let p = null,
        min = 2.08;
      for (const candidate of players) {
        if (!candidate.hp || (item.bonus === 'heal' && candidate.hp === 100)) continue;
        const d = dist(item, candidate);
        if (d < min) {
          min = d;
          p = candidate;
        }
      }
      if (!p) continue;
      if (min > 1.14) {
        item.x += (p.x - item.x) * dt * 6;
        item.z += (p.z - item.z) * dt * 6;
        continue;
      }
      if (item.bonus === 'heal') {
        const hp = Math.min(40, 100 - p.hp);
        p.hp += hp;
        Hud.popup(p, '+' + hp + ' de vida', '#84ffbe');
      } else {
        p.power = item.bonus;
        p.powerTime = 8;
        Hud.popup(p, p.power === 'rapid' ? 'Tiro rápido!' : 'Tiro triplo!', '#b0ffff');
      }
      Art.burst(p, foam, 21, 1.3);
      Art.ripple(p, 0x00eeac, 1.96, 0.28);
      Sound.vibrate(controller(p.id), 116, 0.27, 0.54);
      Sound.play('power');
      discard(items, i);
    }
  }
  function defeat(e, i) {
    killed++;
    chain++;
    comboTime = 2.15;
    combo = Math.min(4, 1 + Math.floor(chain / 4));
    Sound.play('pop', combo);
    score += e.value * combo;
    Hud.popup(e, '+' + e.value * combo);
    if (--untilDrop <= 0 || e.type === 'king') drop(e);
    if (e.type === 'king') {
      clear(bubbles);
      Sound.play('clear');
      Art.burst(e, sparks, 95, 2.1, 1.2);
      Art.shake(6);
      Art.ripple(e, 0xff9346, 5.63, 0.66);
    }
    Art.burst(e, [0xff4626, 0xffae15, 0xffffff, 0x98f6ff], 17);
    Art.ripple(e, 0xfffffb, e.size * 1.17, 0.23);
    discard(enemies, i);
  }
  function updateShots(dt) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.x += dt * s.dx * 25;
      s.z += dt * s.dz * 25;
      const j = enemies.findIndex((e) => {
        const offsetX = s.x - e.x,
          offsetZ = s.z - e.z;
        const back = clamp(offsetX * s.dx + offsetZ * s.dz, 0, s.started ? 25 * dt : 0.86 + 25 * dt);
        return Math.hypot(offsetX - back * s.dx, offsetZ - back * s.dz) < 0.18 + 0.605 * e.size;
      });
      s.started = true;
      if (j >= 0) {
        const e = enemies[j];
        e.hit = 0.12;
        const push = 2.81 / (e.size * e.size);
        e.kx = s.dx * push;
        e.kz = s.dz * push;
        if (--e.hp <= 0) defeat(e, j);
        else {
          Art.burst(e, sparks, 6, 0.86);
          Sound.play('hit');
        }
        discard(shots, i);
      } else if (Math.abs(s.x) > 19 || Math.abs(s.z) > 13) discard(shots, i);
    }
  }
  function spit(e) {
    const king = e.type === 'king';
    const n = king ? 12 : 1,
      a = Math.atan2(e.dz, e.dx);
    for (let i = 0; i < n; i++) {
      const angle = a + (i * 2 * Math.PI) / n;
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      bubbles.push({
        x: e.x + dx * 0.61 * e.size,
        z: e.z + dz * 0.61 * e.size,
        dx,
        dz,
        speed: king ? 5.4 : 6.7,
        view: Art.model('bubble'),
      });
    }
    Sound.play('danger');
    Art.burst(e, [0xff6291, 0x972e9f], 8, 0.95);
    e.attack = king ? 2.16 : 2.66;
  }
  function updateBubbles(dt) {
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.x += b.dx * b.speed * dt;
      b.z += b.dz * b.speed * dt;
      const p = players.find((p) => p.hp && dist(b, p) < 0.702);
      if (p) {
        damage(p, b);
        Art.burst(b, [0xff326e, 0xffe6f4], 8, 0.86);
        discard(bubbles, i);
      } else if (Math.abs(b.x) > 17 || Math.abs(b.z) > 11) discard(bubbles, i);
    }
  }
  function updateEnemies(dt) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i],
        p = nearest(e, players);
      if (!p) break;
      e.age += dt;
      e.hit = Math.max(0, e.hit - dt);
      const r = Math.max(0.001, dist(p, e));
      e.dx = (p.x - e.x) / r;
      e.dz = (p.z - e.z) / r;
      let speed = e.age > 0.26 ? e.speed : 0;
      const strafe = e.type === 'swift' ? 1.68 * Math.sin(e.age * 6.6 + e.seed) : 0;
      if (e.type === 'spitter' || e.type === 'king') {
        e.attack -= dt;
        if (e.attack <= 0) spit(e);
        if (e.attack < 0.62 || (e.type === 'spitter' && r < 7.8)) speed = 0;
      }
      // Mantém a silhueta do jogador visível quando o grupo o alcança.
      const contact = 0.52 + 0.58 * e.size;
      if (p.dash <= 0 && r < contact) speed = Math.min(0, (r - contact + 0.064) * 11);
      e.x += (e.dx * speed + e.kx - e.dz * strafe) * dt;
      e.z += (e.dz * speed + e.kz + e.dx * strafe) * dt;
      e.kx *= Math.exp(-dt * 8);
      e.kz *= Math.exp(-dt * 8);
      // Separa as carapaças para preservar a leitura de grupos.
      for (let j = 0; j < i; j++) {
        const b = enemies[j],
          d = dist(e, b);
        const limit = 0.638 * (e.size + b.size);
        if (d > 0 && d < limit) {
          const k = (Math.min(0.5, dt * 11) * (limit - d)) / d;
          const sx = (e.x - b.x) * k,
            sz = (e.z - b.z) * k;
          e.x += sx;
          e.z += sz;
          b.x -= sx;
          b.z -= sz;
        }
      }
      if (r < contact && e.age > 0.33) damage(p, e);
    }
  }
  function update(dt) {
    elapsed += dt;
    if ((comboTime -= dt) <= 0) {
      combo = 1;
      chain = 0;
    }
    if (left > 0 && enemies.length < 30 && (spawnTime -= dt) <= 0) {
      const n = Math.min(left, (killed === 0 && !enemies.length ? 4 : 2) + (count - 1));
      for (let i = 0; i < n; i++) spawn();
      spawnTime = Math.max(0.46, 1.23 - 0.067 * wave) + (wave % 5 === 0 ? 0.34 : 0);
    }
    if (left === 0 && enemies.length === 0) {
      if (!nextWave) {
        clear(bubbles);
        nextWave = elapsed + 2.35;
        Sound.play('clear');
        Hud.notice('Onda completa!', 1.7);
      }
      if (elapsed >= nextWave) beginWave();
    }
    for (const p of players) {
      if (p.hp > 0) input(p, dt);
      else {
        const partner = players[1 - p.id];
        if (partner?.hp > 0 && dist(p, partner) < 2.2) p.revive += dt;
        else p.revive = 0;
        if (p.revive >= 1.5) {
          p.hp = 60;
          p.inv = 2;
          p.revive = 0;
          Sound.play('revive');
          Art.burst(p, foam, 28, 1.4);
          Art.ripple(p, 0x2cffb0, 3.1, 0.47);
          Hud.popup(p, 'De volta!', '#60ffad');
        }
      }
    }
    updateItems(dt);
    updateBubbles(dt);
    updateShots(dt);
    updateEnemies(dt);
    if (players.every((p) => p.hp <= 0)) {
      best = Math.max(score, best);
      try {
        localStorage.setItem('ondas-recorde', best);
      } catch {}
      Sound.play('over');
      screen('over');
    }
  }
  function render(dt) {
    const menu = mode === 'menu' || mode === 'help';
    if (!menu) {
      for (const list of [players, enemies, shots, bubbles, items])
        for (const o of list) Art.pose(o, elapsed);
      Hud.update(players, wave, score, killed, total, combo, dt);
      Art.tick(dt);
    }
    Art.draw(
      menu,
      menu ? performance.now() * 0.001 : elapsed,
      menu && selected === 1 && performance.now() - selectionTime > 120
    );
  }
  window.gameState = () => ({
    mode,
    count,
    wave,
    score,
    best,
    fired,
    elapsed,
    pads: pads.length,
    enemies: enemies.length,
    items: items.map(({ bonus, x, z }) => ({ bonus, x, z })),
    remaining: left + enemies.length,
    bubbles: bubbles.length,
    targets: enemies.map(({ x, z, hp, type }) => ({ x, z, hp, type })),
    players: players.map(({ x, z, hp, dx, dz, shots, charge, revive, power, powerTime }) => ({
      x,
      z,
      hp,
      dx,
      dz,
      shots,
      charge,
      revive,
      power,
      powerTime,
    })),
  });
  let last = performance.now(),
    lastDrawn = '';
  window.addEventListener('resize', () => {
    lastDrawn = '';
  });
  $('game').addEventListener('webglcontextrestored', () => {
    lastDrawn = '';
  });
  function frame(now) {
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    poll();
    if (mode === 'playing') {
      const steps = Math.ceil(dt * 60);
      for (let i = 0; i < steps && mode === 'playing'; i++) update(dt / steps);
    }
    if (mode !== lastDrawn || mode === 'playing' || mode === 'menu' || mode === 'help') {
      render(mode === 'playing' ? dt : 0);
      lastDrawn = mode;
    }
    requestAnimationFrame(frame);
  }
  screen('menu');
  requestAnimationFrame(frame);
})();
