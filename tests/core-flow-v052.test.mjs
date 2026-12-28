import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function createStorageMock() {
  const store = new Map();
  return {
    activeUserId: "test-user",
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    load: (fallback) => fallback,
    save: () => true,
    clear: () => {},
    readRestTimer: () => null,
    saveRestTimer: () => {},
    clearRestTimer: () => {}
  };
}

function createWorkoutSandbox() {
  const storage = createStorageMock();
  const context = {
    console,
    Date,
    Math,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    RegExp,
    Intl,
    setTimeout: (fn) => setTimeout(fn, 0),
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    localStorage: storage,
    window: null,
    JYMLog: {
      config: { version: "v0.5.2", locale: "ko-KR", timezone: "Asia/Seoul" },
      storage
    },
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(read("js/progression-policy.js"), context);
  vm.runInContext(read("js/workout.js"), context);
  return context.window.JYMLog.workout;
}

test("v0.5.2 config, sw cache, and pwa smoke versions stay in sync (updated for v0.7.0)", () => {
  const config = read("js/config.js");
  const sw = read("sw.js");
  const pwaSmoke = read("tools/pwa_smoke.py");
  const changelog = read("CHANGELOG.md");

  assert.match(config, /version:\s*"v0\.7\.1"/);
  assert.match(sw, /const CACHE_NAME = "jym-log-v0\.7\.1";/);
  assert.match(pwaSmoke, /jym-log-v0\.5\.1/);
  assert.match(pwaSmoke, /jym-log-v0\.5\.2/);
  assert.match(pwaSmoke, /jym-log-v0\.5\.3/);
  assert.match(pwaSmoke, /jym-log-v0\.6\.0/);
  assert.match(pwaSmoke, /jym-log-v0\.7\.0/);
  assert.match(pwaSmoke, /jym-log-v0\.7\.1/);
  assert.match(changelog, /^## \[v0\.5\.2\]/m);
  assert.match(changelog, /^## \[v0\.5\.3\]/m);
  assert.match(changelog, /^## \[v0\.6\.0\]/m);
  assert.match(changelog, /^## \[v0\.7\.0\]/m);
  assert.match(changelog, /^## \[v0\.7\.1\]/m);
});

test("v0.5.2 index.html contains core flow markup and keeps single-line controls", () => {
  const html = read("index.html");

  // ① Home integrated hero + bottom sheet
  assert.match(html, /class="hero-program-strip"[\s\S]*?id="homeProgramCard"/);
  assert.match(html, /id="openHomeRoutineSheetBtn"/);
  assert.match(html, /id="homeRoutineSheetModal"/);
  assert.match(html, /data-layer="home-routine-sheet"/);
  assert.match(html, /id="homeRoutineSheetProgramSection"/);
  assert.match(html, /id="todayRoutineOverrideSelect"/);
  assert.doesNotMatch(html, /<section\s+class="home-program-card"/);

  // ② Workout header actions, sticky footer, more sheet, slim timer
  assert.match(html, /id="workoutTopbarActions"/);
  assert.match(html, /id="finishWorkoutBtn"/);
  assert.match(html, /id="workoutMoreBtn"/);
  assert.match(html, /id="workoutMoreModal"/);
  assert.match(html, /data-layer="workout-more"/);
  assert.match(html, /id="workoutStickyFooter"/);
  assert.match(html, /id="workoutNavCounter"/);
  assert.match(html, /id="sub15Btn"/);
  assert.match(html, /id="add15Btn"/);
  assert.match(html, /id="stopTimerBtn"/);

  // ③ History filter bar
  assert.match(html, /id="historyDateFilterBar"/);
  assert.match(html, /id="clearHistoryDateFilterBtn"/);
});

test("workout.adjustRestTime supports +15s, -15s, and finishes when reaching 0", () => {
  const workout = createWorkoutSandbox();
  workout.beginWorkout();
  let lastTick = null;
  let finishedCount = 0;

  const started = workout.startRestTimer(
    30,
    (sec) => { lastTick = sec; },
    () => { finishedCount += 1; }
  );
  assert.equal(started, true);

  const afterAdd = workout.adjustRestTime(15, (sec) => { lastTick = sec; }, () => { finishedCount += 1; });
  assert.ok(afterAdd >= 43 && afterAdd <= 46, `expected ~45s after +15s, got ${afterAdd}`);
  assert.equal(lastTick, afterAdd);
  assert.equal(finishedCount, 0);

  const afterSub = workout.adjustRestTime(-15, (sec) => { lastTick = sec; }, () => { finishedCount += 1; });
  assert.ok(afterSub >= 28 && afterSub <= 31, `expected ~30s after -15s, got ${afterSub}`);
  assert.equal(finishedCount, 0);

  const afterExhaust = workout.adjustRestTime(-60, (sec) => { lastTick = sec; }, () => { finishedCount += 1; });
  assert.equal(afterExhaust, 0);
  assert.equal(lastTick, 0);
  assert.equal(finishedCount, 1);
  assert.equal(workout.hasActiveRestTimer(), false);
});

test("history-ui uses 10-item pagination, calendar filtering, and trend link to analysis", () => {
  const historyUI = read("js/history-ui.js");
  const analysisUI = read("js/analysis-ui.js");

  assert.match(historyUI, /SESSIONS_PAGE_SIZE\s*=\s*10/);
  assert.doesNotMatch(historyUI, /sessions\.slice\(0,\s*3\)/);
  assert.match(historyUI, /historyLoadMoreBtn/);
  assert.match(historyUI, /data-date-key=/);
  assert.match(historyUI, /clearHistoryDateFilterBtn/);
  assert.match(historyUI, /data-trend-exercise=/);
  assert.match(historyUI, /analysisUI\?\.selectExercise\?\.\(exerciseName\)/);
  assert.match(analysisUI, /function selectExercise\(/);
  assert.match(analysisUI, /selectExercise,/);
});

test("schemaVersion remains 1 in firestore.rules and runtime docs", () => {
  const rules = read("firestore.rules");
  const overrideJs = read("js/routine-override.js");
  const programJs = read("js/program-periodization.js");

  assert.match(overrideJs, /SCHEDULE_SCHEMA_VERSION\s*=\s*1/);
  assert.match(programJs, /PROGRAM_SCHEMA_VERSION\s*=\s*1/);
  assert.ok(rules.includes("schemaVersion"), "firestore.rules should keep schemaVersion guard");
});

test("v0.5.2 polish: slogans removed, hero top row deduped, modal copy updated, scrubber reversed, custom-select registered", () => {
  const html = read("index.html");
  const sw = read("sw.js");
  const scrubber = read("js/numeric-scrubber.js");
  const workoutUI = read("js/workout-ui.js");

  // Top-level slogan h1s removed
  assert.doesNotMatch(html, /오늘도 한 세트씩 앞으로 갑니다\./);
  assert.doesNotMatch(html, /쌓인 기록이<br>/);
  assert.doesNotMatch(html, /숫자는 적게,<br>/);
  assert.doesNotMatch(html, /규칙은 유연하게,<br>/);
  assert.doesNotMatch(html, /내 운동 방식에 맞게 조정합니다\./);

  // Home hero dedup: #homeScheduleName hidden, #openHomeRoutineSheetBtn inside .hero-top
  assert.match(html, /<div class="hero-top">[\s\S]*?id="homeScheduleStatus"[\s\S]*?id="homeScheduleName"[\s\S]*?hidden[\s\S]*?id="openHomeRoutineSheetBtn"[\s\S]*?<\/div>/);

  // Modal copy updated
  assert.match(html, /id="stayWorkoutBtn"[^>]*>\s*계속할게요\s*<\/button>/);
  assert.match(html, /id="leaveWorkoutBtn"[^>]*>\s*홈으로\s*<\/button>/);
  assert.match(html, /id="cancelFromLeaveBtn"[^>]*>그만할게요<\/button>/);
  assert.match(html, /id="confirmCancelWorkoutBtn"[^>]*>그만할게요<\/button>/);
  assert.match(html, /id="keepWorkoutBtn"[^>]*>계속할게요<\/button>/);

  // Reversed horizontal swipe direction
  assert.match(scrubber, /Math\.round\(-dx \/ pixels\)/);

  // Move arrows inside .set-detail-actions
  assert.match(workoutUI, /set-detail-move-group/);
  assert.doesNotMatch(workoutUI, /outerMoveUp/);
  assert.doesNotMatch(workoutUI, /outerMoveDown/);

  // Custom select assets included in index.html & sw.js
  assert.match(html, /\.\/css\/custom-select\.css\?v=v05[23]/);
  assert.match(html, /\.\/js\/custom-select\.js\?v=v05[23]/);
  assert.match(sw, /\.\/css\/custom-select\.css\?v=v05[23]/);
  assert.match(sw, /\.\/js\/custom-select\.js\?v=v05[23]/);
});
