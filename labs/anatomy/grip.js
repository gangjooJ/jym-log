// The grip origin is the shaft axis. +Y extends from wrist to knuckles,
// +Z is the dorsum. Mirroring X and Z changes from overhand to underhand.
function makeGrip(T, parent, side) {
  const palm = new T.Group();
  palm.name = "grip";
  parent.add(palm);
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    side: T.DoubleSide,
  });
  const color = new T.Color(0xded8d3);

  // Sweep a tapered section along a digit, with a moving frame to follow
  // the knuckles and a little shading on the palmar creases.
  function digit(name, points) {
    const vertices = [],
      rgb = [],
      idx = [],
      n = 16;
    const P = new T.Vector3(),
      dir = P.clone(),
      across = P.clone(),
      normal = P.clone(),
      v = P.clone();
    const rings = (points.length - 1) * 4;
    for (let i = 0; i <= rings; i++) {
      const segment = Math.min(Math.floor(i / 4), points.length - 2),
        t = i / 4 - segment;
      const a = points[Math.max(segment - 1, 0)],
        b = points[segment],
        c = points[segment + 1],
        d = points[Math.min(segment + 2, points.length - 1)];
      const row = b.map(
        (val, k) =>
          val +
          0.5 *
            t *
            (c[k] -
              a[k] +
              t * (2 * a[k] - 5 * val + 4 * c[k] - d[k] + t * (-a[k] + 3 * val - 3 * c[k] + d[k]))),
      );
      const [x, y, z, w, r, light] = row;
      P.set(x, y, z);
      dir
        .set(
          ...[0, 1, 2].map(
            (k) =>
              c[k] -
              a[k] +
              2 * t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) +
              3 * t * t * (-a[k] + 3 * b[k] - 3 * c[k] + d[k]),
          ),
        )
        .normalize();
      if (!i) across.set(1, 0, 0);
      across.addScaledVector(dir, -across.dot(dir)).normalize();
      normal.crossVectors(dir, across);
      for (let j = 0; j < n; j++) {
        const u = (j * Math.PI * 2) / n;
        v.copy(P)
          .addScaledVector(across, w * Math.cos(u))
          .addScaledVector(normal, r * Math.sin(u));
        // Flatten the pads against the 1.55 cm shaft in grip space.
        // The pulley uses a proportionally larger local grip.
        const distance = Math.hypot(v.y, v.z);
        if (distance < 2.18) {
          const pad = 1.56 + 0.62 * ((distance - 1.56) / 0.62) ** 2;
          const scale = (distance < 1.56 ? 1.56 : pad) / distance;
          v.y *= scale;
          v.z *= scale;
        }
        vertices.push(v.x, v.y, v.z);
        const shade = light * (1 - 0.17 * Math.cos(u) ** 6);
        rgb.push(color.r * shade, color.g * shade, color.b * shade);
        const k = i * n + j,
          l = i * n + ((j + 1) % n);
        if (i) idx.push(k - n, l - n, k, k, l - n, l);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(g, material);
    m.name = name;
    palm.add(m);
  }

  // Ring positions differ along the bar and the little finger closes less.
  ["index", "middle", "ring", "little"].forEach((name, i) => {
    const x = side * [-3.02, -0.93, 1.14, 3.04][i];
    const w = [1.076, 1.1, 1.048, 0.948][i],
      r = [1, 0.99, 0.94, 0.83][i];
    const offset = [0, 0.17, -0.04, -0.45][i];
    const points = [
      [-3.4, 2.15, 0.23, 0.25, 0.91],
      [-1.32, 2.62, 1, 1, 0.97],
      [0.23, 2.83, 1.03, 1.11, 1],
      [1.55, 2.36, 0.98, 1, 0.91],
      [2.45, 1.48, 0.96, 0.94, 0.95],
      [2.73, 0.55, 0.97, 1, 0.99],
      [2.57, -0.39, 0.9, 0.88, 0.88],
      [2.13, -1.51, 0.91, 0.92, 0.96],
      [1.33, -2.22, 0.9, 0.9, 0.99],
      [0.46, -2.44, 0.85, 0.79, 0.91],
      [-0.69, -2.37, 0.82, 0.78, 0.97],
      [-1.34, -2.19, 0.68, 0.63, 0.94],
      [-1.69, -2.13, 0.4, 0.42, 0.88],
      [-1.79, -2.04, 0.04, 0.04, 0.79],
    ];
    digit(
      name,
      points.map(([y, z, width, depth, tone], k) => {
        const tip = Math.max(0, (k - 8) / 4);
        return [x * (1 - 0.065 * tip), y + offset * (1 - 3 * tip), z, width * w, depth * r, tone];
      }),
    );
  });
  // Opposed thumb wraps around the near side, resting across the index finger.
  digit(
    "thumb",
    [
      [-0.97, -6.96, 1, 0.18, 0.18, 0.9],
      [-1.61, -5.84, 0.97, 1.32, 1.24, 0.99],
      [-2.13, -4.96, 0.85, 1.94, 1.75, 0.97],
      [-2.79, -4.05, -0.04, 2.03, 1.98, 1],
      [-3.57, -3.19, -1.62, 1.7, 1.49, 0.96],
      [-3.75, -2, -3.04, 1.29, 1.17, 0.92],
      [-3.12, -1.15, -3.84, 1.14, 1.11, 1],
      [-1.99, -0.45, -4.05, 1.05, 1.06, 0.93],
      [-0.96, 0.17, -3.98, 1, 0.94, 0.97],
      [-0.36, 0.46, -3.85, 0.68, 0.69, 0.98],
      [-0.06, 0.56, -3.8, 0.13, 0.16, 0.91],
    ].map(([x, ...tail]) => [x * side, ...tail]),
  );
  return palm;
}
