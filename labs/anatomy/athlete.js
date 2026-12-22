// Centimetres, +Y up, +Z anterior. Geometry and poses are schematic.
function createAthlete(scene) {
  const T = THREE,
    V = (...a) => new T.Vector3(...a);
  const { sin, cos, sqrt } = Math;
  const up = V(0, 1, 0),
    side = V(1, 0, 0);
  const muscles = [],
    materials = new Map();
  const skin = 0xd6d2cf,
    kit = 0x203350,
    rubber = 0x16263d,
    steel = 0x8298b5,
    blue = 0x436dfa;
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  function mesh(p, geo, color, x, y, z, id) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({
          color,
          roughness: color === steel ? 0.36 : 0.68,
          metalness: color === steel ? 0.6 : 0,
          side: T.DoubleSide,
        }),
      );
    const mat = materials.get(color);
    const m = new T.Mesh(geo, id ? mat.clone() : mat);
    p.add(m);
    m.position.set(x, y, z);
    if (id) {
      m.userData = { id, color };
      muscles.push(m);
    }
    return m;
  }
  const sphere = new T.SphereGeometry(1, 20, 14),
    cube = new T.BoxGeometry();
  function oval(p, c, x, y, z, a, b, d, id, rx = 0, rz = 0) {
    const m = mesh(p, sphere, c, x, y, z, id);
    m.scale.set(a, b, d);
    m.rotation.set(rx, 0, rz);
    return m;
  }
  function box(p, c, x, y, z, a, b, d) {
    const m = mesh(p, cube, c, x, y, z);
    m.scale.set(a, b, d);
    return m;
  }
  function rod(p, c, x, y, z, r, len, horizontal = false) {
    const m = mesh(p, new T.CylinderGeometry(r, r, len, 32), c, x, y, z);
    if (horizontal) m.rotation.z = Math.PI / 2;
    return m;
  }
  // Section profiles [height, half width, depth, front offset, lateral offset].
  function form(p, c, rows, id) {
    const xyz = [],
      idx = [],
      n = 24;
    rows.forEach(([y, w, d, z = 0, x = 0], i) => {
      for (let j = 0; j < n; j++) {
        const t = (j * Math.PI * 2) / n;
        xyz.push(x + w * cos(t), y, z + d * sin(t));
        const a = i * n + j,
          b = i * n + ((j + 1) % n);
        if (i) idx.push(a - n, a, b, b, b - n, a - n);
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return mesh(p, g, c, 0, 0, 0, id);
  }
  const body = group(scene),
    pelvis = group(scene);
  const surface = anatomySurface(T, muscles);
  const spine = surface.trunk(body);
  body.name = "torso";
  pelvis.name = "pelvis";
  const head = group(body, 0, 61, 1);
  surface.face(head);
  const limbs = [];
  for (const s of [-1, 1]) {
    oval(head, skin, s * 7.34, 9.45, -0.55, 1.14, 2.33, 1.36);
    const arm = group(scene),
      fore = group(scene),
      thigh = group(scene),
      shin = group(scene),
      foot = group(scene);
    // Limb local +Y follows the long axis towards the distal joint.
    const skinning = surface.limbs(scene, s);
    const palm = makeGrip(T, scene, s);
    form(foot, skin, [
      [-7, 3.8, 11.9, 5.8],
      [-6, 4.52, 12.45, 5.9],
      [-4.5, 4.9, 12.34, 6],
      [-2, 3.87, 10.91, 4.7],
      [1, 3.52, 7.3, 1.44],
      [2.7, 3, 4.15, 0.18],
      [3.75, 1.95, 2.42, 0.0],
      [4, 0.01, 0.01],
    ]);
    for (let j = 0; j < 5; j++)
      oval(
        foot,
        skin,
        s * (-3.73 + j * 1.83),
        -5.39,
        17.52 - 0.61 * j,
        1.28 - 0.08 * j,
        1.52 - 0.09 * j,
        2.89 - 0.13 * j,
      );
    for (const [node, name] of [
      [thigh, "hip"],
      [shin, "knee"],
      [foot, "foot"],
      [fore, "elbow"],
      [arm, "shoulder"],
    ])
      node.name = name + (s > 0 ? "-R" : "-L");
    limbs.push({ s, arm, fore, thigh, shin, foot, palm, skinning });
  }
  const updateHips = makeHipSurface(T, scene, muscles, pelvis, spine.mesh, limbs);
  const plates = [];
  function barbell(width, load) {
    const g = group(scene);
    rod(g, steel, 0, 0, 0, 1.55, width, true);
    for (const s of [-1, 1]) {
      const x = s * (width / 2 - (load ? 17 : 4.8));
      if (load) rod(g, steel, x + s * 6, 0, 0, 2.7, 22, true);
      const r = load ? 21 : 9;
      const first = g.children.length;
      rod(g, rubber, x, 0, 0, r, 6, true);
      rod(g, kit, x + s * 3, 0, 0, r * 0.81, 1, true);
      rod(g, blue, x + s * 3.6, 0, 0, r * 0.59, 0.65, true);
      rod(g, rubber, x + s * 4, 0, 0, r * 0.49, 0.9, true);
      rod(g, steel, x + s * 4.7, 0, 0, 3.1, 2, true);
      if (load)
        for (const plate of g.children.slice(first)) {
          plate.material = plate.material.clone();
          plate.material.side = 0; // FrontSide
          plates.push(plate);
        }
    }
    return g;
  }
  const bar = barbell(202, true),
    bells = [barbell(33, false), barbell(33, false)],
    bench = group(scene),
    seat = group(scene),
    pulley = group(scene);
  bar.name = "bar";
  bells.forEach((bell, i) => (bell.name = "dumbbell-" + i));
  const shortBar = group(scene);
  shortBar.name = "pushdown-handle";
  rod(shortBar, steel, 0, 0, 0, 1.55, 52, true);
  for (const s of [-1, 1]) rod(shortBar, rubber, s * 25, 0, 0, 2.4, 2, true);
  pulley.name = "pulldown-handle";
  box(bench, kit, 0, 36, -28, 30, 8, 119);
  for (const z of [-70, 15]) {
    box(bench, steel, 0, 16, z, 7, 32, 7);
    box(bench, rubber, 0, 2, z, 48, 4, 7);
  }
  box(seat, kit, 0, 39, 0, 36, 8, 36);
  box(seat, steel, 0, 18, 0, 8, 36, 8);
  box(seat, rubber, 0, 2, 0, 45, 4, 45);
  rod(pulley, steel, 0, 0, 0, 1.6, 122, true);
  for (const s of [-1, 1]) rod(pulley, rubber, s * 48, 0, 0, 2.1, 21, true);
  const cable = rod(scene, steel, 0, 0, 0, 0.6, 1);
  function align(g, a, b) {
    g.position.copy(a);
    g.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
  }
  function legAxis(g, a, b) {
    align(g, a, b);
    const lateral = side.clone().applyQuaternion(g.quaternion.clone().invert());
    g.rotateY(Math.atan2(-lateral.z, lateral.x));
  }
  let lastPose;
  // Independent handles use two suspension straps. Each line ends at a
  // fixed low pulley, even when the hands converge during a press.
  function connect(link, a, b) {
    link.position.copy(a).lerp(b, 0.5);
    link.scale.y = a.distanceTo(b);
    link.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
  }
  const handles = [-1, 1].map((s, i) => {
    const handle = group(scene),
      wheel = group(scene);
    handle.name = "cable-handle-" + i;
    wheel.name = "cable-wheel-" + i;
    rod(handle, rubber, 0, 0, 0, 1.55, 16, true);
    const straps = [-1, 1].map((sign) => {
      rod(handle, steel, sign * 8, 0, 0, 2, 1.4, true);
      return rod(handle, kit, 0, 0, 0, 0.72, 1);
    });
    const ring = oval(handle, steel, 0, 0, 0, 1.65, 1.65, 1.65);
    const line = rod(handle, steel, 0, 0, 0, 0.58, 1);
    box(wheel, kit, 0, -4, 0, 8, 3, 14);
    rod(wheel, rubber, 0, 0, 0, 5.3, 4.4, true);
    rod(wheel, blue, 0, 0, 0, 3.4, 4.9, true);
    rod(wheel, steel, 0, 0, 0, 1.6, 5.5, true);
    return {
      show(on) {
        handle.visible = wheel.visible = on;
      },
      update(hand, x, z) {
        handle.position.copy(hand);
        wheel.position.set(s * x, 5.5, z);
        const anchor = wheel.position.clone().sub(hand);
        const tip = anchor.clone().normalize().multiplyScalar(14);
        ring.position.copy(tip);
        connect(straps[0], tip, V(-8, 0, 0));
        connect(straps[1], tip, V(8, 0, 0));
        connect(line, anchor, tip);
      },
    };
  });
  function pose({ templateId: id, equipment }, t) {
    const rdl = id === "romanian-deadlift",
      row = id === "barbell-row",
      push = id === "triceps-pushdown",
      squat = id === "back-squat",
      pull = id === "lat-pulldown",
      press = id === "overhead-press",
      flat = id === "bench-press",
      curl = id === "biceps-curl",
      dead = id === "deadlift" || rdl;
    const dumbbell = equipment === "dumbbell",
      dual = equipment === "cable" && !push && !pull;
    const barCurl = curl && equipment === "barbell";
    const moveLower = lastPose !== id || squat || dead;
    lastPose = id;
    const d = 1 - t;
    const ease = t * t * (3 - 2 * t);
    const stride = sin(Math.PI * d * 0.5);
    // Solve each leg from fixed foot contacts. Reserve length for lateral
    // movement before working in the sagittal plane.
    const stance = squat ? 18.8 : dead ? 12.5 : flat ? 26 : pull ? 17 : 14;
    const kneeX = squat ? 13.9 + 9.6 * stride : dead ? 10.75 + 2.45 * d : flat ? 21 : pull ? 17 : 11.5;
    const shinLength = sqrt(44 ** 2 - (stance - kneeX) ** 2);
    const thighLength = sqrt(44 ** 2 - (kneeX - 9) ** 2);
    const femur = row
      ? 0.86
      : rdl
        ? 0.78 * d
        : squat
          ? 1.54 * d
          : dead
            ? 1.33 * d
            : flat
              ? 1.6
              : pull
                ? 1.51
                : 0.025;
    // The hips move back continuously. The knees open towards the toes.
    // Deadlift shins clear the bar earlier than the hips finish extending.
    const setback = squat ? 19.25 * sin(d * 1.52) : 0;
    const kz = row
      ? 4.45
      : rdl
        ? 2.45 * d
        : squat
          ? thighLength * sin(femur) - setback
          : dead
            ? shinLength * sin(0.19 * d ** 1.62)
            : flat
              ? 6
              : pull
                ? 2.5
                : 1.65;
    const ky = 7 + sqrt(shinLength ** 2 - kz ** 2);
    const hy = ky + thighLength * cos(femur),
      hz = kz - thighLength * sin(femur);
    const shelf = 7.9,
      rise = 54.6;
    const angle = row
      ? 1.07 - 0.045 * ease
      : rdl
        ? 1.15 * d * (1 + 0.11 * t)
        : push
          ? 0.085
          : squat
            ? Math.atan2(shelf, rise) + Math.asin((1.35 - hz) / Math.hypot(shelf, rise))
            : dead
              ? 1.147 * d * (1 + 0.295 * t + 0.64 * t * d ** 2)
              : flat
                ? -Math.PI / 2
                : pull
                  ? -0.055 - 0.132 * ease
                  : press
                    ? -0.064 - 0.038 * sin(Math.PI * t * 2) + 0.059 * ease
                    : -0.011 - 0.019 * ease;
    const tilt = row
      ? 0.89
      : rdl
        ? 0.05 + 0.94 * d * (1 + 0.11 * t)
        : squat
          ? 0.085 + 0.334 * stride - 0.042 * d ** 6
          : dead
            ? 0.054 + 0.91 * d * (1 + 0.19 * t + 0.64 * t * d ** 2)
            : flat
              ? -1.51
              : pull
                ? -0.053
                : 0.026;
    pelvis.position.set(0, hy, hz);
    pelvis.rotation.x = tilt;
    body.position.copy(pelvis.position);
    body.rotation.x = angle;
    const lift = press
      ? 3.32 * ease
      : pull
        ? 3.55 * (1 - ease) - 0.42 * t
        : flat
          ? 0.96 * ease
          : dead
            ? 1.07 * d
            : 0;
    const reach = row
      ? 1.45 - 3.36 * ease
      : flat
        ? 0.86 * ease
        : pull
          ? 1.12 - 2.3 * ease
          : press
            ? 1.25 * (1 - ease)
            : dead
              ? 0.85 * d
              : curl
                ? 0.65 * ease
                : -0.38;
    const neck = press ? -0.85 + 2 * ease : pull ? -0.72 * ease : 0;
    head.rotation.x = flat
      ? 0
      : squat
        ? -0.62 * angle
        : dead || row
          ? -0.24 * angle
          : press
            ? -0.095 * (1 - ease)
            : pull
              ? 0.049 * ease
              : -angle;
    head.position.z = 1 + neck;
    spine.update(tilt - angle, lift, reach, neck, flat ? 1.8 : 0);
    const sy = hy + (52.25 + lift) * cos(angle) - reach * sin(angle),
      sz = hz + (52.25 + lift) * sin(angle) + reach * cos(angle);
    const shoulderX = press
      ? 20.2 - 0.95 * ease
      : pull
        ? 19.8 + 0.69 * t
        : flat
          ? 20.7 - 0.68 * ease
          : 20.2;
    bar.visible = equipment === "barbell";
    bench.visible = flat;
    bench.position.z = hz;
    seat.visible = pull;
    seat.position.z = hz;
    pulley.visible = pull;
    shortBar.visible = push;
    cable.visible = pull || push;
    let y, z, grip;
    if (squat) {
      y = hy + rise * cos(angle) + shelf * sin(angle);
      z = hz + rise * sin(angle) - shelf * cos(angle);
      grip = 41;
    }
    if (flat) {
      y = hy + 16.35 + 42.73 * (1 - (1 - t) ** 1.39);
      z = hz - 41 - 11.25 * (1 - (1 - t) ** 1.8);
      grip = dual ? 41 - 27 * ease : dumbbell ? 43 - 22 * ease : 37;
      if (dumbbell || dual) y += 2.3 * ease;
    }
    if (press) {
      y = sy + 5.6 + 53.36 * (1 - (1 - t) ** 1.14);
      z = 14.45 - 11.45 * T.MathUtils.smoothstep(t, 0.27, 0.91);
      grip = dual ? 40 - 24 * ease : dumbbell ? 42 - 20 * ease : 32;
      if (dumbbell || dual) {
        y += 1.45 * ease;
        z -= 6 * (1 - ease);
      }
    }
    if (dead) {
      z = 14.4 - 0.92 * t;
      grip = dumbbell ? 30.5 : dual ? 27.6 : 26.2;
      if (dumbbell) z += 4.4;
      if (dual) z += 4 + 3 * d;
      y = sy - sqrt(61 ** 2 - (z - sz) ** 2 - (grip - shoulderX) ** 2);
    }
    if (row) {
      // Keep the hip hinge fixed. Move from a long reach to the lower ribs.
      grip = dumbbell ? 36 - 2 * ease : dual ? 29 + 3 * ease : 32;
      z = dual ? 24 - 16 * ease : 19 - 13 * ease;
      y = sy - (dumbbell ? 58.55 : 59.35) + (dumbbell ? 37 : 37.8) * t;
    }
    if (pull) {
      grip = 44;
      z = hz + 10.5 - 2.25 * ease;
      y = sy + 53.3 - 57.1 * t;
    }
    if (bar.visible && !barCurl) bar.position.set(0, y, z);
    if (pull) {
      pulley.position.set(0, y, z);
    }
    function attachCable(anchor) {
      cable.position.set(0, (y + 202) / 2, (anchor + z) / 2);
      cable.scale.y = Math.hypot(202 - y, anchor - z);
      cable.rotation.x = Math.atan2(anchor - z, 202 - y);
    }
    if (pull) attachCable(hz + 10.5);
    limbs.forEach(({ s, arm, fore, shin, thigh, foot, palm, skinning }, i) => {
      const hip = V(s * 9, hy, hz),
        knee = V(s * kneeX, ky, kz),
        ankle = V(s * stance, 7, 0);
      legAxis(thigh, hip, knee);
      legAxis(shin, knee, ankle);
      foot.position.copy(ankle);
      foot.rotation.y = s * (squat ? 0.34 : 0.14);
      const shoulder = V(s * shoulderX, sy, sz);
      let hand, elbow;
      bells[i].visible = dumbbell;
      handles[i].show(dual);
      if (dead) {
        hand = V(grip * s, y, z);
        elbow = shoulder.clone().lerp(hand, 0.5);
      } else if (push) {
        // Rotate the forearm around a nearly stationary elbow. Keep both hands
        // on one straight attachment and the cable fixed at its upper end.
        const forward = 4.7 - 1.2 * ease;
        elbow = V(22 * s, sy - sqrt(30.5 ** 2 - forward ** 2 - (22 - shoulderX) ** 2), sz + forward);
        const a = 1.9 - 1.57 * t;
        const radius = sqrt(30.5 ** 2 - 4 ** 2);
        y = elbow.y - radius * cos(a);
        z = elbow.z + radius * sin(a);
        hand = V(18 * s, y, z);
        shortBar.position.set(0, y, z);
        attachCable(52);
      } else if (curl) {
        const forward = (barCurl ? 6.5 : dual ? 4.1 : 2.35) + 4.45 * t ** 3;
        const outward = 3.7 - 0.82 * ease;
        elbow = V(
          s * (shoulderX + outward),
          sy - sqrt(30.5 ** 2 - forward ** 2 - outward ** 2),
          sz + forward,
        );
        const a = dual ? 0.36 + 1.99 * t : barCurl ? 0.32 + 2.03 * t : 0.185 + 2.18 * t;
        const dx = dual ? 1.75 - 2.4 * ease : barCurl ? 22.5 - shoulderX - outward : 4.85 - 2.65 * ease;
        const radius = sqrt(30.5 ** 2 - dx ** 2);
        hand = V(elbow.x + s * dx, elbow.y - radius * cos(a), elbow.z + radius * sin(a));
        if (barCurl) bar.position.set(0, hand.y, hand.z);
      } else {
        hand = V(grip * s, y, z);
        // Equal length two-bone IK. Project a preferred elbow direction onto the bend plane.
        const axis = hand.clone().sub(shoulder),
          dist = axis.length();
        axis.normalize();
        const bend = row
          ? V(0.36 * s, -0.18, -1)
          : flat
            ? V(s * (0.48 + 0.26 * ease), -1, 0.51 + 0.19 * ease)
            : squat
              ? V(0.24 * s, -1, -0.35)
              : press
                ? V((0.37 + 0.38 * ease) * s, -1, 0.43 - 0.42 * ease)
                : V((0.84 - 0.39 * ease) * s, -1, -0.44 + 0.27 * ease);
        bend.addScaledVector(axis, -bend.dot(axis)).normalize();
        elbow = shoulder
          .clone()
          .lerp(hand, 0.5)
          .addScaledVector(bend, sqrt(Math.max(0, 30.5 ** 2 - dist ** 2 / 4)));
      }
      if (dumbbell) bells[i].position.copy(hand);
      if (dual)
        handles[i].update(
          hand,
          flat ? 81 : press ? 75 : row ? 40 : dead ? 37 : 33,
          flat ? hz - 47 : press ? -8 : row ? 85 : dead ? 61 : 48,
        );
      align(arm, shoulder, elbow);
      // Orient the biceps into the elbow flexion plane.
      const local = hand.clone().sub(elbow).applyQuaternion(arm.quaternion.clone().invert());
      if (dead) {
        const axis = side.clone().applyQuaternion(arm.quaternion.clone().invert());
        arm.rotateY(Math.atan2(-axis.z, axis.x));
      } else arm.rotateY(Math.atan2(-local.x, -local.z));
      // Keep the fingers aligned to the grip instead of rolling with the elbow.
      legAxis(fore, elbow, hand);
      palm.position.copy(hand);
      palm.rotation.x = Math.atan2(hand.z - elbow.z, hand.y - elbow.y);
      const dorsal = curl ? 1 : -1;
      const radius = pull ? 2.1 : 1.55;
      palm.scale.set(-dorsal, radius / 1.55, (dorsal * radius) / 1.55);
      palm.userData = { radius, dorsal };
      arm.scale.z = curl ? 1 + 0.07 * t : 1;
      skinning.arm(shoulder, elbow, hand, arm, palm);
      if (moveLower) skinning.leg(hip, knee, ankle, thigh);
    });
    if (moveLower) updateHips();
  }
  // Keep the bar path visible when the plates line up with the body.
  function revealSide(direction) {
    const fade = T.MathUtils.smoothstep(Math.abs(direction.x), 0.9, 0.986);
    for (const plate of plates) {
      const mat = plate.material;
      if (mat.transparent !== fade > 0) {
        mat.transparent = fade > 0;
        mat.depthWrite = !mat.transparent;
        mat.needsUpdate = true;
      }
      mat.opacity = (1 - fade) ** 2 + fade * 0.066;
      plate.userData.passThrough = fade > 0.65;
    }
  }
  return { pose, muscles, revealSide };
}
