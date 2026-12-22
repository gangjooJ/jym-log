import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { compareSession } from "../js/progression-comparison.js";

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
    CustomEvent: windowObj.CustomEvent,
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
    clearInterval
  });

  const scripts = [
    "js/config.js",
    "js/storage.js",
    "js/exercise-catalog.js",
    "js/progression-policy.js",
    "js/program-periodization.js",
    "js/workout.js",
    "js/progression-engine.js"
  ];
  for (const rel of scripts) {
    const code = fs.readFileSync(path.join(ROOT, rel), "utf8");
    vm.runInContext(code, context, { filename: rel });
  }
  return windowObj.JYMLog;
}

test("3종 프로그램 템플릿 명세가 카탈로그 ID 및 per-set 탑세트/백오프 구조와 정합하다", () => {
  const app = loadRuntime();
  const pp = app.programPeriodization;
  const catalog = app.exerciseCatalog;

  const templates = pp.getTemplates();
  assert.equal(templates.length, 3);
  assert.deepEqual(
    Array.from(templates.map((t) => t.id)),
    ["powerbuilding-4day-ul", "strength-3day-fb", "hypertrophy-4day-ul"]
  );

  for (const tpl of templates) {
    const spec = pp.buildTemplateRoutineSpecs(tpl.id);
    assert.equal(spec.template.totalWeeks, 4);
    assert.deepEqual([...spec.template.deloadWeeks], [4]);
    for (const day of spec.days) {
      assert.ok(day.exercises.length >= 3);
      for (const ex of day.exercises) {
        assert.ok(
          catalog.getTemplateById(ex.templateId),
          `Invalid templateId: ${ex.templateId} in ${tpl.id}`
        );
      }
    }
  }

  const pb = pp.buildTemplateRoutineSpecs("powerbuilding-4day-ul");
  const bench = pb.days[0].exercises[0];
  assert.equal(bench.setMode, "per-set");
  assert.ok(bench.setPlans.some((s) => s.kind === "warmup" && s.progressionRole === "excluded"));
  assert.ok(bench.setPlans.some((s) => s.kind === "top" && s.progressionRole === "driver"));
  assert.ok(bench.setPlans.some((s) => s.kind === "backoff" && s.progressionRole === "follow"));
  // 벤치 80kg 탑세트 기준 -50% 워밍업=40kg, -25%=60kg, -15%=67.5kg (2.5kg 스냅)
  assert.equal(bench.setPlans[0].targetWeight, 40);
  assert.equal(bench.setPlans[1].targetWeight, 60);
  assert.equal(bench.setPlans[2].targetWeight, 80);
  assert.equal(bench.setPlans[3].targetWeight, 67.5);
});

test("주차·일차 진행, 중복 완료 슬롯 방지, 사이클 롤오버가 정확히 동작한다", () => {
  const app = loadRuntime();
  const pp = app.programPeriodization;

  let prog = pp.normalizeProgram({
    schemaVersion: 1,
    id: "prog-1",
    name: "테스트 2주 2일",
    templateId: "powerbuilding-4day-ul",
    blockType: "powerbuilding",
    totalWeeks: 2,
    currentWeek: 1,
    currentDayIndex: 0,
    deloadWeeks: [2],
    deloadConfig: { mode: "both", intensityReductionPct: 12, volumeReductionSets: 1 },
    days: [
      { dayIndex: 0, label: "Day 1", routineId: "r1", routineName: "상체" },
      { dayIndex: 1, label: "Day 2", routineId: "r2", routineName: "하체" }
    ]
  });
  assert.equal(prog.schemaVersion, 1);

  // W1 D1 완료 -> W1 D2
  const ctx1 = pp.buildProgramContextForRoutine(prog, "r1");
  assert.equal(ctx1.isDeload, false);
  assert.equal(ctx1.blockType, "powerbuilding");
  prog = pp.advanceProgramAfterSession(prog, ctx1, "s1", 1000);
  assert.equal(prog.currentWeek, 1);
  assert.equal(prog.currentDayIndex, 1);
  assert.equal(prog.completedSlots.length, 1);

  // 동일 세션 재기록 시 중복 증가 방지
  prog = pp.advanceProgramAfterSession(prog, ctx1, "s1", 1000);
  assert.equal(prog.completedSlots.length, 1);

  // W1 D2 완료 -> W2 D1 (디로딩 주차 자동 전환)
  const ctx2 = pp.buildProgramContextForRoutine(prog, "r2");
  prog = pp.advanceProgramAfterSession(prog, ctx2, "s2", 2000);
  assert.equal(prog.currentWeek, 2);
  assert.equal(prog.currentDayIndex, 0);
  assert.equal(pp.isProgramDeloadActive(prog).isDeload, true);
  assert.equal(pp.isProgramDeloadActive(prog).source, "scheduled");

  const ctx3 = pp.buildProgramContextForRoutine(prog, "r1");
  assert.equal(ctx3.isDeload, true);
  assert.equal(ctx3.blockType, "deload");
  prog = pp.advanceProgramAfterSession(prog, ctx3, "s3", 3000);
  assert.equal(prog.currentWeek, 2);
  assert.equal(prog.currentDayIndex, 1);

  // 수동 디로딩 켜고 마지막 일차 완료 -> Cycle 2 W1 D1 롤오버 & manualDeload 해제
  prog = { ...prog, manualDeload: true };
  const ctx4 = pp.buildProgramContextForRoutine(prog, "r2");
  assert.equal(ctx4.deloadSource, "manual");
  prog = pp.advanceProgramAfterSession(prog, ctx4, "s4", 4000);
  assert.equal(prog.cycleCount, 2);
  assert.equal(prog.currentWeek, 1);
  assert.equal(prog.currentDayIndex, 0);
  assert.equal(prog.manualDeload, false);
  assert.equal(prog.completedSlots.length, 0);
  assert.equal(prog.rolledOver, true);
});

test("디로딩 강도·볼륨 완화가 장비 단위에 맞게 스냅되며 원본을 변형하지 않는다", () => {
  const app = loadRuntime();
  const pp = app.programPeriodization;

  const uniformBench = {
    id: "ex-1",
    name: "벤치프레스",
    weight: 80,
    sets: 4,
    min: 5,
    max: 5,
    increment: 2.5,
    incrementKind: "direct",
    setMode: "uniform"
  };
  const originalSnapshot = JSON.stringify(uniformBench);

  const deloadedBoth = pp.applyDeloadToExercise(uniformBench, {
    mode: "both",
    intensityReductionPct: 12,
    volumeReductionSets: 1
  });
  // 80 * 0.88 = 70.4 -> 2.5kg 단위 스냅 = 70
  assert.equal(deloadedBoth.weight, 70);
  assert.equal(deloadedBoth.sets, 3);
  assert.equal(JSON.stringify(uniformBench), originalSnapshot);

  // 최소 1세트 보장
  const deloadedMinSet = pp.applyDeloadToExercise({ ...uniformBench, sets: 1 }, {
    mode: "volume",
    intensityReductionPct: 0,
    volumeReductionSets: 3
  });
  assert.equal(deloadedMinSet.sets, 1);

  // 장비 중량 목록(list) 스냅
  const dumbbellEx = {
    id: "ex-db",
    name: "덤벨 프레스",
    weight: 22,
    sets: 3,
    min: 8,
    max: 12,
    increment: 2,
    incrementKind: "list",
    availableWeights: [10, 12, 14, 16, 18, 20, 22, 24],
    setMode: "uniform"
  };
  const deloadedDb = pp.applyDeloadToExercise(dumbbellEx, {
    mode: "intensity",
    intensityReductionPct: 15,
    volumeReductionSets: 0
  });
  // 22 * 0.85 = 18.7 -> 목록 내 가장 가까운 값 18 (18 vs 20, diff 0.7 vs 1.3)
  assert.equal(deloadedDb.weight, 18);
  assert.equal(deloadedDb.sets, 3);

  // per-set 탑세트/백오프/워밍업 디로딩
  const pb = pp.buildTemplateRoutineSpecs("powerbuilding-4day-ul");
  const perSetBench = pb.days[0].exercises[0];
  const deloadedPerSet = pp.applyDeloadToExercise(perSetBench, {
    mode: "both",
    intensityReductionPct: 12,
    volumeReductionSets: 1
  });
  // 원본 5세트(워밍업2 + 탑1 + 백오프2) -> 4세트(워밍업2 + 탑1 + 백오프1)
  assert.equal(deloadedPerSet.setPlans.length, 4);
  assert.equal(deloadedPerSet.setPlans.filter((p) => p.kind === "warmup").length, 2);
  assert.equal(deloadedPerSet.setPlans.filter((p) => p.kind === "top").length, 1);
  assert.equal(deloadedPerSet.setPlans.filter((p) => p.kind === "backoff").length, 1);
  // 탑세트 80 * 0.88 = 70.4 -> 70kg, 백오프 -15% = 59.5 -> 60kg
  const topPlan = deloadedPerSet.setPlans.find((p) => p.kind === "top");
  const backoffPlan = deloadedPerSet.setPlans.find((p) => p.kind === "backoff");
  assert.equal(topPlan.targetWeight, 70);
  assert.equal(backoffPlan.targetWeight, 60);
  assert.equal(perSetBench.setPlans.length, 5);
});

test("디로딩 세션은 현재 추천과 과거 연속 성공 스트릭에서 모두 제외된다 (uniform/per-set/adaptive)", () => {
  const app = loadRuntime();
  const engine = app.progressionEngine;
  const policy = app.progressionPolicy;

  // 1) Uniform 종목: 디로딩 현재 세션은 skip/deload
  const bench = policy.normalizeRoutineExercise(
    {
      id: "ex-bench",
      routineId: "r1",
      name: "벤치프레스",
      weight: 80,
      sets: 3,
      min: 5,
      max: 5,
      increment: 2.5,
      type: "고정 반복형",
      progressionPolicy: {
        schemaVersion: 1,
        strategy: "load",
        enabled: true,
        requiredSuccesses: 2
      }
    },
    { routineId: "r1", index: 0 }
  );
  const deloadState = {
    startedAt: 3000,
    completed: true,
    sessionPlan: {
      programContext: { programId: "p1", weekIndex: 4, isDeload: true, deloadSource: "scheduled" }
    },
    sets: {
      "0-0": { weight: 70, reps: 5, done: true },
      "0-1": { weight: 70, reps: 5, done: true }
    }
  };
  const deloadRec = engine.buildRecommendation({
    exercise: bench,
    exerciseIndex: 0,
    state: deloadState,
    sessions: []
  });
  assert.equal(deloadRec.action, "skip");
  assert.equal(deloadRec.reasonCode, "deload");
  assert.equal(deloadRec.isDeload, true);

  // 과거 성공 세션 -> 중간에 디로딩 세션 -> 오늘 성공 세션 = 연속 성공 2회로 증량 추천
  const snap = policy.createSnapshot(bench, { routineId: "r1" });
  const priorSuccessSession = {
    id: "s1",
    userId: "u1",
    routineId: "r1",
    startedAtMillis: 1000,
    completedAtMillis: 1500,
    exercises: [
      {
        exerciseId: bench.id,
        routineExerciseId: bench.routineExerciseId,
        equipment: bench.equipment,
        name: bench.name,
        progressionSnapshot: snap,
        sets: [
          { weight: 80, reps: 5, kind: "work", rir: 2, done: true },
          { weight: 80, reps: 5, kind: "work", rir: 2, done: true },
          { weight: 80, reps: 5, kind: "work", rir: 2, done: true }
        ]
      }
    ]
  };
  const middleDeloadSession = {
    id: "s2",
    userId: "u1",
    routineId: "r1",
    startedAtMillis: 2000,
    completedAtMillis: 2500,
    programContext: { programId: "p1", weekIndex: 4, isDeload: true, deloadSource: "scheduled" },
    exercises: [
      {
        exerciseId: bench.id,
        routineExerciseId: bench.routineExerciseId,
        equipment: bench.equipment,
        name: bench.name,
        progressionSnapshot: snap,
        sets: [
          { weight: 70, reps: 5, kind: "work", rir: 3, done: true },
          { weight: 70, reps: 5, kind: "work", rir: 3, done: true }
        ]
      }
    ]
  };
  const currentNormalState = {
    startedAt: 3000,
    completed: true,
    sessionPlan: { programContext: { programId: "p1", weekIndex: 1, isDeload: false } },
    sets: {
      "0-0": { weight: 80, reps: 5, kind: "work", rir: 2, done: true },
      "0-1": { weight: 80, reps: 5, kind: "work", rir: 2, done: true },
      "0-2": { weight: 80, reps: 5, kind: "work", rir: 2, done: true }
    }
  };
  const afterDeloadRec = engine.buildRecommendation({
    exercise: bench,
    exerciseIndex: 0,
    state: currentNormalState,
    sessions: [priorSuccessSession, middleDeloadSession]
  });
  assert.equal(afterDeloadRec.action, "increase");
  assert.equal(afterDeloadRec.successStreak, 2);
  assert.equal(afterDeloadRec.nextWeight, 82.5);

  // 2) Per-set 종목: 디로딩 현재 세션 skip/deload & 과거 디로딩 무시
  const pb = app.programPeriodization.buildTemplateRoutineSpecs("powerbuilding-4day-ul");
  const perSetBench = policy.normalizeRoutineExercise(
    { ...pb.days[0].exercises[0], id: "ps-bench", routineId: "r1" },
    { routineId: "r1", index: 0 }
  );
  const perSetDeloadRec = engine.buildRecommendation({
    exercise: perSetBench,
    exerciseIndex: 0,
    state: deloadState,
    sessions: []
  });
  assert.equal(perSetDeloadRec.action, "skip");
  assert.equal(perSetDeloadRec.reasonCode, "deload");

  const psSnap = policy.createSnapshot(perSetBench, { routineId: "r1" });
  const psSuccessSets = perSetBench.setPlans.map((p) => ({
    planSetId: p.planSetId,
    weight: p.targetWeight,
    reps: p.maxReps,
    kind: p.kind,
    rir: 2,
    done: true
  }));
  const psPrior = {
    id: "ps-s1",
    startedAtMillis: 1000,
    completedAtMillis: 1500,
    exercises: [{
      exerciseId: perSetBench.id,
      routineExerciseId: perSetBench.routineExerciseId,
      equipment: perSetBench.equipment,
      name: perSetBench.name,
      progressionSnapshot: psSnap,
      sets: psSuccessSets
    }]
  };
  const psMiddleDeload = {
    id: "ps-s2",
    startedAtMillis: 2000,
    completedAtMillis: 2500,
    programContext: { programId: "p1", weekIndex: 4, isDeload: true, deloadSource: "scheduled" },
    exercises: [{
      exerciseId: perSetBench.id,
      routineExerciseId: perSetBench.routineExerciseId,
      equipment: perSetBench.equipment,
      name: perSetBench.name,
      progressionSnapshot: psSnap,
      sets: psSuccessSets.slice(0, 4).map((s) => ({ ...s, weight: s.weight - 10 }))
    }]
  };
  const psRecs = engine.buildRecommendations({
    exercises: [perSetBench],
    state: { startedAt: 3000, completed: true },
    sessions: [psPrior, psMiddleDeload],
    currentSession: {
      id: "ps-s3",
      startedAtMillis: 3000,
      completedAtMillis: 3500,
      exercises: [{
        exerciseId: perSetBench.id,
        routineExerciseId: perSetBench.routineExerciseId,
        equipment: perSetBench.equipment,
        name: perSetBench.name,
        progressionSnapshot: psSnap,
        sets: psSuccessSets
      }]
    }
  });
  assert.equal(psRecs[0].action, "increase");
  assert.equal(psRecs[0].successStreak, 2);

  // 3) Adaptive compareSession: 현재 디로딩 세션은 skip/deload 반환
  const currentDeloadSession = {
    id: "s-deload",
    userId: "u1",
    routineId: "r1",
    startedAtMillis: 4000,
    completedAtMillis: 4500,
    programContext: { programId: "p1", weekIndex: 4, isDeload: true, deloadSource: "manual" },
    exercises: [{
      exerciseId: bench.id,
      routineExerciseId: bench.routineExerciseId,
      equipment: bench.equipment,
      name: bench.name,
      progressionSnapshot: snap,
      sets: [{ weight: 70, reps: 5, kind: "work", rir: 3, done: true }]
    }]
  };
  const cmp = compareSession({
    userId: "u1",
    sessionId: "s-deload",
    exercise: bench,
    sessions: [priorSuccessSession, currentDeloadSession],
    app
  });
  assert.equal(cmp.candidate.action, "skip");
  assert.equal(cmp.candidate.reason, "deload");
});

test("beginWorkout 디로딩 스냅샷 생성 및 schemaVersion 1 / 단일 루틴 하위 호환 유지", () => {
  const app = loadRuntime();
  const pp = app.programPeriodization;

  // 레거시 단일 루틴 하위 호환
  assert.equal(pp.normalizeProgramContext(null), null);
  assert.equal(pp.isProgramDeloadActive(null).isDeload, false);
  assert.deepEqual([...pp.normalizeProgramList(undefined)], []);
  assert.equal(pp.schemaVersion, 1);

  const originalWeight = app.workout.exercises[0].weight;
  const originalSets = app.workout.exercises[0].sets;

  app.workout.beginWorkout({
    routineId: "main",
    routineName: "가슴 · 팔 A",
    programContext: {
      programId: "prog-test",
      programName: "파워빌딩 4주",
      blockType: "deload",
      baseBlockType: "powerbuilding",
      weekIndex: 4,
      totalWeeks: 4,
      dayIndex: 0,
      dayLabel: "Day 1",
      totalDays: 4,
      isDeload: true,
      deloadSource: "scheduled",
      deloadConfig: { mode: "both", intensityReductionPct: 12, volumeReductionSets: 1 }
    }
  });

  const plan = app.workout.getSessionPlan();
  assert.equal(plan.schemaVersion, 1);
  assert.equal(plan.modified, false);
  assert.equal(plan.programContext.isDeload, true);
  // 오늘 운동 스냅샷만 감량/축소되고 원본 루틴 운동 배열은 보존
  assert.ok(plan.entries[0].sets.length < originalSets);
  assert.ok(plan.entries[0].sets[0].weight < originalWeight);
  assert.equal(app.workout.exercises[0].weight, originalWeight);
  assert.equal(app.workout.exercises[0].sets, originalSets);
});
