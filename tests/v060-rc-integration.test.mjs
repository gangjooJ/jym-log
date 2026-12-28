import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import {
  detectSessionPersonalRecords,
  computeRecentFlowSummary
} from "../js/analytics-engine.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (relPath) => fs.readFileSync(path.join(ROOT, relPath), "utf8");

function makeSession({
  id,
  completedAtMillis,
  routineName = "가슴 · 팔",
  durationSeconds = 3600,
  isDeload = false,
  exercises = []
}) {
  return {
    id,
    routineName,
    completedAtMillis,
    durationSeconds,
    programContext: isDeload ? { isDeload: true, blockType: "deload" } : null,
    exercises
  };
}

test("detectSessionPersonalRecords detects 1RM PR and top-weight PR while excluding warmup, skipped, incomplete, and deload", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const base = Date.UTC(2026, 11, 1, 9, 0, 0);

  const prior1 = makeSession({
    id: "s1",
    completedAtMillis: base,
    exercises: [
      {
        name: "벤치프레스",
        status: "active",
        sets: [
          { weight: 120, reps: 1, kind: "warmup", done: true }, // warmup ignored
          { weight: 80, reps: 5, kind: "work", done: true }, // e1RM ~93.3
          { weight: 110, reps: 8, kind: "work", done: false } // incomplete ignored
        ]
      },
      {
        name: "스쿼트",
        status: "active",
        sets: [{ weight: 100, reps: 5, kind: "work", done: true }] // e1RM ~116.7
      }
    ]
  });

  const priorDeload = makeSession({
    id: "s-deload",
    completedAtMillis: base + DAY,
    isDeload: true,
    exercises: [
      {
        name: "벤치프레스",
        status: "active",
        sets: [{ weight: 140, reps: 10, kind: "work", done: true }] // deload ignored
      }
    ]
  });

  // Current: bench beats both top weight (85 > 80) and e1RM; squat matches; row is first record; deadlift skipped
  const current = makeSession({
    id: "s2",
    completedAtMillis: base + 2 * DAY,
    exercises: [
      {
        name: "벤치프레스",
        status: "active",
        sets: [
          { weight: 130, reps: 1, kind: "warmup", done: true },
          { weight: 85, reps: 5, kind: "top", done: true }
        ]
      },
      {
        name: "스쿼트",
        status: "active",
        sets: [{ weight: 100, reps: 5, kind: "work", done: true }]
      },
      {
        name: "바벨 로우",
        status: "active",
        sets: [{ weight: 60, reps: 8, kind: "work", done: true }]
      },
      {
        name: "데드리프트",
        status: "skipped",
        sets: [{ weight: 200, reps: 5, kind: "work", done: true }]
      }
    ]
  });

  // Default excludes first record ("바벨 로우")
  const prs = detectSessionPersonalRecords(current, [prior1, priorDeload, current]);
  assert.equal(prs.length, 1);
  assert.equal(prs[0].exerciseName, "벤치프레스");
  assert.equal(prs[0].isOneRmPr, true);
  assert.equal(prs[0].isTopWeightPr, true);
  assert.equal(prs[0].topWeight, 85);
  assert.equal(prs[0].previousBestTopWeight, 80);
  assert.equal(prs[0].topWeightGain, 5);
  assert.ok(prs[0].oneRmGain > 0);
  assert.equal(prs[0].isFirstRecord, false);

  // Deload current session never reports PRs
  const deloadCurrent = { ...current, id: "s3", programContext: { isDeload: true } };
  assert.deepEqual(detectSessionPersonalRecords(deloadCurrent, [prior1, deloadCurrent]), []);

  // Top-weight PR only (higher weight, lower e1RM)
  const heavySingle = makeSession({
    id: "s-heavy",
    completedAtMillis: base + 3 * DAY,
    exercises: [
      {
        name: "스쿼트",
        status: "active",
        sets: [{ weight: 105, reps: 1, kind: "work", done: true }] // weight 105 > 100, e1RM 105 < 116.7
      }
    ]
  });
  const heavyPrs = detectSessionPersonalRecords(heavySingle, [prior1, heavySingle]);
  assert.equal(heavyPrs.length, 1);
  assert.equal(heavyPrs[0].isTopWeightPr, true);
  assert.equal(heavyPrs[0].isOneRmPr, false);
  assert.equal(heavyPrs[0].topWeightGain, 5);

  // includeFirstRecord: true includes "바벨 로우"
  const withFirst = detectSessionPersonalRecords(current, [prior1, current], {
    includeFirstRecord: true
  });
  assert.deepEqual(
    withFirst.map((item) => item.exerciseName),
    ["벤치프레스", "바벨 로우"]
  );
});

test("computeRecentFlowSummary computes this week count, streak weeks, last workout, 4-week comparison, best week, and recent PR", () => {
  const DAY = 24 * 60 * 60 * 1000;
  // Wednesday 2026-12-23 12:00 KST
  const ref = new Date("2026-12-23T12:00:00+09:00").getTime();

  const empty = computeRecentFlowSummary([], { referenceDate: ref });
  assert.equal(empty.thisWeekSessionCount, 0);
  assert.equal(empty.consecutiveWeeks, 0);
  assert.equal(empty.lastWorkout, null);
  assert.equal(empty.fourWeek.sessionCount, 0);
  assert.equal(empty.fourWeek.bestWeek, null);
  assert.equal(empty.recentPr, null);

  const sessions = [
    // Previous 4-week window (35 days ago)
    makeSession({
      id: "old-1",
      completedAtMillis: ref - 35 * DAY,
      routineName: "하체 A",
      exercises: [{ name: "벤치프레스", sets: [{ weight: 80, reps: 5, kind: "work", done: true }] }]
    }),
    // 2 weeks ago (streak week 3)
    makeSession({
      id: "w-2",
      completedAtMillis: ref - 14 * DAY,
      routineName: "등 · 이두",
      exercises: [{ name: "벤치프레스", sets: [{ weight: 82.5, reps: 5, kind: "work", done: true }] }]
    }),
    // 1 week ago (streak week 2)
    makeSession({
      id: "w-1",
      completedAtMillis: ref - 7 * DAY,
      routineName: "하체 B",
      exercises: [{ name: "벤치프레스", sets: [{ weight: 85, reps: 5, kind: "work", done: true }] }]
    }),
    // This week (streak week 1) - higher volume, also deload excluded from PR
    makeSession({
      id: "w-0-deload",
      completedAtMillis: ref - 2 * DAY,
      routineName: "디로딩 세션",
      isDeload: true,
      exercises: [{ name: "벤치프레스", sets: [{ weight: 120, reps: 10, kind: "work", done: true }] }]
    }),
    makeSession({
      id: "w-0",
      completedAtMillis: ref - 3 * 60 * 60 * 1000,
      routineName: "가슴 · 팔",
      durationSeconds: 3000,
      exercises: [
        {
          name: "벤치프레스",
          sets: [
            { weight: 40, reps: 10, kind: "warmup", done: true },
            { weight: 87.5, reps: 5, kind: "work", done: true }
          ]
        }
      ]
    })
  ];

  const flow = computeRecentFlowSummary(sessions, { referenceDate: ref });
  assert.equal(flow.totalValidSessionCount, 5);
  assert.equal(flow.thisWeekSessionCount, 2);
  assert.equal(flow.consecutiveWeeks, 3);
  assert.equal(flow.lastWorkout.sessionId, "w-0");
  assert.equal(flow.lastWorkout.routineName, "가슴 · 팔");
  assert.equal(flow.lastWorkout.workingSets, 1);
  assert.equal(flow.fourWeek.sessionCount, 4);
  assert.equal(flow.fourWeek.previousSessionCount, 1);
  assert.equal(flow.fourWeek.sessionDelta, 3);
  assert.equal(flow.fourWeek.weeklyAverageSessionCount, 1);
  assert.ok(flow.fourWeek.bestWeek);
  assert.equal(flow.fourWeek.bestWeek.label, "이번 7일");
  assert.ok(flow.recentPr);
  assert.equal(flow.recentPr.exerciseName, "벤치프레스");
  assert.equal(flow.recentPr.topWeight, 87.5);
  assert.equal(flow.recentPr.isFirstRecord, false);
  assert.ok(flow.recentPr.gain > 0);
});

test("analysis.js caches loadAllWorkoutSessionsForAnalysis per UID, deduplicates in-flight calls, and invalidates on lifecycle events", async () => {
  const listeners = new Map();
  let fetchCount = 0;
  let resolveFetch = null;
  const auth = { currentUser: { uid: "user-1" } };

  const fakeWindow = {
    JYMLog: { firebase: { auth } },
    addEventListener(name, fn) {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(fn);
    },
    dispatchEvent(name) {
      for (const fn of listeners.get(name) || []) fn();
    }
  };

  let src = read("js/analysis.js");
  src = src
    .replace(/^import[\s\S]*?from\s+["']\.\/performance\.js["'];/m, "const calculateEstimatedOneRm = (w, r) => w * (1 + r / 30);")
    .replace(
      /^import[\s\S]*?from\s+["']\.\/history\.js["'];/m,
      `async function loadAllWorkoutSessions(opts) {
        globalThis.__fetchCount += 1;
        return globalThis.__nextFetch(opts);
      }
      async function loadRecentWorkoutSessions(n) { return loadAllWorkoutSessions({ limit: n }); }`
    )
    .replace(/export\s*\{[\s\S]*?\};?\s*$/, "");

  const ctx = vm.createContext({
    window: fakeWindow,
    console,
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Boolean,
    Promise,
    __fetchCount: 0,
    __nextFetch: () =>
      new Promise((resolve) => {
        resolveFetch = resolve;
      })
  });

  vm.runInContext(src, ctx);
  const api = fakeWindow.JYMLog.analysis;

  // Concurrent calls share the same in-flight promise
  const p1 = api.loadAllWorkoutSessionsForAnalysis();
  const p2 = api.loadAllWorkoutSessionsForAnalysis();
  assert.equal(ctx.__fetchCount, 1);
  resolveFetch([{ id: "a1", completedAtMillis: 1000 }]);
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.length, 1);
  assert.equal(r2.length, 1);

  // Subsequent call hits cache without extra fetch
  ctx.__nextFetch = async () => [{ id: "a2", completedAtMillis: 2000 }];
  const r3 = await api.loadAllWorkoutSessionsForAnalysis();
  assert.equal(ctx.__fetchCount, 1);
  assert.equal(r3[0].id, "a1");

  // workout-session-saved invalidates cache
  fakeWindow.dispatchEvent("jym-log:workout-session-saved");
  const r4 = await api.loadAllWorkoutSessionsForAnalysis();
  assert.equal(ctx.__fetchCount, 2);
  assert.equal(r4[0].id, "a2");

  // UID switch invalidates cache
  auth.currentUser = { uid: "user-2" };
  ctx.__nextFetch = async () => [{ id: "b1", completedAtMillis: 3000 }];
  const r5 = await api.loadAllWorkoutSessionsForAnalysis();
  assert.equal(ctx.__fetchCount, 3);
  assert.equal(r5[0].id, "b1");

  // sessions-invalidated (e.g. restore) invalidates cache
  fakeWindow.dispatchEvent("jym-log:sessions-invalidated");
  ctx.__nextFetch = async () => [{ id: "b2", completedAtMillis: 4000 }];
  const r6 = await api.loadAllWorkoutSessionsForAnalysis();
  assert.equal(ctx.__fetchCount, 4);
  assert.equal(r6[0].id, "b2");

  // user-signed-out clears cache
  fakeWindow.dispatchEvent("jym-log:user-signed-out");
  const r7 = await api.loadAllWorkoutSessionsForAnalysis();
  assert.equal(ctx.__fetchCount, 5);
  assert.equal(r7[0].id, "b2");
  void fetchCount;
});

test("v0.6.0 RC removes duplicate #screen-insights, connects home/summary to analysis, and keeps app-health clean", () => {
  const html = read("index.html");
  const appJs = read("js/app.js");
  const healthJs = read("js/app-health.js");
  const analysisUiJs = read("js/analysis-ui.js");
  const authJs = read("js/auth.js");
  const restoreJs = read("js/restore.js");

  // Duplicate #screen-insights removed
  assert.doesNotMatch(html, /id="screen-insights"/);
  assert.match(html, /id="openHomeInsightsBtn"[^>]*data-nav="analysis"/);
  assert.match(html, /id="homeLastWorkoutCard"/);
  assert.match(html, /id="homeThisWeekCount"/);
  assert.match(html, /id="homeRecentPrValue"/);

  // Recent flow absorbed into analysis report tab
  assert.match(html, /id="analysisRecentFlowCard"/);
  assert.match(html, /id="analysisFlowRecentPrBtn"/);
  assert.match(analysisUiJs, /computeRecentFlowSummary/);

  // Summary PR card & analysis shortcut button
  assert.match(html, /id="summaryPrCard"/);
  assert.match(html, /id="summaryViewAnalysisBtn"/);

  // Legacy "insights" route redirects to "analysis" report tab
  assert.match(appJs, /rawName === "insights"\s*\?\s*"analysis"/);
  assert.doesNotMatch(appJs, /const SCREEN_LABELS\s*=\s*\{[^}]*insights:/);

  // app-health.js drops deleted DOM IDs
  assert.doesNotMatch(healthJs, /"screen-insights"/);
  assert.doesNotMatch(healthJs, /"analysisBars"/);
  assert.match(healthJs, /"analysisRecentFlowCard"/);
  assert.match(healthJs, /"analysisTrendChart"/);

  // Consistent module query version prevents duplicate analysis.js instances
  assert.match(analysisUiJs, /\.\/analysis\.js\?v=v060/);
  assert.match(authJs, /\.\/analysis\.js\?v=v060/);
  assert.match(restoreJs, /jym-log:sessions-invalidated/);
});

test("v0.6.0 release metadata, SW cache, pwa_smoke, CHANGELOG, roadmap, and schemaVersion stay aligned", () => {
  const config = read("js/config.js");
  const sw = read("sw.js");
  const html = read("index.html");
  const pwaSmoke = read("tools/pwa_smoke.py");
  const changelog = read("CHANGELOG.md");
  const roadmap = read("docs/product-roadmap.md");
  const rules = read("firestore.rules");

  assert.match(config, /version:\s*"v0\.7\.1"/);
  assert.match(sw, /const CACHE_NAME = "jym-log-v0\.7\.1";/);
  assert.match(pwaSmoke, /jym-log-v0\.5\.3/);
  assert.match(pwaSmoke, /jym-log-v0\.6\.0/);
  assert.match(pwaSmoke, /jym-log-v0\.7\.0/);
  assert.match(pwaSmoke, /jym-log-v0\.7\.1/);
  assert.match(pwaSmoke, /config\.js\?v=v071/);
  assert.match(changelog, /^## \[v0\.6\.0\]/m);
  assert.match(changelog, /^## \[v0\.7\.0\]/m);
  assert.match(changelog, /^## \[v0\.7\.1\]/m);
  assert.match(roadmap, /\*\*v0\.6\.0\*\*.*출시 완료/);
  assert.match(roadmap, /\*\*v0\.7\.0\*\*.*출시 완료/);
  assert.match(roadmap, /\*\*v0\.7\.1\*\*.*출시 후보\(RC\) 완료/);

  for (const asset of [
    "./css/home-insights.css?v=v060",
    "./css/exercise-analysis.css?v=v060",
    "./js/config.js?v=v071",
    "./js/workout-ui.js?v=v071",
    "./js/analysis-ui.js?v=v060",
    "./js/app.js?v=v070",
    "./js/auth.js?v=v060",
    "./js/home-insights.js?v=v060",
    "./js/restore.js?v=v060",
    "./js/app-health.js?v=v060"
  ]) {
    assert.ok(sw.includes(asset), `sw.js missing ${asset}`);
    assert.ok(html.includes(asset), `index.html missing ${asset}`);
  }
  assert.ok(sw.includes("./js/analysis.js?v=v060"), "sw.js missing ./js/analysis.js?v=v060");

  const schemaChecks = rules.match(/request\.resource\.data\.schemaVersion\s*==\s*\d+/g) || [];
  assert.ok(schemaChecks.length >= 10);
  for (const check of schemaChecks) {
    assert.match(check, /==\s*1$/);
  }
});

test("v0.6.0 RC formats all large volumes consistently in comma-separated kg with no ton abbreviation", () => {
  const homeInsights = read("js/home-insights.js");
  const analysisUi = read("js/analysis-ui.js");
  const analysisCharts = read("js/analysis-charts.js");

  assert.doesNotMatch(homeInsights, /\}톤/);
  assert.doesNotMatch(analysisUi, /\}톤/);
  assert.doesNotMatch(analysisCharts, /\$\{tons\}t/);

  // Verify analysisCharts.formatPeriodDelta outputs comma-separated kg for 13,600 and 125,400
  const app = {};
  const ctx = vm.createContext({
    window: { JYMLog: app },
    Date, Math, Number, String, Array, Object, Set, Boolean, console
  });
  vm.runInContext(analysisCharts, ctx);
  assert.equal(
    app.analysisCharts.formatPeriodDelta({ current: 13600, previous: 0, delta: 13600, ratePct: null }, "volume").text,
    "비교 기준 없음"
  );
  assert.equal(
    app.analysisCharts.formatPeriodDelta({ current: 23600, previous: 10000, delta: 13600, ratePct: 136 }, "volume").text,
    "+13,600kg (+136%)"
  );
  assert.equal(
    app.analysisCharts.formatPeriodDelta({ current: 225400, previous: 100000, delta: 125400, ratePct: 125.4 }, "volume").text,
    "+125,400kg (+125%)"
  );
});
