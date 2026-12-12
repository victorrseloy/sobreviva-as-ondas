'use strict';
const Hud = (() => {
  const $ = (id) => document.getElementById(id);
  const number = (n) => n.toLocaleString('pt-BR');
  const write = (node, value) => {
    if (node.textContent !== String(value)) node.textContent = value;
  };
  const tags = [],
    popups = [];
  const hearts = [0, 1].map((i) => {
    const bar = $('p' + (i + 1));
    bar.innerHTML =
      '<strong>J' +
      (i + 1) +
      '</strong><div class="hearts">' +
      '<svg><use href="#heart"/></svg>'.repeat(5) +
      '</div><i><b></b></i>';
    const tag = document.createElement('div');
    tag.className = 'tag j' + (i + 1);
    $('markers').appendChild(tag);
    tags.push(tag);
    return { bar, icons: bar.querySelectorAll('svg'), meter: bar.querySelector('b') };
  });
  let messageTime = 0,
    duration = 0,
    hurtTime = 0,
    displayTime = 0;
  function showInputs(message) {
    write($('inputs'), message);
    displayTime = 3.45;
  }
  function notice(message, time = 1.6) {
    $('notice').textContent = message;
    messageTime = duration = time;
  }
  function flash() {
    hurtTime = 0.32;
  }
  function popup(o, text, color = '#ffed39') {
    const el = document.createElement('div');
    el.className = 'float';
    el.style.color = color;
    write(el, text);
    $('markers').appendChild(el);
    popups.push({ el, x: o.x, z: o.z, life: 0.84, base: o.id === undefined ? 1.12 : 3.72 });
  }
  function place(el, pos, height, scale = 1) {
    const v = Art.project(pos, height);
    v.y = Math.max(v.y, Math.min(innerHeight * 0.135, innerWidth * 0.075));
    el.style.transform = 'translate(' + v.x + 'px,' + v.y + 'px) translate(-50%,-100%) scale(' + scale + ')';
  }
  function update(players, wave, score, killed, total, combo, dt) {
    write($('wave'), wave);
    write($('score'), number(score));
    $('progress').style.width = (100 * killed) / total + '%';
    $('combo').hidden = combo < 2;
    if (combo >= 2) write($('combo'), 'Combo ×' + combo);
    for (let i = 0; i < 2; i++) {
      const p = players[i],
        tag = tags[i],
        h = hearts[i];
      tag.hidden = h.bar.hidden = !p;
      if (!p) continue;
      h.icons.forEach((v, j) => v.classList.toggle('lost', j * 20 >= p.hp));
      h.meter.style.width = 100 * p.charge + '%';
      tag.classList.toggle('down', !p.hp);
      const power = p.power
        ? (p.power === 'rapid' ? ' · Turbo ' : ' · Triplo ') + Math.ceil(p.powerTime) + 's'
        : '';
      write(
        tag,
        p.hp
          ? 'J' + (i + 1) + power
          : p.revive
            ? 'Revivendo ' + Math.floor((100 * p.revive) / 1.5) + '%'
            : '+ Reviver J' + (i + 1)
      );
      let height = p.hp ? 2.16 : 1.29;
      const partner = players[1 - i];
      if (partner && Math.abs(p.x - partner.x) < 2.3 && Math.abs(p.z - partner.z) < 1.12) {
        if (p.hp && (!partner.hp || (p.z === partner.z ? i === 1 : p.z < partner.z))) height += 1.38;
      }
      place(tag, p, height);
    }
    displayTime = Math.max(0, displayTime - dt);
    $('inputs').hidden = !displayTime;
    $('inputs').style.opacity = Math.min(1, displayTime * 2.7);
    messageTime = Math.max(0, messageTime - dt);
    hurtTime = Math.max(0, hurtTime - dt);
    $('hurt').style.opacity = hurtTime * 2.7;
    $('notice').style.opacity = Math.min(1, messageTime * 3);
    $('notice').style.scale = 1 + 0.22 * Math.max(0, 1 - (duration - messageTime) * 5);
    const down = players.find((p) => p.hp === 0);
    for (let i = popups.length - 1; i >= 0; i--) {
      const v = popups[i];
      v.life -= dt;
      // O indicador de resgate tem prioridade sobre a pontuação flutuante.
      const nearRescue = down && Math.abs(v.x - down.x) < 3.65 && Math.abs(v.z - down.z) < 2.67;
      if (v.life <= 0 || nearRescue) {
        v.el.remove();
        popups.splice(i, 1);
        continue;
      }
      v.el.style.opacity = Math.min(1, v.life * 3);
      place(v.el, v, v.base + 2.55 * (0.84 - v.life), 1 + Math.max(0, v.life - 0.65));
    }
  }
  function reset() {
    for (const v of popups) v.el.remove();
    popups.length = 0;
    messageTime = hurtTime = displayTime = 0;
  }
  return { update, notice, popup, flash, reset, showInputs };
})();
