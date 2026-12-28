import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function loadApp() {
  const app = {
    storage: {
      load: (v) => v,
      save: (v) => { app.saved = structuredClone(v); return true; }
    }
  };
  const ctx = vm.createContext({
    window: { JYMLog: app, addEventListener: () => {}, dispatchEvent: () => {} },
    document: { getElementById: () => null, addEventListener: () => {} },
    console,
    Date, Math, Number, String, Array, Object, Set, Map, Boolean, JSON, Error, RegExp, Intl
  });
  for (const mod of [
    "exercise-catalog",
    "progression-policy",
    "autoreg-progression",
    "program-periodization",
    "program-presets",
    "workout",
    "progression-engine"
  ]) {
    vm.runInContext(read(`js/${mod}.js`), ctx, { filename: `js/${mod}.js` });
  }
  return app;
}

function loadBackupValidator(uid = "user-v071") {
  const app = {
    config: { version: "v0.7.1", locale: "ko-KR", timezone: "Asia/Seoul", appName: "JYM Log" }
  };
  const code = read("js/backup.js")
    .replace(/import\s*\{[^}]*\}\s*from\s*"[^"]+";/g, "")
    .replace(/export\s*\{[^}]*\};?/g, "");
  const ctx = vm.createContext({
    window: { JYMLog: app, addEventListener: () => {}, dispatchEvent: () => {} },
    document: { getElementById: () => null, addEventListener: () => {} },
    auth: { currentUser: { uid } },
    db: {},
    collection: () => ({}),
    doc: () => ({}),
    getDoc: async () => ({ exists: () => false }),
    getDocs: async () => ({ docs: [] }),
    console,
    Date, Math, Number, String, Array, Object, Set, Map, Boolean, JSON, Error, RegExp, Intl
  });
  vm.runInContext(code, ctx, { filename: "js/backup.js" });
  return app.backup;
}

test("0.5 단위 RPE/RIR 정규화 및 변환 헬퍼 + 비정상 값 차단", () => {
  const app = loadApp();
  const policy = app.progressionPolicy;
  const autoreg = app.autoregProgression;

  for (const rir of [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4]) {
    assert.equal(policy.isRir(rir), true, `Expected valid RIR: ${rir}`);
    assert.equal(autoreg.normalizeRir(rir), rir);
    assert.equal(autoreg.rirToRpe(rir), 10 - rir);
    assert.equal(autoreg.rpeToRir(10 - rir), rir);
  }
  for (const bad of [-1, 1.2, 4.5, 5, NaN, "0", false, null, undefined]) {
    assert.equal(policy.isRir(bad), false, `Expected invalid RIR: ${String(bad)}`);
  }
  assert.equal(autoreg.normalizeRir("1.5"), 1.5);
  assert.equal(autoreg.rpeToRir(8.5), 1.5);
  assert.equal(autoreg.rirToRpe(1.5), 8.5);
  assert.equal(autoreg.rpeToRir(5.5), null);
});

test("기존 비-자동조절 종목은 v0.7.0 로직과 100% 동일 동작 및 스냅샷 호환", () => {
  const app = loadApp();
  const ex = app.workout.exercises[0];
  assert.equal(Object.hasOwn(ex, "autoregRule"), false);
  const snap = app.progressionPolicy.createSnapshot(ex);
  assert.equal(Object.hasOwn(snap, "autoregRule"), false);
  assert.equal(Object.hasOwn(snap, "autoregState"), false);

  const rec = app.progressionEngine.buildRecommendation({
    exercise: ex,
    exerciseIndex: 0,
    state: {
      sets: {
        "0-0": { weight: 80, reps: 5, kind: "work", rir: 2, done: true },
        "0-1": { weight: 80, reps: 5, kind: "work", rir: 2, done: true },
        "0-2": { weight: 80, reps: 5, kind: "work", rir: 2, done: true },
        "0-3": { weight: 80, reps: 5, kind: "work", rir: 2, done: true },
        "0-4": { weight: 80, reps: 5, kind: "work", rir: 2, done: true }
      }
    },
    sessions: []
  });
  assert.equal(rec.isAutoreg, undefined);
  assert.equal(rec.action, "repeat");
});

test("LOGIC_STEP_DOWN 전 분기 (증량 / 1회 미달 유지 / 2회 미달·RPE≥9 하향 / 3×3 백오프 헬퍼 / 리셋 제안)", () => {
  const app = loadApp();
  const autoreg = app.autoregProgression;
  const baseEx = app.progressionPolicy.normalizeRoutineExercise({
    id: "sq",
    name: "바벨 백 스쿼트",
    weight: 100,
    sets: 4,
    min: 5,
    max: 5,
    increment: 2.5,
    autoregRule: "LOGIC_STEP_DOWN",
    autoregState: { stageIndex: 0, stallCount: 0, highRpeStreak: 0 }
  });

  // 4×5 달성 RPE ≤ 8 -> +2.5kg
  const pass = autoreg.evaluateExercise({
    exercise: baseEx,
    currentExerciseResult: {
      sets: Array.from({ length: 4 }, () => ({ weight: 100, reps: 5, rir: 2, done: true }))
    }
  });
  assert.equal(pass.action, "increase");
  assert.equal(pass.nextWeight, 102.5);

  // 1회 미달 (RPE 8) -> 유지 (stallCount = 1)
  const miss1 = autoreg.evaluateExercise({
    exercise: baseEx,
    currentExerciseResult: {
      sets: [
        { weight: 100, reps: 5, rir: 2, done: true },
        { weight: 100, reps: 5, rir: 2, done: true },
        { weight: 100, reps: 4, rir: 2, done: true },
        { weight: 100, reps: 4, rir: 2, done: true }
      ]
    }
  });
  assert.equal(miss1.action, "maintain");
  assert.equal(miss1.nextAutoregState.stallCount, 1);

  // 2회 연속 미달 -> 4×4 단계 하향
  const miss2 = autoreg.evaluateExercise({
    exercise: { ...baseEx, autoregState: miss1.nextAutoregState },
    currentExerciseResult: {
      sets: Array.from({ length: 4 }, () => ({ weight: 100, reps: 4, rir: 1.5, done: true }))
    }
  });
  assert.equal(miss2.action, "step-down");
  assert.equal(miss2.nextAutoregState.stageIndex, 1);
  assert.deepEqual([...miss2.nextSetTargets], [4, 4, 4, 4]);

  // 4×4에서 RPE ≥ 9 -> 3×3 단계 하향 + 선택 백오프 1×8~10 (70~80%)
  const to3x3 = autoreg.evaluateExercise({
    exercise: { ...baseEx, autoregState: { stageIndex: 1, stallCount: 0, highRpeStreak: 0 } },
    currentExerciseResult: {
      sets: Array.from({ length: 4 }, () => ({ weight: 100, reps: 4, rir: 1, done: true }))
    }
  });
  assert.equal(to3x3.action, "step-down");
  assert.equal(to3x3.nextAutoregState.stageIndex, 2);
  assert.deepEqual([...to3x3.nextSetTargets], [3, 3, 3]);
  assert.ok(to3x3.optionalBackoff);
  assert.equal(to3x3.optionalBackoff.minReps, 8);
  assert.equal(to3x3.optionalBackoff.maxReps, 10);
  assert.ok(to3x3.optionalBackoff.targetWeight >= 70 && to3x3.optionalBackoff.targetWeight <= 80);

  // 3×3 한계 -> 85~90% 개별 리셋 + 4×5 재시작
  const reset = autoreg.evaluateExercise({
    exercise: { ...baseEx, autoregState: { stageIndex: 2, stallCount: 0, highRpeStreak: 1 } },
    currentExerciseResult: {
      sets: Array.from({ length: 3 }, () => ({ weight: 100, reps: 3, rir: 1, done: true }))
    }
  });
  assert.equal(reset.action, "reset-proposal");
  assert.equal(reset.atLimit, true);
  assert.ok(reset.nextWeight >= 85 && reset.nextWeight <= 90);
  assert.equal(reset.nextAutoregState.stageIndex, 0);
});

test("LOGIC_TOP_BACK 탑/백오프 독립 증량 · 피로 보류 · 탑만 -10% 리셋", () => {
  const app = loadApp();
  const autoreg = app.autoregProgression;
  const preset = app.programPresets.buildPowerbuildingV31Preset();
  const inclineSpec = preset.routines[0].exercises[0];
  const incline = app.progressionPolicy.normalizeRoutineExercise(inclineSpec);

  // 탑만 7/7 RPE 8.5 -> 탑만 +2.5kg, 백오프 유지
  const topOnly = autoreg.evaluateExercise({
    exercise: incline,
    currentExerciseResult: {
      sets: [
        { planSetId: "pset-top-1", kind: "top", weight: 77.5, reps: 7, rir: 1.5, done: true },
        { planSetId: "pset-top-2", kind: "top", weight: 77.5, reps: 7, rir: 1.5, done: true },
        { planSetId: "pset-backoff-1", kind: "backoff", weight: 60, reps: 10, rir: 1.5, done: true },
        { planSetId: "pset-backoff-2", kind: "backoff", weight: 60, reps: 10, rir: 1.5, done: true }
      ]
    }
  });
  assert.equal(topOnly.action, "increase");
  assert.equal(topOnly.groupVerdicts.top.nextWeight, 80);
  assert.equal(topOnly.groupVerdicts.backoff.nextWeight, 60);
  assert.equal(topOnly.nextSetPlans.find((p) => p.kind === "backoff").targetWeight, 60);

  // 백오프만 12/12 RPE 8~9 -> 백오프만 +2.5kg, 탑 유지
  const backOnly = autoreg.evaluateExercise({
    exercise: incline,
    currentExerciseResult: {
      sets: [
        { planSetId: "pset-top-1", kind: "top", weight: 77.5, reps: 6, rir: 2, done: true },
        { planSetId: "pset-top-2", kind: "top", weight: 77.5, reps: 6, rir: 2, done: true },
        { planSetId: "pset-backoff-1", kind: "backoff", weight: 60, reps: 12, rir: 1.5, done: true },
        { planSetId: "pset-backoff-2", kind: "backoff", weight: 60, reps: 12, rir: 1, done: true }
      ]
    }
  });
  assert.equal(backOnly.action, "increase");
  assert.equal(backOnly.groupVerdicts.top.nextWeight, 77.5);
  assert.equal(backOnly.groupVerdicts.backoff.nextWeight, 62.5);

  // 백오프 피로 보류 토글 활성 -> 백오프 유지
  const held = autoreg.evaluateExercise({
    exercise: incline,
    currentExerciseResult: {
      sets: [
        { planSetId: "pset-top-1", kind: "top", weight: 77.5, reps: 6, rir: 2, done: true },
        { planSetId: "pset-top-2", kind: "top", weight: 77.5, reps: 6, rir: 2, done: true },
        { planSetId: "pset-backoff-1", kind: "backoff", weight: 60, reps: 12, rir: 1.5, done: true },
        { planSetId: "pset-backoff-2", kind: "backoff", weight: 60, reps: 12, rir: 1, done: true }
      ]
    },
    options: { holdBackoff: true }
  });
  assert.equal(held.groupVerdicts.backoff.action, "hold");
  assert.equal(held.groupVerdicts.backoff.nextWeight, 60);

  // 탑 하한(5회) 2회 연속 RPE ≥ 9 -> 탑만 -10% 리셋, 백오프 및 세트 구조 유지 (4×5 전환 금지)
  const hard1 = autoreg.evaluateExercise({
    exercise: incline,
    currentExerciseResult: {
      sets: [
        { planSetId: "pset-top-1", kind: "top", weight: 77.5, reps: 5, rir: 1, done: true },
        { planSetId: "pset-top-2", kind: "top", weight: 77.5, reps: 5, rir: 1, done: true },
        { planSetId: "pset-backoff-1", kind: "backoff", weight: 60, reps: 10, rir: 1.5, done: true },
        { planSetId: "pset-backoff-2", kind: "backoff", weight: 60, reps: 10, rir: 1.5, done: true }
      ]
    }
  });
  assert.equal(hard1.action, "maintain");
  assert.equal(hard1.nextAutoregState.groupProgression.top.stallCount, 1);

  const hard2 = autoreg.evaluateExercise({
    exercise: { ...incline, autoregState: hard1.nextAutoregState },
    currentExerciseResult: {
      sets: [
        { planSetId: "pset-top-1", kind: "top", weight: 77.5, reps: 5, rir: 0.5, done: true },
        { planSetId: "pset-top-2", kind: "top", weight: 77.5, reps: 5, rir: 1, done: true },
        { planSetId: "pset-backoff-1", kind: "backoff", weight: 60, reps: 10, rir: 1.5, done: true },
        { planSetId: "pset-backoff-2", kind: "backoff", weight: 60, reps: 10, rir: 1.5, done: true }
      ]
    }
  });
  assert.equal(hard2.action, "reset-proposal");
  assert.equal(hard2.groupVerdicts.top.nextWeight, 70);
  assert.equal(hard2.groupVerdicts.backoff.nextWeight, 60);
  assert.equal(hard2.nextSetPlans.length, 4);
  assert.equal(hard2.nextSetPlans.filter((p) => p.kind === "top").length, 2);
  assert.equal(hard2.nextSetPlans.filter((p) => p.kind === "backoff").length, 2);
});

test("LOGIC_OHP_STEP_DOWN 비대칭 누적 · RPE 8.5 유지 · RPE 감소 적응 중 판정 · 하향/리셋", () => {
  const app = loadApp();
  const autoreg = app.autoregProgression;
  const ohp = app.progressionPolicy.normalizeRoutineExercise({
    id: "ohp",
    name: "오버헤드 프레스 (OHP)",
    weight: 45,
    sets: 4,
    min: 5,
    max: 5,
    increment: 2.5,
    autoregRule: "LOGIC_OHP_STEP_DOWN",
    autoregState: { stageIndex: 0, sequenceIndex: 0, stallCount: 0, highRpeStreak: 0 }
  });

  // 5/5/5/5 RPE 8 -> 6/5/5/5
  const s1 = autoreg.evaluateExercise({
    exercise: ohp,
    currentExerciseResult: { sets: [5, 5, 5, 5].map((r) => ({ weight: 45, reps: r, rir: 2, done: true })) }
  });
  assert.equal(s1.action, "advance-stage");
  assert.deepEqual([...s1.nextSetTargets], [6, 5, 5, 5]);

  // 6/5/5/5 RPE 8 -> 6/6/5/5
  const s2 = autoreg.evaluateExercise({
    exercise: { ...ohp, autoregState: s1.nextAutoregState },
    currentExerciseResult: { sets: [6, 5, 5, 5].map((r) => ({ weight: 45, reps: r, rir: 2, done: true })) }
  });
  assert.equal(s2.action, "advance-stage");
  assert.deepEqual([...s2.nextSetTargets], [6, 6, 5, 5]);

  // 6/6/5/5 RPE 8.5 -> 유지
  const hold85 = autoreg.evaluateExercise({
    exercise: { ...ohp, autoregState: s2.nextAutoregState },
    currentExerciseResult: { sets: [6, 6, 5, 5].map((r) => ({ weight: 45, reps: r, rir: 1.5, done: true })) }
  });
  assert.equal(hold85.action, "maintain");

  // 6/6/5/5 RPE 8 -> +2.5kg 증량 및 5/5/5/5 복귀
  const inc = autoreg.evaluateExercise({
    exercise: { ...ohp, autoregState: s2.nextAutoregState },
    currentExerciseResult: { sets: [6, 6, 5, 5].map((r) => ({ weight: 45, reps: r, rir: 2, done: true })) }
  });
  assert.equal(inc.action, "increase");
  assert.equal(inc.nextWeight, 47.5);
  assert.deepEqual([...inc.nextSetTargets], [5, 5, 5, 5]);

  // 동일 기록이지만 RPE 감소 -> 적응 중 유지
  const adapting = autoreg.evaluateExercise({
    exercise: {
      ...ohp,
      autoregState: {
        stageIndex: 0,
        sequenceIndex: 1,
        stallCount: 0,
        highRpeStreak: 0,
        lastMaxRpe: 9.5,
        lastRecordSignature: "45:5/5/5/5"
      }
    },
    currentExerciseResult: { sets: [5, 5, 5, 5].map((r) => ({ weight: 45, reps: r, rir: 1, done: true })) }
  });
  assert.equal(adapting.action, "maintain");
  assert.equal(adapting.adapting, true);
});

test("LOGIC_DEADLIFT_RPE 전 분기 (1×5 차등 증량 / 2×3 전환 / -10% 리셋)", () => {
  const app = loadApp();
  const autoreg = app.autoregProgression;
  const dl = app.progressionPolicy.normalizeRoutineExercise({
    id: "dl",
    name: "컨벤셔널 데드리프트",
    weight: 115,
    sets: 1,
    min: 5,
    max: 5,
    increment: 2.5,
    autoregRule: "LOGIC_DEADLIFT_RPE",
    autoregState: { stageIndex: 0, stallCount: 0, highRpeStreak: 0 }
  });

  const fast = autoreg.evaluateExercise({
    exercise: dl,
    currentExerciseResult: { sets: [{ weight: 115, reps: 5, rir: 2.5, done: true }] }
  });
  assert.equal(fast.nextWeight, 120);

  const std = autoreg.evaluateExercise({
    exercise: dl,
    currentExerciseResult: { sets: [{ weight: 115, reps: 5, rir: 2, done: true }] }
  });
  assert.equal(std.nextWeight, 117.5);

  const hold = autoreg.evaluateExercise({
    exercise: dl,
    currentExerciseResult: { sets: [{ weight: 115, reps: 5, rir: 1.5, done: true }] }
  });
  assert.equal(hold.action, "maintain");

  const to2x3 = autoreg.evaluateExercise({
    exercise: dl,
    currentExerciseResult: { sets: [{ weight: 115, reps: 5, rir: 1, done: true }] }
  });
  assert.equal(to2x3.action, "step-down");
  assert.equal(to2x3.nextAutoregState.stageIndex, 1);
  assert.deepEqual([...to2x3.nextSetTargets], [3, 3]);

  // 2×3 RPE 8.5~9 2회 지속 -> -10% 1×5 리셋 제안
  const dl2x3 = { ...dl, weight: 120, autoregState: { stageIndex: 1, stallCount: 0, highRpeStreak: 1 } };
  const reset = autoreg.evaluateExercise({
    exercise: dl2x3,
    currentExerciseResult: {
      sets: [
        { weight: 120, reps: 3, rir: 1.5, done: true },
        { weight: 120, reps: 3, rir: 1, done: true }
      ]
    }
  });
  assert.equal(reset.action, "reset-proposal");
  assert.equal(reset.nextWeight, 107.5);
  assert.equal(reset.nextAutoregState.stageIndex, 0);
});

test("디로딩 동결 보호 및 전신 디로딩 vs 개별 리셋 판정", () => {
  const app = loadApp();
  const autoreg = app.autoregProgression;
  const sq = app.progressionPolicy.normalizeRoutineExercise({
    id: "sq",
    name: "바벨 백 스쿼트",
    weight: 90,
    sets: 4,
    min: 5,
    max: 5,
    increment: 2.5,
    autoregRule: "LOGIC_STEP_DOWN",
    autoregState: { stageIndex: 1, stallCount: 1, highRpeStreak: 0 }
  });

  const frozen = autoreg.evaluateExercise({
    exercise: sq,
    state: { sessionPlan: { programContext: { isDeload: true } } },
    currentExerciseResult: { sets: Array.from({ length: 4 }, () => ({ weight: 90, reps: 5, rir: 2, done: true })) }
  });
  assert.equal(frozen.frozen, true);
  assert.equal(frozen.isDeload, true);
  assert.deepEqual(JSON.parse(JSON.stringify(frozen.nextAutoregState)), JSON.parse(JSON.stringify(sq.autoregState)));

  const single = autoreg.evaluateDeloadVsReset([
    { autoregRule: "LOGIC_STEP_DOWN", exerciseId: "sq", exerciseName: "스쿼트", action: "reset-proposal", atLimit: true, maxRpe: 9.5 }
  ]);
  assert.equal(single.recommendation, "individual_reset");

  const multi = autoreg.evaluateDeloadVsReset([
    { autoregRule: "LOGIC_STEP_DOWN", exerciseId: "sq", exerciseName: "스쿼트", action: "reset-proposal", atLimit: true, maxRpe: 9.5 },
    { autoregRule: "LOGIC_OHP_STEP_DOWN", exerciseId: "ohp", exerciseName: "OHP", action: "step-down", maxRpe: 9 }
  ]);
  assert.equal(multi.recommendation, "full_deload");
  assert.equal(multi.deloadPlan.weeks, 1);
  assert.equal(multi.deloadPlan.keepWeight, true);
  assert.equal(multi.deloadPlan.volumeScale, 0.5);
  assert.equal(multi.deloadPlan.freezeState, true);
});

test("주 4회 파워빌딩 v3.1 프리셋 정합성 (5개 루틴 · 월/화/목/금A 배정 · 12주 주기화 · 메모 · 카탈로그 검증)", () => {
  const app = loadApp();
  const preset = app.programPresets.buildPowerbuildingV31Preset();
  assert.equal(preset.routines.length, 5);
  assert.equal(preset.totalWeeks, 12);
  assert.deepEqual([...preset.deloadWeeks], [7]);
  assert.ok(preset.weekNotes["7"]);
  assert.ok(preset.weekNotes["11"]);
  assert.ok(preset.weekNotes["12"]);

  const scheduleDays = preset.routines.map((r) => r.scheduleDay);
  assert.deepEqual([...scheduleDays], ["monday", "tuesday", "thursday", "friday", null]);

  // Verify every templateId exists in catalog when non-empty
  for (const routine of preset.routines) {
    assert.ok(routine.name.length >= 2 && routine.name.length <= 30, `Routine name length: ${routine.name}`);
    for (const ex of routine.exercises) {
      if (ex.templateId) {
        assert.ok(app.exerciseCatalog.getTemplateById(ex.templateId), `Unknown templateId: ${ex.templateId}`);
      }
      const norm = app.progressionPolicy.normalizeRoutineExercise(ex);
      assert.equal(norm.name, ex.name);
      if (ex.autoregRule) {
        assert.equal(norm.autoregRule, ex.autoregRule);
      }
    }
  }

  // Verify key prescribed values & rules
  assert.equal(preset.routines[0].exercises[0].autoregRule, "LOGIC_TOP_BACK");
  assert.equal(preset.routines[0].exercises[1].autoregRule, "LOGIC_TOP_BACK");
  assert.equal(preset.routines[1].exercises[0].autoregRule, "LOGIC_STEP_DOWN");
  assert.equal(preset.routines[2].exercises[0].autoregRule, "LOGIC_OHP_STEP_DOWN");
  assert.equal(preset.routines[3].exercises[0].autoregRule, "LOGIC_DEADLIFT_RPE");
  assert.match(preset.routines[4].exercises[0].memo, /데드리프트 진행 상태 자동 보존/);
});

test("JSON 백업/복원 왕복 호환 (autoregRule · autoregState · 0.5 RIR · weekNotes)", () => {
  const backup = loadBackupValidator("u-v071");
  const sample = {
    schemaVersion: 1,
    backupType: "jym-log-user-backup",
    exportedAt: "2026-12-28T08:00:00.000Z",
    exportedAtMillis: 1766910000000,
    app: { name: "JYM Log", version: "v0.7.1" },
    user: { uid: "u-v071", email: "t@jym.test", displayName: "T" },
    cloud: {
      profile: { id: "u-v071", data: { uid: "u-v071" } },
      currentWorkout: { id: "currentWorkout", data: { userId: "u-v071", schemaVersion: 1, state: { started: false, sets: {} } } },
      routinePreferences: {
        id: "routinePreferences",
        data: {
          userId: "u-v071",
          schemaVersion: 1,
          activeRoutineId: "r1",
          programs: [{
            schemaVersion: 1,
            id: "prog-1",
            name: "주 4회 파워빌딩 v3.1",
            totalWeeks: 12,
            deloadWeeks: [7],
            weekNotes: { "7": "계획 디로딩", "11": "테이퍼링", "12": "5회 RPE 9 측정" },
            days: [{ dayIndex: 0, label: "Day 1", routineId: "r1", routineName: "상체 A" }]
          }]
        }
      },
      routines: [{
        id: "r1",
        data: {
          id: "r1",
          userId: "u-v071",
          schemaVersion: 1,
          name: "상체 A",
          exercises: [{
            id: "inc",
            routineExerciseId: "r1::inc",
            name: "인클라인 바벨 벤치프레스",
            weight: 77.5,
            sets: 4,
            min: 5,
            max: 7,
            rest: 150,
            increment: 2.5,
            autoregRule: "LOGIC_TOP_BACK",
            autoregState: {
              stageIndex: 0,
              groupProgression: {
                top: { targetWeight: 77.5, stallCount: 1 },
                backoff: { targetWeight: 60, stallCount: 0, holdBackoff: false }
              }
            }
          }]
        }
      }],
      workoutSessions: [{
        id: "s1",
        data: {
          userId: "u-v071",
          schemaVersion: 1,
          completedAtMillis: 1766910000000,
          routineId: "r1",
          routineName: "상체 A",
          exercises: [{
            exerciseId: "inc",
            name: "인클라인 바벨 벤치프레스",
            sets: [{ weight: 77.5, reps: 7, rir: 1.5, kind: "top", done: true }]
          }]
        }
      }]
    },
    local: { workoutState: { started: false, sets: {} }, activeRoutineId: "r1" }
  };

  const validated = backup.validateBackupData(JSON.parse(JSON.stringify(sample)));
  const ex = validated.backup.cloud.routines[0].data.exercises[0];
  assert.equal(ex.autoregRule, "LOGIC_TOP_BACK");
  assert.equal(ex.autoregState.groupProgression.top.stallCount, 1);
  assert.equal(validated.backup.cloud.workoutSessions[0].data.exercises[0].sets[0].rir, 1.5);
  assert.equal(validated.backup.cloud.routinePreferences.data.programs[0].weekNotes["12"], "5회 RPE 9 측정");
});

test("v0.7.1 정적 자산 등록 · SW APP_SHELL · ESM import 중복 0건 감사", () => {
  const html = read("index.html");
  const sw = read("sw.js");
  const config = read("js/config.js");

  assert.match(config, /version:\s*"v0\.7\.1"/);
  assert.match(sw, /const CACHE_NAME = "jym-log-v0\.7\.1";/);

  for (const asset of [
    "./css/autoreg-preset.css?v=v071",
    "./js/autoreg-progression.js?v=v071",
    "./js/program-presets.js?v=v071",
    "./js/config.js?v=v071",
    "./js/workout.js?v=v071",
    "./js/workout-ui.js?v=v071",
    "./js/routine-ui.js?v=v071",
    "./js/routine-schedule.js?v=v071"
  ]) {
    assert.ok(html.includes(asset), `index.html missing ${asset}`);
    assert.ok(sw.includes(`"${asset}"`), `sw.js APP_SHELL missing ${asset}`);
  }

  const stylesheets = [...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(stylesheets.at(-1), "./css/modal-system.css?v=v053");

  const specifiersByBase = new Map();
  for (const file of fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js"))) {
    const src = read(`js/${file}`);
    for (const m of src.matchAll(/(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["'](\.\/[^"']+)["']/g)) {
      const spec = m[1];
      const base = spec.split("?")[0];
      if (!specifiersByBase.has(base)) specifiersByBase.set(base, new Set());
      specifiersByBase.get(base).add(spec);
    }
  }
  for (const [base, specs] of specifiersByBase.entries()) {
    assert.equal(specs.size, 1, `Duplicate ESM import for ${base}: ${[...specs].join(", ")}`);
  }
});
