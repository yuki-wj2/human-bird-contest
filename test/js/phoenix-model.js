// Local space is Y up, beak along +Z. Bake all stationary details of each
// articulated section into one indexed, vertex-painted mesh per material.
export function createPhoenix(T, mergeGeometries) {
  const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const { PI, sin, cos, abs } = Math;
  const lit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.67 });
  const fire = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.38 });
  const batches = new Map();
  function joint(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    if (parent) parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  function paint(parent, geo, col, mat = lit) {
    geo.deleteAttribute("uv");
    if (col !== null) {
      const c = new T.Color(col),
        colors = [];
      for (let i = 0; i < geo.attributes.position.count; i++) colors.push(c.r, c.g, c.b);
      geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    }
    if (!batches.has(parent)) batches.set(parent, new Map());
    const group = batches.get(parent);
    if (!group.has(mat)) group.set(mat, []);
    group.get(mat).push(geo);
  }
  function oval(g, c, x, y, z, a, b, d, rz = 0, rx = 0, ry = 0, m = lit) {
    const geo = new T.SphereGeometry(1, 14, 10);
    geo.scale(a, b, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    paint(g, geo, c, m);
  }
  function box(g, c, x, y, z, a, b, d) {
    paint(g, new T.BoxGeometry(a, b, d).translate(x, y, z), c);
  }
  function cylinder(g, c, x, y, z, r, h, side = false, m = metal) {
    const geo = new T.CylinderGeometry(r, r, h, 24);
    if (side) geo.rotateZ(PI / 2);
    paint(g, geo.translate(x, y, z), c, m);
  }

  // Sweep elliptical sections. Feather sections taper to a sharp edge with
  // alternating bright and shaded vanes on either side of a raised shaft.
  function sweep(g, rows, feather = false, mat = lit, sides = 16) {
    const pts = rows.map((r) => v(...r)),
      vertices = [],
      colors = [],
      indices = [];
    for (let i = 0; i < rows.length; i++) {
      const [, , , w, h, color] = rows[i],
        c = new T.Color(color);
      const dir = pts[Math.min(i + 1, pts.length - 1)]
        .clone()
        .sub(pts[Math.max(0, i - 1)])
        .normalize();
      const u = feather
        ? v(0, 0, 1).cross(dir).normalize()
        : v(1, 0, 0).addScaledVector(dir, -dir.x).normalize();
      const normal = dir.clone().cross(u);
      for (let j = 0; j < sides; j++) {
        const a = (2 * PI * j) / sides,
          x = cos(a),
          z = sin(a);
        const ridge = feather ? (abs(x) < 0.01 ? 1.36 : 0.81) : 1;
        const point = pts[i]
          .clone()
          .addScaledVector(u, w * x)
          .addScaledVector(normal, h * z * ridge);
        vertices.push(point.x, point.y, point.z);
        const k = feather ? (abs(z) < 0.01 ? 0.42 : abs(x) < 0.01 ? 1.36 : x > 0 ? 0.78 : 1) : 1;
        colors.push(c.r * k, c.g * k, c.b * k);
        if (i) {
          const b = i * sides + j,
            next = i * sides + ((j + 1) % sides);
          indices.push(b - sides, next - sides, b, next - sides, next, b);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    paint(g, geo, null, mat);
  }
  const scarlet = [0x5b0c24, 0xb91817, 0xf23913, 0xff851b];
  const amber = [0x8f1315, 0xe3310a, 0xff8112, 0xffe65c];
  const flame = [0xd71804, 0xff5408, 0xffae0b, 0xfff19a];
  const ruby = [0x480b21, 0x82102a, 0xb41421, 0xf04418];
  const gold = [0xe6570a, 0xff9908, 0xffd531, 0xfff7ba];
  function plume(g, a, b, bow, w, palette = scarlet, mat = lit, thick = 0.33) {
    const rows = [0, 0.17, 0.39, 0.62, 0.8, 0.93, 1].map((q, i) => {
      const p = a.map((x, j) => x + (b[j] - x) * q + bow[j] * (4 * q * (1 - q)));
      const r = w * [0.04, 0.76, 1, 0.82, 0.56, 0.23, 0.004][i];
      return [...p, r, r * thick, palette[[0, 0, 1, 2, 2, 3, 3][i]]];
    });
    sweep(g, rows, true, mat, 8);
  }
  const root = joint(),
    pelvis = joint(root),
    trunk = joint(pelvis);
  const neck = joint(trunk, 0, 0.94, 0.04),
    crest = joint(neck, 0, 0.065, 0);
  const red = 0xc82a19,
    shade = 0x8c161d,
    light = 0xf2461c,
    ink = 0x101421;
  const teal = 0x135260,
    sea = 0x216976,
    trim = 0x092b39,
    brass = 0xffb82c;
  const sides = [-1, 1];
  // Rib cage, fitted singlet, waist and waistband.
  sweep(
    trunk,
    [
      [0, -0.05, 0, 0.18, 0.116, trim],
      [0, 0.08, 0, 0.249, 0.157, teal],
      [0, 0.205, 0, 0.223, 0.141, teal],
      [0, 0.34, 0, 0.245, 0.159, teal],
      [0, 0.51, 0, 0.328, 0.19, teal],
      [0, 0.61, 0, 0.35, 0.197, sea],
      [0, 0.689, 0, 0.337, 0.172, teal],
      [0, 0.773, 0, 0.237, 0.125, trim],
      [0, 0.78, 0, 0.008, 0.008, trim],
    ],
    false,
    lit,
    24,
  );
  oval(trunk, shade, 0, 0.816, 0.011, 0.157, 0.2, 0.133);
  oval(pelvis, ink, 0, 0, 0, 0.272, 0.174, 0.179);
  for (const s of sides) {
    oval(trunk, sea, s * 0.16, 0.59, 0.122, 0.188, 0.129, 0.127, 0.09 * s);
    oval(trunk, teal, s * 0.198, 0.69, 0.03, 0.093, 0.121, 0.165, -0.2 * s);
    oval(trunk, teal, s * 0.159, 0.524, -0.109, 0.167, 0.217, 0.098, -0.34 * s);
    for (let i = 0; i < 3; i++) {
      oval(
        trunk,
        teal,
        s * (0.084 - i * 0.004),
        0.421 - i * 0.117,
        0.134 - i * 0.008,
        0.094 - i * 0.004,
        0.078,
        0.068,
        -0.14 * s,
      );
      oval(trunk, teal, s * (0.208 - i * 0.017), 0.417 - i * 0.096, 0.081, 0.046, 0.093, 0.06, -s * 0.49);
    }
    // Contrast piping around armholes and side panels.
    plume(trunk, [s * 0.258, 0.73, 0.149], [s * 0.305, 0.536, 0.188], [s * 0.035, 0, 0.011], 0.015, [
      trim,
      trim,
      trim,
      trim,
    ]);
    plume(trunk, [s * 0.247, 0.36, 0.068], [s * 0.208, 0.083, 0.085], [-s * 0.024, 0, 0.015], 0.015, [
      trim,
      trim,
      brass,
      brass,
    ]);
  }
  sweep(pelvis, [
    [0, 0.015, 0, 0.269, 0.183, ink],
    [0, 0.041, 0, 0.27, 0.182, 0x303240],
    [0, 0.05, 0, 0.267, 0.182, 0x151729],
    [0, 0.093, 0, 0.254, 0.169, 0x212535],
    [0, 0.097, 0, 0.229, 0.163, 0x10121b],
  ]);
  for (const s of sides) plume(pelvis, [s * 0.055, 0.08, 0.179], [0, 0.028, 0.192], [0, 0, 0], 0.012, gold);

  // Ruff of overlapping hackles wraps around the neck and covers the neckline.
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8,
      x = sin(a),
      z = cos(a),
      drop = Math.pow(Math.max(0, z), 6);
    plume(
      trunk,
      [x * 0.106, 0.923, z * 0.108],
      [x * 0.227, 0.71 - 0.154 * drop, z * 0.24 + 0.033],
      [x * 0.034, 0.011, z * 0.051],
      0.068,
      amber,
    );
    plume(
      trunk,
      [x * 0.101, 0.979, z * 0.109],
      [x * 0.23, 0.758 - 0.118 * drop, z * 0.258 + 0.046],
      [x * 0.035, 0, z * 0.057],
      0.061,
      scarlet,
    );
  }
  oval(neck, red, 0, 0, 0.015, 0.162, 0.168, 0.163);
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      plume(
        neck,
        [s * 0.069, 0.093 - i * 0.026, 0.013],
        [s * (0.244 - i * 0.017), 0.166 - i * 0.09, -0.186 + i * 0.058],
        [s * 0.061, -0.021, 0.063],
        0.068,
        i % 2 ? scarlet : ruby,
      );
      plume(
        neck,
        [s * 0.041, -0.009, 0.13],
        [s * (0.213 - i * 0.031), -0.037 - i * 0.049, 0.025 + i * 0.033],
        [s * 0.04, 0.002, 0.053],
        0.043,
        i < 2 ? amber : scarlet,
      );
    }
    // Dark orbital masks, hot irises and raptor brows.
    oval(neck, 0x340d16, s * 0.083, 0.01, 0.164, 0.091, 0.049, 0.036, 0.34 * s, 0, 0.39 * s);
    oval(neck, 0xff9900, s * 0.087, 0.006, 0.188, 0.065, 0.031, 0.015, 0.31 * s, 0, 0.4 * s, fire);
    oval(neck, 0xfff8ac, s * 0.085, 0.005, 0.197, 0.053, 0.024, 0.013, 0.31 * s, 0, 0.4 * s, fire);
    oval(neck, 0x481320, s * 0.078, 0.005, 0.211, 0.008, 0.021, 0.004, 0.07 * s, 0, 0.4 * s);
    plume(
      neck,
      [s * 0.006, 0.024, 0.207],
      [s * 0.222, 0.132, 0.062],
      [s * 0.008, -0.026, 0.024],
      0.039,
      scarlet,
      lit,
      0.71,
    );
    plume(
      neck,
      [s * 0.015, 0.042, 0.215],
      [s * 0.197, 0.133, 0.084],
      [s * 0.01, -0.026, 0.022],
      0.019,
      flame,
      fire,
    );
    plume(
      neck,
      [s * 0.031, 0.068, 0.153],
      [s * 0.243, 0.235, -0.107],
      [s * 0.029, -0.032, 0.043],
      0.047,
      amber,
    );
  }
  sweep(neck, [
    [0, -0.112, 0.171, 0.002, 0.003, 0x67201c],
    [0, -0.097, 0.191, 0.054, 0.066, 0xd45b0b],
    [0, -0.06, 0.201, 0.079, 0.069, 0x76220e],
    [0, -0.057, 0.202, 0.003, 0.003, 0x320b07],
  ]);
  sweep(
    neck,
    [
      [0, 0.05, 0.138, 0.012, 0.017, 0xff8820],
      [0, 0.008, 0.193, 0.062, 0.052, 0xffec63],
      [0, -0.032, 0.219, 0.082, 0.057, 0xffbf14],
      [0, -0.065, 0.252, 0.054, 0.031, 0xeb7303],
      [0, -0.105, 0.272, 0.023, 0.014, 0xffa818],
      [0, -0.142, 0.263, 0.001, 0.001, 0x842b0d],
    ],
    false,
    lit,
    12,
  );
  for (const s of sides) oval(neck, 0x812419, s * 0.041, -0.011, 0.251, 0.011, 0.005, 0.006, s * 0.49);
  // S-curved fire tongues with bright cores following the same curves.
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.044,
      h = 0.405 - abs(i) * 0.061 + (i % 2) * 0.013;
    for (const core of [false, true]) {
      const z = (core ? 0.028 : 0) + 0.122 - abs(i) * 0.025;
      const rows = [0, 0.18, 0.39, 0.56, 0.73, 0.88, 1].map((q, j) => {
        const r = [0.016, 0.061, 0.069, 0.049, 0.029, 0.017, 0.001][j] * (core ? 0.48 : 1);
        return [
          x * (0.58 + q) + sin(q * 8 + i) * q * 0.043,
          q * h * (core ? 0.83 : 1),
          z - q * 0.28 + sin(q * 7) * 0.038,
          r,
          r * 0.75,
          (core
            ? [0xff8300, 0xffe43a, 0xfff8a5, 0xffd729, 0xff8900, 0xffbc00, 0xffd729]
            : [0xcc2304, 0xf13706, 0xff4a05, 0xff7000, 0xff3d00, 0xff9f00, 0xffe639])[j],
        ];
      });
      sweep(crest, rows, true, fire, 8);
    }
  }

  function wingParts(s) {
    const arm = joint(trunk, s * 0.196, 0.615, -0.148),
      fan = joint(arm, 0.54, 0.421, 0);
    arm.scale.x = s;
    oval(arm, shade, 0.292, 0.149, 0, 0.399, 0.173, 0.103, 0.597);
    for (let i = 0; i < 9; i++) {
      const q = i / 8;
      plume(
        arm,
        [0.014 + q * 0.459, 0.071 + q * 0.37, -0.091],
        [0.165 + q * 0.472, -0.164 + q * 0.22, -0.113],
        [0.063, 0, -0.047],
        0.065,
        i % 2 ? amber : scarlet,
      );
      plume(
        arm,
        [0.08 + q * 0.43, 0.06 + q * 0.31, -0.012],
        [0.156 + q * 0.546, -0.45 + 0.29 * q, -0.083],
        [0.051, 0, 0.059],
        0.091,
        i % 2 ? ruby : scarlet,
      );
      plume(
        arm,
        [q * 0.482, 0.074 + q * 0.31, 0.042],
        [0.182 + q * 0.429, -0.27 + 0.373 * q, 0.054],
        [0.074, 0, 0.054],
        0.075,
        scarlet,
      );
      plume(
        arm,
        [q * 0.473, 0.082 + q * 0.39, 0.069],
        [0.173 + q * 0.452, -0.086 + 0.369 * q, 0.102],
        [0.061, 0, 0.031],
        0.067,
        amber,
      );
    }
    for (let i = 0; i < 11; i++) {
      const q = i / 10,
        x = 1.369 - 1.108 * q * q,
        y = 0.845 - 1.525 * q,
        z = -0.091 + 0.103 * sin(q * 4);
      plume(
        fan,
        [-0.082, -0.127 * q, -0.079],
        [x * 0.611, y * 0.713, z * 0.55 - 0.088],
        [0.072 * q, -0.097 + 0.078 * q, -0.055],
        0.087,
        i % 2 ? amber : scarlet,
      );
      plume(
        fan,
        [-0.086, -0.104 * q, -0.124],
        [x * 0.33, y * 0.389, z * 0.32 - 0.132],
        [0.049 * q, -0.037 + 0.045 * q, -0.035],
        0.069,
        i % 2 ? scarlet : ruby,
      );
      const start = [0.035 - 0.062 * q, -0.147 * q, 0],
        bow = [0.128 * q, -0.188 + 0.143 * q, 0.06];
      plume(fan, start, [x, y, z], bow, 0.122 - 0.025 * q, i % 3 ? scarlet : ruby);
      plume(
        fan,
        [0.047, -0.115 * q, 0.025],
        [x * 0.954, y * 0.95, z + 0.031],
        [bow[0], bow[1] + 0.003, 0.115],
        0.015,
        i < 6 ? flame : amber,
        fire,
      );
      plume(
        fan,
        [0.018, -0.134 * q, 0.022],
        [x * 0.788, y * 0.844, z * 0.6 + 0.061],
        [0.128 * q, -0.159 + 0.123 * q, 0.076],
        0.104,
        i % 2 ? amber : scarlet,
      );
      plume(
        fan,
        [-0.025, -0.104 * q, 0.084],
        [x * 0.553, y * 0.63, z * 0.43 + 0.116],
        [0.099 * q, -0.108 + 0.093 * q, 0.062],
        0.087,
        i % 2 ? scarlet : amber,
      );
      plume(
        fan,
        [-0.041, -0.115 * q, 0.138],
        [x * 0.324, y * 0.436, z * 0.31 + 0.159],
        [0.074 * q, -0.062 + 0.071 * q, 0.035],
        0.068,
        i % 2 ? ruby : scarlet,
      );
    }
    plume(arm, [0, 0, 0.087], [0.573, 0.484, 0.132], [0.026, 0.045, 0.033], 0.073, amber);
    plume(fan, [-0.057, 0.036, 0.075], [0.824, 0.335, -0.054], [0.011, -0.086, 0.125], 0.082, amber);
    plume(fan, [0, 0.053, 0.145], [0.492, 0.269, 0.111], [0.013, -0.081, 0.045], 0.043, flame, fire);
    oval(fan, red, 0.023, -0.038, 0, 0.147, 0.127, 0.127);
    return { arm, fan };
  }
  function limbs(s) {
    const upper = joint(pelvis),
      fore = joint(pelvis),
      hand = joint(pelvis);
    const thigh = joint(root),
      calf = joint(root),
      foot = joint(root);
    oval(upper, shade, 0, -0.172, 0, 0.105, 0.231, 0.108);
    oval(upper, red, 0, -0.038, 0, 0.153, 0.167, 0.148);
    oval(upper, light, 0.022 * s, -0.029, 0.042, 0.128, 0.127, 0.112);
    oval(upper, red, 0.008 * s, -0.215, 0.061, 0.115, 0.165, 0.096, 0.171 * s);
    oval(upper, red, 0.018 * s, -0.205, -0.057, 0.108, 0.174, 0.088, -0.14 * s);
    oval(fore, shade, 0, -0.043, 0, 0.084, 0.121, 0.085);
    oval(fore, red, 0, -0.157, 0, 0.099, 0.178, 0.093);
    oval(fore, light, 0.024 * s, -0.129, 0.019, 0.082, 0.136, 0.076, 0.127 * s);
    for (let i = 0; i < 3; i++) {
      plume(
        fore,
        [s * 0.052, -0.246, -0.027],
        [s * (0.119 + i * 0.018), -0.08 + i * 0.065, -0.04 - i * 0.031],
        [0.015 * s, 0, 0.012],
        0.038,
        i === 2 ? amber : scarlet,
      );
    }
    cylinder(fore, trim, 0, -0.313, 0, 0.082, 0.103);
    for (const y of [-0.269, -0.354]) cylinder(fore, brass, 0, y, 0, 0.084, 0.014);
    oval(hand, shade, 0, 0, 0, 0.09, 0.102, 0.081);
    for (let i = 0; i < 4; i++) {
      oval(hand, red, s * (i - 1.5) * 0.039, -0.017, 0.041, 0.026, 0.068, 0.049);
      oval(hand, light, s * (i - 1.5) * 0.039, 0.011, 0.065, 0.024, 0.035, 0.029);
    }
    oval(hand, red, -0.058 * s, 0.022, 0.074, 0.039, 0.059, 0.041, -s * 0.64);
    oval(thigh, shade, 0, -0.266, 0, 0.12, 0.239, 0.129);
    oval(thigh, red, 0.016 * s, -0.289, 0.029, 0.129, 0.188, 0.121, 0.127 * s);
    oval(thigh, light, -0.012 * s, -0.32, 0.061, 0.088, 0.147, 0.092);
    sweep(thigh, [
      [0, 0.103, 0, 0.089, 0.095, ink],
      [0, 0.018, 0, 0.149, 0.173, ink],
      [0, -0.108, 0, 0.168, 0.188, 0x232638],
      [0, -0.242, 0, 0.166, 0.177, ink],
      [0, -0.261, 0, 0.171, 0.18, 0x343849],
      [0, -0.275, 0, 0.171, 0.18, 0x141421],
      [0, -0.278, 0, 0.12, 0.13, ink],
    ]);
    for (const d of [-1, 1])
      plume(
        thigh,
        [s * 0.133, 0.031, d * 0.064],
        [s * 0.156, -0.263, d * 0.069],
        [0.026 * s, 0, 0],
        0.015,
        amber,
      );
    oval(calf, shade, 0, -0.201, 0, 0.081, 0.259, 0.092);
    oval(calf, red, 0, -0.012, 0.029, 0.091, 0.115, 0.093);
    oval(calf, red, 0, -0.173, -0.044, 0.101, 0.156, 0.094);
    oval(calf, red, 0.009 * s, -0.221, 0.039, 0.065, 0.182, 0.054);
    oval(foot, ink, 0, 0.014, 0, 0.086, 0.132, 0.112);
    oval(foot, 0x202534, 0, -0.033, 0.071, 0.099, 0.079, 0.178);
    oval(foot, 0x090d17, 0, -0.08, 0.068, 0.104, 0.043, 0.191);
    for (let i = 0; i < 3; i++)
      oval(foot, 0x485264, 0, 0.063 - i * 0.023, 0.091 + i * 0.025, 0.067, 0.012, 0.014);
    return { ...wingParts(s), s, upper, fore, hand, thigh, calf, foot };
  }
  const parts = sides.map(limbs),
    tail = joint(pelvis, 0, 0.063, -0.129);
  for (let i = -4; i <= 4; i++) {
    const n = i / 4,
      h = 1 - 0.304 * abs(n);
    const rows = [0, 0.14, 0.31, 0.53, 0.71, 0.84, 0.94, 1].map((q, j) => {
      const w = [0.013, 0.081, 0.101, 0.097, 0.072, 0.047, 0.028, 0.001][j];
      return [
        n * q * 0.771 + q * sin(q * 6 + n * 3) * 0.123,
        -h * q + 0.054 * sin(q * 6),
        -0.931 * q + 0.097 * sin(q * 7) - abs(n) * 0.14,
        w,
        w * 0.42,
        [shade, red, shade, red, light, 0xff710a, 0xffb921, 0xfff899][j],
      ];
    });
    sweep(tail, rows, true, lit, 8);
  }
  const bar = joint(root),
    bench = joint(root),
    cup = joint(pelvis),
    bowl = joint(pelvis),
    rice = joint(bowl),
    seeds = joint(bowl);
  cylinder(bar, 0xc9d5dc, 0, 0, 0, 0.03, 2.344, true);
  box(bench, ink, 0, 0.424, 0.053, 0.545, 0.137, 1.844);
  for (const s of sides) {
    box(bench, 0x51586a, 0, 0.21, 0.69 * s, 0.14, 0.42, 0.124);
    box(bench, ink, 0, 0.042, 0.69 * s, 0.845, 0.084, 0.16);
    for (let i = 0; i < 3; i++) {
      const x = s * (0.809 + i * 0.102),
        r = 0.285 - i * 0.036;
      cylinder(bar, 0x1b2231, x, 0, 0, r, 0.098, true);
      cylinder(bar, 0x495162, x + 0.049 * s, 0, 0, r - 0.016, 0.008, true);
      cylinder(bar, ink, x + 0.054 * s, 0, 0, r - 0.039, 0.008, true);
    }
    cylinder(bar, brass, 1.088 * s, 0, 0, 0.079, 0.061, true);
  }
  cylinder(cup, 0xd5eaee, 0, 0, 0, 0.086, 0.254);
  cylinder(cup, teal, 0, 0.126, 0, 0.092, 0.049);
  cylinder(cup, brass, 0, 0.16, 0, 0.037, 0.037);
  sweep(bowl, [
    [0, -0.086, 0, 0.003, 0.003, teal],
    [0, -0.081, 0, 0.066, 0.066, teal],
    [0, -0.046, 0, 0.113, 0.113, 0xf8f5f1],
    [0, 0.023, 0, 0.159, 0.159, 0xf8f5f1],
    [0, 0.031, 0, 0.166, 0.166, brass],
    [0, 0.036, 0, 0.149, 0.149, trim],
  ]);
  oval(rice, 0xfffaf3, 0, 0.036, 0, 0.151, 0.089, 0.151);
  oval(seeds, 0xba5c1a, 0, 0.036, 0, 0.151, 0.063, 0.151);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4,
      r = 0.129 * Math.sqrt(i / 14);
    oval(seeds, i % 2 ? brass : 0xffde93, sin(a) * r, 0.094 - r * 0.192, cos(a) * r, 0.024, 0.023, 0.029);
    oval(rice, i % 3 ? 0xfffaf3 : 0x4d8532, sin(a) * r, 0.117 - r * 0.26, cos(a) * r, 0.022, 0.022, 0.019);
  }
  for (const [parent, mats] of batches) {
    for (const [mat, geos] of mats) {
      const mesh = new T.Mesh(mergeGeometries(geos), mat);
      mesh.castShadow = true;
      parent.add(mesh);
    }
  }
  batches.clear();

  // Two-bone solver. Project the bend pole onto the plane normal to the
  // target, keeping the hands locked to the bar and feet planted.
  const basis = new T.Matrix4();
  function bone(part, from, to, length) {
    part.position.copy(from);
    const y = from.clone().sub(to);
    part.scale.y = y.length() / length;
    y.normalize();
    const z = v(1, 0, 0).cross(y).normalize();
    basis.makeBasis(y.clone().cross(z), y, z);
    part.quaternion.setFromRotationMatrix(basis);
  }
  function solve(a, b, start, end, pole, len) {
    const axis = end.clone().sub(start),
      d = axis.length();
    axis.normalize();
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const middle = start
      .clone()
      .lerp(end, 0.5)
      .addScaledVector(pole, Math.sqrt(Math.max(0.001, len * len - d * d * 0.25)));
    bone(a, start, middle, len);
    bone(b, middle, end, len);
  }
  function pose(k, p, t) {
    const fly = k === "fly",
      run = k === "run" || k === "event",
      pull = k === "pull",
      squat = k === "squat",
      press = k === "bench";
    const win = k === "victory" || k === "evolve",
      work = k === "work",
      sleep = k === "sleep",
      eat = ["meal", "protein", "birdfood"].includes(k);
    const cycle = p * PI * 2,
      rep = p,
      breath = sin(t * 2.8);
    const step = fly ? 2 * p - 1 : sin(cycle),
      hover = 0.025 * sin(t * 3.1);
    const y = fly
      ? 1.25 + 0.061 * step
      : win
        ? 1.346 + hover
        : press
          ? 0.687
          : pull
            ? 1.338 + 0.555 * rep
            : squat
              ? 1.083 - 0.437 * rep
              : run
                ? 1.038 + 0.084 * abs(step)
                : 1.085;
    const pitch = fly ? 1.35 : press ? -PI / 2 : 0;
    pelvis.position.set(0, y, fly ? 0.048 : press ? 0.317 : squat ? -0.236 * rep : 0);
    pelvis.rotation.x = pitch;
    trunk.rotation.set(
      pull ? -0.085 * sin(PI * rep) : run ? 0.247 : squat ? 0.212 * rep : fly ? 0.079 : -0.031 + 0.014 * breath,
      run ? -0.209 * step : 0.031 * sin(t * 1.3),
      0,
    );
    trunk.position.y = 0.011 * breath;
    trunk.scale.x = 1 + 0.012 * breath;
    neck.rotation.set(
      fly
        ? -1.515
        : run
          ? -0.182
          : squat
            ? -0.189 * rep
            : k === "sleep"
              ? 0.49
              : win
                ? -0.124
                : 0.034 * breath,
      run ? 0.19 * step : 0.124 * sin(t * 1.391),
      0.024 * sin(t * 1.61),
    );
    crest.rotation.set(-0.079 + 0.084 * sin(t * 8), 0.049 * cos(t * 6), 0.071 * sin(t * 5));
    crest.scale.y = 1 + 0.061 * sin(t * 9);
    tail.rotation.set(
      sleep
        ? -0.092
        : fly
          ? -0.81
          : press
            ? -0.82
            : squat
              ? 0.76 * rep
              : win
                ? 0.447
                : 0.156 + 0.068 * breath,
      0.16 * sin(t * 1.83),
      0.161 * sin(t * 2.3) + 0.198,
    );
    bar.visible = press || squat;
    cup.visible = k === "protein";
    bowl.visible = eat && !cup.visible;
    rice.visible = k === "meal";
    seeds.visible = k === "birdfood";
    tail.scale.z = sleep ? 0.2 : 1;
    bench.visible = press;
    bar.position.set(
      0,
      press ? y + 0.744 - 0.388 * rep : y + 0.728,
      press ? -0.261 : pelvis.position.z - 0.103 + 0.15 * rep,
    );
    for (const { s, upper, fore, hand, thigh, calf, foot, arm, fan } of parts) {
      const wave = sin(t * 2.6);
      arm.rotation.order = "YXZ";
      arm.rotation.x = fly ? -0.811 : press ? 0.085 : 0;
      arm.rotation.y =
        s * (fly ? 0.618 * step - 0.036 : press ? 0.041 : win ? 0.03 + 0.084 * wave : 0.296 + 0.044 * wave);
      arm.rotation.z =
        s * (fly ? -0.428 : win ? 0.006 + 0.042 * wave : press ? -0.42 : -0.189 + 0.031 * wave);
      fan.rotation.z = fly
        ? -0.367 + 0.136 * step
        : press
          ? -0.284
          : win
            ? -0.04 + 0.074 * sin(t * 2.6 - 0.64)
            : squat || run
              ? -1.649 + 0.048 * step
              : -1.594 + 0.075 * sin(t * 2.6 - 0.46);
      fan.rotation.y = fly ? 0.204 * step : -0.036 + 0.067 * wave;
      arm.scale.set(s, 1, sleep ? 0.62 : 1);
      if (sleep) {
        arm.rotation.y = -0.029 * s;
        arm.rotation.z = -0.25 * s;
        fan.rotation.set(0, 0, -1.79);
      }
      const f = run ? s * step : 0;
      const ankle = foot.position.set(
        s * (squat ? 0.293 + 0.137 * rep : win ? 0.347 : run ? 0.147 : press ? 0.327 : 0.232),
        fly
          ? y - 0.27 + 0.086 * s
          : win
            ? y - (s < 0 ? 0.702 : 1.067)
            : pull
              ? y - 0.861
              : run
                ? 0.125 + 0.311 * Math.max(0, -f)
                : 0.123,
        fly
          ? -0.941
          : press
            ? 0.975
            : pull
              ? -0.532
              : win
                ? s < 0
                  ? -0.194
                  : -0.078
                : run
                  ? 0.517 * f
                  : squat
                    ? 0.13
                    : 0.044 * s,
      );
      foot.rotation.set(fly ? 1.51 : win || pull ? 0.74 : run ? 0.71 * Math.max(0, -f) : 0, s * 0.196, 0);
      const hip = v(s * 0.137, 0, 0).add(pelvis.position);
      solve(
        thigh,
        calf,
        hip,
        ankle,
        v(s * (squat ? 0.405 : 0.109), press || fly ? 1 : 0, press ? 0.19 : 1),
        0.485,
      );
      const shoulder = v(s * 0.354, 0.673, 0)
        .applyQuaternion(trunk.quaternion)
        .add(trunk.position);
      const palm = hand.position;
      palm.set(s * 0.404, 0.012 + 0.016 * breath, 0.197);
      if (win) palm.set(s * 0.709, 0.266 + 0.056 * wave, 0.399);
      if (fly) palm.set(s * 0.744, 0.095, 0.144);
      if (run) palm.set(s * 0.413, 0.304 + 0.133 * f, 0.216 - 0.453 * f);
      if (pull) palm.set(s * 0.52, 2.68 - y, 0.31);
      if (work) palm.set(s * 0.396, 1.28 - y, 0.621);
      if (press || squat)
        palm
          .copy(bar.position)
          .sub(pelvis.position)
          .applyQuaternion(pelvis.quaternion.clone().invert())
          .setX(s * 0.609);
      if (eat && s < 0) {
        palm.set(s * (0.309 - 0.235 * rep), 0.357 + 0.416 * rep, 0.431 - 0.042 * rep);
        cup.position.copy(palm).add(v(0.079, 0.051, 0.041));
        cup.scale.setScalar(1.22);
        bowl.position.copy(palm).add(v(0.074, 0.133, 0.013));
        bowl.rotation.x = -0.324 * rep;
        cup.rotation.x = -0.873 * rep;
      }
      const pole = pull
        ? v(0.92 * s, -0.89, -0.35)
        : squat
          ? v(s * 0.108, -1, 0.216)
          : press
            ? v(s * 0.707, 0, -1)
            : v(s * (win ? 0.019 : 0.633), -1, -0.804);
      solve(upper, fore, shoulder, palm, pole, 0.377);
      if (press || pull || squat) hand.rotation.set(press ? PI * 0.5 : PI, 0, 0);
      else hand.quaternion.copy(fore.quaternion);
    }
  }
  pose("idle", 0, 0);
  return { root, pose };
}
