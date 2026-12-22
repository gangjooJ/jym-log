import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(process.cwd());

function loadRuntime() {
  const storageMap = new Map();
  const listeners = new Map();
  const localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k)
  };
  const windowObj = {
    JYMLog: {},
    localStorage,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    CustomEvent: class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    },
    addEventListener: (t, fn) => {
      if (!listeners.has(t)) listeners.set(t, []);
      listeners.get(t).push(fn);
    },
    removeEventListener: () => {},
    dispatchEvent: (ev) => {
      for (const fn of listeners.get(ev.type) || []) fn(ev);
    }
  };
  windowObj.window = windowObj;

  const context = vm.createContext({
    window: windowObj,
    localStorage,
    console,
    Date,
    Math,
    JSON,
    Number,
    String,
    Array,
    Object,
    Map,
    Set,
    Boolean,
    RegExp,
    Error,
    Promise,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    CustomEvent: windowObj.CustomEvent
  });

  const loadScript = (relPath) => {
    const code = fs.readFileSync(path.join(ROOT, relPath), "utf8");
    vm.runInContext(code, context, { filename: relPath });
  };

  loadScript("js/config.js");
  loadScript("js/storage.js");
  loadScript("js/progression-policy.js");
  loadScript("js/progression-engine.js");
  loadScript("js/workout.js");

  return { window: windowObj, storageMap };
}

test("v0.5.0 snapWeightToEquipment: 스텝 반올림 및 목록 스냅(동거리 낮은 값 우선)", () => {
  const { window } = loadRuntime();
  const policy = window.JYMLog.progressionPolicy;

  assert.equal(policy.snapWeightToEquipment(86.1, { increment: 2.5 }), 85);
  assert.equal(policy.snapWeightToEquipment(86.3, { increment: 2.5 }), 87.5);
  assert.equal(policy.snapWeightToEquipment(90, { increment: 2.5 }), 90);
  assert.equal(policy.snapWeightToEquipment(-5, { increment: 2.5 }), 0);
  assert.equal(policy.snapWeightToEquipment(1200, { increment: 2.5 }), 1000);

  const listEx = { incrementKind: "list", availableWeights: [10, 15, 20, 30] };
  // 17.5는 15와 20에서 동거리 → 보수적으로 낮은 15 선택
  assert.equal(policy.snapWeightToEquipment(17.5, listEx), 15);
  assert.equal(policy.snapWeightToEquipment(18, listEx), 20);
  assert.equal(policy.snapWeightToEquipment(5, listEx), 10);
});

test("v0.5.0 buildSetPlanPreset: 워밍업2+탑+백오프(-15%) 연동 및 순환 참조 차단", () => {
  const { window } = loadRuntime();
  const policy = window.JYMLog.progressionPolicy;

  const ex = { weight: 100, sets: 5, min: 5, max: 5, increment: 2.5 };
  const plans = policy.buildSetPlanPreset("warmup-top-backoff-15", ex, { basis: "actual" });
  assert.equal(plans.length, 5);
  assert.equal(plans[0].kind, "warmup");
  assert.equal(plans[0].progressionRole, "excluded");
  assert.equal(plans[0].targetWeight, 50);
  assert.equal(plans[0].link.value, -50);
  assert.equal(plans[1].kind, "warmup");
  assert.equal(plans[1].progressionRole, "excluded");
  assert.equal(plans[1].targetWeight, 75);
  assert.equal(plans[1].link.value, -25);
  assert.equal(plans[2].kind, "top");
  assert.equal(plans[2].progressionRole, "driver");
  assert.equal(plans[2].targetWeight, 100);
  assert.equal(plans[3].kind, "backoff");
  assert.equal(plans[3].progressionRole, "follow");
  assert.equal(plans[3].targetWeight, 85);
  assert.equal(plans[3].link.basis, "actual");

  // 자기 참조 및 follow 참조 차단
  const cyclic = policy.normalizeSetPlans([
    { planSetId: "a", kind: "top", progressionRole: "driver", targetWeight: 100, minReps: 5, maxReps: 5, link: { sourceSetId: "a", mode: "percent", value: -10, basis: "planned" } },
    { planSetId: "b", kind: "backoff", progressionRole: "follow", targetWeight: 90, minReps: 5, maxReps: 5, link: { sourceSetId: "c", mode: "percent", value: -10, basis: "planned" } },
    { planSetId: "c", kind: "backoff", progressionRole: "follow", targetWeight: 80, minReps: 5, maxReps: 5, link: { sourceSetId: "a", mode: "percent", value: -20, basis: "planned" } }
  ], ex);
  assert.equal(cyclic[0].link, null);
  assert.equal(cyclic[1].link, null);
  assert.equal(cyclic[1].progressionRole, "independent");
  assert.equal(cyclic[2].link.sourceSetId, "a");
});

test("v0.5.0 workout: actual 실시간 백오프 연동, manualWeightOverride 및 완료 세트 보호", () => {
  const { window } = loadRuntime();
  const policy = window.JYMLog.progressionPolicy;
  const workout = window.JYMLog.workout;

  workout.activateUser("user-v050", null);
  const ex = policy.normalizeRoutineExercise({
    id: "squat",
    name: "스쿼트",
    weight: 100,
    sets: 4,
    min: 5,
    max: 5,
    increment: 2.5,
    setMode: "per-set",
    setPlans: policy.buildSetPlanPreset("top-backoff-10", { weight: 100, sets: 4, min: 5, max: 5, increment: 2.5 }, { basis: "actual" })
  }, { routineId: "main", index: 0 });

  workout.replaceExercises([ex]);
  workout.beginWorkout();

  // 초기 백오프 3개는 90kg
  assert.equal(workout.readSet(0, 0).weight, 100);
  assert.equal(workout.readSet(0, 1).weight, 90);
  assert.equal(workout.readSet(0, 2).weight, 90);
  assert.equal(workout.readSet(0, 3).weight, 90);

  // 백오프 2번(idx 2)은 수동 수정 → override 보호, 백오프 3번(idx 3)은 완료 → done 보호
  workout.updateSet(0, 2, "weight", 87.5);
  assert.equal(workout.readSet(0, 2).manualWeightOverride, true);
  workout.toggleSetDone(0, 3);
  assert.equal(workout.readSet(0, 3).done, true);

  // 탑세트 실제 중량을 110kg으로 변경 → 미완료·미수정 백오프 1번(idx 1)만 100kg(99 -> 2.5 스텝 반올림 100)으로 실시간 갱신
  workout.updateSet(0, 0, "weight", 110);
  assert.equal(workout.readSet(0, 1).weight, 100);
  assert.equal(workout.readSet(0, 2).weight, 87.5);
  assert.equal(workout.readSet(0, 3).weight, 90);
});

test("v0.5.0 engine Case A: 워밍업 제외, 탑세트 증량 시 백오프+워밍업 자동 재계산, 백오프 미달 A안 안내", () => {
  const { window } = loadRuntime();
  const policy = window.JYMLog.progressionPolicy;
  const engine = window.JYMLog.progressionEngine;

  const baseEx = policy.normalizeRoutineExercise({
    id: "bench-press",
    name: "벤치프레스",
    weight: 100,
    sets: 5,
    min: 5,
    max: 5,
    increment: 2.5,
    setMode: "per-set",
    progressionPolicy: { strategy: "load", requiredSuccesses: 2, enabled: true },
    setPlans: policy.buildSetPlanPreset("warmup-top-backoff-15", { weight: 100, sets: 5, min: 5, max: 5, increment: 2.5 }, { basis: "planned" })
  }, { routineId: "main", index: 0 });

  const snapshot = policy.createSnapshot(baseEx, { routineId: "main", index: 0 });
  assert.equal(snapshot.schemaVersion, 1);

  const makeSets = (topRir, backoffDone = true) => [
    { planSetId: "pset-warmup-1", kind: "warmup", weight: 40, reps: 3, done: false, rir: null }, // 판정 제외
    { planSetId: "pset-warmup-2", kind: "warmup", weight: 70, reps: 2, done: true, rir: null },  // 판정 제외
    { planSetId: "pset-top-1", kind: "top", weight: 100, reps: 5, done: true, rir: topRir },
    { planSetId: "pset-backoff-1", kind: "backoff", weight: 85, reps: backoffDone ? 7 : 4, done: true, rir: 2 },
    { planSetId: "pset-backoff-2", kind: "backoff", weight: 85, reps: 7, done: true, rir: 2 }
  ];

  const prevSession = {
    id: "session-1",
    startedAtMillis: 1000,
    completedAtMillis: 2000,
    exercises: [{
      routineExerciseId: baseEx.routineExerciseId,
      exerciseId: baseEx.id,
      name: baseEx.name,
      progressionSnapshot: snapshot,
      sets: makeSets(2, true)
    }]
  };

  // 정책 A안: 탑세트 2회 연속 성공 + 백오프 1세트 미달 → 증량 추천 + 백오프 미달 참고 안내
  const rec = engine.buildRecommendation({
    exercise: baseEx,
    exerciseIndex: 0,
    state: { startedAt: 3000 },
    sessions: [prevSession],
    historyAvailable: true,
    currentSessionSaved: true,
    currentExerciseResult: {
      routineExerciseId: baseEx.routineExerciseId,
      exerciseId: baseEx.id,
      name: baseEx.name,
      progressionSnapshot: snapshot,
      sets: makeSets(2, false)
    }
  });

  assert.equal(rec.action, "increase");
  assert.equal(rec.nextSetPlans[2].targetWeight, 102.5); // 탑세트 100 -> 102.5
  assert.equal(rec.nextSetPlans[0].targetWeight, 52.5);  // 워밍업 50% (51.25 -> 52.5)
  assert.equal(rec.nextSetPlans[1].targetWeight, 77.5);  // 워밍업 75% (76.875 -> 77.5)
  assert.equal(rec.nextSetPlans[3].targetWeight, 87.5);  // 백오프 -15% (87.125 -> 87.5)
  assert.ok(rec.backoffNotice && rec.backoffNotice.includes("1세트"), rec.backoffNotice);

  // RIR 0이면 증량 보류
  const rirZeroRec = engine.buildRecommendation({
    exercise: baseEx,
    exerciseIndex: 0,
    state: { startedAt: 3000 },
    sessions: [prevSession],
    historyAvailable: true,
    currentSessionSaved: true,
    currentExerciseResult: {
      routineExerciseId: baseEx.routineExerciseId,
      exerciseId: baseEx.id,
      name: baseEx.name,
      progressionSnapshot: snapshot,
      sets: makeSets(0, true)
    }
  });
  assert.equal(rirZeroRec.action, "maintain");
});

test("v0.5.0 engine Case B: 독립 세트별 개별 증량 + v0.4.x 하위 호환 직렬화 보존", () => {
  const { window } = loadRuntime();
  const policy = window.JYMLog.progressionPolicy;
  const engine = window.JYMLog.progressionEngine;

  const indEx = policy.normalizeRoutineExercise({
    id: "ohp",
    name: "오버헤드프레스",
    weight: 50,
    sets: 3,
    min: 5,
    max: 5,
    increment: 2.5,
    setMode: "per-set",
    progressionPolicy: { strategy: "load", requiredSuccesses: 1, enabled: true },
    setPlans: [
      { planSetId: "w1", kind: "warmup", progressionRole: "excluded", targetWeight: 25, minReps: 5, maxReps: 5, targetRir: null, link: null },
      { planSetId: "s1", kind: "work", progressionRole: "independent", targetWeight: 50, minReps: 5, maxReps: 5, targetRir: 1, link: null },
      { planSetId: "s2", kind: "work", progressionRole: "independent", targetWeight: 45, minReps: 8, maxReps: 8, targetRir: 1, link: null }
    ]
  }, { routineId: "main", index: 0 });

  const snapshot = policy.createSnapshot(indEx, { routineId: "main", index: 0 });
  const rec = engine.buildRecommendation({
    exercise: indEx,
    exerciseIndex: 0,
    state: { startedAt: 5000 },
    sessions: [],
    historyAvailable: true,
    currentSessionSaved: true,
    currentExerciseResult: {
      routineExerciseId: indEx.routineExerciseId,
      exerciseId: indEx.id,
      name: indEx.name,
      progressionSnapshot: snapshot,
      sets: [
        { planSetId: "w1", kind: "warmup", weight: 25, reps: 5, done: false, rir: null },
        { planSetId: "s1", kind: "work", weight: 50, reps: 5, done: true, rir: 2 }, // 성공 → 52.5
        { planSetId: "s2", kind: "work", weight: 45, reps: 6, done: true, rir: 0 }  // 미달 → 45 유지
      ]
    }
  });

  assert.equal(rec.action, "increase");
  assert.equal(rec.nextSetPlans[1].targetWeight, 52.5);
  assert.equal(rec.nextSetPlans[2].targetWeight, 45);

  // JSON 직렬화/복원 및 v0.4.x uniform 하위 호환 확인
  const restored = JSON.parse(JSON.stringify(indEx));
  assert.equal(restored.setMode, "per-set");
  assert.equal(restored.setPlans.length, 3);
  const legacy = policy.normalizeRoutineExercise({
    id: "curl",
    name: "바벨컬",
    weight: 30,
    sets: 3,
    min: 8,
    max: 12,
    increment: 2.5
  }, { routineId: "main", index: 1 });
  assert.equal(legacy.setMode, "uniform");
  assert.equal(legacy.setPlans, undefined);
  assert.equal(legacy.weight, 30);
});
