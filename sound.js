'use strict';
// Sons sintetizados em tempo real. O jogo também funciona sem áudio ou vibração.
const Sound = (() => {
  let ctx,
    volume,
    noise,
    muted = false;
  const control = document.getElementById('sound');
  try {
    muted = localStorage.getItem('ondas-mudo') === '1';
  } catch {}
  function refresh() {
    control.classList.toggle('muted', muted);
    control.title = muted ? 'Ativar som (M)' : 'Silenciar (M)';
    control.setAttribute('aria-label', control.title);
    if (volume) volume.gain.value = muted ? 0 : 0.46;
  }
  refresh();
  function unlock() {
    if (muted) return;
    try {
      if (!ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio();
        volume = ctx.createGain();
        volume.connect(ctx.destination);
        refresh();
        noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.42), ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch {}
  }
  for (const event of ['pointerdown', 'keydown']) window.addEventListener(event, unlock, { capture: true });
  function envelope(source, start, length, gain) {
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(gain, start + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(env);
    env.connect(volume);
  }
  function note(f, end, duration, level = 0.22, offset = 0, wave = 'sine') {
    const t = ctx.currentTime + offset;
    const oscillator = ctx.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(f, t);
    oscillator.frequency.exponentialRampToValueAtTime(end, t + duration);
    envelope(oscillator, t, duration, level);
    oscillator.start(t);
    oscillator.stop(t + duration + 0.01);
  }
  function rustle(level, cutoff, length) {
    const s = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    s.buffer = noise;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    s.connect(filter);
    envelope(filter, ctx.currentTime, length, level);
    s.start();
    s.stop(ctx.currentTime + length);
  }
  function melody(notes, step = 0.088) {
    notes.forEach((f, i) => note(f, f, 0.32, 0.19, i * step, 'triangle'));
  }
  function play(event, n = 0) {
    if (muted || !ctx || ctx.state !== 'running') return;
    switch (event) {
      case 'tick':
        note(570, 800, 0.065, 0.13);
        break;
      case 'shot':
        note((n ? 670 : 490) + Math.random() * 80, 135, 0.112, 0.14);
        note(290, 85, 0.071, 0.064, 0, 'triangle');
        break;
      case 'hit':
        note(186, 78, 0.093, 0.19, 0, 'triangle');
        rustle(0.15, 2700, 0.07);
        break;
      case 'pop':
        note(289 + n * 49, 920 + n * 80, 0.102, 0.2);
        note(160, 88, 0.13, 0.16, 0, 'triangle');
        rustle(0.17, 1450, 0.12);
        break;
      case 'dash':
        rustle(0.36, 1600, 0.31);
        note(130, 720, 0.17, 0.12);
        break;
      case 'damage':
        note(220, 48, 0.24, 0.31, 0, 'sawtooth');
        rustle(0.35, 1200, 0.27);
        break;
      case 'down':
        melody([392, 294, 220]);
        break;
      case 'power':
        melody([523, 784, 1046, 1318], 0.065);
        break;
      case 'revive':
        melody([330, 494, 659, 988]);
        break;
      case 'pause':
        melody([700, 520], 0.06);
        break;
      case 'resume':
        melody([520, 700], 0.06);
        break;
      case 'danger':
        note(187, 91, 0.3, 0.2, 0, 'triangle');
        break;
      case 'wave':
        melody([392, 523, 659, 784]);
        break;
      case 'clear':
        melody([659, 784, 988, 1318], 0.094);
        break;
      case 'over':
        melody([392, 330, 294, 247, 196], 0.155);
        break;
    }
  }
  control.onclick = () => {
    muted = !muted;
    try {
      localStorage.setItem('ondas-mudo', muted ? '1' : '0');
    } catch {}
    refresh();
    unlock();
    play('resume');
  };
  function vibrate(pad, length, strong, weak = 0.2) {
    try {
      const motor = pad?.vibrationActuator;
      if (motor?.playEffect) {
        motor
          .playEffect('dual-rumble', {
            startDelay: 0,
            duration: length,
            strongMagnitude: strong,
            weakMagnitude: weak,
          })
          ?.catch(() => {});
      } else pad?.hapticActuators?.[0]?.pulse(strong, length)?.catch(() => {});
    } catch {}
  }
  return { play, unlock, vibrate };
})();
