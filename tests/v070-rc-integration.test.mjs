import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { calculateBarbellPlates } from "../js/plate-calculator.js";
import { generateWarmupSets } from "../js/warmup-generator.js";
import { computePeriodSummary } from "../js/analytics-engine.js";

const ROOT = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function loadBackupValidator(uid = "user-v070") {
  const app = {
    config: { version: "v0.7.0", locale: "ko-KR", timezone: "Asia/Seoul", appName: "JYM Log" }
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
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Boolean,
    JSON,
    Error,
    RegExp,
    Intl
  });
  vm.runInContext(code, ctx, { filename: "js/backup.js" });
  return app.backup;
}

test("v0.7.0 릴리스 메타데이터·SW 캐시·pwa_smoke·CHANGELOG·로드맵·schemaVersion 정합성", () => {
  const config = read("js/config.js");
  const sw = read("sw.js");
  const pwaSmoke = read("tools/pwa_smoke.py");
  const changelog = read("CHANGELOG.md");
  const roadmap = read("docs/product-roadmap.md");
  const rules = read("firestore.rules");

  assert.match(config, /version:\s*"v0\.7\.1"/);
  assert.match(sw, /const CACHE_NAME = "jym-log-v0\.7\.1";/);
  assert.match(pwaSmoke, /await caches\.open\('jym-log-v0\.7\.0'\);/);
  assert.match(pwaSmoke, /"jym-log-v0\.7\.0" not in keys and "jym-log-v0\.7\.1" in keys/);
  assert.match(pwaSmoke, /config\.js\?v=v071/);
  assert.match(pwaSmoke, /workout\.js\?v=v071/);
  assert.match(changelog, /^## \[v0\.7\.0\] - 2026-12-28/m);
  assert.match(roadmap, /\*\*v0\.6\.0\*\*.*출시 완료/);
  assert.match(roadmap, /\*\*v0\.7\.0\*\*.*출시 완료/);
  assert.match(roadmap, /\*\*v0\.7\.1\*\*.*출시 후보\(RC\) 완료/);
  assert.match(roadmap, /## v0\.7\.0 · 헬스장 실전 편의 기능/);

  const schemaChecks = rules.match(/request\.resource\.data\.schemaVersion\s*==\s*\d+/g) || [];
  assert.ok(schemaChecks.length >= 10);
  for (const check of schemaChecks) {
    assert.match(check, /==\s*1$/);
  }
});

test("정적 자산 등록·쿼리 버전(?v=v070)·ESM 중복 인스턴스 방지 감사", () => {
  const html = read("index.html");
  const sw = read("sw.js");

  const requiredV070Assets = [
    "./css/plate-warmup.css?v=v070",
    "./css/memo-gym-env.css?v=v070",
    "./js/config.js?v=v071",
    "./js/workout.js?v=v071",
    "./js/workout-ui.js?v=v071",
    "./js/routine-ui.js?v=v071",
    "./js/app.js?v=v070",
    "./js/plate-calculator.js?v=v070",
    "./js/warmup-generator.js?v=v070",
    "./js/gym-environment.js?v=v070"
  ];
  for (const asset of requiredV070Assets) {
    assert.ok(html.includes(asset), `index.html missing ${asset}`);
    assert.ok(sw.includes(`"${asset}"`), `sw.js APP_SHELL missing ${asset}`);
  }

  // modal-system.css remains last stylesheet
  const stylesheets = [...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(stylesheets.at(-1), "./css/modal-system.css?v=v053");

  // Every local stylesheet and script in index.html must appear verbatim in sw.js APP_SHELL
  const localScripts = [...html.matchAll(/<script[^>]*\ssrc="(\.\/[^"]+)"/g)].map((m) => m[1]);
  for (const ref of [...stylesheets, ...localScripts]) {
    assert.ok(sw.includes(`"${ref}"`), `sw.js APP_SHELL missing index.html asset: ${ref}`);
  }

  // Audit all relative ESM imports in js/*.js for conflicting query versions
  const specifiersByBase = new Map();
  const jsFiles = fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js"));
  for (const file of jsFiles) {
    const src = read(`js/${file}`);
    const matches = src.matchAll(/(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["'](\.\/[^"']+)["']/g);
    for (const m of matches) {
      const spec = m[1];
      const base = spec.split("?")[0];
      if (!specifiersByBase.has(base)) specifiersByBase.set(base, new Set());
      specifiersByBase.get(base).add(spec);
    }
  }
  for (const [base, specs] of specifiersByBase.entries()) {
    assert.equal(
      specs.size,
      1,
      `Duplicate ESM specifier query versions detected for ${base}: ${[...specs].join(", ")}`
    );
  }
});

test("JSON 백업/복원 검증: memo 왕복 보존 및 레거시(memo 없음) 백업 하위 호환", () => {
  const backup = loadBackupValidator("u-v070");

  const withMemo = {
    schemaVersion: 1,
    backupType: "jym-log-user-backup",
    exportedAt: "2026-12-28T06:00:00.000Z",
    exportedAtMillis: 1766900000000,
    app: { name: "JYM Log", version: "v0.7.0" },
    user: { uid: "u-v070", email: "t@jym.test", displayName: "T" },
    cloud: {
      profile: { id: "u-v070", data: { uid: "u-v070" } },
      currentWorkout: { id: "currentWorkout", data: { userId: "u-v070", schemaVersion: 1, state: { started: false, sets: {} } } },
      routinePreferences: { id: "routinePreferences", data: { userId: "u-v070", schemaVersion: 1, activeRoutineId: "main" } },
      routines: [{
        id: "main",
        data: {
          id: "main",
          userId: "u-v070",
          schemaVersion: 1,
          name: "가슴 · 팔 A",
          exercises: [{
            id: "bench-press",
            routineExerciseId: "main:bench-press",
            name: "벤치프레스",
            weight: 80,
            sets: 5,
            min: 5,
            max: 5,
            rest: 180,
            increment: 2.5,
            memo: "시트 4번, 견갑 하강 유지"
          }]
        }
      }],
      workoutSessions: [{
        id: "s-memo-1",
        data: {
          userId: "u-v070",
          schemaVersion: 1,
          completedAtMillis: 1766900000000,
          routineId: "main",
          routineName: "가슴 · 팔 A",
          exercises: [{
            exerciseId: "bench-press",
            routineExerciseId: "main:bench-press",
            name: "벤치프레스",
            memo: "시트 4번, 견갑 하강 유지",
            sets: [{ weight: 80, reps: 5, kind: "work", done: true }]
          }]
        }
      }]
    },
    local: { workoutState: { started: false, sets: {} }, activeRoutineId: "main" }
  };

  const parsedMemo = JSON.parse(JSON.stringify(withMemo));
  const memoResult = backup.validateBackupData(parsedMemo);
  assert.equal(memoResult.backup.cloud.routines[0].data.exercises[0].memo, "시트 4번, 견갑 하강 유지");
  assert.equal(memoResult.backup.cloud.workoutSessions[0].data.exercises[0].memo, "시트 4번, 견갑 하강 유지");

  const legacyWithoutMemo = JSON.parse(JSON.stringify(withMemo));
  delete legacyWithoutMemo.cloud.routines[0].data.exercises[0].memo;
  delete legacyWithoutMemo.cloud.workoutSessions[0].data.exercises[0].memo;
  const legacyResult = backup.validateBackupData(legacyWithoutMemo);
  assert.equal(legacyResult.summary.routineCount, 1);
  assert.equal(legacyResult.summary.workoutSessionCount, 1);
  assert.equal(Object.hasOwn(legacyResult.backup.cloud.routines[0].data.exercises[0], "memo"), false);
});

test("묶음 1·2 결합 정합성: 원판·워밍업·집계 제외·Wake Lock 이탈/복귀 연결", () => {
  const plate = calculateBarbellPlates({ targetWeight: 82.5, barWeight: 20 });
  assert.equal(plate.exact, true);
  assert.equal(plate.perSideWeight, 31.25);

  const warmups = generateWarmupSets({ workingWeight: 82.5, presetId: "standard", barWeight: 20, step: 2.5 });
  assert.ok(warmups.sets.length >= 3);
  assert.ok(warmups.sets.every((s) => s.kind === "warmup" && s.weight < 82.5));

  const ref = new Date(2026, 11, 28, 12, 0, 0, 0);
  const summary = computePeriodSummary([
    {
      id: "rc-1",
      completedAtMillis: ref.getTime(),
      exercises: [{
        name: "벤치프레스",
        sets: [
          ...warmups.sets.map((s) => ({ ...s, done: true })),
          { weight: 82.5, reps: 5, kind: "work", done: true }
        ]
      }]
    }
  ], { period: "week", referenceDate: ref });
  assert.equal(summary.current.workingSets, 1);
  assert.equal(summary.current.warmupSets, warmups.sets.length);
  assert.equal(summary.current.workingVolume, 413);

  const appJs = read("js/app.js");
  const workoutUiJs = read("js/workout-ui.js");
  assert.match(appJs, /setWorkoutScreenActive\?\.\(\s*normalizedName === "workout" && isWorkoutInProgress\(\)/);
  assert.match(appJs, /currentScreen === "workout" &&\s*isWorkoutInProgress\(\)[\s\S]*?setWorkoutScreenActive\?\.\(true\)/);
  assert.match(workoutUiJs, /workout\.finishWorkout[\s\S]*?setWorkoutScreenActive\?\.\(false\)/);
  assert.match(workoutUiJs, /workout\.resetWorkout[\s\S]*?setWorkoutScreenActive\?\.\(false\)/);
  assert.match(workoutUiJs, /notifyRestFinished/);
});
