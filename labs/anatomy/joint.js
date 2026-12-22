// Deform a single indexed sleeve per limb. Rings on opposite sides of the
// joint share the same topology throughout flexion. All distances are in cm.
function bindLimb(mesh, length) {
  const T = THREE,
    V = (...args) => new T.Vector3(...args);
  const g = mesh.geometry,
    pos = g.attributes.position,
    rest = pos.array.slice();
  const arm = length === 30.5;
  mesh.name = arm ? "arm-skin" : "leg-skin";
  // Positions are in world space and move outside the rest-pose bounds.
  mesh.frustumCulled = false;
  const axis = V(),
    out = V(),
    tangent = V(),
    fold = V(),
    hinge = V(),
    delta = V(),
    x = V(),
    z = V(),
    normal = V();
  const wristY = V(),
    wristZ = V(),
    roll = V(),
    across = V(1, 0, 0);
  return function update(root, joint, end, bone, grip) {
    axis.subVectors(joint, root).normalize();
    out.subVectors(end, joint).normalize();
    tangent.addVectors(axis, out).normalize();
    hinge.crossVectors(axis, out);
    x.set(1, 0, 0).applyQuaternion(bone.quaternion);
    z.set(0, 0, 1).applyQuaternion(bone.quaternion);
    if (hinge.lengthSq() < 1e-10) hinge.copy(x);
    hinge.normalize();
    fold.crossVectors(hinge, tangent);
    const c = tangent.dot(axis),
      sn = Math.max(0, out.dot(fold));
    const topScale = joint.distanceTo(root) / length,
      bottomScale = joint.distanceTo(end) / length;
    const radius = arm ? 3.95 : 5.1;
    if (arm) {
      wristY.set(0, 1, 0).applyQuaternion(grip.quaternion);
      wristZ.crossVectors(across, wristY);
    }
    for (let k = 0; k < pos.count; k++) {
      const j = k * 3,
        y = rest[j + 1] - length,
        sign = y < 0 ? -1 : 1;
      const s = Math.abs(y) * (y < 0 ? topScale : bottomScale);
      normal
        .copy(x)
        .multiplyScalar(rest[j])
        .addScaledVector(z, rest[j + 2] * (y < 0 ? bone.scale.z : 1));
      const lateral = normal.dot(hinge);
      const h = normal.dot(fold) / c;
      // Work in the bisector plane. Round the outside and compress the
      // inner crease without letting either half cross the joint plane.
      const bend = Math.tanh(s / radius);
      const inside = Math.max(h, 0),
        outside = Math.min(h, 0);
      const compression = inside * sn;
      const along = s * c - outside * sn * bend - (compression * s * c) / (s * c + compression + 0.01);
      const radial =
        s * sn * bend +
        h * c +
        (1 - c) * h * (1 - bend * bend) +
        inside * sn * sn * 0.44 * Math.exp(-s / radius);
      delta
        .copy(hinge)
        .multiplyScalar(lateral)
        .addScaledVector(tangent, sign * along)
        .addScaledVector(fold, radial);
      // Blend back to the rigid frame beyond the fold. Include parallel
      // transport of the cross section to keep the wrist from twisting.
      const blend = T.MathUtils.smoothstep(s, radius * 1.9, radius * 4.5);
      if (blend > 0) {
        roll
          .copy(hinge)
          .multiplyScalar(lateral)
          .addScaledVector(tangent, -sign * h * sn)
          .addScaledVector(fold, h * c);
        normal.copy(roll).addScaledVector(sign > 0 ? out : axis, sign * s);
        delta.lerp(normal, blend);
      }
      delta.add(joint);
      if (arm && y + length < 9) {
        // Keep the medial edge of the deltoid over the shoulder girdle
        // instead of spinning the cap entirely away from the torso.
        const anchor = 1 - T.MathUtils.smoothstep(y + length, -4, 9);
        const side = Math.sign(root.x);
        delta.x -= side * anchor * (1.6 + 0.85 * axis.y);
        delta.y += anchor * (0.52 + 0.44 * axis.y);
      }
      if (arm && y > 18) {
        // The wrist narrows, flares into the metacarpals, then hugs the
        // back of the handle. Local X remains parallel to the handle.
        const d = (y - length) * bottomScale,
          R = grip.userData.radius;
        const hand = T.MathUtils.smoothstep(d, -7.5, -1);
        const cap = Math.sqrt(Math.max(0.001, 1 - Math.max(d, 0) ** 2 / 4.42));
        const width = (3.02 + 1.21 * hand) * cap,
          depth = (2.19 - 1.02 * hand) * cap;
        // Map the transported normal into the wrist plane by the shortest rotation.
        const dot = roll.dot(wristY) / (1 + out.dot(wristY));
        roll.addScaledVector(out, -dot).addScaledVector(wristY, -dot).normalize();
        const dorsal = roll.dot(wristZ);
        const ridge = 0.12 * Math.cos(roll.x * 13) * hand;
        normal
          .copy(end)
          .addScaledVector(wristY, d)
          .addScaledVector(wristZ, grip.userData.dorsal * (R + 1.12) * hand + dorsal * (depth + ridge));
        normal.x += width * roll.x;
        delta.lerp(normal, T.MathUtils.smoothstep(y, 18, 23.8));
      }
      pos.setXYZ(k, delta.x, delta.y, delta.z);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    g.boundingSphere = null;
  };
}

// Match the angular sampling of the neighboring meshes. Three quarters
// of each thigh ring connect to the trunk, the last quarter to the other leg.
const skinningSegments = { trunk: 96, leg: 64 };

// Bridge the waist and both thighs with paired, continuous muscle surfaces.
// The innermost arc is shared. The three rims reuse the adjacent skin rings.
function makeHipSurface(T, scene, muscles, pelvis, torso, legs) {
  const n = skinningSegments.leg,
    arc = skinningSegments.trunk / 2;
  const xyz = [],
    idx = [],
    regions = [],
    tones = [],
    rgb = [],
    strength = [],
    joins = [],
    detail = [];
  const { sin, cos, PI, abs, exp } = Math;
  const bell = (x) => exp(-x * x);
  const step = T.MathUtils.smoothstep;
  const base = new T.Color(0xd9d6d3),
    flesh = new T.Color(0xd9bab3);
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.83,
  });
  const layers = Array.from({ length: 33 }, (_, i) => (i < 12 ? (i - 12) / 12 : (i - 12) / 20));
  const halves = [];
  function vertex(j, t, source, k) {
    const i = regions.length;
    xyz.push(0, 0, 0);
    if (source) {
      const info = source.userData;
      joins.push({ i, source, k });
      regions.push(info.regions[k]);
      tones.push(info.tones[k]);
      strength.push(1);
      rgb.push(...info.rgb.slice(3 * k, 3 * k + 3));
      return i;
    }
    // The gluteal fold slopes from the medial hamstrings up to the outer hip.
    const a = (2 * PI * j) / n - PI / 4;
    const lateral = sin(a);
    const outer = j <= arc;
    const top = -0.85 + 0.94 * ((j - 44) / 16) ** 2 + 0.46 * bell((j - 48) / 3.6);
    const bottom = 0.42 - 0.19 * lateral + 0.093 * bell((j - 38) / 6);
    const back = step(j, 25, 31) * (1 - step(j, 50, 55));
    const glute = step(t - top, -0.09, 0.09) * (1 - step(t - bottom, -0.048, 0.046)) * back;
    const fold = bell((t - bottom) / 0.047) * back;
    const cleft = bell((j - 48) / 1.38) * (1 - step(t, 0.08, 0.46)) * step(t, -0.86, -0.32);
    const ridge = bell((t - top) / 0.089) * back;
    const med =
      step(j, 19, 26) *
      (1 - step(j, 37, 43)) *
      step(t, -0.97, -0.56) *
      (1 - step(t, top - 0.04, top + 0.04)) *
      (1 - step(t, -0.16, 0.13));
    const hams = step(t, bottom - 0.05, bottom + 0.048) * step(j, 26, 29) * (1 - step(j, 47, 49));
    const qStart = 0.39 - 0.35 * step(j, 0, 18) + 0.17 * bell((j - 24) / 3.8);
    const quad =
      step(t, qStart - 0.01, qStart + 0.13) *
      (1 - step(j, 23, 25) + step(j, 61, 63) * step(t, 0.32, 0.63));
    const add = step(t, 0.07, 0.52) * step(j, 47, 49) * (1 - step(j, 61, 63));
    const line = bell((t - qStart) / 0.065) * (1 - step(j, 18, 25));
    const vLine = bell((t - 0.25 + 0.062 * j) / 0.087) * step(j, 1, 7) * (1 - step(j, 15, 22));
    const ab = step(t, -1, -0.86) * (1 - step(t, -0.42, 0.05));
    const mid = bell(j / 1.17) * ab;
    const edge = bell((j - 7.2 + 3.1 * t) / 1.07) * ab;
    const frontPlane = bell((j - 4) / 3.4) * ab;
    const outerHip = bell((j - 22) / 4.7) * bell((t - 0.025) / 0.286);
    const ridgeMed = bell((j - 21 + 7 * t) / 1.61) * bell((t + 0.34) / 0.458);
    const split =
      bell((abs(a) - 0.49 + 0.015 * (17.25 * t - 25) + 0.12 * lateral) / 0.113) *
      quad *
      step(t, 0.21, 0.78);
    const medial = bell((a - 2 * PI + 1.04) / 0.125) * step(t, 0.33, 0.88);
    const hamSplit = bell((abs(a) - 3.04 + 0.017 * (17.25 * t - 25)) / 0.14) * hams;
    const band = bell((a - 1.68) / 0.175) * step(t, 0.03, 0.74);
    const fiber = glute * cos(27 * t + 1.08 * j);
    const shade =
      1 -
      0.15 * mid -
      0.18 * vLine -
      0.12 * edge -
      0.15 * ridgeMed -
      0.37 * cleft -
      0.55 * fold -
      0.23 * ridge -
      0.16 * line -
      0.28 * split -
      0.22 * medial -
      0.19 * band -
      0.19 * hamSplit +
      0.027 * fiber;
    const alpha = Math.max(glute, med, hams, quad, add);
    const id =
      alpha < 0.14
        ? ab > 0.2 && j < 8
          ? "abs"
          : ""
        : alpha === glute
          ? "glutes"
          : alpha === med
            ? "gluteMed"
            : alpha === hams
              ? "hams"
              : alpha === quad
                ? "quads"
                : "adductors";
    const c = base
      .clone()
      .lerp(flesh, 0.64 * alpha)
      .multiplyScalar(shade);
    regions.push(id);
    tones.push(shade);
    rgb.push(c.r, c.g, c.b);
    strength.push(id === "abs" ? 1 : alpha);
    const belly = bell((j - 40.7) / 6.3) * bell((t + 0.05) / 0.55);
    const fade = step(t, -1, -0.52) * (1 - step(t, 0.68, 1));
    const relief =
      0.72 * frontPlane -
      0.24 * mid -
      0.26 * edge -
      0.4 * vLine -
      0.34 * ridgeMed +
      0.4 * outerHip +
      fade *
        (1.53 * belly +
          0.83 * med -
          1.1 * cleft -
          0.65 * fold -
          0.28 * ridge -
          0.24 * line -
          0.31 * split -
          0.26 * band -
          0.29 * medial -
          0.24 * hamSplit +
          0.53 * quad +
          0.37 * hams +
          0.037 * fiber);
    if (outer || t > 0) detail.push([i, relief]);
    return i;
  }
  legs.forEach(({ s, thigh, skinning }, side) => {
    const rows = [];
    layers.forEach((t, i) => {
      const ring = [];
      for (let j = 0; j < (t < 0 ? arc + 1 : n); j++) {
        if (side && t <= 0 && (j === 0 || j >= arc)) ring.push(halves[0].rows[i][j]);
        else if (t === -1) ring.push(vertex(j, t, torso, (arc + s * j) % (2 * arc)));
        else if (t === 1) ring.push(vertex(j, t, skinning.lower, (n / 2 + s * (j - n / 8) + n) % n));
        else ring.push(vertex(j, t));
      }
      rows.push(ring);
      if (!i) return;
      for (let j = 0; j < (t <= 0 ? arc : n); j++) {
        const k = (j + 1) % n,
          a = rows[i - 1][j],
          b = rows[i - 1][k],
          c = ring[j],
          d = ring[k];
        if (s > 0) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
    });
    halves.push({ s, thigh, rows });
  });
  const g = new T.BufferGeometry(),
    pos = new T.Float32BufferAttribute(xyz, 3);
  g.setAttribute("position", pos);
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(idx);
  const m = new T.Mesh(g, material);
  m.userData = { regions, rgb, tones, strength, borders: [] };
  m.name = "hip-skin";
  m.frustumCulled = false;
  scene.add(m);
  muscles.push(m);
  // Shape the transition in the pelvis frame, following the thigh on flexion.
  const V = () => new T.Vector3(),
    waist = V();
  const start = V(),
    end = V(),
    a = V(),
    b = V(),
    point = V(),
    dir = V(),
    down = V(),
    out = V();
  const adjacency = Array.from({ length: regions.length }, () => new Set());
  for (let i = 0; i < idx.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const first = idx[i + k],
        second = idx[i + ((k + 1) % 3)];
      adjacency[first].add(second);
      adjacency[second].add(first);
    }
  const neighbors = adjacency.map((set) => Array.from(set));
  const relax = new Set();
  for (const { rows } of halves)
    for (const row of rows.slice(1, -1)) for (const index of row) relax.add(index);
  const scratch = pos.array.slice();
  function smooth() {
    // Keep the three shared rings fixed during relaxation.
    for (let pass = 0; pass < 6; pass++) {
      const src = pass % 2 ? scratch : pos.array,
        dst = pass % 2 ? pos.array : scratch;
      dst.set(src);
      for (const v of relax) {
        const adjacent = neighbors[v];
        for (let k = 0; k < 3; k++) {
          let sum = 0;
          for (const other of adjacent) sum += src[3 * other + k];
          dst[3 * v + k] = src[3 * v + k] * 0.49 + (0.51 * sum) / adjacent.length;
        }
      }
    }
  }
  return function update() {
    down.set(0, -1, 0).applyQuaternion(pelvis.quaternion);
    out.set(0, 0, -1).applyQuaternion(pelvis.quaternion);
    torso.updateWorldMatrix(true, false);
    for (const { i, source, k } of joins) {
      point.fromBufferAttribute(source.geometry.attributes.position, k);
      if (source === torso) point.applyMatrix4(torso.matrixWorld);
      pos.setXYZ(i, point.x, point.y, point.z);
    }
    for (const { s, thigh, rows } of halves) {
      dir.set(0, 1, 0).applyQuaternion(thigh.quaternion);
      const flex = (1 - dir.dot(down)) * 0.68;
      for (let j = 0; j < n; j++) {
        const u = (j * Math.PI) / arc;
        const outer = j <= arc;
        const seam = j === 0 || j >= arc;
        const alpha = (2 * Math.PI * j) / n - Math.PI / 4;
        const posterior = (1 - Math.cos(alpha)) / 2;
        const front = 1 - posterior;
        const rear = Math.max(0, -Math.cos(u));
        const rise = flex * Math.max(0, Math.cos(u)) ** 2;
        const inner = ((j - arc) * Math.PI) / (n - arc);
        const glute = rear * Math.sin(2.65 * (Math.PI - u)) ** 2;
        if (outer) {
          start.set(
            seam ? 0 : s * 17.82 * Math.sin(u),
            1.05 + rise * 3.7 - 1.18 * rear,
            11.82 * Math.cos(u) - (1.33 - 0.65 * flex) * glute,
          );
        } else {
          start.set(
            0,
            0.46 -
              0.59 * Math.cos(inner) -
              7.85 * Math.sin(inner) +
              3.7 * flex * Math.sin(inner / 2) ** 2,
            -11.82 * Math.cos(inner),
          );
        }
        start.applyQuaternion(pelvis.quaternion).add(pelvis.position);
        if (outer) waist.fromBufferAttribute(pos, rows[0][j]);
        end.fromBufferAttribute(pos, rows[rows.length - 1][j]);
        const fold = flex * front * front;
        a.copy(start)
          .addScaledVector(down, 6.35 + 6.6 * flex * posterior - 6.2 * fold)
          .addScaledVector(out, posterior * (3.65 - 2.85 * flex) + fold * 0.21);
        a.x += s * (outer ? Math.sin(u) * 1.8 : Math.sin(inner));
        a.x += s * 1.75 * bell(Math.min(j, n - j) / 5);
        b.copy(end)
          .addScaledVector(dir, -8.3 - 5.55 * flex * posterior + 3.65 * fold)
          .addScaledVector(out, posterior * (2.48 - 1.96 * flex));
        b.x += s * (1.18 * Math.sin(alpha) + 0.46);
        // Preserve the inner thigh gap near the crotch.
        a.x = s * Math.max(0.08, s * a.x);
        b.x = s * Math.max(0.17, s * b.x);
        layers.forEach((t, i) => {
          if (t === -1 || (j > arc && t < 0)) return;
          if (t < 0) {
            const f = t + 1;
            point.copy(waist).lerp(start, f);
            point.x += s * sin(u) * sin(PI * f) * 0.24;
            point.z -= 0.59 * glute * sin(PI * f);
          } else {
            const v = 1 - t;
            point
              .copy(start)
              .multiplyScalar(v * v * v)
              .addScaledVector(a, 3 * t * v * v)
              .addScaledVector(b, 3 * t * t * v)
              .addScaledVector(end, t * t * t);
          }
          pos.setXYZ(rows[i][j], point.x, point.y, point.z);
        });
      }
    }
    smooth();
    g.computeVertexNormals();
    const normal = g.attributes.normal;
    for (const [i, r] of detail) {
      point.fromBufferAttribute(pos, i).addScaledVector(dir.fromBufferAttribute(normal, i), r);
      pos.setXYZ(i, point.x, point.y, point.z);
    }
    g.computeVertexNormals();
    for (const { i, source, k } of joins) {
      point.fromBufferAttribute(source.geometry.attributes.normal, k);
      if (source === torso) point.applyQuaternion(torso.parent.quaternion);
      normal.setXYZ(i, point.x, point.y, point.z);
    }
    pos.needsUpdate = true;
    g.boundingSphere = null;
  };
}
