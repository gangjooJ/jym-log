import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");

function createMemoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    clear: () => map.clear(),
  };
}

function createHarness({ localSeed = {}, uid = "user-a", failFirstWrites = 0 } = {}) {
  const localStorage = createMemoryStorage(localSeed);
  const events = [];
  const listeners = new Map();
  const docListeners = new Map();
  const writes = [];
  const documents = new Map();
  let remainingFailures = failFirstWrites;
  const timers = { nextId: 1, active: new Map() };

  const app = {
    config: {
      storageKey: "jym-log-test",
    },
  };

  const auth = { currentUser: uid ? { uid } : null };

  const addListener = (bucket) => (name, handler) => {
    const list = bucket.get(name) || [];
    list.push(handler);
    bucket.set(name, list);
  };

  const dispatch = (bucket, name, event = {}) => {
    const list = bucket.get(name) || [];
    for (const handler of list) handler(event);
  };

  const windowObj = {
    JYMLog: app,
    localStorage,
    crypto: { randomUUID: () => "uuid-1" },
    setInterval: (fn) => {
      const id = timers.nextId++;
      timers.active.set(id, fn);
      return id;
    },
    clearInterval: (id) => {
      timers.active.delete(id);
    },
    addEventListener: addListener(listeners),
    dispatchEvent: (event) => {
      events.push(event);
      dispatch(listeners, event.type, event);
    },
  };

  const documentObj = {
    hidden: false,
    addEventListener: addListener(docListeners),
  };

  const context = vm.createContext({
    window: windowObj,
    document: documentObj,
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
    Timestamp: { fromMillis: (n) => ({ __millis: n }) },
    serverTimestamp: () => ({ __server: true }),
    doc: (_, ...parts) => parts.join("/"),
    setDoc: (key, data) =>
      new Promise((resolve, reject) => {
        const entry = {
          key,
          data,
          finish() {
            documents.set(key, data);
            resolve();
          },
          fail(err) {
            reject(err);
          },
        };
        writes.push(entry);
        if (remainingFailures > 0) {
          remainingFailures -= 1;
          queueMicrotask(() => entry.fail(new Error("network unavailable")));
        } else if (entry.autoFinish !== false) {
          queueMicrotask(() => entry.finish());
        }
      }),
  });

  for (const name of ["storage", "exercise-catalog", "progression-policy", "workout"]) {
    vm.runInContext(read("js/" + name + ".js"), context);
  }

  const sessionsCode = read("js/sessions.js")
    .replace(/import\s*\{[^}]*\}\s*from\s*"[^"]+";/g, "")
    .replace(/export\s*\{[^}]*\};?/g, "");
  vm.runInContext("(()=>{" + sessionsCode + "})();", context);

  if (uid) {
    app.workout.activateUser(uid);
  }

  const emitOnline = () => dispatch(listeners, "online", {});
  const emitVisible = () => {
    documentObj.hidden = false;
    dispatch(docListeners, "visibilitychange", {});
  };

  return {
    app,
    auth,
    localStorage,
    events,
    writes,
    documents,
    timers,
    emitOnline,
    emitVisible,
    dumpStorage: () => Object.fromEntries(localStorage.map.entries()),
  };
}

function makeSimpleExercises(routineId = "routine-upper-b") {
  return [
    {
      id: "bench-press",
      routineId,
      name: "벤치프레스",
      icon: "B",
      weight: 80,
      sets: 2,
      min: 5,
      max: 5,
      rest: 120,
      increment: 2.5,
      type: "고정 반복형",
    },
  ];
}

test("readSet은 saveState를 호출하거나 state.sets를 변경하지 않고 기본값을 반환", () => {
  const h = createHarness();
  const savedEvents = [];
  h.windowObj;
  h.events.length = 0;

  const initialUpdatedAt = h.app.workout.state.updatedAt;
  const set = h.app.workout.readSet(0, 0);

  assert.equal(set.weight, 80);
  assert.equal(set.reps, 5);
  assert.equal(set.done, false);
  assert.equal(Object.keys(h.app.workout.state.sets).length, 0);
  assert.equal(h.app.workout.state.updatedAt, initialUpdatedAt);
  assert.equal(h.events.filter((e) => e.type === "jym-log:state-saved").length, 0);

  h.app.workout.updateSet(0, 0, "weight", 82.5);
  assert.equal(h.app.workout.state.sets["0-0"].weight, 82.5);
  assert.ok(h.events.filter((e) => e.type === "jym-log:state-saved").length >= 1);
  assert.deepEqual(savedEvents, []);
});

test("운동 취소 시 타이머·스냅샷·세트를 초기화하고 활성 routineId를 유지", () => {
  const h = createHarness();
  h.app.workout.replaceExercises(makeSimpleExercises("routine-upper-b"), false);
  h.app.routines = { activeRoutine: { id: "routine-upper-b" } };

  h.app.workout.beginWorkout({
    routineId: "routine-upper-b",
    routineName: "상체 B",
  });
  h.app.workout.toggleSetDone(0, 0);
  h.app.workout.startRestTimer(120);
  assert.equal(h.app.workout.hasActiveRestTimer(), true);
  assert.ok(h.localStorage.getItem("jym-log-test:rest-timer:user-a"));

  h.app.workout.resetWorkout({ routineId: "routine-upper-b" });
  h.app.workout.saveState();

  assert.equal(h.app.workout.state.started, false);
  assert.equal(h.app.workout.state.completed, false);
  assert.equal(h.app.workout.state.routineId, "routine-upper-b");
  assert.equal(Object.keys(h.app.workout.state.sets).length, 0);
  assert.equal(h.app.workout.hasActiveRestTimer(), false);
  assert.equal(h.timers.active.size, 0);
  assert.equal(h.localStorage.getItem("jym-log-test:rest-timer:user-a"), null);
});

test("0세트 완료 차단, 고아 키 제외 집계, 일부 세트 완료 정상 저장", async () => {
  const h = createHarness();
  h.app.workout.replaceExercises(makeSimpleExercises("routine-upper-b"), false);
  h.app.workout.beginWorkout({ routineId: "routine-upper-b", routineName: "상체 B" });

  // 범위 밖 고아 세트만 완료된 상태
  h.app.workout.state.sets["9-0"] = { weight: 100, reps: 10, kind: "work", rir: null, done: true };
  assert.equal(h.app.workout.getCompletedSetCount(), 0);
  assert.equal(h.app.workout.getTotalVolume(), 0);
  assert.equal(h.app.workout.validateWorkoutCompletion().valid, false);
  assert.throws(() => h.app.workout.finishWorkout(), /완료한 세트가 없습니다/);

  // 실제 범위의 1세트만 완료
  h.app.workout.updateSet(0, 0, "weight", 80);
  h.app.workout.updateSet(0, 0, "reps", 5);
  h.app.workout.toggleSetDone(0, 0);

  assert.equal(h.app.workout.getCompletedSetCount(), 1);
  assert.equal(h.app.workout.getTotalVolume(), 400);
  assert.equal(h.app.workout.validateWorkoutCompletion().valid, true);

  h.app.workout.finishWorkout("time");
  const sessionId = await h.app.sessions.saveCompletedWorkoutSession(h.app.workout.state);
  const stored = h.documents.get(`users/user-a/workoutSessions/${sessionId}`);

  assert.equal(stored.completedSets, 1);
  assert.equal(stored.totalVolume, 400);
  assert.equal(stored.stopReason, "time");
  assert.equal(stored.exercises.length, 1);
  assert.equal(stored.exercises[0].sets.length, 2);
  assert.equal(stored.exercises[0].sets[0].done, true);
  assert.equal(stored.exercises[0].sets[1].done, false);
  assert.equal(h.app.sessions.getPendingWorkoutSessions().length, 0);
});

test("동일 완료 세션 동시 저장 요청은 1회 Firestore 쓰기만 실행", async () => {
  const h = createHarness();
  h.app.workout.replaceExercises(makeSimpleExercises("main"), false);
  h.app.workout.beginWorkout({ routineId: "main", routineName: "기본" });
  h.app.workout.toggleSetDone(0, 0);
  h.app.workout.finishWorkout();

  const p1 = h.app.sessions.saveCompletedWorkoutSession(h.app.workout.state);
  const p2 = h.app.sessions.saveCompletedWorkoutSession(h.app.workout.state);

  assert.equal(p1, p2);
  assert.equal(h.writes.length, 1);
  const [id1, id2] = await Promise.all([p1, p2]);
  assert.equal(id1, id2);
});

test("완료 세션 저장 실패 후 앱 재시작·온라인 복구 시 기록 유실 없이 재저장", async () => {
  const first = createHarness({ failFirstWrites: 1 });
  first.app.workout.replaceExercises(makeSimpleExercises("routine-b"), false);
  first.app.workout.beginWorkout({ routineId: "routine-b", routineName: "루틴 B" });
  first.app.workout.updateSet(0, 0, "weight", 85);
  first.app.workout.updateSet(0, 0, "reps", 5);
  first.app.workout.toggleSetDone(0, 0);
  first.app.workout.finishWorkout();

  await assert.rejects(
    first.app.sessions.saveCompletedWorkoutSession(first.app.workout.state),
    /network unavailable/
  );

  // 실패 후 로컬 대기 큐에 보존됨
  const pendingBeforeRestart = first.app.sessions.getPendingWorkoutSessions();
  assert.equal(pendingBeforeRestart.length, 1);
  assert.equal(pendingBeforeRestart[0].payload.totalVolume, 425);
  assert.equal(first.documents.size, 0);
  assert.ok(first.events.some((e) => e.type === "jym-log:workout-session-save-failed"));

  // 앱을 닫았다가 새 컨텍스트로 다시 연 상황 시뮬레이션 (LocalStorage만 유지)
  const restarted = createHarness({ localSeed: first.dumpStorage(), uid: "user-a", failFirstWrites: 0 });
  assert.equal(restarted.app.sessions.getPendingWorkoutSessions().length, 1);

  // 다른 계정에서는 대기 세션이 노출되지 않아야 함
  const otherUser = createHarness({ localSeed: first.dumpStorage(), uid: "user-b", failFirstWrites: 0 });
  assert.equal(otherUser.app.sessions.getPendingWorkoutSessions().length, 0);

  // 온라인 복구 재시도
  const retryResult = await restarted.app.sessions.retryPendingWorkoutSessions();
  assert.equal(retryResult.attempted, 1);
  assert.equal(retryResult.savedIds.length, 1);
  assert.equal(retryResult.failedIds.length, 0);
  assert.equal(restarted.app.sessions.getPendingWorkoutSessions().length, 0);

  const savedId = retryResult.savedIds[0];
  const savedDoc = restarted.documents.get(`users/user-a/workoutSessions/${savedId}`);
  assert.equal(savedDoc.totalVolume, 425);
  assert.equal(savedDoc.completedSets, 1);
  assert.equal(savedDoc.routineId, "routine-b");
  assert.ok(restarted.events.some((e) => e.type === "jym-log:workout-session-saved"));
});
