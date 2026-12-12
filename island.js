'use strict';
const Island = (() => {
  const T = THREE;
  const { group, ball, box, cylinder, rod, ring, piece, bake, build } = Toys;
  const TAU = Math.PI * 2;
  function dice(seed) {
    let state = seed;
    return () => {
      state = (state * 16807) % 2147483647;
      return state / 2147483647;
    };
  }
  const clock = { value: 0 };
  const noise = (() => {
    const r = dice(2382);
    const data = new Uint8Array(256 * 256 * 4);
    for (let i = 0; i < data.length; i++) data[i] = r() * 255;
    const texture = new T.DataTexture(data, 256, 256);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.magFilter = texture.minFilter = T.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  })();
  function beach(title) {
    const material = new T.ShaderMaterial({
      uniforms: { time: clock, noiseMap: { value: noise } },
      defines: title ? { COVER: 1 } : {},
      vertexShader: `
        varying vec2 coord;
        void main(){
          coord=(modelMatrix*vec4(position,1.)).xz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform float time;
        uniform sampler2D noiseMap;
        varying vec2 coord;
        float rand(vec2 p){return texture2D(noiseMap,p/256.).x;}
        float ramp(float d){return smoothstep(-.04,.04,d);}
        void main(){
          vec2 pos=coord;
          float d;
          #ifdef COVER
            d=length((pos-vec2(.35,2.1))*vec2(1.,.80))-4.6;
            vec2 p=pos*2.7;
          #else
            vec2 q=abs(pos)-vec2(14.1,8.05);
            d=length(max(q,0.))+min(max(q.x,q.y),0.)-2.;
            vec2 p=pos;
          #endif
          vec4 fine=texture2D(noiseMap,p*.064);
          vec4 coarse=texture2D(noiseMap,p*.004);
          float t=time*.71;
          float ripples=rand(p*vec2(.6,1.3)+vec2(t*.3,t*.7))-.5;
          float w=rand(p*vec2(1.7,4.7)+vec2(-t*.5,t))-.5;
          #ifdef COVER
            d*=2.6;
            float deep=1.-smoothstep(-10.,-3.,pos.y);
            vec3 sea=mix(vec3(.015,.84,.83),vec3(.02,.53,.85),deep);
          #else
            vec3 sea=mix(vec3(.0,.83,.80),vec3(.015,.53,.81),smoothstep(.2,5.1,d));
          #endif
          float surf=d+(coarse.r-.5)*.51+ripples*.24;
          float wet=surf+.14*sin(t*2.1+p.x*.52+p.y*.47)+.14*w;
          sea+=vec3(.035,.081,.05)*(ripples+coarse.g-.5);
          sea+=.26*smoothstep(.22,.32,ripples+.3*w);
          sea+=.53*smoothstep(.368,.45,w);
          sea=mix(sea,vec3(.29,.93,.84),1.-smoothstep(.2,1.5,wet));
          float edge=wet+w*.29+.08*fine.r;
          sea=mix(sea,vec3(.92,1.,1.),1.-ramp(edge-.26));
          sea=mix(sea,vec3(.84,1.,.95),1.-smoothstep(0.,.078,abs(edge-.56)));
          vec3 sand=mix(vec3(.98,.675,.365),vec3(1.,.863,.568),smoothstep(-.15,1.22,-surf));
          sand+=.045*(coarse.g-.45)+.028*(fine.g-.5);
          sand+=.064*smoothstep(.87,.98,fine.b)-.078*smoothstep(.9,.98,fine.a);
          sand-=.035*smoothstep(.79,.86,coarse.b);
          #ifdef COVER
            sand+=.07;
          #endif
          gl_FragColor=vec4(mix(sea,sand,1.-ramp(wet)),1.);
        }`,
    });
    const m = new T.Mesh(new T.PlaneGeometry(200, 120), material);
    m.rotation.x = -Math.PI / 2;
    m.position.z = title ? 50 : 0;
    return m;
  }
  const shadowMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 p;
      void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;
      void main(){
        float r=length(p);
        gl_FragColor=vec4(.34,.14,.22,(1.-smoothstep(.55,1.,r))*.19+(1.-smoothstep(.05,.81,r))*.23);
      }`,
  });
  const tile = new T.PlaneGeometry(2, 2);
  function shade(root, x, z, w, d, y = 0.018) {
    const shadow = new T.Mesh(tile, shadowMat);
    shadow.scale.set(w, d, 1);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, y, z);
    root.add(shadow);
    return shadow;
  }
  function leaf(p, x, y, z, a, length, w, rise, sag, c, n = 8) {
    const points = [],
      indices = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n,
        reach = s * length;
      const span = 0.02 + Math.sin(Math.PI * s) ** 0.6 * w * (i === 5 ? 0.73 : 1);
      const h = rise * s - sag * s * s;
      const b = points.length / 3;
      points.push(reach, h - span * 0.55, -span, reach, h, 0, reach, h - span * 0.55, span);
      if (i) indices.push(b - 3, b - 2, b, b - 2, b + 1, b, b - 2, b - 1, b + 1, b - 1, b + 2, b + 1);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    piece(p, geometry, c, x, y, z).rotation.y = a;
    geometry.setIndex(indices.slice().reverse());
    const lower = geometry.clone();
    geometry.setIndex(indices);
    lower.computeVertexNormals();
    piece(p, lower, 0x039966, x, y, z).rotation.y = a;
  }
  function palm(p, bend = 1) {
    const tip = (t) => [bend * t * t * 0.87, 3.8 * t, 0];
    for (let i = 0; i < 9; i++) {
      const r = 0.34 - i * 0.014;
      rod(p, 0x9c4a29, tip(i / 9), tip((i + 0.99) / 9), r, r * 0.75, 9);
      rod(p, 0xc37840, tip(i / 9), tip((i + 0.79) / 9), r * 1.03, r * 0.83, 9);
    }
    const [x, y, z] = tip(1);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      leaf(p, x, y, z, a, 2.06 + (i % 3) * 0.35, 0.49, 2.1, 2.82, [0x45c72a, 0x09ad51, 0x27c945][i % 3]);
    }
    for (let i = 0; i < 6; i++)
      leaf(p, x, y, z, 0.35 + (i / 6) * TAU, 1.94, 0.39, 3.1, 2.52, i % 2 ? 0x8ede1f : 0x50c923);
    for (const a of [-1, -2.5, 1.1])
      ball(p, 0x8d4224, x + Math.cos(a) * 0.35, y - 0.19, z - Math.sin(a) * 0.36, 0.35, 0.406, 0.35);
  }
  function bush(p, x, z, s = 1) {
    for (let i = 0; i < 8; i++) {
      const l = (i % 3) * 0.12 + 0.9;
      leaf(
        p,
        x,
        0.05,
        z,
        i * 0.786,
        l * s,
        0.24 * s,
        (2 - (i % 3) * 0.35) * s,
        1.13 * s,
        [0x55cf36, 0x08b65f, 0x9ede23, 0x1ac347][i % 4],
        5
      );
    }
  }
  function rock(p, x, z, s, c = 0x886b79) {
    const g = piece(p, new T.DodecahedronGeometry(1, 0), c, x, 0.13 * s, z, 1.1 * s, s, 0.91 * s);
    g.rotation.set(x, 0.43, z);
  }
  function star(p, x, y, z, s, c = 0xff5922) {
    const g = group(p, x, y, z);
    g.rotation.y = x * z;
    g.scale.setScalar(s);
    ball(g, c, 0, 0, 0, 0.4, 0.14, 0.4);
    for (let i = 0; i < 5; i++) {
      const a = (TAU * i) / 5;
      const b = group(g);
      b.rotation.y = a;
      rod(b, c, [0, 0, 0.21], [0, -0.074, 0.89], 0.24, 0.043, 8);
      for (let j = 1; j <= 3; j++) ball(b, 0xffb348, 0, 0.235 - j * 0.056, 0.18 * j, 0.057 - j * 0.008);
    }
  }
  function buoy(p, x, y, z, s) {
    const g = group(p, x, y, z);
    g.scale.setScalar(s);
    g.rotation.set(-1.26, 0.15, 0.41);
    ring(g, 0xff3721, 0, 0, 0, 0.73, 0.265);
    for (let i = 0; i < 4; i++) ring(g, 0xfffaeb, 0, 0, 0, 0.73, 0.296, 0.44).rotation.z = (i * Math.PI) / 2;
  }
  function makeSky() {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 1024;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 560);
    grad.addColorStop(0, '#1b99f1');
    grad.addColorStop(0.62, '#57d9ff');
    grad.addColorStop(0.92, '#c7ffff');
    grad.addColorStop(1, '#e4ffef');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2048, 1024);
    const r = dice(196);
    function clouds(x, y, w, h) {
      const gr = ctx.createLinearGradient(0, y - h, 0, y);
      gr.addColorStop(0.28, '#fffdf2');
      gr.addColorStop(1, '#bcf4ff');
      ctx.fillStyle = gr;
      ctx.beginPath();
      for (let i = -5; i <= 5; i++) {
        const s = (1 - Math.abs(i) / 6) * (0.62 + r() * 0.56);
        ctx.moveTo(x + (w * i) / 6, y);
        ctx.ellipse(x + (w * i) / 6, y, w * s * 0.55, h * s, 0, Math.PI, TAU);
      }
      ctx.fill();
    }
    for (let i = 0; i < 19; i++) clouds(r() * 2048, 342 + r() * 105, 120 + r() * 200, 90 + r() * 99);
    clouds(42, 176, 252, 131);
    clouds(1210, 267, 189, 83);
    clouds(1890, 175, 272, 149);
    clouds(695, 76, 108, 32);
    const texture = new T.CanvasTexture(c);
    texture.colorSpace = T.SRGBColorSpace;
    return texture;
  }
  function cover() {
    const scene = new T.Scene();
    scene.background = makeSky();
    const hero = group(scene);
    hero.add(beach(true));
    const duck = Toys.duck(0, true);
    const first = group(hero),
      second = group(hero);
    first.add(duck);
    duck.position.set(0, 0.01, 0);
    shade(first, 0.38, -0.16, 2.36, 1.51);
    shade(first, 0, 0, 1.48, 1);
    let partner;
    shade(second, 0, 0, 1.7, 1.23);
    shade(second, 0.31, -0.13, 2.02, 1.34);
    const crab = Toys.crab('normal', true);
    hero.add(crab);
    crab.position.set(2.1, 0.024, 2.92);
    crab.rotation.y = -0.54;
    shade(hero, 2.1, 2.92, 1.17, 0.71);
    const crab2 = Toys.crab('normal', true);
    hero.add(crab2);
    crab2.position.set(-2.27, 0, 2.18);
    crab2.rotation.y = 0.72;
    shade(hero, -2.24, 2.18, 0.81, 0.56);
    const p = group();
    const tree = group(p, 3.11, 0, -1.11);
    palm(tree, 0.97);
    tree.scale.setScalar(0.955);
    const r = dice(1321);
    for (let i = 0; i < 22; i++) {
      const x = r() * 2.9 + 1.6;
      rock(p, x, -1.1 + r(), 0.18 + r() * 0.61, [0x6e5865, 0xa37e77, 0x74667d][i % 3]);
    }
    bush(p, 2.145, -0.31, 0.86);
    bush(p, 3.12, 0.26, 1.31);
    bush(p, 3.78, 0.44, 0.74);
    shade(hero, 2.63, -0.42, 2, 1.71);
    star(p, -1.51, 0.081, 2.88, 0.5);
    star(p, 0.42, 0.071, 3.67, 0.31, 0xff7526);
    star(p, 3.3, 0.092, 2.16, 0.71);
    buoy(p, 2.89, 0.38, 0.99, 0.839);
    for (let i = 0; i < 86; i++) {
      const x = r() * 7.8 - 4,
        z = r() * 5 - 0.3;
      if (Math.hypot(x - 0.35, (z - 2.1) * 0.8) > 4.4) continue;
      const s = 0.014 + r() ** 4 * 0.085;
      ball(p, i % 3 ? 0xe9a456 : 0xfff5ba, x, 0.009, z, s, 0.39 * s, s * 0.78);
    }
    hero.add(bake(p));
    const far = group();
    for (const [x, z, s] of [
      [-6.1, -7.77, 0.5],
      [5.55, -9, 0.27],
      [7.5, -8, 0.74],
    ]) {
      const isle = group(far, x, -0.13, z);
      isle.scale.setScalar(s);
      ball(isle, 0xffdf8b, 0, -0.05, 0, 2.7, 0.75, 1.18);
      ball(isle, 0x3ab776, 0.43, 0.48, 0, 1.47, 0.69, 0.66);
      ball(isle, 0x3dc583, -0.8, 0.57, 0, 1.2, 0.96, 0.89);
      const pal = group(isle, -0.3, 0.45, 0);
      pal.scale.setScalar(0.81);
      palm(pal, -1);
      const pal2 = group(isle, 1, 0.41, 0);
      pal2.scale.setScalar(0.56);
      palm(pal2);
    }
    for (const [x, y, s] of [
      [-0.42, 2.77, 0.25],
      [0.18, 2.98, 0.17],
      [0.63, 2.69, 0.13],
    ]) {
      for (const sign of [-1, 1]) {
        ball(far, 0x105285, x + s * sign * 0.44, y, -8, s * 0.645, s * 0.09, s * 0.105).rotation.z =
          sign * 0.34;
      }
    }
    scene.add(bake(far));
    const cam = new T.OrthographicCamera(-6, 6, 3.8, -3.8, 0.1, 120);
    cam.position.set(0, 12.53, 43);
    cam.lookAt(0, 1.84, 0);
    function resize(aspect) {
      const h = Math.max(6.7, 9.82 / aspect);
      cam.top = h / 2;
      cam.bottom = -h / 2;
      cam.right = (h * aspect) / 2;
      cam.left = -cam.right;
      hero.position.x = cam.right * Math.max(0.39, 0.45 - (aspect - 1.24) * 0.22);
      cam.updateProjectionMatrix();
    }
    let mix = 0,
      last = 0;
    function animate(t, duo, snap = false) {
      if (duo && !partner) {
        partner = Toys.duck(1, true);
        partner.scale.x = -1;
        second.add(partner);
      }
      const dt = Math.max(0, Math.min(0.08, t - last));
      last = t;
      mix = snap ? Number(duo) : Math.max(0, Math.min(1, mix + (duo ? 1 : -1) * dt * 4.4));
      const u = mix * mix * (3 - 2 * mix);
      first.position.set(-1.125 * u, 0, -0.22 * u);
      first.scale.setScalar(1 - 0.237 * u);
      second.visible = u > 0;
      if (u > 0) {
        second.position.set(1.55, 0.52 * Math.sin(mix * Math.PI), -0.578);
        second.scale.setScalar(0.787 * u);
        partner.rotation.y = 0.19 + Math.sin(t * 1.6) * 0.045;
        partner.scale.y = 1 + 0.016 * Math.cos(t * 2.7);
      }
      duck.scale.set(1.045, 1.045 + Math.sin(2.4 * t) * 0.016, 1.045);
      duck.rotation.y = -0.364 + Math.sin(t * 1.5) * 0.048;
      crab.scale.set(0.55, 0.53 + Math.cos(t * 4) * 0.03, 0.55);
      crab2.scale.set(0.395, 0.38 + Math.sin(t * 5) * 0.03, 0.395);
    }
    return { scene, cam, resize, animate };
  }
  return { clock, cover, beach, shade, dice, palm, bush, rock, star, buoy };
})();
