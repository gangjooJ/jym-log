// Sculpted cross sections in cm. A single continuous mesh per body segment
// carries both relief and the selectable muscle regions.
function anatomySurface(T, muscles) {
  const { abs, exp, sin, cos, PI } = Math;
  const bell = (x) => exp(-x * x);
  const windowAt = (x, lo, hi, fade) => Math.max(0, Math.min(1, (x - lo) / fade, (hi - x) / fade));
  const base = new T.Color(0xd9d6d3),
    flesh = new T.Color(0xd9bab3);
  function section(rows, y) {
    let i = 0;
    while (i < rows.length - 2 && y > rows[i + 1][0]) i++;
    const a = rows[Math.max(0, i - 1)],
      b = rows[i],
      c = rows[i + 1],
      d = rows[Math.min(rows.length - 1, i + 2)];
    const span = c[0] - b[0],
      t = (y - b[0]) / span;
    return [1, 2, 3].map((k) => {
      const v0 = b[k] || 0,
        v1 = c[k] || 0;
      const m0 = (span * (v1 - (a[k] || 0))) / (c[0] - a[0]);
      const m1 = (span * ((d[k] || 0) - v0)) / (d[0] - b[0]);
      return v0 + (v1 - v0) * t * t * (3 - 2 * t) + t * (1 - t) * ((1 - t) * m0 - t * m1);
    });
  }

  // The shaping function gives radial displacement, region, shading and tint.
  function sculpt(parent, rows, shape, forward = 1, side = 1, n = 48, count = 58, openStart = false) {
    const pos = [],
      rgb = [],
      idx = [],
      regions = [],
      tones = [];
    const start = rows[0][0],
      end = rows[rows.length - 1][0];
    for (let i = 0; i <= count; i++) {
      const y = start + ((end - start) * i) / count;
      const [w, d, z] = section(rows, y);
      for (let j = 0; j < n; j++) {
        const a = (j / n - 0.5) * 2 * PI;
        const [lift, id, shade = 1, tint = 0] = shape(y, a * side, abs(w * sin(a)));
        const r = lift * windowAt(y, start - (openStart ? 2 : 0), end, 1.25);
        pos.push((w + r) * sin(a), y, z + forward * (d + r) * cos(a));
        const tone = Math.max(0.36, shade) * (1 + 0.013 * sin(13 * a + 3 * y) * sin(59 * a - y));
        const c = base.clone().lerp(flesh, tint).multiplyScalar(tone);
        rgb.push(c.r, c.g, c.b);
        tones.push(tone);
        regions.push(id);
        if (i) {
          const k = i * n + j,
            l = i * n + ((j + 1) % n);
          if (forward > 0) idx.push(k - n, l - n, k, k, l - n, l);
          else idx.push(k - n, k, l, l, l - n, k - n);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.83 }));
    // Blend role colors across region boundaries to avoid jagged highlight edges.
    const borders = [];
    regions.forEach((id, i) => {
      const col = i % n;
      const neighbors = [
        col ? i - 1 : i + n - 1,
        col < n - 1 ? i + 1 : i - n + 1,
        i >= n ? i - n : i,
        i + n < regions.length ? i + n : i,
      ];
      if (neighbors.some((k) => regions[k] !== id)) borders.push([i, neighbors]);
    });
    m.userData = { regions, tones, rgb, borders };
    parent.add(m);
    muscles.push(m);
    return m;
  }

  function trunk(body) {
    const mesh = sculpt(
      body,
      [
        [9, 14.76, 10.55],
        [16, 13.8, 9.8],
        [23, 14.6, 10.1],
        [32, 17.3, 11.1],
        [39, 19, 11.5],
        [45, 20.7, 11.3],
        [50, 21.4, 10.5],
        [53, 20.4, 9.4],
        [55, 16.4, 8.2],
        [58, 9.1, 6.7],
        [61, 6.3, 6],
        [67, 5.8, 5.5, 1],
        [71, 3, 3, 1],
      ],
      (y, a, x) => {
        const u = abs(a),
          back = PI - u;
        let lift = 0,
          shade = 1,
          id = "",
          tint = 0;
        if (u < PI / 2) {
          const bottom = 37.2 + 4.7 * (u - 0.41) ** 2;
          const chest = windowAt(y - bottom, -1, 16.3 - 2.5 * u, 3.47) * windowAt(u, 0.01, 1.26, 0.37);
          const groove = bell((y - bottom) / 0.76) * windowAt(u, 0, 1.29, 0.22);
          const mid = bell(x / 0.83) * windowAt(y, 10, 53, 3);
          const ab = windowAt(y, 8, 38, 3) * windowAt(x, 0.1, 8.2, 2.9);
          const cut =
            ab *
            (bell((y - 30 + 0.04 * x) / 0.65) +
              bell((y - 23 - 0.08 * x) / 0.63) +
              bell((y - 16 - 0.15 * x) / 0.67));
          const edge = bell((x - 8.1 + 0.004 * (y - 27) ** 2) / 0.8) * windowAt(y, 10, 36, 4);
          const rib = windowAt(u, 0.51, 1.52, 0.3) * windowAt(y, 19, 38, 5);
          const lines = rib * (0.5 + 0.5 * cos(1.56 * y - 9 * u));
          const collar = bell((y - 52.2 - 1.6 * u) / 0.64) * windowAt(u, 0, 1.25, 0.25);
          const neck = bell((x - 2 - 0.48 * (y - 54)) / 1.3) * windowAt(y, 53, 65, 2);
          const navel = bell(x / 0.7) * bell((y - 17) / 0.85);
          lift =
            chest * (1.13 + 1.38 * bell((y - 42) / 6)) -
            0.34 * groove -
            0.62 * mid +
            1.12 * ab -
            0.54 * cut -
            0.45 * edge +
            0.46 * lines +
            0.51 * collar +
            0.85 * neck -
            0.52 * navel;
          shade =
            1 -
            0.28 * mid -
            0.22 * groove -
            0.22 * cut -
            0.18 * edge -
            0.1 * lines -
            0.44 * navel -
            0.09 * neck;
          if (chest > 0.15) {
            id = "pec";
            tint = 0.53 + 0.055 * cos(4 * y + 14 * u);
          } else if (ab > 0.13) id = "abs";
          else if (y < 36 && y > 10 && x > 7) id = "oblique";
        } else {
          const valley = bell(back / 0.075) * windowAt(y, 7, 61, 4);
          const lat = windowAt(back, 0.22 + 0.018 * (y - 15), 1.66, 0.24) * windowAt(y, 12, 49, 9);
          const trap = windowAt(back, 0, 0.16 + 0.039 * (y - 30), 0.26) * windowAt(y, 26, 62, 7);
          const erector = bell((back - 0.26) / 0.2) * windowAt(y, 6, 43, 7);
          lift = 1.78 * lat + 1.61 * trap + 1.23 * erector - 1.12 * valley;
          shade =
            1 -
            0.37 * valley -
            0.18 * bell((back - 0.23 - 0.018 * (y - 15)) / 0.075) * windowAt(y, 21, 47, 8);
          id = trap > 0.46 ? "traps" : lat > 0.22 ? "lat" : erector > 0.22 ? "spine" : "";
          tint = 0.25 * (lat + trap);
        }
        return [lift, id, shade, tint];
      },
      1,
      1,
      skinningSegments.trunk,
      106,
    );
    // Continuous skinning between the pelvic rim and the rib cage, plus
    // clavicle and neck motion. Use the same anchors as the arm IK solver.
    const g = mesh.geometry,
      pos = g.attributes.position,
      bind = pos.array.slice();
    const blend = [];
    for (let k = 0; k < pos.count; k++) {
      const x = Math.abs(pos.getX(k)),
        y = pos.getY(k);
      const shoulder = T.MathUtils.smoothstep(y, 30, 52) * T.MathUtils.smoothstep(x, 3, 18);
      blend.push([
        1 - T.MathUtils.smoothstep(y, 9, 37),
        shoulder,
        T.MathUtils.smoothstep(y, 54, 65),
        windowAt(y, 9, 49, 18),
      ]);
    }
    mesh.name = "trunk";
    return { mesh, update };
    function update(tilt, lift, reach, neck, arch) {
      const c = cos(tilt),
        s = sin(tilt);
      for (let k = 0; k < pos.count; k++) {
        const [hip, shoulder, head, back] = blend[k],
          y = bind[3 * k + 1],
          z = bind[3 * k + 2];
        pos.setXYZ(
          k,
          bind[3 * k],
          y + hip * ((c - 1) * y - s * z) + shoulder * lift,
          z + hip * ((c - 1) * z + s * y) + shoulder * reach + head * neck + back * arch,
        );
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
      g.boundingSphere = null;
    }
  }

  function face(head) {
    sculpt(
      head,
      [
        [0, 0.5, 1, 6],
        [1, 3, 3.2, 5.3],
        [3.6, 5.6, 6.1, 2.4],
        [6, 6.5, 7.6, 1.2],
        [9, 7.25, 8.8, 0.2],
        [12, 7.5, 9.2, -0.25],
        [15, 7.65, 9.3, -0.55],
        [18, 7.15, 8.6, -0.8],
        [20.8, 5.35, 6.5, -0.9],
        [22.1, 3.1, 4, -1],
        [22.7, 0.05, 0.06, -1],
      ],
      (y, a, x) => {
        if (abs(a) > 1.52) return [0, ""];
        const eye = bell((x - 3.03) / 1.66) * bell((y - 10.7) / 1.04);
        const lid = bell((x - 3) / 1.33) * bell((y - 10.64 - 0.065 * x) / 0.29);
        const brow = bell((x - 3.1) / 2.53) * bell((y - 12.48 + 0.12 * x) / 0.79);
        const nose = bell(x / 1.09) * (1.52 * bell((y - 9.2) / 2.6) + 1.08 * bell((y - 7.84) / 0.89));
        const cheek = bell((x - 4.3) / 2) * bell((y - 9.3) / 1.4);
        const mouth = bell(x / 2.15) * bell((y - 4.7 + 0.09 * x) / 0.34);
        const lips = bell(x / 1.97) * bell((y - 4.75) / 0.89);
        return [
          nose +
            0.68 * brow -
            0.68 * eye +
            0.79 * cheek +
            0.56 * lips -
            0.31 * mouth +
            0.5 * bell(x / 2) * bell((y - 1.8) / 1.26),
          "",
          1 - 0.33 * eye - 0.76 * lid - 0.65 * mouth - 0.23 * bell((y - 7.1) / 0.48) * bell(x / 1.47),
        ];
      },
      1,
      1,
      104,
      88,
    );
  }

  function legShape(y, a) {
    const patella = 1.02 * bell(a / 0.7) * bell((y - 43.5) / 3.5);
    if (y >= 44) {
      const calf = bell((y - 58 + 2 * sin(a)) / 9) * bell((PI - abs(a)) / 0.95);
      const bone = bell((a + 0.2) / 0.33) * windowAt(y, 48, 83, 6);
      return [
        1.5 * calf + 0.52 * bone + patella,
        calf > 0.15 ? "calves" : "",
        1 - 0.15 * calf * bell((PI - abs(a)) / 0.15) - 0.16 * bell((y - 47) / 1.02) * bell(a / 0.87),
        0.58 * calf,
      ];
    }
    const u = abs(a),
      quad = windowAt(y, 8, 41, 6);
    const split = quad * bell((u - 0.49 + 0.015 * (y - 25) + 0.12 * sin(a)) / 0.103);
    const outer = bell((a - 0.91) / 0.64) * bell((y - 24) / 10.2);
    const inner = bell((a + 0.67) / 0.52) * bell((y - 33) / 6);
    const centre = bell((a - 0.12) / 0.46) * bell((y - 24) / 11.5);
    const ham = bell((PI - u) / 0.91) * bell((y - 23) / 11);
    const medial = -1.04 - 0.58 * T.MathUtils.smoothstep(y, 17, 32);
    const adductor = a < medial && a > -2.34 + 0.68 * T.MathUtils.smoothstep(y, 21, 35) && y < 35;
    const channel = bell((a - medial) / 0.12) * windowAt(y, 9, 33, 6);
    const band = bell((a - 1.68) / 0.17) * quad;
    const hamSplit = bell((u - 3.04 + 0.017 * (y - 25)) / 0.145) * quad;
    const id =
      y > 39 - 3.3 * bell((u - 1.6) / 0.6) - 2.1 * bell((u - 3.07) / 0.54) || (a > 1.54 && a < 1.85)
        ? ""
        : adductor
          ? "adductors"
          : u < 1.64
            ? "quads"
            : "hams";
    return [
      patella +
        1.42 * outer +
        1.48 * inner +
        centre +
        1.31 * ham -
        0.43 * split -
        0.38 * channel -
        0.28 * band -
        0.35 * hamSplit,
      id,
      1 - 0.28 * split - 0.22 * channel - 0.19 * band - 0.19 * hamSplit,
      0.64 * quad,
    ];
  }

  function limbs(scene, s) {
    const upper = sculpt(
      scene,
      [
        [-4.4, 0.1, 0.1],
        [-3.4, 3.6, 3.88],
        [-1.45, 5.8, 6.2],
        [3, 7.1, 7.5],
        [9, 6.2, 6.45],
        [14, 5.45, 6.4],
        [19, 5.15, 6.12],
        [25, 4.1, 4.51],
        [29, 3.91, 3.97],
        [30.5, 3.86, 3.84],
        [33, 4.17, 4.3],
        [36, 4.89, 4.72],
        [39, 5, 4.55],
        [44.5, 4.29, 3.95],
        [51.5, 3.13, 3.01],
        [55, 3.13, 3.13],
        [59, 3.25, 3.25],
        [61.25, 3.25, 3.25],
        [62.6, 0.12, 0.12],
      ],
      (y, a) => {
        if (y >= 30.5) {
          const line = windowAt(y, 31, 52, 6) * (0.5 + 0.5 * cos(5 * a + 0.23 * y));
          return [0.43 * line, y > 33 && y < 54 ? "forearm" : "", 0.94 + 0.06 * line, 0.16];
        }
        const u = abs(a),
          limit = 8 + 4.6 * sin(a) + 0.75 * cos(a);
        const seam = bell((y - limit) / 1.1);
        const b = bell((y - 16.4) / 7.2) * bell(a / 0.71);
        const tri = bell((y - 15) / 8.5) * bell((PI - u) / 0.95);
        const div = bell((u - 0.94 - 0.013 * (y - 16)) / 0.13) * windowAt(y, 9, 27, 4);
        const id =
          y < limit
            ? "delt"
            : y > 27
              ? ""
              : u < 0.94
                ? "biceps"
                : a > 0 && a < 1.87
                  ? "brachialis"
                  : "triceps";
        return [
          1.34 * b + 1.1 * tri - 0.42 * div - 0.34 * seam + 0.63 * bell((y - 4) / 5),
          id,
          1 - 0.19 * seam - 0.21 * div,
          0.58 * (b + tri) + 0.14,
        ];
      },
      -1,
      s,
      44,
      99,
    );
    const lower = sculpt(
      scene,
      [
        [17.25, 8.92, 10.1],
        [21, 8.85, 9.75],
        [27, 7.9, 8.87],
        [33, 6.46, 7.1],
        [38, 5.3, 5.93],
        [42, 5.02, 5.12],
        [44, 4.91, 5.07],
        [48, 4.54, 4.74],
        [54, 5.76, 6.31, 1.02],
        [59, 5.85, 6.51, 1.26],
        [66, 4.95, 5.52, 1.07],
        [75, 3.29, 3.77, 0.62],
        [82, 2.85, 3.57],
        [87, 3.24, 3.65],
        [90, 2.12, 2.38],
        [91, 0.1, 0.1],
      ],
      legShape,
      -1,
      s,
      skinningSegments.leg,
      112,
      true,
    );
    return { arm: bindLimb(upper, 30.5), leg: bindLimb(lower, 44), lower };
  }

  return { trunk, face, limbs };
}
