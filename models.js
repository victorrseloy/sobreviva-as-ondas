'use strict';
// Pequenas esculturas montadas no próprio jogo. Cada peça animada vira uma única malha.
const Toys = (() => {
  const T = THREE;
  const PI = Math.PI;
  const navy = 0x10213e,
    dark = 0x173969,
    blue = 0x0878d1,
    sky = 0x2ee5f7,
    white = 0xfffdf0;
  let detail = false;
  const cache = new Map(),
    geometries = new Map();
  function geo(key, make) {
    if (!geometries.has(key)) geometries.set(key, make());
    return geometries.get(key);
  }
  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    if (parent) parent.add(g);
    return g;
  }
  function piece(p, geometry, color, x, y, z, w = 1, h = 1, d = 1) {
    const part = group(p, x, y, z);
    part.scale.set(w, h, d);
    part.source = geometry;
    part.tint = color;
    return part;
  }
  function ball(p, c, x, y, z, w, h = w, d = w) {
    return piece(
      p,
      geo('sphere' + detail, () => new T.SphereGeometry(1, detail ? 24 : 8, detail ? 16 : 6)),
      c,
      x,
      y,
      z,
      w,
      h,
      d
    );
  }
  function box(p, c, x, y, z, w, h, d, r = 0) {
    if (r === 0)
      return piece(
        p,
        geo('box', () => new T.BoxGeometry()),
        c,
        x,
        y,
        z,
        w,
        h,
        d
      );
    const geometry = geo([w, h, d, r, detail].join(), () => {
      const n = detail ? 8 : 3;
      const g = new T.BoxGeometry(w, h, d, n, n, n);
      const points = g.attributes.position,
        normals = g.attributes.normal;
      const a = new T.Vector3(),
        b = new T.Vector3(),
        limit = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
      const min = limit.clone().negate();
      for (let i = 0; i < points.count; i++) {
        a.fromBufferAttribute(points, i);
        b.copy(a).clamp(min, limit);
        a.sub(b).normalize();
        normals.setXYZ(i, a.x, a.y, a.z);
        a.multiplyScalar(r).add(b);
        points.setXYZ(i, a.x, a.y, a.z);
      }
      return g;
    });
    return piece(p, geometry, c, x, y, z);
  }
  function cylinder(p, c, x, y, z, r, h, rt = r, n = detail ? 28 : 10) {
    const geometry = geo('cyl' + [rt / r, n], () => new T.CylinderGeometry(rt / r, 1, 1, n));
    return piece(p, geometry, c, x, y, z, r, h, r);
  }
  function rod(p, c, a, b, r, rt = r, n) {
    const pa = new T.Vector3(...a),
      pb = new T.Vector3(...b),
      mid = pa.clone().lerp(pb, 0.5);
    const v = pb.sub(pa);
    const obj = cylinder(p, c, ...mid, r, v.length(), rt, n);
    obj.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
    return obj;
  }
  function ring(p, c, x, y, z, r, t, arc = 2 * PI) {
    const g = geo(
      'ring' + [r, t, arc, detail],
      () => new T.TorusGeometry(r, t, detail ? 10 : 5, detail ? 40 : 14, arc)
    );
    return piece(p, g, c, x, y, z);
  }
  function pipe(p, c, points, r) {
    const path = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
    return piece(p, new T.TubeGeometry(path, detail ? 24 : 8, r, detail ? 12 : 6), c, 0, 0, 0);
  }
  const clay = new T.ShaderMaterial({
    vertexShader: `
      attribute vec3 tint;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vPosition;
      void main(){
        vColor=tint;
        vNormal=normalMatrix*normal;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vPosition=mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vPosition;
      void main(){
        vec3 n=normalize(vNormal);
        vec3 l=normalize(vec3(-.58,.85,.58));
        vec3 v=vec3(0.,0.,1.);
        float d=dot(l,n);
        float diffuse=smoothstep(-.4,.74,d);
        vec3 shadow=vec3(.69,.56,.67);
        vec3 lit=vec3(1.055,1.05,1.);
        vec3 color=vColor*mix(shadow,lit,diffuse);
        color+=vec3(.055,.025,.085)*(1.-diffuse);
        float gloss=pow(max(0.,dot(n,normalize(l+v))),32.);
        color+=gloss*vec3(.19,.17,.13);
        float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
        color+=rim*(vec3(.14,.16,.17)+.18*max(n.y,0.));
        color+=vec3(.1,.085,.12)*max(0.,-n.y-.38);
        gl_FragColor=vec4(color,1.);
      }`,
  });
  const flash = clay.clone();
  flash.fragmentShader = clay.fragmentShader.replace(
    'vec4(color,1.)',
    'vec4(mix(color,vec3(1.,.94,.83),.54),1.)'
  );
  function bake(root, material = clay) {
    root.updateMatrixWorld(true);
    const position = [],
      normal = [],
      tint = [],
      index = [];
    const tmp = new T.Vector3(),
      mat = new T.Matrix3();
    root.traverse((part) => {
      if (!part.source) return;
      const g = part.source,
        a = g.attributes,
        c = part.tint;
      const off = position.length / 3,
        m = part.matrixWorld;
      mat.getNormalMatrix(m);
      for (let i = 0; i < a.position.count; i++) {
        tmp.fromBufferAttribute(a.position, i).applyMatrix4(m);
        position.push(tmp.x, tmp.y, tmp.z);
        tmp.fromBufferAttribute(a.normal, i).applyNormalMatrix(mat);
        normal.push(tmp.x, tmp.y, tmp.z);
        tint.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
      }
      if (g.index) {
        for (let i = 0; i < g.index.count; i++) index.push(g.index.getX(i) + off);
      } else for (let i = 0; i < a.position.count; i++) index.push(i + off);
    });
    const combined = new T.BufferGeometry();
    combined.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    combined.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
    combined.setAttribute('tint', new T.Float32BufferAttribute(tint, 3));
    combined.setIndex(index);
    return new T.Mesh(combined, material);
  }
  function build(key, make, high = false) {
    if (!cache.has(key)) {
      detail = high;
      const p = group();
      make(p);
      cache.set(key, bake(p));
      detail = false;
    }
    return cache.get(key).clone();
  }

  function duck(p, id) {
    const yellow = id ? 0x44effa : 0xffd716,
      warm = id ? 0x0cafef : 0xffac05;
    const accent = id ? 0xb268fc : 0x00c5e9,
      trim = id ? 0x703be7 : 0x0182c9;
    const orange = 0xff7209;
    for (const s of [-1, 1]) {
      const foot = group(p, 0.54 * s, 0.16, 0.02 + (s === -1 ? 0.26 : -0.12));
      foot.rotation.y = s * 0.35;
      ball(foot, orange, 0, 0.03, 0.17, 0.46, 0.19, 0.63);
      cylinder(foot, navy, 0, 0.23, -0.05, 0.27, 0.25);
      cylinder(foot, accent, 0, 0.31, -0.05, 0.29, 0.12);
    }
    ball(p, navy, 0, 0.9, -0.08, 0.87, 0.8, 0.72);
    ball(p, trim, 0, 0.93, 0.01, 0.89, 0.65, 0.76);
    ball(p, yellow, 0, 1.24, 0.15, 0.78, 0.62, 0.7);
    cylinder(p, navy, 0, 0.72, 0, 0.89, 0.27).scale.z *= 0.9;
    box(p, accent, 0, 0.72, 0.81, 0.39, 0.27, 0.07, 0.03);
    box(p, navy, 0, 0.72, 0.85, 0.23, 0.14, 0.08);
    for (const s of [-1, 1]) {
      cylinder(p, navy, s * 0.42, 1.2, -0.68, 0.37, 1.45);
      cylinder(p, accent, s * 0.42, 1.27, -0.68, 0.39, 1.17);
      cylinder(p, white, s * 0.42, 1.42, -0.68, 0.4, 0.29);
      ball(p, trim, s * 0.42, 1.82, -0.68, 0.38, 0.35, 0.38);
      box(p, navy, s * 0.53, 1.23, 0.56, 0.24, 0.82, 0.16, 0.04).rotation.z = s * 0.3;
    }
    const head = group(p, 0, 2.38, 0);
    head.rotation.x = detail ? -0.07 : -0.25;
    head.rotation.z = detail ? -0.07 : 0;
    ball(head, yellow, 0, 0, 0, 1.24, 1.1, 1.09);
    // Crista
    ball(head, yellow, -0.1, 1, -0.04, 0.2, 0.46, 0.23).rotation.z = 0.73;
    ball(head, warm, 0.21, 1, -0.16, 0.16, 0.36, 0.19).rotation.z = -0.49;
    ball(head, yellow, 0.13, 1.03, -0.12, 0.17, 0.33, 0.2).rotation.z = -0.33;
    const mouth = group(head, 0, -0.37, 0.96);
    ball(mouth, 0xf56308, 0, -0.085, 0.08, 0.495, 0.16, 0.41);
    ball(mouth, 0x8e3030, 0, -0.027, 0.1, 0.49, 0.12, 0.43);
    ball(mouth, 0xff8a0a, 0, 0.051, 0.07, 0.56, 0.155, 0.49);
    for (const s of [-1, 1]) {
      ball(mouth, 0xc3530c, s * 0.12, 0.183, 0.21, 0.044, 0.023, 0.052);
      ball(head, 0xff9051, 0.84 * s, -0.32, 0.725, 0.16, 0.08, 0.044).rotation.y = s * 0.74;
    }
    // Máscara
    ring(head, dark, 0, 0.19, -0.01, 1.1, 0.145).rotation.x = PI / 2;
    box(head, navy, 0, 0.19, 0.92, 1.19, 0.25, 0.32, 0.11);
    for (const s of [-1, 1]) {
      const lens = group(head, 0.505 * s, 0.2, 0.95);
      lens.rotation.y = s * 0.27;
      ball(lens, navy, 0, 0, -0.07, 0.62, 0.61, 0.27);
      ring(lens, navy, 0, 0, 0.02, 0.473, 0.123);
      ring(lens, accent, 0, 0, 0.114, 0.463, 0.084);
      ring(lens, dark, 0, 0, 0.15, 0.392, 0.052);
      ball(lens, 0x102650, 0, 0, 0.13, 0.4, 0.4, 0.142);
      ball(lens, 0x164889, 0, -0.06, 0.154, 0.36, 0.31, 0.114);
      ball(lens, 0x0d2149, 0, 0.027, 0.175, 0.344, 0.319, 0.115);
      ball(lens, white, -0.119, 0.15, 0.279, 0.106, 0.106, 0.032);
      ball(lens, 0x8bf7ff, 0.108, 0.019, 0.286, 0.041, 0.045, 0.02);
      ball(lens, sky, 0.123, -0.236, 0.238, 0.126, 0.041, 0.019).rotation.z = 0.53;
      cylinder(head, navy, 1.184 * s, 0.17, 0, 0.315, 0.135).rotation.z = PI / 2;
      cylinder(head, trim, 1.26 * s, 0.17, 0, 0.234, 0.1).rotation.z = PI / 2;
    }
    // Respirador
    pipe(
      head,
      navy,
      [
        [0.68, -0.53, 0.61],
        [1.24, -0.58, 0.43],
        [1.405, -0.29, 0.22],
        [1.405, 0.29, 0.13],
      ],
      0.107
    );
    cylinder(head, accent, 1.405, 0.75, 0.13, 0.122, 1.08);
    cylinder(head, navy, 1.405, 0.22, 0.13, 0.14, 0.18);
    cylinder(head, navy, 1.405, 1.24, 0.13, 0.165, 0.13);
    cylinder(head, orange, 1.405, 1.415, 0.13, 0.178, 0.27);
    cylinder(head, white, 1.405, 1.39, 0.13, 0.183, 0.077);
    cylinder(head, navy, 1.405, 1.55, 0.13, 0.13, 0.02);
    // Lançador de bolhas
    const gun = group(p, detail ? -0.23 : -0.32, 1, 1.02);
    gun.rotation.y = detail ? -0.53 : 0.15;
    gun.rotation.x = detail ? -0.275 : 0;
    box(gun, dark, 0, 0, 0.15, 0.71, 0.64, 1.38, 0.13);
    box(gun, accent, 0, 0.035, 0.16, 0.77, 0.55, 1.11, 0.12);
    box(gun, white, 0, 0.22, 0.21, 0.78, 0.22, 0.85, 0.06);
    for (const [z, r, h, c] of [
      [0.72, 0.44, 0.28, navy],
      [1.1, 0.34, 0.58, accent],
      [1.32, 0.43, 0.22, white],
      [1.61, 0.48, 0.46, orange],
      [1.84, 0.365, 0.035, 0xab3815],
      [1.87, 0.265, 0.045, navy],
      [1.893, 0.17, 0.05, sky],
    ]) {
      cylinder(gun, c, 0, 0, z, r, h).rotation.x = PI / 2;
    }
    for (let i = 0; i < 3; i++) ring(gun, trim, 0, 0, 0.94 + i * 0.145, 0.355, 0.043);
    ball(p, warm, -0.79, 1.03, 0.62, 0.3, 0.34, 0.56).rotation.y = 0.38;
    ball(p, navy, -0.665, 1, 1, 0.27, 0.273, 0.28);
    ball(p, yellow, 0.73, 1.03, 0.72, 0.345, 0.33, 0.62).rotation.y = -0.45;
    ball(p, navy, 0.37, 1, 1.085, 0.325, 0.32, 0.31);
    ball(p, accent, 0.21, 1, 1.1, 0.247, 0.28, 0.32);
  }

  function crab(p, type) {
    const shell =
      type === 'swift'
        ? 0xe528b9
        : type === 'tank'
          ? 0x5842b9
          : type === 'spitter'
            ? 0x03ac76
            : type === 'king'
              ? 0xe50a37
              : 0xff3921;
    const light =
      type === 'swift' ? 0xff8de4 : type === 'tank' ? 0x9186ff : type === 'spitter' ? 0x99ec26 : 0xff7034;
    const deep =
      type === 'swift' ? 0x972280 : type === 'tank' ? 0x3e276c : type === 'spitter' ? 0x006548 : 0xc41c2b;
    ball(p, deep, 0, 0.59, 0, 1.045, 0.526, 0.895);
    ball(p, shell, 0, 0.76, 0, 1.08, 0.58, 0.9);
    ball(p, light, 0, 0.64, 0.65, 0.72, 0.34, 0.235);
    ball(p, 0x531930, 0, 0.694, 0.857, 0.305, 0.135, 0.043);
    for (const s of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        const knee = [s * (1.34 - Math.abs(i) * 0.08), 0.415, i * 0.61];
        rod(p, deep, [s * 0.62, 0.44, i * 0.34], knee, 0.17, 0.137);
        ball(p, shell, ...knee, 0.162);
        rod(p, shell, knee, [s * (1.5 - Math.abs(i) * 0.17), 0.016, i * 0.69], 0.153, 0.047);
      }
      rod(p, deep, [s * 0.81, 0.61, 0.056], [s * 1.4, 0.94, 0.33], 0.16);
      const claw = group(p, s * 1.486, 1.137, 0.472);
      claw.rotation.z = -s * 0.35;
      ball(claw, shell, 0, -0.03, 0, 0.49, 0.444, 0.37);
      ball(claw, shell, s * 0.2, 0.265, 0, 0.235, 0.416, 0.332).rotation.z = s * 0.38;
      ball(claw, shell, -s * 0.235, 0.243, 0, 0.17, 0.298, 0.276).rotation.z = -s * 0.34;
      ball(claw, light, s * 0.16, 0.094, 0.322, 0.113, 0.056, 0.046).rotation.z = s * 0.3;
      ball(p, deep, s * 0.37, 1.11, 0.492, 0.365, 0.395, 0.341);
      ball(p, white, s * 0.37, 1.244, 0.557, 0.328, 0.405, 0.324);
      ball(p, navy, s * 0.337, 1.214, 0.814, 0.175, 0.23, 0.107);
      ball(p, white, s * 0.337 - 0.04, 1.29, 0.901, 0.063);
      box(p, 0x591332, s * 0.374, 1.55, 0.803, 0.697, 0.166, 0.205, 0.07).rotation.z = s * 0.362;
      ball(p, white, s * 0.158, 0.756, 0.898, 0.057, 0.085, 0.03);
      if (type === 'tank') {
        rod(p, white, [s * 0.76, 1.04, -0.29], [s * 1.19, 1.8, -0.4], 0.215, 0.026);
        ball(p, light, s * 0.59, 1.111, -0.352, 0.3);
      }
    }
    if (type === 'king') {
      const crown = group(p, 0, 1.28, -0.234);
      cylinder(crown, 0xffbb14, 0, 0.18, 0, 0.689, 0.47, 0.787, 12);
      cylinder(crown, 0xffdf2c, 0, 0.03, 0, 0.788, 0.142, 0.791, 12);
      for (let i = 0; i < 8; i++) {
        const a = (i / 4) * PI,
          x = Math.sin(a) * 0.681,
          z = Math.cos(a) * 0.681;
        rod(crown, 0xffd200, [x, 0.36, z], [1.29 * x, 0.966, z * 1.29], 0.236, 0.03, 6);
        ball(crown, 0xfffa21, x * 1.29, 0.966, z * 1.29, 0.102);
        ball(crown, i % 2 ? 0xef1563 : 0x00cefe, x * 1.126, 0.238, z * 1.126, 0.122);
      }
    }
    if (type === 'spitter') {
      for (const s of [-1, 1]) ball(p, 0xc0fc3a, 0.42 * s, 1.17, -0.46, 0.32, 0.32, 0.42);
      ball(p, 0x632067, 0, 0.739, 0.94, 0.339, 0.339, 0.271);
      ring(p, 0xff50c3, 0, 0.739, 1.072, 0.259, 0.073);
    }
    if (type === 'swift')
      for (const s of [-1, 1]) {
        rod(p, 0xff7be3, [s * 0.68, 0.861, -0.352], [s * 1.28, 1.48, -1.13], 0.216, 0.025);
      }
    if (type === 'tank') rod(p, white, [0, 1.21, -0.24], [0, 2.01, -0.25], 0.255, 0.02);
  }
  function pickup(p, type) {
    const c = type === 'heal' ? 0xff254e : type === 'rapid' ? 0xffb415 : 0x00b8ed;
    const frame = group(p);
    frame.rotation.x = PI / 2;
    cylinder(frame, 0x07274b, 0, 0, 0, 0.718, 0.22, 0.718, 24);
    cylinder(frame, c, 0, 0.13, 0, 0.649, 0.068, 0.649, 24);
    ring(p, white, 0, 0, 0.166, 0.577, 0.032);
    if (type === 'heal') {
      box(p, white, 0, 0, 0.19, 0.246, 0.81, 0.11, 0.033);
      box(p, white, 0, 0, 0.19, 0.81, 0.246, 0.11, 0.033);
    } else if (type === 'rapid') {
      const path = new T.Shape();
      path.moveTo(0.052, 0.447);
      for (const [x, y] of [
        [-0.31, -0.034],
        [-0.046, -0.034],
        [-0.15, -0.45],
        [0.32, 0.08],
        [0.06, 0.08],
        [0.226, 0.447],
      ])
        path.lineTo(x, y);
      const bolt = new T.ExtrudeGeometry(path, {
        depth: 0.07,
        bevelSegments: 1,
        bevelThickness: 0.014,
        bevelSize: 0.014,
      });
      piece(p, bolt, navy, 0, 0, 0.18);
    } else {
      for (const s of [-1, 0, 1]) {
        const v = group(p, 0, -0.191, 0);
        v.rotation.z = s * 0.657;
        box(v, white, 0, 0.236, 0.214, 0.106, 0.362, 0.12);
        ball(v, white, 0, 0.457, 0.214, 0.108);
      }
    }
  }
  return {
    flash,
    group,
    ball,
    box,
    cylinder,
    rod,
    pipe,
    ring,
    piece,
    bake,
    build,
    pickup: (type) => build('pickup' + type, (p) => pickup(p, type)),
    duck: (id = 0, hi = false) => build('duck' + id + hi, (p) => duck(p, id), hi),
    crab: (type = 'normal', hi = false) => build('crab' + type + hi, (p) => crab(p, type), hi),
  };
})();
