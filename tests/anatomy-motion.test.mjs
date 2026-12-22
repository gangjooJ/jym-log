import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

// Exercise the same standalone assets as the browser without a GPU.
const sandbox = createContext({ console, Math });
for (const name of ["three.min", "joint", "grip", "surface", "athlete"]) {
  const path = new URL("../labs/anatomy/" + name + ".js", import.meta.url);
  runInContext(readFileSync(path, "utf8"), sandbox, { filename: name });
}
const scene = new sandbox.THREE.Scene();
const actor = sandbox.createAthlete(scene);
sandbox.window = {};
for (const name of ["exercise-catalog", "exercise-guides"]) {
  runInContext(readFileSync(new URL("../js/" + name + ".js", import.meta.url), "utf8"), sandbox);
}
const exercises = sandbox.window.JYMLog.exerciseGuides.guides;
for (const guide of exercises) {
  const { templateId: id, equipment } = guide;
  const dual = equipment === "cable" && !["triceps-pushdown", "lat-pulldown"].includes(id);
  test(guide.id + " 모형의 위치와 회전이 전 구간에서 연속적으로 변함", () => {
    const previous = new Map();
    const lastSkin = new Map();
    const bar = scene.getObjectByName(
      id === "lat-pulldown" ? "pulldown-handle" : id === "triceps-pushdown" ? "pushdown-handle" : "bar",
    );
    const hips = scene.getObjectByName("pelvis");
    const limbs = ["R", "L"].map((side) =>
      ["hip", "knee", "foot", "shoulder", "elbow"].map((name) =>
        scene.getObjectByName(name + "-" + side),
      ),
    );
    const grips = scene.children.filter((m) => m.name === "grip");
    for (let step = 0; step <= 100; step++) {
      actor.pose(guide, step / 100);
      for (const [hip, knee, foot, shoulder, elbow] of limbs) {
        const hand = grips.find((g) => g.position.x * shoulder.position.x > 0);
        if (step) assert.ok(foot.position.equals(previous.get(foot).position), "foot slipped");
        for (const [a, b, length] of [
          [hip, knee, 44],
          [knee, foot, 44],
          [shoulder, elbow, 30.5],
          [elbow, hand, 30.5],
        ]) {
          const distance = a.position.distanceTo(b.position);
          assert.ok(
            Math.abs(distance - length) < 1e-5,
            `${a.name} to ${b.name}: ${distance} at step ${step}`,
          );
        }
        if (equipment === "dumbbell" || dual) {
          assert.ok(!bar.visible);
          const index = shoulder.position.x < 0 ? 0 : 1;
          const bell = scene.getObjectByName((dual ? "cable-handle-" : "dumbbell-") + index);
          if (dual) {
            const wheel = scene.getObjectByName("cable-wheel-" + index);
            assert.ok(wheel.visible);
            if (step) assert.ok(previous.get(wheel).position.equals(wheel.position));
          }
          assert.ok(bell.visible && bell.position.equals(hand.position));
        } else {
          assert.ok(bar.visible);
          assert.equal(hand.position.y, bar.position.y);
          assert.equal(hand.position.z, bar.position.z);
        }
      }
      assert.equal(scene.getObjectByName("bar").visible, equipment === "barbell");
      assert.equal(scene.getObjectByName("dumbbell-0").visible, equipment === "dumbbell");
      assert.equal(scene.getObjectByName("cable-handle-0").visible, dual);
      if ((id === "back-squat" || id.endsWith("deadlift")) && equipment === "barbell") {
        if (step) {
          const prior = previous.get(hips).position;
          assert.ok(
            hips.position.y >= prior.y && hips.position.z >= prior.z,
            `hip reversed at step ${step}`,
          );
          assert.ok(bar.position.y > previous.get(bar).position.y, `bar reversed at step ${step}`);
        }
        if (id === "back-squat") assert.ok(Math.abs(bar.position.z - 1.35) < 1e-5);
        else {
          if (!step && id === "deadlift")
            assert.ok(Math.abs(bar.position.y - 21) < 0.5, "plates off the floor");
          if (id === "romanian-deadlift") assert.ok(bar.position.y > 32);
          assert.ok(Math.abs(bar.position.z - 14) < 0.6);
        }
      }
      for (const object of scene.children) {
        if (!object.visible) continue;
        if (object.name.endsWith("-skin")) {
          const points = object.geometry.attributes.position.array;
          const prior = lastSkin.get(object);
          if (prior) {
            let maximum = 0;
            for (let k = 0; k < points.length; k += 3) {
              maximum = Math.max(
                maximum,
                (points[k] - prior[k]) ** 2 +
                  (points[k + 1] - prior[k + 1]) ** 2 +
                  (points[k + 2] - prior[k + 2]) ** 2,
              );
            }
            assert.ok(maximum < 4, `${object.name} moved ${Math.sqrt(maximum)} cm at step ${step}`);
            prior.set(points);
          } else lastSkin.set(object, points.slice());
        }
        const { position, quaternion } = object;
        const prior = previous.get(object);
        if (prior) {
          // Regression thresholds for 1% pose increments, not anatomical limits.
          const cm = position.distanceTo(prior.position);
          const degrees = (quaternion.angleTo(prior.rotation) * 180) / Math.PI;
          assert.ok(cm < 2 && degrees < 5, `step ${step}, object ${object.id}, ${cm} cm, ${degrees}°`);
        }
        previous.set(object, { position: position.clone(), rotation: quaternion.clone() });
      }
    }
    assert.equal(lastSkin.size, 5);
    const hands = scene.children.filter((m) => m.name === "grip");
    assert.equal(hands.length, 2);
    for (const hand of hands) {
      assert.equal(hand.userData.dorsal, id.endsWith("-curl") ? 1 : -1);
      const radius = id === "lat-pulldown" ? 2.1 : 1.55;
      assert.equal(hand.children.length, 5);
      for (const finger of hand.children) {
        const coords = finger.geometry.attributes.position;
        let min = Infinity;
        for (let k = 0; k < coords.count; k++) {
          min = Math.min(min, Math.hypot(coords.getY(k) * hand.scale.y, coords.getZ(k) * hand.scale.z));
        }
        assert.ok(min >= radius - 0.02, `${finger.name} penetrates the grip`);
        if (finger.name !== "thumb") assert.ok(min < radius + 0.12, `${finger.name} misses the grip`);
      }
    }
  });
}

test("골반의 근육 구분과 허리·양쪽 허벅지의 연결 확인", () => {
  const hip = scene.getObjectByName("hip-skin");
  const trunk = scene.getObjectByName("trunk");
  const legs = scene.children.filter((m) => m.name === "leg-skin");
  assert.equal(legs.length, 2);
  assert.ok(!scene.getObjectByName("shorts"));
  const { regions, strength } = hip.userData;
  for (const id of ["glutes", "gluteMed", "adductors", "quads", "hams"]) {
    assert.ok(
      regions.some((r, k) => r === id && strength[k] > 0.8),
      id,
    );
  }
  // Each exposed boundary edge belongs to exactly one triangle on this mesh.
  const edges = new Map();
  const indices = hip.geometry.index.array;
  for (let i = 0; i < indices.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = indices[i + j],
        b = indices[i + ((j + 1) % 3)];
      const key = Math.min(a, b) + ":" + Math.max(a, b);
      edges.set(key, 1 + (edges.get(key) || 0));
    }
  }
  const rim = new Set();
  for (const [edge, num] of edges) {
    assert.ok(num <= 2);
    if (num === 1) edge.split(":").forEach((s) => rim.add(Number(s)));
  }
  assert.equal(rim.size, 96 + 2 * 64);
  const vertex = (mesh, k) =>
    new sandbox.THREE.Vector3()
      .fromBufferAttribute(mesh.geometry.attributes.position, k)
      .applyMatrix4(mesh.matrixWorld);
  for (const id of exercises) {
    for (const t of [0, 0.5, 1]) {
      actor.pose(id, t);
      scene.updateMatrixWorld(true);
      const points = [...rim].map((k) => vertex(hip, k));
      for (const mesh of [trunk, ...legs]) {
        for (let i = 0; i < (mesh === trunk ? 96 : 64); i++) {
          const p = vertex(mesh, i);
          assert.ok(
            points.some((q) => q.distanceTo(p) < 0.0001),
            `${id}: gap at ${mesh.name} ${i}, ${t}`,
          );
        }
      }
    }
  }
});
