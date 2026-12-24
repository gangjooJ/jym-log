import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(process.cwd());
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function loadAnalysisModule() {
  const perfCode = read("js/performance.js")
    .replace(/export\s+function\s+/g, "function ")
    .replace(/export\s*\{[^}]*\};?/g, "");
  const analysisCode = read("js/analysis.js")
    .replace(/import\s*\{[^}]*\}\s*from\s*"[^"]+";/g, "")
    .replace(/export\s*\{[^}]*\};?/g, "");
  const app = {};
  const ctx = vm.createContext({
    window: { JYMLog: app },
    loadRecentWorkoutSessions: async () => [],
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Boolean,
    console
  });
  vm.runInContext(perfCode + "\n" + analysisCode, ctx);
  return app.analysis;
}

function loadProgressionHistoryRuntime() {
  const app = {};
  const ctx = vm.createContext({
    window: { JYMLog: app },
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Boolean,
    JSON,
    Error,
    console
  });
  for (const rel of ["js/exercise-catalog.js", "js/progression-policy.js", "js/progression-history.js"]) {
    vm.runInContext(read(rel), ctx, { filename: rel });
  }
  return app;
}

function loadBackupValidator(uid = "user-1") {
  const app = {
    config: { version: "v0.5.0", locale: "ko-KR", timezone: "Asia/Seoul", appName: "JYM Log" }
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
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Boolean,
    JSON,
    Error,
    console
  });
  vm.runInContext("(()=>{" + code + "})();", ctx);
  return app.backup;
}

test("analysis.js: per-set 워밍업 제외 집계, 디로딩 PR/비교 보호, 레거시 uniform 호환", () => {
  const analysis = loadAnalysisModule();
  const baseTime = Date.UTC(2026, 11, 1);

  const sessions = [
    // v0.4.x 레거시 uniform 세션 (kind 없음, programContext 없음)
    {
      id: "s-legacy",
      routineName: "가슴 · 팔 A",
      completedAtMillis: baseTime,
      completedSets: 2,
      totalVolume: 800,
      exercises: [
        {
          name: "벤치프레스",
          sets: [
            { weight: 80, reps: 5, done: true },
            { weight: 80, reps: 5, done: true }
          ]
        }
      ]
    },
    // v0.5.0 per-set 일반 세션 (워밍업 2 + 탑 1 + 백오프 2)
    {
      id: "s-perset",
      routineName: "파워빌딩 상체 A",
      completedAtMillis: baseTime + 86400000 * 3,
      completedSets: 5,
      totalVolume: 1850,
      programContext: {
        programId: "p1",
        programName: "4일 상하체 파워빌딩",
        weekIndex: 1,
        totalWeeks: 4,
        dayIndex: 0,
        dayLabel: "Day 1 · 상체 A",
        blockType: "powerbuilding",
        isDeload: false
      },
      exercises: [
        {
          name: "벤치프레스",
          sets: [
            { weight: 40, reps: 5, kind: "warmup", done: true },
            { weight: 60, reps: 3, kind: "warmup", done: true },
            { weight: 82.5, reps: 5, kind: "top", done: true },
            { weight: 70, reps: 7, kind: "backoff", done: true },
            { weight: 70, reps: 7, kind: "backoff", done: true }
          ]
        }
      ]
    },
    // v0.5.0 디로딩 세션
    {
      id: "s-deload",
      routineName: "파워빌딩 상체 A",
      completedAtMillis: baseTime + 86400000 * 7,
      completedSets: 4,
      totalVolume: 1200,
      programContext: {
        programId: "p1",
        programName: "4일 상하체 파워빌딩",
        weekIndex: 4,
        totalWeeks: 4,
        dayIndex: 0,
        dayLabel: "Day 1 · 상체 A",
        blockType: "deload",
        isDeload: true,
        deloadSource: "scheduled"
      },
      exercises: [
        {
          name: "벤치프레스",
          sets: [
            { weight: 35, reps: 5, kind: "warmup", done: true },
            { weight: 52.5, reps: 3, kind: "warmup", done: true },
            { weight: 72.5, reps: 5, kind: "top", done: true },
            { weight: 62.5, reps: 7, kind: "backoff", done: true }
          ]
        }
      ]
    }
  ];

  const duringDeload = analysis.calculateExerciseAnalysis(sessions, "벤치프레스");
  assert.equal(duringDeload.deloadSessionCount, 1);
  assert.equal(duringDeload.latest.isDeload, true);
  assert.equal(duringDeload.isPersonalRecord, false);

  // s-perset 워밍업(40*5 + 60*3 = 380) 제외 -> 82.5*5 + 70*7 + 70*7 = 412.5 + 490 + 490 = 1393 (rounded)
  const persetPoint = duringDeload.trend[1];
  assert.equal(persetPoint.warmupSetCount, 2);
  assert.equal(persetPoint.completedSetCount, 3);
  assert.equal(persetPoint.volume, 1393);
  assert.equal(persetPoint.topWeight, 82.5);

  // 디로딩 직후 일반 세션이 오면 디로딩이 아닌 직전 일반 세션(s-perset)과 비교하고 PR 판정
  const afterDeload = analysis.calculateExerciseAnalysis([
    ...sessions,
    {
      id: "s-after",
      routineName: "파워빌딩 상체 A",
      completedAtMillis: baseTime + 86400000 * 10,
      completedSets: 3,
      totalVolume: 1500,
      exercises: [
        {
          name: "벤치프레스",
          sets: [
            { weight: 85, reps: 5, kind: "top", done: true },
            { weight: 72.5, reps: 7, kind: "backoff", done: true }
          ]
        }
      ]
    }
  ], "벤치프레스");
  assert.equal(afterDeload.previous.sessionId, "s-perset");
  assert.equal(afterDeload.changes.topWeight, 2.5);
  assert.equal(afterDeload.isPersonalRecord, true);

  // 워밍업만 완료한 예외 세션 폴백
  const warmupOnly = analysis.calculateExerciseAnalysis([
    {
      id: "s-wu",
      completedAtMillis: baseTime,
      exercises: [{ name: "스쿼트", sets: [{ weight: 60, reps: 5, kind: "warmup", done: true }] }]
    }
  ], "스쿼트");
  assert.equal(warmupOnly.latest.volume, 300);
  assert.equal(warmupOnly.latest.topWeight, 60);
});

test("progression-history.js: 디로딩 세션이 연속 성공 스트릭 및 목표 변경 이력을 오염시키지 않는다", () => {
  const app = loadProgressionHistoryRuntime();
  const bench = app.progressionPolicy.normalizeRoutineExercise(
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
      progressionPolicy: { schemaVersion: 1, strategy: "load", enabled: true, requiredSuccesses: 2 }
    },
    { routineId: "r1", index: 0 }
  );
  const snap = app.progressionPolicy.createSnapshot(bench, { routineId: "r1" });

  const overview = app.progressionHistory.buildOverview({
    exercises: [bench],
    sessions: [
      {
        id: "s1",
        completedAtMillis: 1000,
        exercises: [{
          exerciseId: bench.id,
          routineExerciseId: bench.routineExerciseId,
          name: bench.name,
          progressionSnapshot: snap,
          sets: [
            { weight: 80, reps: 5, done: true },
            { weight: 80, reps: 5, done: true },
            { weight: 80, reps: 5, done: true }
          ]
        }]
      },
      {
        id: "s-deload",
        completedAtMillis: 2000,
        programContext: { programId: "p1", weekIndex: 4, isDeload: true, deloadSource: "scheduled" },
        exercises: [{
          exerciseId: bench.id,
          routineExerciseId: bench.routineExerciseId,
          name: bench.name,
          progressionSnapshot: snap,
          sets: [
            { weight: 70, reps: 5, done: true },
            { weight: 70, reps: 5, done: true }
          ]
        }]
      },
      {
        id: "s3",
        completedAtMillis: 3000,
        exercises: [{
          exerciseId: bench.id,
          routineExerciseId: bench.routineExerciseId,
          name: bench.name,
          progressionSnapshot: snap,
          sets: [
            { weight: 80, reps: 5, done: true },
            { weight: 80, reps: 5, done: true },
            { weight: 80, reps: 5, done: true }
          ]
        }]
      }
    ]
  });

  const hist = overview.exerciseHistories[0];
  assert.equal(hist.recordCount, 2);
  assert.equal(hist.currentStreak, 2);
  assert.equal(hist.changes.length, 0);
});

test("v0.4.x 단일 루틴 및 v0.5.0 프로그램/per-set/디로딩 백업 검증 하위 호환", () => {
  const backup = loadBackupValidator("u1");

  const v040Backup = {
    schemaVersion: 1,
    backupType: "jym-log-user-backup",
    exportedAt: "2026-12-20T00:00:00.000Z",
    exportedAtMillis: 1766188800000,
    app: { name: "JYM Log", version: "v0.4.0" },
    user: { uid: "u1", email: "a@b.c", displayName: "A" },
    cloud: {
      profile: { id: "u1", data: { uid: "u1" } },
      currentWorkout: { id: "currentWorkout", data: { userId: "u1", schemaVersion: 1, state: { started: false, sets: {} } } },
      routinePreferences: { id: "routinePreferences", data: { userId: "u1", schemaVersion: 1, activeRoutineId: "main" } },
      routines: [{ id: "main", data: { id: "main", userId: "u1", schemaVersion: 1, name: "기본", exercises: [{ name: "벤치프레스", weight: 80, sets: 5, min: 5, max: 5 }] } }],
      workoutSessions: [{ id: "session-1", data: { userId: "u1", schemaVersion: 1, routineId: "main", exercises: [] } }]
    },
    local: { workoutState: { started: false, sets: {} }, activeRoutineId: "main" }
  };
  const v040Result = backup.validateBackupData(v040Backup);
  assert.equal(v040Result.summary.routineCount, 1);
  assert.equal(v040Result.summary.workoutSessionCount, 1);

  const v050Backup = {
    schemaVersion: 1,
    backupType: "jym-log-user-backup",
    exportedAt: "2026-12-22T00:00:00.000Z",
    exportedAtMillis: 1766361600000,
    app: { name: "JYM Log", version: "v0.5.0" },
    user: { uid: "u1", email: "a@b.c", displayName: "A" },
    cloud: {
      profile: { id: "u1", data: { uid: "u1" } },
      currentWorkout: {
        id: "currentWorkout",
        data: {
          userId: "u1",
          schemaVersion: 1,
          state: {
            started: false,
            sets: {},
            sessionPlan: {
              schemaVersion: 1,
              programContext: { programId: "p1", weekIndex: 4, isDeload: true, deloadSource: "scheduled" },
              entries: []
            }
          }
        }
      },
      routinePreferences: {
        id: "routinePreferences",
        data: {
          userId: "u1",
          schemaVersion: 1,
          activeRoutineId: "r-pb-1",
          activeProgramId: "p1",
          programs: [{ schemaVersion: 1, id: "p1", name: "파워빌딩", days: [{ dayIndex: 0, routineId: "r-pb-1" }] }]
        }
      },
      routines: [{
        id: "r-pb-1",
        data: {
          id: "r-pb-1",
          userId: "u1",
          schemaVersion: 1,
          name: "파워빌딩 상체 A",
          exercises: [{
            name: "벤치프레스",
            setMode: "per-set",
            setPlans: [{ planSetId: "t1", kind: "top", progressionRole: "driver", targetWeight: 80, minReps: 5, maxReps: 5 }]
          }]
        }
      }],
      workoutSessions: [{
        id: "session-2",
        data: {
          userId: "u1",
          schemaVersion: 1,
          routineId: "r-pb-1",
          programContext: { programId: "p1", weekIndex: 4, isDeload: true },
          exercises: []
        }
      }]
    },
    local: {
      workoutState: { started: false, sets: {} },
      activeRoutineId: "r-pb-1",
      activeProgramId: "p1",
      programs: [{ schemaVersion: 1, id: "p1", name: "파워빌딩" }]
    }
  };
  const v050Result = backup.validateBackupData(v050Backup);
  assert.equal(v050Result.backup.cloud.routinePreferences.data.activeProgramId, "p1");
  assert.equal(v050Result.backup.cloud.routines[0].data.exercises[0].setMode, "per-set");
  assert.equal(v050Result.backup.cloud.workoutSessions[0].data.programContext.isDeload, true);
});

test("v0.5.0 버전, SW 캐시, firestore.rules 최상위 schemaVersion == 1 및 history programContext 보존 정합성", () => {
  const ctx = { window: {}, self: { addEventListener() {} } };
  vm.runInNewContext(read("js/config.js"), ctx);
  assert.equal(ctx.window.JYMLog.config.version, "v0.5.2");
  const cacheName = vm.runInNewContext(read("sw.js") + ";CACHE_NAME", ctx);
  assert.equal(cacheName, "jym-log-v0.5.2");

  const rules = read("firestore.rules");
  const schemaChecks = rules.match(/request\.resource\.data\.schemaVersion\s*==\s*\d+/g) || [];
  assert.ok(schemaChecks.length >= 10);
  for (const check of schemaChecks) {
    assert.match(check, /==\s*1$/);
  }

  const historySource = read("js/history.js");
  assert.match(historySource, /programContext:/);
});
