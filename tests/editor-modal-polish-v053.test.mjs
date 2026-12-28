import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("v0.5.3 version, SW cache, pwa_smoke, CHANGELOG, and schemaVersion stay aligned (updated for v0.7.0)", () => {
  const config = read("js/config.js");
  const sw = read("sw.js");
  const html = read("index.html");
  const pwaSmoke = read("tools/pwa_smoke.py");
  const changelog = read("CHANGELOG.md");
  const rules = read("firestore.rules");

  assert.match(config, /version:\s*"v0\.7\.1"/);
  assert.match(sw, /const CACHE_NAME = "jym-log-v0\.7\.1";/);
  assert.match(sw, /\.\/css\/modal-system\.css\?v=v053/);
  assert.match(html, /\.\/css\/modal-system\.css\?v=v053/);
  assert.match(sw, /\.\/css\/custom-select\.css\?v=v053/);
  assert.match(html, /\.\/css\/custom-select\.css\?v=v053/);
  assert.match(sw, /\.\/js\/custom-select\.js\?v=v053/);
  assert.match(html, /\.\/js\/custom-select\.js\?v=v053/);
  assert.match(pwaSmoke, /jym-log-v0\.5\.2/);
  assert.match(pwaSmoke, /jym-log-v0\.5\.3/);
  assert.match(pwaSmoke, /jym-log-v0\.6\.0/);
  assert.match(pwaSmoke, /jym-log-v0\.7\.0/);
  assert.match(pwaSmoke, /jym-log-v0\.7\.1/);
  assert.match(changelog, /^## \[v0\.5\.3\]/m);
  assert.match(changelog, /^## \[v0\.6\.0\]/m);
  assert.match(changelog, /^## \[v0\.7\.0\]/m);
  assert.match(changelog, /^## \[v0\.7\.1\]/m);

  const schemaChecks = rules.match(/request\.resource\.data\.schemaVersion\s*==\s*\d+/g) || [];
  assert.ok(schemaChecks.length >= 10);
  for (const check of schemaChecks) {
    assert.match(check, /==\s*1$/);
  }
});

test("v0.5.3 exerciseEditorModal splits into Basic and Advanced tabs with fixed footer", () => {
  const html = read("index.html");
  const modalStart = html.indexOf('id="exerciseEditorModal"');
  const modalEnd = html.indexOf('id="syncConflictModal"');
  assert.ok(modalStart > 0 && modalEnd > modalStart);
  const modalHtml = html.slice(modalStart, modalEnd);

  assert.match(modalHtml, /data-modal-variant="editor"/);
  assert.match(modalHtml, /id="exerciseEditorTabs"[^>]*role="tablist"/);
  assert.match(modalHtml, /id="exerciseEditorTabBasic"[^>]*data-editor-tab="basic"[^>]*>\s*기본 설정\s*</);
  assert.match(modalHtml, /id="exerciseEditorTabAdvanced"[^>]*data-editor-tab="advanced"[^>]*>\s*증량 · 세트별\s*</);
  assert.match(modalHtml, /<form id="exerciseEditorForm" novalidate>/);

  const basicStart = modalHtml.indexOf('id="exerciseEditorPanelBasic"');
  const advStart = modalHtml.indexOf('id="exerciseEditorPanelAdvanced"');
  const footerStart = modalHtml.indexOf('class="exercise-editor-footer"');
  assert.ok(basicStart > 0 && advStart > basicStart && footerStart > advStart);

  const basicPanel = modalHtml.slice(basicStart, advStart);
  const advPanel = modalHtml.slice(advStart, footerStart);
  const footer = modalHtml.slice(footerStart);

  // Basic tab keeps collapsible catalog + core fields
  assert.match(basicPanel, /<details class="exercise-catalog-details" id="exerciseCatalogDetails">/);
  assert.match(basicPanel, /id="exerciseCatalogSummaryChip"/);
  for (const id of ["exerciseNameInput", "exerciseEquipmentInput", "exercisePrimaryBodyPartInput", "exerciseWeightInput", "exerciseSetsInput", "exerciseMinRepsInput", "exerciseMaxRepsInput", "exerciseRestInput"]) {
    assert.ok(basicPanel.includes(`id="${id}"`), `Basic panel should contain #${id}`);
  }
  assert.ok(!basicPanel.includes('id="exerciseSetPlansSection"'));
  assert.ok(!basicPanel.includes('id="exerciseStageEditor"'));

  // Advanced tab keeps progression & per-set controls
  for (const id of ["exerciseGoalInput", "exerciseTypeInput", "exerciseRecommendationMode", "exerciseIncrementKind", "exerciseIncrementInput", "exerciseIncrementPreview", "exerciseSuccessRuleField", "exerciseRequiredSuccessesInput", "exerciseStageEditor", "exerciseSetPlansSection", "exerciseSetModeInput", "exerciseSetPlanList"]) {
    assert.ok(advPanel.includes(`id="${id}"`), `Advanced panel should contain #${id}`);
  }

  // Fixed footer keeps delete / cancel / save buttons together
  assert.match(footer, /id="deleteExerciseEditorBtn"/);
  assert.match(footer, /id="cancelExerciseEditorBtn"/);
  assert.match(footer, /id="saveExerciseEditorBtn"/);
});

test("v0.5.3 modal-system.css unifies all modals, native dialog, z-index layers, and dark tokens", () => {
  const html = read("index.html");
  const modalCss = read("css/modal-system.css");
  const selectCss = read("css/custom-select.css");
  const selectJs = read("js/custom-select.js");
  const layerJs = read("js/layer-manager.js");

  // Every modal has data-modal-variant assigned
  const variantExpectations = {
    appDialogModal: "dialog",
    cancelWorkoutModal: "dialog",
    confirmSetDeleteModal: "dialog",
    leaveWorkoutModal: "dialog",
    fatigueModal: "sheet",
    homeRoutineSheetModal: "sheet",
    workoutMoreModal: "sheet",
    sessionPlanModal: "sheet",
    exerciseEditorModal: "editor",
    sessionExercisePickerModal: "editor",
    syncConflictModal: "editor",
    appErrorModal: "editor"
  };

  for (const [id, variant] of Object.entries(variantExpectations)) {
    const tagMatch = html.match(new RegExp(`<div[^>]*id="${id}"[^>]*>`));
    assert.ok(tagMatch, `Missing modal #${id}`);
    assert.ok(
      tagMatch[0].includes(`data-modal-variant="${variant}"`),
      `#${id} should have data-modal-variant="${variant}"`
    );
  }

  // Modal system stylesheet is loaded last in index.html
  const lastStylesheet = [...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].at(-1)?.[1];
  assert.equal(lastStylesheet, "./css/modal-system.css?v=v053");

  // Strict z-index layering hierarchy
  const navZ = Number(modalCss.match(/#bottomNav\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);
  const baseModalZ = Number(modalCss.match(/\.exercise-editor-modal\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);
  const urgentModalZ = Number(modalCss.match(/\.app-error-modal\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);
  const appDialogZ = Number(modalCss.match(/#appDialogModal\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);
  const selectZ = Number(selectCss.match(/\.custom-select-popover\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);
  const toastZ = Number(modalCss.match(/\.toast\s*\{[^}]*z-index:\s*(\d+)/)?.[1]);

  assert.ok(navZ < baseModalZ && baseModalZ < urgentModalZ && urgentModalZ < appDialogZ && appDialogZ < selectZ && selectZ < toastZ,
    `Unexpected z-index order: nav=${navZ}, base=${baseModalZ}, urgent=${urgentModalZ}, dialog=${appDialogZ}, select=${selectZ}, toast=${toastZ}`
  );

  // Native <dialog> uses unified CSS variables
  assert.match(modalCss, /#exerciseGuideDialog\s*\{[^}]*var\(--modal-surface\)/);
  assert.match(modalCss, /#exerciseGuideDialog::backdrop\s*\{[^}]*var\(--modal-backdrop\)/);
  assert.match(modalCss, /@media \(prefers-reduced-motion: reduce\)/);

  // Custom select & layerManager Escape guards
  assert.match(selectJs, /isOpen/);
  assert.match(selectJs, /visualViewport/);
  assert.match(selectJs, /absorbOutsideClick/);
  assert.match(layerJs, /window\.JYMLog\.customSelect\?\.isOpen\?\.\(\)/);

  // Inline light-mode hardcoding and undefined variable fixed
  assert.doesNotMatch(html, /id="elapsed"[^>]*style="background:#fff/);
  assert.doesNotMatch(html, /color:\s*var\(--ink\)/);
});

test("v0.5.3 routine screen puts #routineList before collapsible info & schedule details", () => {
  const html = read("index.html");
  const routineStart = html.indexOf('id="screen-routine"');
  const routineEnd = html.indexOf('id="screen-settings"');
  assert.ok(routineStart > 0 && routineEnd > routineStart);
  const routineHtml = html.slice(routineStart, routineEnd);

  const listIdx = routineHtml.indexOf('id="routineList"');
  const infoIdx = routineHtml.indexOf('id="routineInfoDetails"');
  const scheduleIdx = routineHtml.indexOf('id="routineScheduleDetails"');
  const programIdx = routineHtml.indexOf('id="programPanel"');

  assert.ok(listIdx > 0 && infoIdx > listIdx && scheduleIdx > infoIdx && programIdx > scheduleIdx);
  assert.match(routineHtml, /<details[^>]*id="routineInfoDetails"/);
  assert.match(routineHtml, /<details[^>]*id="routineScheduleDetails"/);
  assert.doesNotMatch(routineHtml, /<details[^>]*id="routineInfoDetails"[^>]*\bopen\b/);
  assert.doesNotMatch(routineHtml, /<details[^>]*id="routineScheduleDetails"[^>]*\bopen\b/);
});

test("v0.5.3 global rounded inputs & shared reorder-motion assets are registered", () => {
  const html = read("index.html");
  const sw = read("sw.js");
  const modalCss = read("css/modal-system.css");
  const reorderCss = read("css/reorder-motion.css");
  const routineUi = read("js/routine-ui.js");
  const workoutUi = read("js/workout-ui.js");

  assert.match(html, /\.\/css\/reorder-motion\.css\?v=v053/);
  assert.match(html, /\.\/js\/reorder-motion\.js\?v=v053/);
  assert.match(sw, /\.\/css\/reorder-motion\.css\?v=v053/);
  assert.match(sw, /\.\/js\/reorder-motion\.js\?v=v053/);
  assert.match(sw, /\.\/js\/workout\.js\?v=v071/);
  assert.match(sw, /\.\/js\/workout-ui\.js\?v=v071/);

  // Global rounded input styling
  assert.match(modalCss, /--border:\s*var\(--line\)/);
  assert.match(modalCss, /appearance:\s*none;/);
  assert.match(modalCss, /border-radius:\s*14px;/);
  assert.match(modalCss, /::-webkit-search-cancel-button/);

  // Shared reorder-motion styling & reduced motion
  assert.match(reorderCss, /touch-action:\s*none;/);
  assert.match(reorderCss, /position:\s*fixed\s*!important;/);
  assert.match(reorderCss, /@media \(prefers-reduced-motion: reduce\)/);

  // Wired into #routineList, #exerciseStageList, #setList, #sessionPlanList
  assert.match(routineUi, /reorderMotion\?\.attachDrag\(routineListElement/);
  assert.match(routineUi, /reorderMotion\?\.attachDrag\(exerciseStageList/);
  assert.match(workoutUi, /reorderMotion\?\.attachDrag\(setList/);
  assert.match(workoutUi, /reorderMotion\?\.attachDrag\(sessionPlanList/);
  assert.match(workoutUi, /session-plan-drag-handle/);
});

test("workout.reorderSessionEntry reorders entries, clamps bounds, and sets modified flag", () => {
  const store = new Map();
  const storage = {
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
  const ctx = {
    console, Date, Math, JSON, Number, String, Boolean, Array, Object, Set, Map, RegExp, Intl,
    setTimeout: (fn) => setTimeout(fn, 0),
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    localStorage: storage,
    window: null,
    JYMLog: {
      config: { version: "v0.5.3", locale: "ko-KR", timezone: "Asia/Seoul" },
      storage
    },
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read("js/progression-policy.js"), ctx);
  vm.runInContext(read("js/workout.js"), ctx);
  const workout = ctx.window.JYMLog.workout;

  workout.beginWorkout();
  const initial = workout.getSessionEntries().map((e) => e.entryId);
  assert.ok(initial.length >= 3, "expected at least 3 default exercises");

  // Same index is a no-op
  assert.equal(workout.reorderSessionEntry(initial[0], 0), false);
  // Unknown id is a no-op
  assert.equal(workout.reorderSessionEntry("missing-id", 1), false);

  // Move index 0 to index 2
  assert.equal(workout.reorderSessionEntry(initial[0], 2), true);
  const after1 = workout.getSessionEntries().map((e) => e.entryId);
  assert.equal(after1[2], initial[0]);
  assert.equal(after1[0], initial[1]);
  assert.equal(workout.getSessionPlan().modified, true);

  // Clamp high target index to last item
  assert.equal(workout.reorderSessionEntry(after1[0], 999), true);
  const after2 = workout.getSessionEntries().map((e) => e.entryId);
  assert.equal(after2[after2.length - 1], after1[0]);

  // Clamp negative target index to 0
  assert.equal(workout.reorderSessionEntry(after2[after2.length - 1], -5), true);
  const after3 = workout.getSessionEntries().map((e) => e.entryId);
  assert.equal(after3[0], after1[0]);
});
