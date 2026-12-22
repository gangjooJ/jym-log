import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(process.cwd());
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function loadWorkoutDurationApi() {
  const app = {
    storage: {
      load: (fallback) => fallback,
      save() {},
      clear() {}
    }
  };
  const ctx = vm.createContext({
    window: {
      JYMLog: app,
      addEventListener() {},
      dispatchEvent() {},
      setInterval: () => 0,
      clearInterval() {},
      setTimeout: () => 0,
      clearTimeout() {}
    },
    document: {
      getElementById: () => null,
      addEventListener() {}
    },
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
    console
  });
  vm.runInContext(read("js/exercise-catalog.js"), ctx);
  vm.runInContext(read("js/progression-policy.js"), ctx);
  vm.runInContext(read("js/workout.js"), ctx);
  return app.workout;
}

function loadAppDialogApi() {
  const app = {
    storage: {
      load: (fallback) => fallback,
      save() {},
      clear() {}
    }
  };
  const ctx = vm.createContext({
    window: { JYMLog: app, addEventListener() {}, dispatchEvent() {}, setTimeout, requestAnimationFrame: (fn) => fn() },
    document: { getElementById: () => null, addEventListener() {} },
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Boolean,
    Promise,
    console
  });
  vm.runInContext(read("js/app-dialog.js"), ctx);
  return app.dialog;
}

test("v0.5.1 estimateWorkoutDurationMinutes & formatEstimatedDuration", () => {
  const workout = loadWorkoutDurationApi();

  assert.equal(workout.estimateWorkoutDurationMinutes([]), 0);
  assert.equal(workout.estimateWorkoutDurationMinutes(null), 0);
  assert.equal(workout.formatEstimatedDuration(0), "-");
  assert.equal(workout.estimateWorkoutDurationMinutes([{ name: "빈 종목", sets: 0, rest: 90 }]), 0);

  // 일반 루틴: 3종목 × 4세트 × 휴식 90초
  // 종목당: 4*45 + 3*90 = 180 + 270 = 450초, 3종목 = 1350초, 전환 2*90 = 180초 -> 1530초 = 25.5분 -> 25분
  const standard = [
    { name: "스쿼트", sets: 4, rest: 90 },
    { name: "벤치프레스", sets: 4, rest: 90 },
    { name: "로우", sets: 4, rest: 90 }
  ];
  const standardMin = workout.estimateWorkoutDurationMinutes(standard);
  assert.equal(standardMin, 25);
  assert.equal(workout.formatEstimatedDuration(standardMin), "약 25분");

  // per-set 루틴: setPlans.length 기준 (워밍업 2 + 탑 1 + 백오프 2 = 5세트, rest 180초)
  // 5*45 + 4*180 = 225 + 720 = 945초 = 15.75분 -> 15분
  const perSet = [
    {
      name: "벤치프레스",
      setMode: "per-set",
      sets: 3,
      rest: 180,
      setPlans: [
        { planSetId: "w1", kind: "warmup" },
        { planSetId: "w2", kind: "warmup" },
        { planSetId: "t1", kind: "top" },
        { planSetId: "b1", kind: "backoff" },
        { planSetId: "b2", kind: "backoff" }
      ]
    }
  ];
  assert.equal(workout.estimateWorkoutDurationMinutes(perSet), 15);

  // 디로딩 축소 반영 비교: 세트 수가 줄어들면 예상 시간도 줄어든다.
  const full = [
    { name: "스쿼트", sets: 5, rest: 180 },
    { name: "벤치프레스", sets: 5, rest: 180 },
    { name: "데드리프트", sets: 3, rest: 180 }
  ];
  const deload = [
    { name: "스쿼트", sets: 3, rest: 180 },
    { name: "벤치프레스", sets: 3, rest: 180 },
    { name: "데드리프트", sets: 2, rest: 180 }
  ];
  assert.ok(
    workout.estimateWorkoutDurationMinutes(deload) < workout.estimateWorkoutDurationMinutes(full)
  );
});

test("v0.5.1 공통 앱 다이얼로그 validatePromptValue 검증", () => {
  const dialog = loadAppDialogApi();
  const restoreValidator = (val) => (val === "복원" ? "" : '"복원"을 정확히 입력해 주세요.');

  assert.equal(dialog.validatePromptValue("복원", { validate: restoreValidator }), "");
  assert.equal(dialog.validatePromptValue("복원 ", { validate: restoreValidator }), '"복원"을 정확히 입력해 주세요.');
  assert.equal(dialog.validatePromptValue("", { validate: restoreValidator }), '"복원"을 정확히 입력해 주세요.');
  assert.equal(dialog.validatePromptValue("   ", { required: true }), "값을 입력해 주세요.");
  assert.equal(dialog.validatePromptValue("하체 A", { required: true }), "");
});

test("v0.5.1 js/ 전역 네이티브 confirm/prompt/alert 호출 0건 및 v0.5.1 정적 마크업 검증", () => {
  const jsFiles = fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js"));
  const nativeHits = [];
  for (const file of jsFiles) {
    const src = read(path.join("js", file));
    if (/window\.(confirm|prompt|alert)\s*\(/.test(src)) {
      nativeHits.push(file);
    }
    if (/(?<![.\w$])(confirm|prompt|alert)\s*\(/.test(src) && !/^\s*function\s+(confirm|prompt|alert)\s*\(/m.test(src)) {
      nativeHits.push(`${file} (bare)`);
    } else if (file !== "app-dialog.js" && /(?<![.\w$])(confirm|prompt|alert)\s*\(/.test(src)) {
      nativeHits.push(`${file} (bare)`);
    }
  }
  assert.deepEqual(nativeHits, []);

  const html = read("index.html");
  assert.equal(html.includes('id="resetBtn"'), false);
  assert.equal(html.includes('id="releaseReadinessDetails"'), false);
  assert.equal(html.includes('id="installInfoBtn"'), false);
  assert.equal(/class="switch[\s"]/.test(html), false);
  assert.equal(html.includes('id="homeRoutineDuration"'), true);
  assert.equal(html.includes('id="appDialogModal"'), true);
  assert.equal(html.includes('id="analysisMetricSelector"'), true);
  assert.equal(html.includes('role="tablist"'), true);

  // 설정 화면 단일 접힘 고급 영역 안에 진단 2종이 포함되어 있는지 확인
  const advStart = html.indexOf('id="settingsAdvancedDetails"');
  const advEnd = html.indexOf("</section>", advStart);
  assert.ok(advStart > 0 && advEnd > advStart);
  const advSection = html.slice(advStart, advEnd);
  assert.equal(advSection.includes('id="syncDiagnosticsDetails"'), true);
  assert.equal(advSection.includes('id="appHealthDetails"'), true);
  assert.equal(advSection.includes("고급 · 문제 해결 및 진단"), true);
});
