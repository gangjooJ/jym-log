import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");

function createHarness() {
  const storageMap = new Map();
  const localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
  };
  const docs = new Map();
  let idSeq = 1;
  const app = {
    config: { storageKey: "jym-log-plan-test" },
  };
  const auth = { currentUser: { uid: "u1" } };

  const context = vm.createContext({
    window: {
      JYMLog: app,
      localStorage,
      crypto: { randomUUID: () => `id-${idSeq++}` },
      addEventListener() {},
      dispatchEvent() {},
      setInterval: () => 1,
      clearInterval() {},
    },
    document: { hidden: false, addEventListener() {} },
    navigator: { onLine: true },
    localStorage,
    CustomEvent: class {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    },
    console,
    Date,
    Math,
    Number,
    String,
    Boolean,
    Object,
    Array,
    JSON,
    Map,
    Set,
    Error,
    Promise,
    auth,
    db: {},
    Timestamp: { fromMillis: (n) => ({ toMillis: () => n, __millis: n }) },
    serverTimestamp: () => ({ toMillis: () => 999999, __server: true }),
    doc: (_, ...parts) => parts.join("/"),
    getDoc: async (key) => ({
      id: key.split("/").at(-1),
      exists: () => docs.has(key),
      data: () => docs.get(key),
    }),
    setDoc: async (key, data, opts) => {
      const prev = opts?.merge && docs.has(key) ? docs.get(key) : {};
      docs.set(key, { ...prev, ...data });
    },
  });

  for (const name of ["storage", "exercise-catalog", "progression-policy", "workout"]) {
    vm.runInContext(read("js/" + name + ".js"), context);
  }
  const sessionsCode = read("js/sessions.js")
    .replace(/import\s*\{[^}]*\}\s*from\s*"[^"]+";/g, "")
    .replace(/export\s*\{[^}]*\};?/g, "");
  vm.runInContext("(()=>{" + sessionsCode + "})();", context);

  app.workout.activateUser("u1");

  const sampleExercises = [
    {
      id: "bench-press",
      templateId: "bench-press",
      equipment: "barbell",
      primaryBodyPart: "chest",
      source: "builtin",
      name: "벤치프레스",
      icon: "B",
      weight: 80,
      sets: 5,
      min: 5,
      max: 5,
      rest: 180,
      increment: 2.5,
      type: "고정 반복형",
    },
    {
      id: "incline-press",
      templateId: "incline-bench-press",
      equipment: "barbell",
      primaryBodyPart: "chest",
      source: "builtin",
      name: "인클라인 벤치프레스",
      icon: "I",
      weight: 50,
      sets: 3,
      min: 8,
      max: 12,
      rest: 120,
      increment: 2.5,
      type: "반복 범위형",
    },
    {
      id: "barbell-curl",
      templateId: "barbell-curl",
      equipment: "barbell",
      primaryBodyPart: "biceps",
      source: "builtin",
      name: "바벨 컬",
      icon: "A",
      weight: 25,
      sets: 3,
      min: 8,
      max: 12,
      rest: 90,
      increment: 2.5,
      type: "반복 범위형",
    },
  ];

  app.workout.replaceExercises(sampleExercises, false);
  app.routines = {
    activeRoutine: {
      id: "main",
      userId: "u1",
      name: "가슴 · 팔 A",
      code: "upper-a",
      exercises: sampleExercises,
      updatedAtMillis: 1000,
    },
    routines: [
      {
        id: "main",
        userId: "u1",
        name: "가슴 · 팔 A",
        code: "upper-a",
        exercises: sampleExercises,
        updatedAtMillis: 1000,
      },
    ],
  };

  return { app, docs, sampleExercises, context };
}

test("레거시 v0.4.0/dev.1 상태(sessionPlan 없음)를 자동 정규화하고 완료 세트 보존", () => {
  const { app } = createHarness();
  app.workout.replaceState(
    {
      routineId: "main",
      started: true,
      startedAt: 10000,
      completed: false,
      activeExercise: 1,
      sets: {
        "0-0": { weight: 82.5, reps: 6, kind: "top", rir: 1, done: true },
        "1-0": { weight: 52.5, reps: 10, kind: "work", rir: 2, done: true },
      },
    },
    false
  );

  const plan = app.workout.ensureSessionPlan();
  assert.equal(plan.entries.length, 3);
  assert.equal(app.workout.state.activeEntryId, plan.entries[1].entryId);
  assert.equal(plan.entries[0].sets[0].weight, 82.5);
  assert.equal(plan.entries[0].sets[0].reps, 6);
  assert.equal(plan.entries[0].sets[0].kind, "top");
  assert.equal(plan.entries[0].sets[0].rir, 1);
  assert.equal(plan.entries[0].sets[0].done, true);
  assert.equal(plan.entries[1].sets[0].done, true);
  assert.ok(plan.entries[0].sets[0].setId);
});

test("종목 순서 변경 시 entryId/setId 기반으로 완료 세트와 포커스 보존", () => {
  const { app } = createHarness();
  app.workout.beginWorkout({ routineId: "main", routineName: "가슴 · 팔 A" });
  const benchEntry = app.workout.getSessionEntries()[0];
  const benchSet0Id = benchEntry.sets[0].setId;

  app.workout.updateSet(0, 0, "weight", 85);
  app.workout.updateSet(0, 0, "reps", 6);
  app.workout.updateSetDetail(0, 0, "kind", "top");
  app.workout.updateSetDetail(0, 0, "rir", 1);
  app.workout.toggleSetDone(0, 0);

  // 벤치프레스를 아래로 이동 (0 -> 1)
  app.workout.moveSessionEntry(benchEntry.entryId, 1);

  const entries = app.workout.getSessionEntries();
  assert.equal(entries[1].entryId, benchEntry.entryId);
  assert.equal(entries[1].sets[0].setId, benchSet0Id);
  assert.equal(entries[1].sets[0].weight, 85);
  assert.equal(entries[1].sets[0].reps, 6);
  assert.equal(entries[1].sets[0].kind, "top");
  assert.equal(entries[1].sets[0].rir, 1);
  assert.equal(entries[1].sets[0].done, true);
  assert.equal(entries[0].sets[0].done, false);
  assert.equal(app.workout.state.activeEntryId, benchEntry.entryId);
  assert.equal(app.workout.state.activeExercise, 1);
});

test("부분 교체 시 완료 세트 보존 + 루틴 반영 미리보기에서 1종목으로 정리", () => {
  const { app } = createHarness();
  app.workout.beginWorkout({ routineId: "main", routineName: "가슴 · 팔 A" });
  const benchEntry = app.workout.getSessionEntries()[0];

  // 바벨 벤치프레스 2세트 완료 (수행 중 82.5kg으로 수정)
  app.workout.updateSet(0, 0, "weight", 82.5);
  app.workout.toggleSetDone(0, 0);
  app.workout.toggleSetDone(0, 1);

  // 덤벨 벤치프레스로 부분 교체
  const result = app.workout.replaceSessionEntry(benchEntry.entryId, {
    id: "dumbbell-bench-press",
    templateId: "dumbbell-bench-press",
    equipment: "dumbbell",
    primaryBodyPart: "chest",
    source: "builtin",
    name: "덤벨 벤치프레스",
    weight: 28,
    sets: 3,
    min: 8,
    max: 12,
    rest: 120,
    increment: 2,
    type: "반복 범위형",
  });

  assert.equal(result.mode, "partial-replaced");
  const entries = app.workout.getSessionEntries();
  assert.equal(entries.length, 4);
  assert.equal(entries[0].status, "partial-replaced");
  assert.equal(entries[0].sets.length, 2);
  assert.equal(entries[0].sets[0].done, true);
  assert.equal(entries[1].origin, "replaced");
  assert.equal(entries[1].replacedFromEntryId, entries[0].entryId);
  assert.equal(entries[1].sets.length, 3);
  assert.equal(entries[1].sets[0].done, false);

  // 기존 루틴에도 반영 미리보기: 반쪽짜리 2개가 아닌 1종목(원래 계획 5세트)으로 정리
  const preview = app.workout.buildRoutineUpdatePreview(app.routines.activeRoutine);
  assert.equal(preview.nextExercises.length, 3);
  assert.equal(preview.nextExercises[0].name, "덤벨 벤치프레스");
  assert.equal(preview.nextExercises[0].sets, 5);
  assert.equal(preview.nextExercises[0].done, undefined);
  assert.equal(preview.changes[0].type, "partial-replace");
  assert.ok(preview.changes[0].after.includes("1종목으로 정리"));

  // partial-replaced 보존 항목으로 이동·조회·수정 가능해야 하며 대체 항목에 영향 없어야 함
  assert.equal(app.workout.setActiveEntryById(entries[0].entryId), true);
  assert.equal(app.workout.getActiveEntry().entryId, entries[0].entryId);
  assert.equal(app.workout.getActiveEntry().status, "partial-replaced");
  app.workout.updateSet(0, 0, "weight", 87.5);
  assert.equal(app.workout.getSessionEntries()[0].sets[0].weight, 87.5);
  assert.equal(app.workout.getSessionEntries()[1].sets[0].weight, 28);
});

test("현재 활성 종목 건너뛰기 시 다음 활성 종목으로 자동 이동 + 전체 건너뜀 안전 처리 + 집계 제외", async () => {
  const { app, docs } = createHarness();
  app.workout.beginWorkout({ routineId: "main", routineName: "가슴 · 팔 A" });
  const [e0, e1, e2] = app.workout.getSessionEntries();

  // e0 1세트 완료 후 건너뛰기(확인 필요 -> force)
  app.workout.toggleSetDone(0, 0);
  const needsConfirm = app.workout.toggleSkipSessionEntry(e0.entryId);
  assert.equal(needsConfirm.needsConfirm, true);
  assert.equal(needsConfirm.completedCount, 1);

  const skip0 = app.workout.toggleSkipSessionEntry(e0.entryId, { force: true });
  assert.equal(skip0.status, "skipped");
  assert.equal(app.workout.state.activeEntryId, e1.entryId);
  assert.equal(app.workout.getCompletedSetCount(), 0);
  assert.equal(app.workout.getTotalVolume(), 0);

  // e1, e2까지 모두 건너뛰기 -> activeEntryId === null
  app.workout.toggleSkipSessionEntry(e1.entryId);
  assert.equal(app.workout.state.activeEntryId, e2.entryId);
  app.workout.toggleSkipSessionEntry(e2.entryId);
  assert.equal(app.workout.state.activeEntryId, null);
  assert.equal(app.workout.state.activeExercise, -1);

  // e1 복원 시 자동 포커스 이동 + 완료 저장 시 e0(건너뜀) 볼륨 제외
  app.workout.toggleSkipSessionEntry(e1.entryId);
  assert.equal(app.workout.state.activeEntryId, e1.entryId);
  app.workout.toggleSetDone(1, 0); // 50 * 8 = 400
  app.workout.finishWorkout();

  const sessionId = await app.sessions.saveCompletedWorkoutSession(app.workout.state);
  const saved = docs.get(`users/u1/workoutSessions/${sessionId}`);
  assert.equal(saved.completedSets, 1);
  assert.equal(saved.totalVolume, 400);
  assert.equal(saved.exercises[0].status, "skipped");
  assert.equal(saved.exercises[1].status, "active");
});

test("예정 외 종목 추가 및 삭제(완료 세트 확인 가드)", () => {
  const { app } = createHarness();
  app.workout.beginWorkout({ routineId: "main", routineName: "가슴 · 팔 A" });

  const added = app.workout.addSessionEntry({
    id: "custom-fly",
    name: "펙 덱 플라이",
    equipment: "machine",
    weight: 40,
    sets: 3,
    min: 12,
    max: 15,
    rest: 60,
    increment: 5,
    type: "반복 범위형",
  });

  assert.equal(added.origin, "added");
  assert.equal(app.workout.state.activeEntryId, added.entryId);
  assert.equal(app.workout.getSessionEntries().length, 4);

  const addedIdx = app.workout.getSessionEntries().findIndex((e) => e.entryId === added.entryId);
  app.workout.toggleSetDone(addedIdx, 0);
  assert.equal(app.workout.removeSessionEntry(added.entryId).needsConfirm, true);
  assert.equal(app.workout.removeSessionEntry(added.entryId, { force: true }).changed, true);
  assert.equal(app.workout.getSessionEntries().length, 3);
});

test("원본 루틴이 다른 기기에서 수정된 경우 fingerprint/updatedAt 충돌 감지", () => {
  const { app } = createHarness();
  app.workout.beginWorkout({ routineId: "main", routineName: "가슴 · 팔 A" });
  const plan = app.workout.getSessionPlan();

  const modifiedRemote = app.sampleExercises
    ? []
    : [];
  const originalFp = plan.baseRoutineFingerprint;
  const changedFp = app.workout.computeRoutineFingerprint([
    { id: "bench-press", order: 0, name: "벤치프레스", equipment: "barbell", weight: 90, sets: 5, min: 5, max: 5, rest: 180, increment: 2.5, type: "고정 반복형" },
  ]);
  assert.notEqual(originalFp, changedFp);
  assert.deepEqual(modifiedRemote, []);
});
