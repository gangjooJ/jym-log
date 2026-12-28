import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import {
  BAR_PRESETS,
  DEFAULT_PLATES,
  calculateBarbellPlates,
  formatPlateBadges
} from "../js/plate-calculator.js";

import {
  WARMUP_PRESETS,
  WARMUP_CUSTOM_STORAGE_KEY,
  resolveReferenceWorkingWeight,
  inferDefaultBarWeight,
  generateWarmupSets,
  normalizeWarmupExerciseKey,
  normalizeCustomWarmupSteps,
  getCustomWarmupSteps,
  saveCustomWarmupSteps,
  clearCustomWarmupSteps
} from "../js/warmup-generator.js";

import {
  computePeriodSummary,
  computeWeeklyReport,
  computeExerciseTrend,
  detectSessionPersonalRecords
} from "../js/analytics-engine.js";

const ROOT = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function loadWorkoutHarness() {
  const savedState = { value: {} };
  const windowObj = {
    JYMLog: {
      config: { storageKey: "test-jym" },
      storage: {
        activeUserId: "u1",
        activateUser(uid, defaults) {
          this.activeUserId = uid;
          savedState.value = JSON.parse(JSON.stringify(defaults));
          return JSON.parse(JSON.stringify(defaults));
        },
        save(state) {
          savedState.value = JSON.parse(JSON.stringify(state));
        },
        load() {
          return savedState.value;
        }
      }
    },
    crypto: {
      randomUUID: (() => {
        let i = 0;
        return () => `id-${++i}`;
      })()
    },
    setInterval: () => 1,
    clearInterval: () => {},
    addEventListener: () => {}
  };
  windowObj.window = windowObj;

  const ctx = vm.createContext({
    window: windowObj,
    console,
    Date,
    Math,
    Object,
    Array,
    Map,
    Set,
    String,
    Number,
    Boolean,
    JSON,
    RegExp,
    Error,
    setInterval: windowObj.setInterval,
    clearInterval: windowObj.clearInterval
  });

  vm.runInContext(read("js/progression-policy.js"), ctx, { filename: "js/progression-policy.js" });
  vm.runInContext(read("js/workout.js"), ctx, { filename: "js/workout.js" });
  windowObj.JYMLog.workout.activateUser("u1");
  return windowObj.JYMLog.workout;
}

test("바벨 원판 계산기: 정확 일치·빈 봉·봉 무게별 조합", () => {
  assert.equal(BAR_PRESETS.length, 4);
  assert.deepEqual(BAR_PRESETS.map((p) => p.weight), [20, 15, 10, 0]);

  const r80 = calculateBarbellPlates({ targetWeight: 80, barWeight: 20 });
  assert.equal(r80.status, "exact");
  assert.equal(r80.exact, true);
  assert.equal(r80.perSideWeight, 30);
  assert.equal(r80.achievedWeight, 80);
  assert.deepEqual(r80.perSidePlates, [
    { weight: 25, count: 1 },
    { weight: 5, count: 1 }
  ]);
  assert.equal(r80.badgeText, "25kg × 1 · 5kg × 1");

  const r85 = calculateBarbellPlates({ targetWeight: 85, barWeight: 20 });
  assert.equal(r85.status, "exact");
  assert.deepEqual(r85.perSidePlates, [
    { weight: 25, count: 1 },
    { weight: 5, count: 1 },
    { weight: 2.5, count: 1 }
  ]);

  const r625 = calculateBarbellPlates({ targetWeight: 62.5, barWeight: 20 });
  assert.equal(r625.status, "exact");
  assert.deepEqual(r625.perSidePlates, [
    { weight: 20, count: 1 },
    { weight: 1.25, count: 1 }
  ]);

  const rEmpty = calculateBarbellPlates({ targetWeight: 20, barWeight: 20 });
  assert.equal(rEmpty.status, "exact");
  assert.deepEqual(rEmpty.perSidePlates, []);
  assert.equal(formatPlateBadges(rEmpty.perSidePlates), "빈 봉 (원판 없음)");

  const rWomens = calculateBarbellPlates({ targetWeight: 55, barWeight: 15 });
  assert.equal(rWomens.exact, true);
  assert.deepEqual(rWomens.perSidePlates, [{ weight: 20, count: 1 }]);

  const rEz = calculateBarbellPlates({ targetWeight: 30, barWeight: 10 });
  assert.equal(rEz.exact, true);
  assert.deepEqual(rEz.perSidePlates, [{ weight: 10, count: 1 }]);

  const rMachine = calculateBarbellPlates({ targetWeight: 90, barWeight: 0 });
  assert.equal(rMachine.exact, true);
  assert.equal(rMachine.perSideWeight, 45);
  assert.deepEqual(rMachine.perSidePlates, [
    { weight: 25, count: 1 },
    { weight: 20, count: 1 }
  ]);
});

test("바벨 원판 계산기: 잔여 오차·봉 미만·원판 비활성화 처리", () => {
  const r81 = calculateBarbellPlates({ targetWeight: 81, barWeight: 20 });
  assert.equal(r81.status, "approximate");
  assert.equal(r81.exact, false);
  assert.equal(r81.achievedWeight, 80);
  assert.equal(r81.signedDiff, -1);
  assert.equal(r81.absDiff, 1);
  assert.equal(r81.nearestAlternative.achievedWeight, 82.5);
  assert.match(r81.message, /80kg/);

  const r83 = calculateBarbellPlates({ targetWeight: 83, barWeight: 20 });
  assert.equal(r83.exact, false);
  assert.equal(r83.achievedWeight, 82.5);
  assert.equal(r83.signedDiff, -0.5);

  // 동거리(±1.25kg)에서는 안전을 위해 더 가벼운 조합 우선
  const rTie = calculateBarbellPlates({ targetWeight: 81.25, barWeight: 20 });
  assert.equal(rTie.exact, false);
  assert.equal(rTie.achievedWeight, 80);
  assert.equal(rTie.signedDiff, -1.25);

  const rBelow = calculateBarbellPlates({ targetWeight: 15, barWeight: 20 });
  assert.equal(rBelow.status, "below-bar");
  assert.equal(rBelow.exact, false);
  assert.equal(rBelow.achievedWeight, 20);
  assert.equal(rBelow.signedDiff, 5);
  assert.match(rBelow.message, /20kg/);

  // 25kg, 2.5kg, 1.25kg 비활성화
  const restricted = calculateBarbellPlates({
    targetWeight: 85,
    barWeight: 20,
    availablePlates: [20, 15, 10, 5]
  });
  assert.equal(restricted.exact, false);
  assert.equal(restricted.achievedWeight, 80);
  assert.deepEqual(restricted.perSidePlates, [
    { weight: 20, count: 1 },
    { weight: 10, count: 1 }
  ]);
  assert.equal(restricted.badgeText, "20kg × 1 · 10kg × 1");

  const rNoPlates = calculateBarbellPlates({
    targetWeight: 60,
    barWeight: 20,
    availablePlates: []
  });
  assert.equal(rNoPlates.status, "no-plates");
  assert.equal(rNoPlates.achievedWeight, 20);
  assert.equal(DEFAULT_PLATES.length, 7);
});

test("워밍업 생성기: 프리셋·반올림·중복 제거·비바벨 장비 처리", () => {
  assert.deepEqual(Object.keys(WARMUP_PRESETS), ["standard", "quick", "heavy"]);

  const std100 = generateWarmupSets({
    workingWeight: 100,
    presetId: "standard",
    barWeight: 20,
    step: 2.5
  });
  assert.deepEqual(
    std100.sets.map((s) => ({ weight: s.weight, reps: s.reps, kind: s.kind })),
    [
      { weight: 20, reps: 10, kind: "warmup" },
      { weight: 50, reps: 8, kind: "warmup" },
      { weight: 70, reps: 5, kind: "warmup" },
      { weight: 85, reps: 3, kind: "warmup" }
    ]
  );

  const quick100 = generateWarmupSets({
    workingWeight: 100,
    presetId: "quick",
    barWeight: 20,
    step: 2.5
  });
  assert.deepEqual(
    quick100.sets.map((s) => ({ weight: s.weight, reps: s.reps, kind: s.kind })),
    [
      { weight: 55, reps: 8, kind: "warmup" },
      { weight: 80, reps: 4, kind: "warmup" }
    ]
  );

  const heavy100 = generateWarmupSets({
    workingWeight: 100,
    presetId: "heavy",
    barWeight: 20,
    step: 2.5
  });
  assert.deepEqual(
    heavy100.sets.map((s) => ({ weight: s.weight, reps: s.reps, kind: s.kind })),
    [
      { weight: 20, reps: 10, kind: "warmup" },
      { weight: 50, reps: 6, kind: "warmup" },
      { weight: 70, reps: 4, kind: "warmup" },
      { weight: 82.5, reps: 2, kind: "warmup" },
      { weight: 90, reps: 1, kind: "warmup" }
    ]
  );

  // 가벼운 중량(30kg)에서는 20kg 중복과 >=30kg 세트가 자동 축약됨
  const light30 = generateWarmupSets({
    workingWeight: 30,
    presetId: "standard",
    barWeight: 20,
    step: 2.5
  });
  assert.equal(light30.sets.every((s) => s.kind === "warmup" && s.weight < 30), true);
  const weights = light30.sets.map((s) => s.weight);
  assert.deepEqual(weights, [...new Set(weights)].sort((a, b) => a - b));
  assert.deepEqual(weights, [20, 25]);

  const atBar = generateWarmupSets({
    workingWeight: 20,
    presetId: "standard",
    barWeight: 20,
    step: 2.5
  });
  assert.equal(atBar.sets.length, 0);
  assert.ok(atBar.emptyReason);

  // 덤벨/머신: 빈 봉 없음, list 스냅 적용
  assert.equal(inferDefaultBarWeight({ equipment: "barbell", name: "벤치프레스" }, 20), 20);
  assert.equal(inferDefaultBarWeight({ equipment: "dumbbell", name: "덤벨 프레스" }, 20), 0);
  assert.equal(inferDefaultBarWeight({ equipment: "machine", name: "레그 프레스" }, 20), 0);

  const db = generateWarmupSets({
    workingWeight: 24,
    presetId: "standard",
    exercise: {
      equipment: "dumbbell",
      incrementKind: "list",
      availableWeights: [8, 12, 16, 20, 24]
    }
  });
  assert.deepEqual(
    db.sets.map((s) => s.weight),
    [12, 16, 20]
  );
  assert.ok(db.sets.every((s) => s.kind === "warmup"));

  assert.equal(
    resolveReferenceWorkingWeight(
      { weight: 80 },
      [
        { kind: "warmup", weight: 40 },
        { kind: "work", weight: 85 },
        { kind: "top", weight: 95 }
      ]
    ),
    95
  );
});

test("워밍업 세트와 analytics-engine.js 연동: 작업 세트·볼륨·PR 비교 제외", () => {
  const ref = new Date(2026, 11, 28, 15, 0, 0, 0);
  const generated = generateWarmupSets({
    workingWeight: 100,
    presetId: "standard",
    barWeight: 20,
    step: 2.5
  });
  const completedWarmups = generated.sets.map((s) => ({
    ...s,
    done: true
  }));

  const prevSession = {
    id: "prev-1",
    completedAtMillis: new Date(2026, 11, 22, 12, 0, 0, 0).getTime(),
    durationSeconds: 3000,
    exercises: [
      {
        name: "벤치프레스",
        bodyPart: "chest",
        sets: [
          { weight: 90, reps: 5, kind: "work", done: true },
          { weight: 90, reps: 5, kind: "work", done: true }
        ]
      }
    ]
  };

  // 워밍업에 고의적으로 더 무거운 중량이 섞여 있더라도 kind: "warmup"이면 PR/볼륨에서 제외되어야 함
  const currentSession = {
    id: "curr-1",
    completedAtMillis: new Date(2026, 11, 28, 12, 0, 0, 0).getTime(),
    durationSeconds: 3600,
    exercises: [
      {
        name: "벤치프레스",
        bodyPart: "chest",
        sets: [
          ...completedWarmups,
          { weight: 100, reps: 5, kind: "work", done: true },
          { weight: 100, reps: 5, kind: "work", done: true },
          { weight: 100, reps: 5, kind: "work", done: true }
        ]
      }
    ]
  };

  const sessions = [prevSession, currentSession];
  const expectedWarmupVolume = completedWarmups.reduce((acc, s) => acc + s.weight * s.reps, 0);

  const summary = computePeriodSummary(sessions, { period: "week", referenceDate: ref });
  assert.equal(summary.current.workingSets, 3);
  assert.equal(summary.current.warmupSets, completedWarmups.length);
  assert.equal(summary.current.workingVolume, 1500);
  assert.equal(summary.current.totalVolumeWithWarmup, 1500 + expectedWarmupVolume);

  const weekly = computeWeeklyReport(sessions, { referenceDate: ref });
  assert.equal(weekly.current.workingSets, 3);
  assert.equal(weekly.current.workingVolume, 1500);

  const trend = computeExerciseTrend(sessions, "벤치프레스", { range: "all", referenceDate: ref });
  assert.equal(trend.pointCount, 2);
  assert.equal(trend.latest.topWeight, 100);
  assert.equal(trend.latest.workingVolume, 1500);

  const prs = detectSessionPersonalRecords(currentSession, [prevSession]);
  assert.equal(prs.length, 1);
  assert.equal(prs[0].topWeight, 100);
});

test("workout.js insertWarmupSets: 상단 삽입·교체·추가·per-set 호환", () => {
  const workout = loadWorkoutHarness();
  workout.beginWorkout();
  const entry = workout.getActiveEntry();
  const initialCount = entry.sets.length;

  const generated = generateWarmupSets({
    workingWeight: entry.exercise.weight,
    presetId: "standard",
    barWeight: 20,
    step: 2.5
  });

  const first = workout.insertWarmupSets(entry.entryId, generated.sets, { mode: "prepend" });
  assert.equal(first.insertedCount, generated.sets.length);
  assert.equal(first.replacedCount, 0);
  assert.equal(first.totalSets, initialCount + generated.sets.length);
  const afterFirst = workout.getActiveEntry();
  assert.equal(afterFirst.exercise.sets, afterFirst.sets.length);
  assert.equal(workout.getSessionPlan().modified, true);
  assert.ok(afterFirst.sets.slice(0, generated.sets.length).every((s) => s.kind === "warmup" && !s.done));
  assert.ok(afterFirst.sets.slice(generated.sets.length).every((s) => s.kind === "work"));

  const quick = generateWarmupSets({
    workingWeight: entry.exercise.weight,
    presetId: "quick",
    barWeight: 20,
    step: 2.5
  });

  const replaced = workout.insertWarmupSets(entry.entryId, quick.sets, { mode: "replace" });
  assert.equal(replaced.insertedCount, quick.sets.length);
  assert.equal(replaced.replacedCount, generated.sets.length);
  assert.equal(replaced.totalSets, initialCount + quick.sets.length);
  const afterReplace = workout.getActiveEntry();
  assert.ok(afterReplace.sets.slice(0, quick.sets.length).every((s) => s.kind === "warmup"));
  assert.equal(afterReplace.sets.slice(quick.sets.length).length, initialCount);

  // per-set 모드에서도 planSetId 충돌 없이 excluded 역할로 추가
  afterReplace.exercise.setMode = "per-set";
  const appended = workout.insertWarmupSets(entry.entryId, [quick.sets[0]], { mode: "prepend" });
  assert.equal(appended.insertedCount, 1);
  const firstSet = workout.getActiveEntry().sets[0];
  assert.equal(firstSet.kind, "warmup");
  assert.equal(firstSet.planSetId, null);
  assert.equal(firstSet.progressionRole, "excluded");
});

test("커스텀 워밍업 종목별 저장·정규화·조회·삭제", () => {
  const storeData = new Map();
  const mockStorage = {
    getItem: (k) => (storeData.has(k) ? storeData.get(k) : null),
    setItem: (k, v) => { storeData.set(k, String(v)); },
    removeItem: (k) => { storeData.delete(k); }
  };

  const ex = { templateId: "bench-press", name: "벤치프레스" };
  assert.equal(normalizeWarmupExerciseKey(ex), "bench-press");
  assert.equal(normalizeWarmupExerciseKey({ name: "  바벨   스쿼트 " }), "바벨 스쿼트");
  assert.equal(getCustomWarmupSteps(ex, mockStorage), null);

  const saved = saveCustomWarmupSteps(ex, [
    { weight: 20, reps: 12 },
    { weight: 50.123, reps: 6.4, label: "중간" },
    { weight: -5, reps: 0 }
  ], mockStorage);
  assert.equal(saved.length, 3);
  assert.equal(saved[0].weight, 20);
  assert.equal(saved[0].reps, 12);
  assert.equal(saved[0].kind, "warmup");
  assert.equal(saved[0].label, "커스텀");
  assert.equal(saved[1].weight, 50.12);
  assert.equal(saved[1].reps, 6);
  assert.equal(saved[1].label, "중간");
  assert.equal(saved[2].weight, 0);
  assert.equal(saved[2].reps, 1);

  assert.ok(storeData.has(WARMUP_CUSTOM_STORAGE_KEY));
  const reloaded = getCustomWarmupSteps({ templateId: "bench-press" }, mockStorage);
  assert.equal(reloaded.length, 3);
  assert.equal(reloaded[1].weight, 50.12);
  assert.equal(normalizeCustomWarmupSteps(Array.from({ length: 15 }, () => ({ weight: 20, reps: 5 }))).length, 10);

  assert.equal(clearCustomWarmupSteps(ex, mockStorage), true);
  assert.equal(getCustomWarmupSteps(ex, mockStorage), null);
});

test("정적 자산 등록 및 인라인 워밍업 가이드/버전/캐시 유지 점검", () => {
  const indexHtml = read("index.html");
  const swJs = read("sw.js");
  const configJs = read("js/config.js");

  assert.match(indexHtml, /\.\/css\/plate-warmup\.css\?v=v071/);
  assert.match(indexHtml, /\.\/js\/plate-calculator\.js/);
  assert.match(indexHtml, /\.\/js\/warmup-generator\.js/);
  assert.match(indexHtml, /data-layer="plate-calculator"/);
  assert.match(indexHtml, /data-modal-variant="sheet"[\s\S]*plate-calc-sheet/);

  // 인라인 워밍업 토글 + 4종 프리셋 바 + 읽기 전용 가이드 영역 + 커스텀 편집 시트
  assert.match(indexHtml, /id="openWarmupGenBtn"[^>]*aria-pressed="false"/);
  assert.match(indexHtml, /id="warmupPresetBar"[^>]*hidden/);
  for (const preset of ["standard", "quick", "heavy", "custom"]) {
    assert.match(indexHtml, new RegExp(`data-warmup-preset="${preset}"`));
  }
  assert.match(indexHtml, /id="warmupGuideArea"[^>]*hidden/);
  assert.match(indexHtml, /data-layer="custom-warmup"/);
  assert.match(indexHtml, /id="customWarmupModal"/);
  assert.doesNotMatch(indexHtml, /id="warmupGeneratorModal"/);
  assert.doesNotMatch(indexHtml, /id="confirmWarmupInsertBtn"/);

  assert.match(swJs, /"\.\/css\/plate-warmup\.css\?v=v071"/);
  assert.match(swJs, /"\.\/js\/plate-calculator\.js\?v=v070"/);
  assert.match(swJs, /"\.\/js\/warmup-generator\.js\?v=v071"/);

  // 이번 묶음에서 유지해야 하는 버전 및 캐시명
  assert.match(configJs, /version:\s*"v0\.7\.1"/);
  assert.match(swJs, /const CACHE_NAME = "jym-log-v0\.7\.1";/);
});
