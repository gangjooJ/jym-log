import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (relPath) => fs.readFileSync(path.join(ROOT, relPath), "utf8");

function loadAnalysisCharts() {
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
    console
  });
  vm.runInContext(read("js/analysis-charts.js"), ctx);
  return app.analysisCharts;
}

test("analysisCharts formats duration, period deltas, trend changes, and volume status", () => {
  const charts = loadAnalysisCharts();

  assert.equal(charts.formatDurationMinutes(null), "—");
  assert.equal(charts.formatDurationMinutes(0), "—");
  assert.equal(charts.formatDurationMinutes(42), "1분 미만");
  assert.equal(charts.formatDurationMinutes(3300), "55분");

  const plain = (value) => JSON.parse(JSON.stringify(value));

  // 0/null denominator -> 비교 기준 없음
  assert.deepEqual(
    plain(charts.formatPeriodDelta({ current: 3, previous: 0, delta: 3, ratePct: null }, "sessions")),
    { text: "비교 기준 없음", trend: "neutral" }
  );
  assert.deepEqual(
    plain(charts.formatPeriodDelta({ current: 3, previous: null, delta: null, ratePct: null }, "sets")),
    { text: "비교 기준 없음", trend: "neutral" }
  );
  assert.deepEqual(
    plain(charts.formatPeriodDelta({ current: 4, previous: 2, delta: 2, ratePct: 100 }, "sessions")),
    { text: "+2회 (+100%)", trend: "up" }
  );
  assert.deepEqual(
    plain(charts.formatPeriodDelta({ current: 15, previous: 20, delta: -5, ratePct: -25 }, "sets")),
    { text: "-5세트 (-25%)", trend: "down" }
  );
  assert.deepEqual(
    plain(charts.formatPeriodDelta({ current: 30000, previous: 18000, delta: 12000, ratePct: 66.7 }, "volume")),
    { text: "+12,000kg (+67%)", trend: "up" }
  );
  assert.deepEqual(
    plain(charts.formatPeriodDelta({ current: 4200, previous: 3000, delta: 1200, ratePct: 40 }, "volume")),
    { text: "+1,200kg (+40%)", trend: "up" }
  );
  assert.deepEqual(
    plain(charts.formatPeriodDelta({ current: 3600, previous: 3000, delta: 600, ratePct: 20 }, "duration")),
    { text: "+10분", trend: "up" }
  );
  assert.deepEqual(
    plain(charts.formatPeriodDelta({ current: 3000, previous: 3000, delta: 0, ratePct: 0 }, "duration")),
    { text: "직전과 동일", trend: "neutral" }
  );

  // Trend change strip
  assert.deepEqual(
    plain(charts.formatTrendChange({ start: null, latest: 100, delta: null, ratePct: null }, "estimatedOneRm")),
    { text: "비교 기준 부족", trend: "neutral" }
  );
  assert.deepEqual(
    plain(charts.formatTrendChange({ start: 100, latest: 100, delta: 0, ratePct: 0 }, "estimatedOneRm")),
    { text: "변화 없음 (0%)", trend: "neutral" }
  );
  assert.deepEqual(
    plain(charts.formatTrendChange({ start: 90, latest: 100, delta: 10, ratePct: 11.1 }, "estimatedOneRm")),
    { text: "+10kg (+11.1%)", trend: "up" }
  );
  assert.deepEqual(
    plain(charts.formatTrendChange({ start: 2000, latest: 1800, delta: -200, ratePct: -10 }, "workingVolume")),
    { text: "-200kg (-10%)", trend: "down" }
  );

  // Body part status meta
  assert.deepEqual(plain(charts.getVolumeStatusMeta("low")), { key: "low", label: "부족" });
  assert.deepEqual(plain(charts.getVolumeStatusMeta("optimal")), { key: "optimal", label: "적정" });
  assert.deepEqual(plain(charts.getVolumeStatusMeta("high")), { key: "high", label: "고볼륨" });
});

test("analysisCharts builds valid SVG trend model for empty, single, and multi-point deload/PR series", () => {
  const charts = loadAnalysisCharts();

  assert.deepEqual(JSON.parse(JSON.stringify(charts.buildTrendChartModel([], "estimatedOneRm"))), { empty: true });
  assert.equal(charts.renderTrendChartSvg({ empty: true }), "");

  // 1-point safety (no NaN, centered x)
  const single = charts.buildTrendChartModel(
    [
      {
        completedAtMillis: Date.UTC(2026, 11, 10),
        estimatedOneRm: 100,
        topWeight: 85,
        workingVolume: 1200,
        isDeload: false,
        isPr: true,
        topSet: { weight: 85, reps: 5, rir: 1 }
      }
    ],
    "estimatedOneRm"
  );
  assert.equal(single.empty, false);
  assert.equal(single.coords.length, 1);
  assert.ok(Number.isFinite(single.coords[0].x));
  assert.ok(Number.isFinite(single.coords[0].y));
  assert.equal(single.activeIndex, 0);

  // Multi-point with deload + PR
  const base = Date.UTC(2026, 9, 1);
  const day = 24 * 60 * 60 * 1000;
  const points = [0, 7, 14, 21, 28, 35, 42].map((d, i) => ({
    completedAtMillis: base + d * day,
    estimatedOneRm: i === 4 ? 78 : 95 + i * 2.5,
    topWeight: i === 4 ? 65 : 80 + i * 2.5,
    workingVolume: i === 4 ? 900 : 1600 + i * 150,
    isDeload: i === 4,
    isPr: i === 0 || i === 6,
    topSet: { weight: i === 4 ? 65 : 80 + i * 2.5, reps: 5, rir: i === 4 ? 4 : 1 }
  }));

  const model = charts.buildTrendChartModel(points, "estimatedOneRm", 4);
  assert.equal(model.empty, false);
  assert.equal(model.activeIndex, 4);
  assert.equal(model.hasDeload, true);
  assert.equal(model.hasPr, true);
  assert.ok(model.xLabels.length <= 5);
  assert.equal(model.segments.filter((s) => s.isDeloadSegment).length, 2);

  const svg = charts.renderTrendChartSvg(model);
  assert.match(svg, /<svg class="analysis-trend-svg"/);
  assert.match(svg, /class="analysis-trend-line is-deload"/);
  assert.match(svg, /<polygon class="analysis-trend-marker is-deload"/);
  assert.match(svg, /<circle class="analysis-trend-marker is-pr"/);
  assert.match(svg, /class="analysis-trend-halo"/);
  assert.match(svg, /data-point-index="4"/);
  assert.doesNotMatch(svg, /NaN/);

  const tooltip = charts.formatPointTooltip(points[4], "estimatedOneRm");
  assert.equal(tooltip.isDeload, true);
  assert.equal(tooltip.valueText, "78kg");
  assert.equal(tooltip.topSetText, "65kg × 5회 · RIR 4");
});

test("v0.6.0 Bundle 2 markup, asset registration, engine wiring, and frozen version/schema invariants", () => {
  const html = read("index.html");
  const sw = read("sw.js");
  const config = read("js/config.js");
  const rules = read("firestore.rules");
  const analysisUI = read("js/analysis-ui.js");

  // Version and SW cache aligned with v0.6.0 RC; schemaVersion stays 1
  assert.match(config, /version:\s*"v0\.6\.0"/);
  assert.match(sw, /const CACHE_NAME = "jym-log-v0\.6\.0";/);
  const schemaChecks = rules.match(/request\.resource\.data\.schemaVersion\s*==\s*\d+/g) || [];
  assert.ok(schemaChecks.length >= 10);
  for (const check of schemaChecks) {
    assert.match(check, /==\s*1$/);
  }

  // New helper registered in both index.html and sw.js APP_SHELL
  assert.match(html, /src="\.\/js\/analysis-charts\.js"/);
  assert.match(sw, /"\.\/js\/analysis-charts\.js"/);

  // modal-system.css remains the last stylesheet
  const lastStylesheet = [...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].at(-1)?.[1];
  assert.equal(lastStylesheet, "./css/modal-system.css?v=v053");

  // #screen-analysis 2-tab layout with zero decorative h1
  const start = html.indexOf('id="screen-analysis"');
  const end = html.indexOf('id="screen-routine"');
  assert.ok(start > 0 && end > start);
  const analysisHtml = html.slice(start, end);

  assert.doesNotMatch(analysisHtml, /<h1[\s>]/);
  for (const id of [
    "analysisViewTabs",
    "analysisTabReport",
    "analysisTabExercise",
    "analysisPanelReport",
    "analysisPanelExercise",
    "analysisReportPeriodToggle",
    "analysisReportDeloadBadge",
    "analysisAvgDuration",
    "analysisBodyPartCard",
    "analysisBodyPartList",
    "analysisBodyPartEmpty",
    "analysisProgramBlockCard",
    "analysisExerciseSelector",
    "analysisPrBadge",
    "analysisMetricSelector",
    "analysisRangeSelector",
    "analysisTrendSummaryStrip",
    "analysisPointTooltip",
    "analysisTrendChart",
    "analysisPrTimelineCard",
    "analysisPrTimelineList"
  ]) {
    assert.ok(analysisHtml.includes(`id="${id}"`), `Missing #${id} in #screen-analysis`);
  }
  assert.match(analysisHtml, /id="analysisProgramBlockCard"[^>]*hidden/);
  assert.match(analysisHtml, /data-trend-range="4w"/);
  assert.match(analysisHtml, /data-trend-range="12w"/);
  assert.match(analysisHtml, /data-trend-range="all"/);

  // Controller wires analytics-engine + loadAllWorkoutSessionsForAnalysis + auto-tab on selectExercise
  assert.match(analysisUI, /loadAllWorkoutSessionsForAnalysis/);
  assert.match(analysisUI, /computeWeeklyReport/);
  assert.match(analysisUI, /computePeriodSummary/);
  assert.match(analysisUI, /computeBodyPartVolume/);
  assert.match(analysisUI, /computeExerciseTrend/);
  assert.match(analysisUI, /computeProgramBlockSummary/);
  assert.match(analysisUI, /function selectExercise\([\s\S]*?setActiveTab\("exercise"\)/);
});
