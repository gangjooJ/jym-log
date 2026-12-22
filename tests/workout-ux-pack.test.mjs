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
  let now = 1_000_000;
  let idSeq = 1;
  const app = {
    config: { storageKey: "jym-log-ux-test" },
  };
  const FakeDate = class extends Date {
    static now() {
      return now;
    }
  };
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
    localStorage,
    CustomEvent: class {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    },
    Date: FakeDate,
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
    console,
  });

  for (const name of ["storage", "exercise-catalog", "progression-policy", "workout"]) {
    vm.runInContext(read("js/" + name + ".js"), context);
  }
  app.workout.activateUser("u1");

  const ex = [
    {
      id: "bench-press",
      templateId: "bench-press",
      equipment: "barbell",
      primaryBodyPart: "chest",
      source: "builtin",
      name: "벤치프레스",
      icon: "B",
      weight: 80,
      sets: 2,
      min: 5,
      max: 5,
      rest: 90,
      increment: 2.5,
      type: "고정 반복형",
    },
  ];
  app.workout.replaceExercises(ex, false);
  app.routines = {
    activeRoutine: { id: "main", userId: "u1", name: "기본", code: "main", exercises: ex, updatedAtMillis: 1000 },
    routines: [{ id: "main", userId: "u1", name: "기본", code: "main", exercises: ex, updatedAtMillis: 1000 }],
  };

  return {
    app,
    localStorage,
    advance: (ms) => { now += ms; },
    getNow: () => now,
  };
}

test("dev.3 세트 추가·직전 값 복사·최대 20세트 제한", () => {
  const { app } = createHarness();
  app.workout.beginWorkout({ routineId: "main", routineName: "기본" });
  const entry = app.workout.getSessionEntries()[0];

  app.workout.updateSet(0, 1, "weight", 82.5);
  app.workout.updateSet(0, 1, "reps", 6);
  const added = app.workout.addSessionSet(entry.entryId);

  assert.equal(entry.sets.length, 3);
  assert.equal(entry.exercise.sets, 3);
  assert.equal(added.weight, 82.5);
  assert.equal(added.reps, 6);
  assert.equal(added.done, false);

  for (let i = 0; i < 17; i += 1) {
    app.workout.addSessionSet(entry.entryId);
  }
  assert.equal(entry.sets.length, 20);
  assert.throws(() => app.workout.addSessionSet(entry.entryId), /최대 20개/);
});

test("dev.3 세트 순서 변경 시 setId·완료 상태·RIR·유형 동반 이동 및 루틴 미리보기 반영", () => {
  const { app } = createHarness();
  app.workout.beginWorkout({ routineId: "main", routineName: "기본" });
  const entry = app.workout.getSessionEntries()[0];
  const s0Id = entry.sets[0].setId;
  const s1Id = entry.sets[1].setId;

  app.workout.updateSet(0, 0, "weight", 85);
  app.workout.updateSetDetail(0, 0, "kind", "top");
  app.workout.updateSetDetail(0, 0, "rir", 1);
  app.workout.toggleSetDone(0, 0);

  assert.equal(app.workout.moveSessionSet(entry.entryId, s0Id, 1), true);
  assert.equal(entry.sets[0].setId, s1Id);
  assert.equal(entry.sets[0].done, false);
  assert.equal(entry.sets[1].setId, s0Id);
  assert.equal(entry.sets[1].weight, 85);
  assert.equal(entry.sets[1].kind, "top");
  assert.equal(entry.sets[1].rir, 1);
  assert.equal(entry.sets[1].done, true);

  app.workout.addSessionSet(entry.entryId);
  const preview = app.workout.buildRoutineUpdatePreview(app.routines.activeRoutine);
  assert.ok(preview.changes.some((c) => c.type === "sets-changed" && c.after.includes("3세트")));
});

test("dev.3 세트 삭제: 완료 세트 확인 가드 및 최소 1세트 보호", () => {
  const { app } = createHarness();
  app.workout.beginWorkout({ routineId: "main", routineName: "기본" });
  const entry = app.workout.getSessionEntries()[0];
  const s0Id = entry.sets[0].setId;
  const s1Id = entry.sets[1].setId;

  app.workout.toggleSetDone(0, 0);
  const confirmReq = app.workout.removeSessionSet(entry.entryId, s0Id);
  assert.equal(confirmReq.needsConfirm, true);
  assert.equal(confirmReq.setNumber, 1);
  assert.equal(entry.sets.length, 2);

  const forced = app.workout.removeSessionSet(entry.entryId, s0Id, { force: true });
  assert.equal(forced.changed, true);
  assert.equal(entry.sets.length, 1);
  assert.equal(entry.sets[0].setId, s1Id);

  assert.throws(() => app.workout.removeSessionSet(entry.entryId, s1Id), /최소 1세트/);
});

test("dev.5 휴식 타이머: endsAt 기준 정확한 백그라운드 복귀 및 만료 알림 1회 보장", () => {
  const { app, advance } = createHarness();
  app.workout.beginWorkout({ routineId: "main", routineName: "기본" });

  let finishCount = 0;
  let lastRemaining = null;
  app.workout.startRestTimer(90, (r) => { lastRemaining = r; }, () => { finishCount += 1; });
  assert.equal(lastRemaining, 90);

  // 40초 백그라운드 경과 후 복귀 -> 정확히 50초 남아야 함
  advance(40_000);
  const resumed = app.workout.resumeRestTimer((r) => { lastRemaining = r; }, () => { finishCount += 1; });
  assert.equal(resumed, true);
  assert.equal(lastRemaining, 50);
  assert.equal(finishCount, 0);

  // 60초 추가 경과(만료) 후 복귀 -> onFinish 1회만 호출
  advance(60_000);
  const expired = app.workout.resumeRestTimer((r) => { lastRemaining = r; }, () => { finishCount += 1; });
  assert.equal(expired, false);
  assert.equal(lastRemaining, 0);
  assert.equal(finishCount, 1);

  // 동일 타이머에 대해 중복 복귀 호출해도 onFinish 재호출 없음
  app.workout.resumeRestTimer((r) => { lastRemaining = r; }, () => { finishCount += 1; });
  assert.equal(finishCount, 1);

  // 리셋 후 새 타이머 시작하면 다시 정상 동작
  app.workout.stopRestTimer();
  app.workout.startRestTimer(30, (r) => { lastRemaining = r; }, () => { finishCount += 1; });
  assert.equal(lastRemaining, 30);
});

test("dev.3 reorderSessionSet: 임의 인덱스 드래그 이동 및 partial-replaced 읽기 전용 거부", () => {
  const { app } = createHarness();
  app.workout.beginWorkout({ routineId: "main", routineName: "기본" });
  const entry = app.workout.getSessionEntries()[0];
  app.workout.addSessionSet(entry.entryId); // 총 3세트

  const [s0, s1, s2] = entry.sets.map((s) => s.setId);
  app.workout.updateSet(0, 0, "weight", 90);
  app.workout.updateSet(0, 0, "reps", 3);
  app.workout.updateSetDetail(0, 0, "rir", 0);
  app.workout.toggleSetDone(0, 0);

  // 0 -> 2 이동
  assert.equal(app.workout.reorderSessionSet(entry.entryId, s0, 2), true);
  assert.deepEqual(entry.sets.map((s) => s.setId), [s1, s2, s0]);
  assert.equal(entry.sets[2].weight, 90);
  assert.equal(entry.sets[2].reps, 3);
  assert.equal(entry.sets[2].rir, 0);
  assert.equal(entry.sets[2].done, true);

  // 2 -> 0 이동
  assert.equal(app.workout.reorderSessionSet(entry.entryId, s0, 0), true);
  assert.deepEqual(entry.sets.map((s) => s.setId), [s0, s1, s2]);

  // partial-replaced 상태에서는 드래그 이동 불가
  entry.status = "partial-replaced";
  assert.equal(app.workout.reorderSessionSet(entry.entryId, s0, 2), false);
});
