'use strict';
const Art = (() => {
  const T = THREE;
  const renderer = new T.WebGLRenderer({
    canvas: document.querySelector('#game'),
    antialias: true,
    alpha: true,
  });
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const software =
    info && /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  const backdrop = document.createElement('canvas');
  renderer.domElement.before(backdrop);
  let cached = '',
    resolution;
  const intro = Island.cover();
  const scene = new T.Scene();
  const scenery = new T.Group();
  scene.add(scenery);
  scenery.add(Island.beach(false));
  const camera = new T.OrthographicCamera(-18, 18, 11, -11, 0.1, 140);
  camera.position.set(0, 35, 23);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  function resize() {
    cached = '';
    resolution = Math.min(2, devicePixelRatio, 2100 / innerWidth);
    renderer.setPixelRatio(resolution);
    renderer.setSize(innerWidth, innerHeight, false);
    const aspect = innerWidth / innerHeight,
      h = Math.max(21.3, 36 / aspect);
    camera.top = h * 0.536;
    camera.bottom = -h * 0.464;
    camera.right = (aspect * h) / 2;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    intro.resize(aspect);
  }
  window.addEventListener('resize', resize);
  resize();
  function decorate() {
    const { group, bake, ball } = Toys;
    const { palm, bush, rock, star, buoy, shade, dice } = Island;
    const r = dice(451);
    const p = group();
    for (let i = 0; i < 180; i++) {
      const s = 0.032 + r() ** 3 * 0.102;
      ball(p, i % 4 ? 0xf0b570 : 0xfff0ac, r() * 31 - 15.5, 0.008, r() * 19 - 9.5, s, 0.23 * s, 0.86 * s);
    }
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const x = a * 15.65,
          z = b * 9.59;
        const tree = group(p, x, 0, z);
        tree.rotation.y = 0.53 * b;
        tree.scale.setScalar(b === -1 ? 1.13 : 0.8);
        palm(tree, 1.1 * a);
        shade(scenery, x, z, 2.1, 1.63);
        for (let j = 0; j < 7; j++) {
          rock(
            p,
            x + a * (r() * 2.5 - 1.23),
            z + b * (r() * 1.7 - 0.85),
            r() * 0.69 + 0.26,
            [0x866779, 0xc38978, 0x765d72][j % 3]
          );
        }
        bush(p, x - a * 0.29, z - 0.05, 1.27);
        bush(p, x - a * 1.35, z + 0.28, 0.82);
        star(p, x - a * 2.7, 0.095, z - b * 0.35, 0.46);
      }
    for (let i = 0; i < 12; i++) {
      const a = i % 2 ? 1 : -1,
        z = -7.55 + r() * 15;
      rock(p, a * (16.46 + r() * 0.9), z, 0.28 + r() * 0.45, 0x916a67);
      if (i % 4 === 0) bush(p, a * 16.36, z, 0.57);
    }
    buoy(p, 10.43, 0.17, 10.34, 0.66);
    buoy(p, -16.38, 0.22, -4.32, 0.68);
    star(p, 15.3, 0.09, 4, 0.43);
    star(p, -10.9, 0.05, 9, 0.36);
    scenery.add(bake(p));
  }
  decorate();
  const basic = new Map();
  function plain(color) {
    if (!basic.has(color)) basic.set(color, new T.MeshBasicMaterial({ color }));
    return basic.get(color);
  }
  const orb = new T.SphereGeometry(1, 9, 6);
  const band = new T.RingGeometry(0.8, 0.92, 40);
  const thick = new T.RingGeometry(0.745, 0.984, 40);
  const pointer = new T.ConeGeometry(0.21, 0.32, 4);
  const target = new T.Vector3();
  function project(o, height) {
    target.set(o.x, height, o.z).project(camera);
    return { x: ((1 + target.x) * innerWidth) / 2, y: ((1 - target.y) * innerHeight) / 2 };
  }
  const bar = new T.PlaneGeometry(1, 1);
  function rect(parent, col, w, h, x, y, z) {
    const plane = new T.Mesh(bar, plain(col));
    parent.add(plane);
    plane.position.set(x, y, z);
    plane.scale.set(w, h, 1);
    return plane;
  }
  function model(kind, id) {
    const g = Toys.group(scene);
    const body = Toys.group(g);
    const data = g.userData;
    data.body = body;
    if (kind === 'player') {
      const m = Toys.duck(id);
      m.scale.setScalar(0.52);
      body.add(m);
      Island.shade(g, 0, 0.12, 1, 0.84);
      const outline = new T.Mesh(thick, plain(0x102648));
      outline.rotation.x = -Math.PI / 2;
      outline.position.y = 0.032;
      g.add(outline);
      const disc = new T.Mesh(band, plain(id === 0 ? 0xffbe13 : 0x00eeff));
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.042;
      g.add(disc);
      const arrow = new T.Mesh(pointer, plain(0x172648));
      arrow.rotation.x = Math.PI / 2;
      arrow.position.set(0, 0.086, 1.14);
      g.add(arrow);
      data.disc = disc;
      data.arrow = arrow;
    } else if (kind === 'crab') {
      const m = Toys.crab(id);
      m.scale.setScalar(0.494);
      body.add(m);
      Island.shade(g, 0.09, 0, 1.05, 0.68);
      if (id === 'king' || id === 'spitter') {
        const alert = new T.Mesh(band, plain(0xfd1564));
        alert.rotation.x = -Math.PI / 2;
        alert.position.y = 0.065;
        g.add(alert);
        data.alert = alert;
      }
      if (id === 'king' || id === 'tank') {
        const life = Toys.group(g);
        rect(life, 0x251739, 1.73, 0.168, 0, 0, 0);
        const health = rect(life, 0xff2856, 1.61, 0.088, 0, 0, 0.01);
        data.life = life;
        data.health = health;
      }
    } else if (kind === 'pickup') {
      const item = Toys.pickup(id);
      item.quaternion.copy(camera.quaternion);
      body.add(item);
      Island.shade(g, 0, 0, 0.8, 0.55);
    } else if (kind === 'bubble') {
      const shell = new T.Mesh(orb, plain(0x630265));
      shell.scale.setScalar(0.335);
      body.add(shell);
      const mid = new T.Mesh(orb, plain(0xff2762));
      mid.scale.setScalar(0.27);
      mid.position.y = 0.145;
      body.add(mid);
      const dot = new T.Mesh(orb, plain(0xfffccc));
      dot.scale.setScalar(0.127);
      dot.position.set(-0.054, 0.311, 0.045);
      body.add(dot);
      body.position.y = 0.55;
      Island.shade(g, 0, 0, 0.38, 0.38);
    } else {
      const m = new T.Mesh(orb, plain(id === 0 ? 0xff6415 : 0x096bff));
      body.add(m);
      m.scale.set(0.215, 0.215, 0.49);
      m.position.y = 0.65;
      const glow = new T.Mesh(orb, plain(id === 0 ? 0xfff793 : 0x8cfff9));
      glow.position.set(-0.018, 0.769, 0.074);
      glow.scale.set(0.123, 0.14, 0.326);
      body.add(glow);
      const trail = new T.Mesh(orb, plain(id === 0 ? 0xffb615 : 0x38d6ff));
      trail.position.set(0, 0.65, -0.45);
      trail.scale.set(0.112, 0.112, 0.534);
      body.add(trail);
    }
    data.material = body.children[0].material;
    return g;
  }
  function pose(o, t) {
    const g = o.view,
      { body, disc, arrow, material } = g.userData;
    g.position.set(o.x, 0, o.z);
    g.rotation.y = Math.atan2(o.dx, o.dz);
    if (disc) {
      const bob = Math.sin(o.walk);
      body.position.z = -0.115 * o.recoil;
      body.position.y = o.hp ? o.speed * 0.018 * Math.abs(bob) + 0.019 * Math.sin(t * 4) : 0;
      body.rotation.z = o.hp ? bob * o.speed * 0.012 : 0.84;
      body.rotation.x = o.dash > 0 ? 0.27 : -0.078 * o.recoil;
      body.scale.y = o.hp ? 1 - 0.1 * o.recoil : 0.36;
      const blink = o.inv > 0 && Math.floor(o.inv * 14) % 2 === 1;
      body.children[0].material = blink ? Toys.flash : material;
      arrow.visible = !!o.hp;
      disc.material = plain(o.hp ? (o.id === 0 ? 0xffc516 : 0x00efff) : 0xff244d);
      disc.scale.setScalar(o.hp ? 1 : 2.5 + 0.09 * Math.sin(t * 7));
    } else if (o.bonus) {
      body.position.y = 0.79 + 0.129 * Math.sin(t * 4.86 + o.seed);
      body.rotation.y = 0.225 * Math.sin(t * 4.1);
      const pulse = 1 + 0.07 * Math.sin(t * 5);
      body.scale.setScalar(pulse);
      body.visible = o.ttl > 2 || Math.sin(t * 20) > -0.44;
    } else if (o.hp !== undefined) {
      // Passos laterais deixam as pinças visíveis em todas as direções.
      g.rotation.y = o.dx * 0.83;
      const phase = t * 11 + o.seed;
      const jump = Math.abs(Math.sin(phase));
      g.scale.setScalar(o.size * Math.min(1, 0.05 + o.age * 5));
      body.position.y = 0.065 + jump * 0.09;
      body.rotation.x = -0.26;
      body.scale.y = 1 + 0.09 * jump - o.hit * 0.95;
      body.rotation.z = 0.095 * Math.cos(phase);
      body.children[0].material = o.hit > 0.045 ? Toys.flash : material;
      const { alert, life, health } = g.userData;
      if (alert) {
        alert.visible = o.attack < 0.62;
        alert.scale.setScalar(1.37 + 0.22 * Math.sin(28 * o.attack));
      }
      if (life) {
        life.quaternion.copy(g.quaternion).invert().multiply(camera.quaternion);
        life.position.set(0, 1.17, -1.008).applyQuaternion(g.quaternion.clone().invert());
        health.scale.x = (1.61 * o.hp) / o.max;
        health.position.x = (health.scale.x - 1.61) / 2;
      }
    }
  }

  // As partículas compartilham um único desenho, inclusive nas ondas mais cheias.
  const bits = [];
  const particles = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), 240);
  particles.frustumCulled = false;
  particles.count = 0;
  scene.add(particles);
  const obj = new T.Object3D(),
    tint = new T.Color();
  function burst(o, colors, n = 9, power = 1, height = 0.58) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283,
        v = (1 + Math.random() * 4.6) * power;
      const life = 0.22 + Math.random() * 0.32;
      bits.push({
        x: o.x,
        y: height,
        z: o.z,
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        vy: (1.8 + Math.random() * 4) * power,
        life,
        ttl: life,
        color: colors[i % colors.length],
        r: power * (0.051 + 0.143 * Math.random()),
      });
      if (bits.length > 240) bits.shift();
    }
  }
  const rings = [];
  const ringShape = new T.RingGeometry(0.914, 1, 36);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function ripple(o, color, size = 1.5, duration = 0.29) {
    let ring = rings.find((r) => !r.visible);
    if (!ring) {
      ring = new T.Mesh(ringShape, new T.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      scene.add(ring);
      rings.push(ring);
    }
    ring.visible = true;
    ring.position.set(o.x, 0.056, o.z);
    ring.material.color.setHex(color);
    ring.userData = { size, duration, t: 0 };
  }
  function shake(intensity) {
    if (reduceMotion.matches) return;
    const offsets = [
      [0, 0],
      [1, 0.62],
      [-0.85, 0.1],
      [0.53, -0.42],
      [-0.26, 0.33],
      [0, 0],
    ];
    const frames = offsets.map(([x, y]) => ({
      transform: 'translate(' + x * intensity + 'px,' + y * intensity + 'px)',
    }));
    for (const canvas of [backdrop, renderer.domElement]) canvas.animate(frames, { duration: 177 });
  }
  function tick(dt) {
    for (const r of rings) {
      if (!r.visible) continue;
      const data = r.userData;
      data.t = Math.min(1, data.t + dt / data.duration);
      r.visible = data.t < 1;
      r.material.opacity = 0.86 * (1 - data.t * data.t);
      r.scale.setScalar(data.size * (1 - 0.82 * (1 - data.t) ** 2));
    }
    let j = 0;
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.life -= dt;
      if (b.life <= 0) {
        bits.splice(i, 1);
        continue;
      }
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.y += b.vy * dt;
      b.vy -= 15 * dt;
      if (b.y < 0) {
        b.y = 0;
        b.vy *= -0.42;
      }
      obj.position.set(b.x, b.y, b.z);
      obj.scale.setScalar(b.r * Math.min(1, b.life * 5));
      obj.updateMatrix();
      particles.setMatrixAt(j, obj.matrix);
      particles.setColorAt(j++, tint.setHex(b.color));
    }
    particles.count = j;
    particles.instanceMatrix.needsUpdate = true;
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
  }
  function reset() {
    bits.length = 0;
    particles.count = 0;
    for (const r of rings) r.visible = false;
  }
  const ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), -0.65);
  function aim(x, y) {
    ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, camera);
    return ray.ray.intersectPlane(plane, new T.Vector3());
  }
  function freezeBackground(menu, t, duo) {
    const key = menu ? (duo ? 'duo' : 'intro') : 'arena';
    if (cached === key) return;
    cached = key;
    renderer.setPixelRatio(resolution);
    scenery.visible = true;
    if (menu) {
      intro.animate(t, duo, true);
      renderer.render(intro.scene, intro.cam);
    } else {
      const moving = scene.children.filter((g) => g !== scenery && g.visible);
      moving.forEach((g) => (g.visible = false));
      renderer.render(scene, camera);
      moving.forEach((g) => (g.visible = true));
    }
    const canvas = renderer.domElement;
    backdrop.width = canvas.width;
    backdrop.height = canvas.height;
    backdrop.getContext('2d').drawImage(canvas, 0, 0);
    renderer.setPixelRatio(Math.min(resolution, 1080 / innerWidth));
    renderer.setClearColor(0, 0);
    canvas.style.visibility = menu ? 'hidden' : 'visible';
    renderer.clear();
    scenery.visible = false;
  }
  function draw(menu, t, duo) {
    Island.clock.value = t;
    if (software) {
      freezeBackground(menu, t, duo);
      if (menu) return;
    }
    if (menu) {
      intro.animate(t, duo);
      renderer.render(intro.scene, intro.cam);
    } else renderer.render(scene, camera);
  }
  return { model, aim, draw, pose, burst, ripple, shake, tick, project, reset };
})();
