import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import {
  DEFAULT_GYM_ENV_SETTINGS,
  REST_VIBRATION_PATTERN,
  createGymEnvironmentController
} from "../js/gym-environment.js";

const ROOT = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
}

function loadWorkoutAndPolicy({ nowRef = { value: 1_000_000 }, intervalRef = { cb: null } } = {}) {
  const savedState = { value: {} };
  const fakeDate = function FakeDate(...args) {
    return args.length ? new Date(...args) : new Date(nowRef.value);
  };
  fakeDate.now = () => nowRef.value;
  fakeDate.parse = Date.parse;
  fakeDate.UTC = Date.UTC;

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
    localStorage: createMemoryStorage(),
    crypto: {
      randomUUID: (() => {
        let i = 0;
        return () => `id-${++i}`;
      })()
    },
    setInterval: (cb) => {
      intervalRef.cb = cb;
      return 1;
    },
    clearInterval: () => {
      intervalRef.cb = null;
    },
    addEventListener: () => {}
  };
  windowObj.window = windowObj;

  const ctx = vm.createContext({
    window: windowObj,
    console,
    Date: fakeDate,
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
  return {
    policy: windowObj.JYMLog.progressionPolicy,
    workout: windowObj.JYMLog.workout
  };
}

function createFakeAudioContextClass() {
  const oscillators = [];
  class FakeAudioContext {
    constructor() {
      this.state = "suspended";
      this.currentTime = 1.0;
      this.destination = {};
      this.resumeCalls = 0;
    }
    resume() {
      this.resumeCalls += 1;
      this.state = "running";
      return Promise.resolve();
    }
    createOscillator() {
      const osc = {
        type: "",
        freqs: [],
        startedAt: null,
        stoppedAt: null,
        frequency: {
          setValueAtTime: (freq, t) => osc.freqs.push({ freq, t })
        },
        connect: () => {},
        start: (t) => { osc.startedAt = t; },
        stop: (t) => { osc.stoppedAt = t; }
      };
      oscillators.push(osc);
      return osc;
    }
    createGain() {
      return {
        gain: {
          setValueAtTime: () => {},
          linearRampToValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {}
        },
        connect: () => {}
      };
    }
  }
  return { FakeAudioContext, oscillators };
}

test("종목 memo 정규화: 공백·CRLF 정리, 300자 제한, 미입력 시 생략(하위 호환)", () => {
  const { policy } = loadWorkoutAndPolicy();
  assert.equal(policy.MAX_EXERCISE_MEMO_LENGTH, 300);
  assert.equal(policy.normalizeExerciseMemo(null), "");
  assert.equal(policy.normalizeExerciseMemo("   \r\n  "), "");
  assert.equal(
    policy.normalizeExerciseMemo("  시트 4번\r\n핀 7번  "),
    "시트 4번\n핀 7번"
  );
  assert.equal(policy.normalizeExerciseMemo("가".repeat(350)).length, 300);

  const withoutMemo = policy.normalizeRoutineExercise({ name: "벤치프레스", weight: 80, sets: 3, min: 8, max: 10 });
  assert.equal(Object.hasOwn(withoutMemo, "memo"), false);

  const clearedMemo = policy.normalizeRoutineExercise({ name: "벤치프레스", memo: "   " });
  assert.equal(Object.hasOwn(clearedMemo, "memo"), false);

  const withMemo = policy.normalizeRoutineExercise({
    name: "랫 풀다운",
    memo: "  허벅지 패드 3번\r\n견갑 하강  "
  });
  assert.equal(withMemo.memo, "허벅지 패드 3번\n견갑 하강");
});

test("workout.updateSessionEntryMemo 및 JSON 백업/복원 호환", () => {
  const { workout } = loadWorkoutAndPolicy();
  workout.beginWorkout();
  const entry = workout.getActiveEntry();

  const updated = workout.updateSessionEntryMemo(entry.entryId, "  시트 2번, 그립 좁게  ");
  assert.equal(updated.updated, true);
  assert.equal(updated.memo, "시트 2번, 그립 좁게");
  assert.equal(workout.getActiveEntry().exercise.memo, "시트 2번, 그립 좁게");

  // JSON 직렬화/역직렬화 왕복 보존 (backup.js / restore.js 호환)
  const roundTrip = JSON.parse(JSON.stringify(workout.state));
  assert.equal(roundTrip.sessionPlan.entries[0].exercise.memo, "시트 2번, 그립 좁게");

  // 비우기 시 memo 키 삭제
  const cleared = workout.updateSessionEntryMemo(entry.entryId, "   ");
  assert.equal(cleared.memo, "");
  assert.equal(Object.hasOwn(workout.getActiveEntry().exercise, "memo"), false);

  // 기존 memo 없는 세션 상태도 안전하게 동작
  const legacySessionsSrc = read("js/sessions.js");
  assert.match(legacySessionsSrc, /normalizedExercise\.memo \? \{ memo: normalizedExercise\.memo \} : \{\}/);
  const routinesSrc = read("js/routines.js");
  assert.match(routinesSrc, /async function updateExerciseMemo\(/);
});

test("gym-environment: Wake Lock 획득·재획득·해제 및 미지원 폴백", async () => {
  let releaseCalls = 0;
  let requestCalls = 0;
  const listeners = new Map();
  let lastSentinel = null;

  const fakeDoc = {
    visibilityState: "visible",
    addEventListener: (event, cb) => listeners.set(event, cb),
    getElementById: () => null
  };
  const fakeNav = {
    wakeLock: {
      request: async () => {
        requestCalls += 1;
        const releaseListeners = [];
        lastSentinel = {
          released: false,
          addEventListener: (ev, cb) => {
            if (ev === "release") releaseListeners.push(cb);
          },
          release: async () => {
            releaseCalls += 1;
            lastSentinel.released = true;
            releaseListeners.forEach((cb) => cb());
          }
        };
        return lastSentinel;
      }
    }
  };

  const controller = createGymEnvironmentController({
    navigator: fakeNav,
    document: fakeDoc,
    localStorage: createMemoryStorage(),
    getStorageKey: () => "test:gym-env"
  });

  assert.deepEqual(controller.getSettings(), DEFAULT_GYM_ENV_SETTINGS);
  assert.equal(controller.isWakeLockSupported(), true);

  // 활성화 시 획득
  const acquired = await controller.setWorkoutScreenActive(true);
  assert.equal(acquired, true);
  assert.equal(requestCalls, 1);
  assert.equal(controller.getWakeLockStatus().active, true);

  // 중복 획득 방지
  await controller.acquireWakeLock();
  assert.equal(requestCalls, 1);

  // 백그라운드 전환으로 시스템 해제 후 복귀 시 재획득
  lastSentinel.released = true;
  fakeDoc.visibilityState = "visible";
  const reacquired = await controller.handleVisibilityChange();
  assert.equal(reacquired, true);
  assert.equal(requestCalls, 2);

  // 화면 이탈 시 해제
  await controller.setWorkoutScreenActive(false);
  assert.equal(controller.getWakeLockStatus().active, false);
  assert.ok(releaseCalls >= 1);

  // Wake Lock 미지원 / 거부 환경에서 에러 없이 조용히 폴백
  const unsupported = createGymEnvironmentController({
    navigator: {},
    document: fakeDoc,
    localStorage: createMemoryStorage()
  });
  assert.equal(unsupported.isWakeLockSupported(), false);
  assert.equal(await unsupported.setWorkoutScreenActive(true), false);

  const rejected = createGymEnvironmentController({
    navigator: { wakeLock: { request: async () => { throw new Error("blocked"); } } },
    document: fakeDoc,
    localStorage: createMemoryStorage()
  });
  assert.equal(await rejected.setWorkoutScreenActive(true), false);
});

test("gym-environment: 알림음·진동 토글, 미리 듣기, 휴식 종료 1회 발화 및 건너뛰기 미발화", () => {
  const { FakeAudioContext, oscillators } = createFakeAudioContextClass();
  const vibrateCalls = [];
  const storage = createMemoryStorage();
  const fakeNav = {
    vibrate: (pattern) => {
      vibrateCalls.push(pattern);
      return true;
    }
  };
  const controller = createGymEnvironmentController({
    navigator: fakeNav,
    document: { getElementById: () => null },
    localStorage: storage,
    AudioContext: FakeAudioContext,
    getStorageKey: () => "test:gym-env-sound"
  });

  // 기본 켜짐: 3음 + 진동 패턴 [160, 80, 160]
  const res1 = controller.notifyRestFinished();
  assert.deepEqual(res1, { soundPlayed: true, vibrated: true });
  assert.equal(oscillators.length, 3);
  assert.deepEqual(
    oscillators.map((o) => o.freqs[0].freq),
    [1046.5, 1318.5, 1568]
  );
  assert.deepEqual(vibrateCalls[0], [...REST_VIBRATION_PATTERN]);

  // 끄기 저장 후 미발화, 미리 듣기(force: true)는 발화
  controller.saveGymEnvSettings({ restSound: false, restVibrate: false });
  assert.deepEqual(controller.getSettings(), { wakeLock: true, restSound: false, restVibrate: false });
  assert.deepEqual(controller.notifyRestFinished(), { soundPlayed: false, vibrated: false });
  assert.equal(controller.playRestFinishSound({ force: true }), true);
  assert.equal(oscillators.length, 6);

  // 다시 켜고 workout.js 휴식 타이머와 연동: 만료 시 1회, 건너뛰기 시 0회
  controller.saveGymEnvSettings({ restSound: true, restVibrate: true });
  const nowRef = { value: 1_000_000 };
  const intervalRef = { cb: null };
  const { workout } = loadWorkoutAndPolicy({ nowRef, intervalRef });
  workout.beginWorkout();

  let finishCount = 0;
  const onFinish = () => {
    finishCount += 1;
    controller.notifyRestFinished();
  };

  workout.startRestTimer(5, () => {}, onFinish);
  // 자연 만료
  nowRef.value += 5_500;
  intervalRef.cb?.();
  intervalRef.cb?.(); // 중복 호출 시에도 1회만 울려야 함
  assert.equal(finishCount, 1);
  assert.equal(vibrateCalls.length, 2);

  // 건너뛰기(stopRestTimer)는 울리지 않아야 함
  workout.startRestTimer(30, () => {}, onFinish);
  workout.stopRestTimer();
  assert.equal(finishCount, 1);
  assert.equal(vibrateCalls.length, 2);
});

test("운동 화면 상단 직전 수행 비교 포맷 및 세트 카드 중복 라벨 미노출", () => {
  const windowObj = {
    JYMLog: {
      workout: {
        exercises: [],
        state: { activeExercise: 0, sets: {}, started: false, completed: false }
      },
      layerManager: { register: () => {}, isOpen: () => false, open: () => {}, close: () => {} }
    },
    addEventListener: () => {},
    setInterval: () => 1,
    clearInterval: () => {}
  };
  windowObj.window = windowObj;
  const ctx = vm.createContext({
    window: windowObj,
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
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
    setInterval: () => 1,
    clearInterval: () => {}
  });
  vm.runInContext(read("js/progression-policy.js"), ctx, { filename: "js/progression-policy.js" });
  vm.runInContext(read("js/workout-ui.js"), ctx, { filename: "js/workout-ui.js" });
  const { formatPreviousPerformanceComparison, formatSetDetailSummary } = windowObj.JYMLog.workoutUI;

  const down = formatPreviousPerformanceComparison("47.5kg · 4 × 5", 50);
  assert.equal(down.direction, "down");
  assert.equal(down.plainText, "47.5(▼2.5) · 4 × 5");
  assert.match(down.html, /class="prev-delta is-down"\>\(▼2\.5\)</);

  const up = formatPreviousPerformanceComparison("52.5kg · 4 × 5", 50);
  assert.equal(up.direction, "up");
  assert.equal(up.plainText, "52.5(▲2.5) · 4 × 5");
  assert.match(up.html, /class="prev-delta is-up"\>\(▲2\.5\)</);

  const same = formatPreviousPerformanceComparison("50.0kg · 4 × 5", 50);
  assert.equal(same.direction, "same");
  assert.equal(same.plainText, "50 · 4 × 5");
  assert.doesNotMatch(same.html, /prev-delta/);

  const slash = formatPreviousPerformanceComparison("80kg · 5 / 5 / 5 / 5 / 4", 80);
  assert.equal(slash.direction, "same");
  assert.equal(slash.plainText, "80 · 5 × 4–5");

  const none = formatPreviousPerformanceComparison("이전 기록 없음", 50);
  assert.equal(none.hasRecord, false);
  assert.equal(none.plainText, "이전 기록 없음");

  const empty = formatPreviousPerformanceComparison("", 50);
  assert.equal(empty.hasRecord, false);
  assert.equal(empty.plainText, "이전 기록 없음");

  // 세트 카드 하단 요약 중복 제거: per-set(hasPlanMeta=true)일 때 유형 라벨 생략
  assert.equal(formatSetDetailSummary({ kind: "top", rir: null }, { hasPlanMeta: true }), "");
  assert.equal(formatSetDetailSummary({ kind: "backoff", rir: null }, { hasPlanMeta: true }), "");
  assert.equal(formatSetDetailSummary({ kind: "backoff", rir: 2 }, { hasPlanMeta: true }), "RPE 8 (RIR 2)");
  // uniform(hasPlanMeta=false)일 때는 워밍업 라벨 유지
  assert.equal(formatSetDetailSummary({ kind: "warmup", rir: null }, { hasPlanMeta: false }), "워밍업");
  assert.equal(formatSetDetailSummary({ kind: "work", rir: null }, { hasPlanMeta: false }), "");
});

test("정적 자산 등록·스타일 순서·버전/캐시/스키마 유지 검증", () => {
  const indexHtml = read("index.html");
  const swJs = read("sw.js");
  const configJs = read("js/config.js");

  assert.match(indexHtml, /\.\/css\/memo-gym-env\.css\?v=v070/);
  assert.match(indexHtml, /\.\/js\/gym-environment\.js/);
  assert.match(indexHtml, /id="exerciseMemoInput"/);
  assert.doesNotMatch(indexHtml, /id="workoutMemoBanner"/);
  assert.doesNotMatch(indexHtml, /id="incrementText"/);
  assert.match(indexHtml, /id="workoutRoutineLabel"/);
  assert.match(indexHtml, /id="workoutStepCount"/);
  assert.match(indexHtml, /class="workout-target-line" id="workoutTargetBox"/);
  assert.match(indexHtml, /id="openWorkoutMemoBtn"/);
  assert.match(indexHtml, /class="memo-indicator-dot"/);
  assert.match(indexHtml, /id="exerciseMemoModal"/);
  assert.match(indexHtml, /id="gymEnvCard"/);

  const lastStylesheet = [...indexHtml.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].at(-1)?.[1];
  assert.equal(lastStylesheet, "./css/modal-system.css?v=v053");

  assert.match(swJs, /"\.\/css\/memo-gym-env\.css\?v=v070"/);
  assert.match(swJs, /"\.\/js\/gym-environment\.js\?v=v070"/);

  assert.match(configJs, /version:\s*"v0\.7\.1"/);
  assert.match(swJs, /const CACHE_NAME = "jym-log-v0\.7\.1";/);
});
