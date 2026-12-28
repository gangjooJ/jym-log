"""Touch regression check for the routine editor. All requests are fulfilled in memory."""
from pathlib import Path
from urllib.parse import urlsplit
import argparse
import mimetypes
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "http://127.0.0.1:8777"
MODULES = ("config", "layer-manager", "reorder-motion", "app-dialog", "storage", "exercise-catalog", "exercise-guides", "exercise-guide-ui", "exercise-catalog-ui",
           "numeric-scrubber", "custom-select", "progression-policy", "workout", "progression-engine", "routine-ui", "workout-ui", "history-ui")
VIEWS = {"chromium": [(360, 800), (412, 915)], "webkit": [(375, 812), (390, 844)]}


def fixture():
    html, separator, _ = (ROOT / "index.html").read_text(encoding="utf8").partition(
        '<script src="./js/config.js')
    assert separator, "Check script order in index.html"
    html += "".join(f'<script src="./js/{name}.js"></script>' for name in MODULES)
    return html + """
    <script>
    document.querySelector("#authScreen").remove();
    document.querySelector("#mainApp").classList.remove("hidden");
    document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === "screen-routine"));
    const app = window.JYMLog;
    app.routines = {
      async updateActiveRoutineExercise(index, draft) {
        const options = draft.incrementKind === "list" ? app.progressionPolicy.weightOptions(draft.availableWeights,Number(draft.weight)) : null;
        const increment = options ? options.step : app.progressionPolicy.equipmentStep(draft.incrementKind, Number(draft.incrementUnit));
        if (increment == null || Number(draft.increment) !== increment) throw Error("Wrong step");
        Object.assign(app.workout.exercises[index], { increment, availableWeights: options?.values, incrementKind: draft.incrementKind, goal: draft.goal });
        app.workout.exercises[index].progressionPolicy.recommendationMode = draft.recommendationMode;
        window.testSaved = {index, increment, kind: draft.incrementKind};
      },
      async applyActiveRoutineProgressionTransition(index, transition) {
        const ex = app.workout.exercises[index];
        if (!transition.sessionId || transition.recommendationKey !== app.progressionPolicy.recommendationKey(ex)) throw Error("Invalid recommendation");
        window.applied = transition;
        ex.lastRecommendationSession = transition.sessionId;
        ex.weight = transition.nextWeight;
      }
    };
    app.routineUI.initialize();
    </script></body></html>"""


def serve(route):
    url = urlsplit(route.request.url)
    if url.netloc != urlsplit(ORIGIN).netloc:
        return route.abort()
    if url.path.endswith("/firebase-firestore.js"):
        return route.fulfill(content_type="text/javascript", headers={"Access-Control-Allow-Origin": ORIGIN},
                             body="""
        export const collection = () => ({}), doc = collection,
                     query = collection, orderBy = collection, limit = collection, startAfter = collection;
        export async function getDoc() {
          return {exists: () => true, id:"test-session", data: () => window.testSession};
        }
        export const Timestamp = {fromMillis: value => value}, serverTimestamp = () => 1;
        export async function setDoc(ref, payload) { window.testSession = structuredClone(payload); }
        export async function getDocs() {
          if (window.simulateFailure) throw Error("offline");
          return { docs: window.testHistory };
        }
        """)
    if url.path == "/js/firebase-client.js":
        return route.fulfill(content_type="text/javascript",
            body='export const auth = {currentUser:{uid:"test"}}, db = {};')
    if url.path == "/":
        return route.fulfill(content_type="text/html; charset=utf-8", body=fixture())
    path = (ROOT / url.path.lstrip("/")).resolve()
    if not path.is_relative_to(ROOT) or not path.is_file():
        return route.fulfill(status=404)
    route.fulfill(content_type=mimetypes.guess_type(path)[0] or "application/octet-stream",
                  body=path.read_bytes().replace(b"https://www.gstatic.com/firebasejs/", b"/mock-firebase/") if path.suffix == ".js" else path.read_bytes())


def check(browser, engine, width, height, output):
    page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=True,
                            has_touch=True, locale="ko-KR", service_workers="block", offline=engine=="chromium", reduced_motion="reduce")
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.route("**/*", serve)
    try:
        page.goto(ORIGIN + "/")
        edit = page.locator('[data-edit-exercise-index="0"]')
        edit.tap()
        modal = page.locator("#exerciseEditorModal")
        expect(modal).to_be_visible()
        assert not page.locator("#exerciseGuideDialog iframe").count()
        catalog_details = page.locator("#exerciseCatalogDetails")
        if catalog_details.evaluate("el => !el.open"):
            catalog_details.locator("> summary").tap()
        search=page.locator("#exerciseCatalogSearchInput")
        search.fill("벤치프레스")
        filt=page.locator("#exerciseCatalogEquipmentFilter")
        filt.select_option("machine")
        assert not page.locator(".exercise-catalog-result-row [data-guide-id]").count()
        filt.select_option("dumbbell")
        page.locator('[data-guide-id="dumbbell-bench"]').tap()
        guide=page.frame_locator("#exerciseGuideDialog iframe")
        expect(guide.locator("h1")).to_have_text("벤치프레스")
        expect(guide.locator('[data-equipment="dumbbell"]')).to_have_attribute("aria-pressed","true")
        guide.locator('[data-equipment="cable"]').tap()
        expect(guide.locator("#category")).to_contain_text("케이블")
        expect(guide.locator("nav")).to_be_hidden()
        expect(guide.locator("#phase")).to_have_text("수축")
        assert len(guide.locator("canvas").screenshot())>9000
        page.screenshot(path=output / f"{engine}-{width}-guide.png")
        page.keyboard.press("Escape")
        expect(page.locator("#exerciseGuideDialog")).to_be_hidden()
        expect(modal).to_be_visible()
        expect(search).to_have_value("벤치프레스")
        expect(filt).to_have_value("dumbbell")
        page.locator('[data-template-id="bench-press"]').tap()
        expect(page.locator("#exerciseEquipmentInput")).to_have_value("dumbbell")
        page.locator("#exerciseEquipmentInput").select_option("barbell")
        search.fill("")
        filt.select_option("all")
        page.locator("#exerciseEditorTabAdvanced").tap()
        kind = page.locator("#exerciseIncrementKind")
        expect(kind).to_have_value("direct")
        goal = page.locator("#exerciseGoalInput")
        expect(goal).to_have_value("unspecified")
        goal.select_option("strength")
        mode_picker = page.locator("#exerciseRecommendationMode")
        expect(mode_picker).to_have_value("legacy")
        mode_picker.select_option("adaptive")
        preview = page.locator("#exerciseIncrementPreview")
        field = page.locator("#exerciseIncrementInput")
        picker = field.locator("..").locator(".numeric-scrubber-picker")
        for mode, unit, target in (("plates", "2.5", 85), ("dumbbell", "2.5", 82.5),
                                   ("cable", "6", 86), ("machine", "10", 90),
                                   ("plates", "1.25", 82.5)):
            kind.select_option(mode)
            picker.tap()
            field.fill(unit)
            field.blur()
            expect(preview).to_contain_text(f"80 → {target}kg")
            assert page.locator(".exercise-editor-sheet").evaluate(
                "s => s.scrollWidth <= s.clientWidth + 1"), "Horizontal overflow"
        weight = page.locator("#exerciseWeightInput")
        kind.select_option("list")
        weights = page.locator("#exerciseWeightList")
        weights.fill("75 82.5 90")
        expect(preview).to_contain_text("목표 중량")
        weights.fill("90, 82.5, 80, 75, 80")
        expect(preview).to_contain_text("4단계")
        page.locator("#exerciseEditorTabBasic").tap()
        for direction, value in [(1, "82.5"), (1, "90"), (1, "90"), (-1, "82.5"), (-1, "80"), (-1, "75"), (1, "80")]:
            weight.locator("..").locator(f'[data-step-direction="{direction}"]').tap()
            expect(weight).to_have_value(value)
            if value == "90":
                page.locator("#exerciseEditorTabAdvanced").tap()
                expect(preview).to_contain_text("최고 중량")
                page.locator("#exerciseEditorTabBasic").tap()
        page.locator("#saveExerciseEditorBtn").tap()
        expect(modal).to_be_hidden()
        edit.tap()
        page.locator("#exerciseEditorTabAdvanced").tap()
        expect(kind).to_have_value("list")
        expect(weights).to_have_value("75, 80, 82.5, 90")
        expect(preview).to_contain_text("80 → 82.5kg")
        assert modal.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
        kind.select_option("plates")
        picker.tap()
        field.fill("1.25")
        field.blur()
        page.locator("#exerciseEditorTabBasic").tap()
        weight.locator("..").locator('[data-step-direction="1"]').tap()
        expect(weight).to_have_value("82.5")
        weight.locator("..").locator('[data-step-direction="-1"]').tap()
        expect(weight).to_have_value("80")
        page.locator("#saveExerciseEditorBtn").tap()
        expect(modal).to_be_hidden()
        assert page.evaluate("window.testSaved") == {"index": 0, "kind": "plates", "increment": 2.5}
        edit.tap()
        page.locator("#exerciseEditorTabAdvanced").tap()
        expect(kind).to_have_value("plates")
        expect(goal).to_have_value("strength")
        expect(mode_picker).to_have_value("adaptive")
        expect(field).to_have_value("1.25")
        expect(preview).to_contain_text("80 → 82.5kg")
        preview.scroll_into_view_if_needed()
        clipped = modal.locator(".numeric-scrubber-item.is-selected").evaluate_all("""
            items => items.filter(el => {
              const box = el.closest('.numeric-scrubber-picker').getBoundingClientRect();
              const text = document.createRange();
              text.selectNodeContents(el);
              const r = text.getBoundingClientRect();
              return box.width > 0 && (r.left < box.left - 1 || r.right > box.right + 1);
            }).map(el => el.textContent.trim())
        """)
        assert not clipped, f"Selected values clipped: {clipped}"
        comparison = page.evaluate("""async () => {
          await import("./js/history.js");
          const {history, workout, progressionPolicy} = window.JYMLog;
          const ex = workout.exercises[0];
          const snap = progressionPolicy.createSnapshot(ex);
          window.testHistory = [20, 10].map(t => ({
            id: String(t),
            data: () => ({
              routineId:ex.routineId, userId:"test", startedAtMillis:t-1, completedAtMillis:t,
              exercises:[{exerciseId:ex.id, routineExerciseId:ex.routineExerciseId,
                equipment:ex.equipment, progressionSnapshot:snap,
                sets:Array.from({length:5}, () => ({weight:80,reps:6,done:true,kind:"work"}))}]
            })
          }));
          const result = await history.compareProgression("20",ex);
          window.simulateFailure = true;
          const offline = await history.compareProgression("20",ex);
          return [result.legacy?.nextWeight, result.candidate.nextWeight,
                  offline.candidate.reason, ex.weight];
        }""")
        assert comparison == [82.5, 82.5, "history-unavailable", 80], comparison
        page.screenshot(path=output / f"{engine}-{width}-editor.png")
        page.locator("#closeExerciseEditorBtn").tap()
        expect(modal).to_be_hidden()
        page.evaluate("""() => {
          document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active",s.id==="screen-workout"));
          window.JYMLog.workout.beginWorkout();
          const w = window.JYMLog.workout;
          for(const [i,weight,reps] of [[0,40,10],[1,85,5],[2,70,8]]) {
            w.updateSet(0,i,"weight",weight);
            w.updateSet(0,i,"reps",reps);
          }
          window.JYMLog.workoutUI.initialize();
          window.JYMLog.workoutUI.renderWorkout();
        }""")
        expect(page.locator("#workoutGoal")).to_have_text("근력 향상")
        state=page.evaluate("JSON.stringify(JYMLog.workout.state)")
        page.locator("#workoutGuide").tap()
        expect(guide.locator("h1")).to_have_text("벤치프레스")
        expect(guide.locator("#phase")).to_have_text("수축")
        expect(guide.locator('[data-equipment="barbell"]')).to_have_attribute("aria-pressed","true")
        guide.locator('[data-equipment="dumbbell"]').tap()
        page.locator("#closeExerciseGuide").tap()
        expect(page.locator("#exerciseGuideDialog iframe")).to_have_count(0)
        assert page.evaluate("JSON.stringify(JYMLog.workout.state)")==state
        toggle = page.locator("#toggleSetOptions")
        kinds = page.locator("#setList [data-detail=kind]")
        rirs = page.locator("#setList [data-detail=rir]")
        expect(kinds.first).to_be_hidden()
        toggle.tap()
        assess=page.locator('[data-detail="maxEffort"]')
        expect(assess).to_be_hidden()
        rirs.last.select_option("0")
        expect(assess).to_be_visible()
        assess.check()
        rirs.last.select_option("1")
        expect(assess).to_be_hidden()
        rirs.last.select_option("0")
        expect(assess).not_to_be_checked()
        assess.check()
        for i, role in enumerate(("warmup", "top", "backoff", "work")):
            expect(kinds.nth(i)).to_have_value("work")
            expect(rirs.nth(i)).to_have_value("")
            kinds.nth(i).select_option(role)
        expect(page.locator("#setOptionsHelp")).to_contain_text("일괄 증량")
        rirs.nth(1).select_option("0")
        rirs.nth(2).select_option("4")
        rirs.nth(3).select_option("2")
        rirs.nth(3).select_option("")
        page.evaluate("""() => {
          const {storage, workout, workoutUI} = window.JYMLog;
          workout.replaceState(storage.load({}), false);
          workoutUI.renderWorkout();
        }""")
        expect(assess).to_be_checked()
        expect(rirs.nth(1)).to_have_value("0")
        expect(rirs.nth(2)).to_have_value("4")
        expect(rirs.nth(3)).to_have_value("")
        toggle.tap()
        expect(page.locator("#setList")).to_contain_text("탑세트 · RPE 10 (RIR 0)")
        expect(page.locator("#setList")).to_contain_text("백오프 · RIR 4+")
        toggle.tap()
        assert page.locator("#setList").evaluate("s => s.scrollWidth <= s.clientWidth + 1")
        saved = page.evaluate("""async () => {
          const {saveCompletedWorkoutSession} = await import("./js/sessions.js");
          const {workout} = window.JYMLog;
          for(let i=0;i<5;i++) workout.toggleSetDone(0,i);
          await saveCompletedWorkoutSession({...workout.state,completed:true,completedAt:Date.now()});
          const e = window.testSession.exercises[0];
          if(e.sets.at(-1).maxEffort!==true)throw Error("Assessment missing");
          return [e.goal,e.progressionSnapshot.goal,e.sets.map(s=>[s.kind,s.rir])];
        }""")
        assert saved == ["strength", "strength", [["warmup", None], ["top", 0],
                         ["backoff", 4], ["work", None], ["work", 0]]], saved
        toggle.scroll_into_view_if_needed()
        await_history = """async () => {
          window.simulateFailure = false;
          await window.JYMLog.historyUI.loadSessionDetail("test-session");
        }"""
        page.evaluate(await_history)
        detail = page.locator("#sessionDetailExerciseList").text_content()
        for text in ("최대 반복 평가", "근력 향상", "워밍업", "탑세트", "RIR 0", "백오프", "RIR 4+", "작업 세트"):
            assert text in detail, detail
        page.screenshot(path=output / f"{engine}-{width}-sets.png")
        page.evaluate("""() => {
          const {workout:w,workoutUI}=window.JYMLog;
          document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("active",s.id==="screen-summary"));
          const sets = Object.fromEntries(window.testHistory[0].data().exercises[0].sets.map((s,i)=>["0-"+i,s]));
          w.replaceState({started:true,completed:true,startedAt:19,completedAt:20,sets},false);
          workoutUI.renderSummary();
        }""")
        btn = page.locator('[data-apply-recommendation-index="0"]')
        expect(btn).to_be_enabled()
        expect(page.locator('#recommendationList .progression-item').first).to_contain_text("82.5kg")
        assert page.locator("#recommendationList").evaluate("el => el.scrollWidth <= el.clientWidth + 1")
        expect(page.locator(".performance-review").first).to_contain_text("추정 1RM 96kg")
        evidence = page.locator("#recommendationList .progression-evidence").first
        evidence.locator("summary").tap()
        expect(evidence).to_contain_text("기록 2회")
        expect(evidence).to_contain_text("6 / 6 / 6 / 6 / 6회")
        expect(evidence).to_contain_text("RIR 미입력")
        expect(page.locator(".current-target").first).to_contain_text("80kg")
        page.locator(".replay-panel summary").tap()
        expect(page.locator(".replay-panel")).to_contain_text("판정 가능 100% (2/2)")
        btn.scroll_into_view_if_needed()
        page.screenshot(path=output / f"{engine}-{width}-recommendation.png")
        btn.tap()
        expect(page.locator("#appDialogModal")).to_be_visible()
        page.locator("#appDialogCancelBtn").tap()
        expect(page.locator("#appDialogModal")).to_be_hidden()
        assert page.evaluate("window.applied===undefined")
        btn.tap()
        expect(page.locator("#appDialogModal")).to_be_visible()
        page.locator("#appDialogConfirmBtn").tap()
        expect(page.locator("#appDialogModal")).to_be_hidden()
        expect(btn).to_be_disabled()
        assert page.evaluate("window.applied.nextWeight") == 82.5
        assert not errors, errors
        print(f"PASS {engine} {width}x{height}")
    finally:
        page.screenshot(path=output / f"{engine}-{width}.png")
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--engine", choices=VIEWS, required=True)
    parser.add_argument("--output", type=Path, default=Path("mobile-results"))
    args = parser.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as playwright:
        browser = getattr(playwright, args.engine).launch(args=["--enable-unsafe-swiftshader"] if args.engine=="chromium" else [])
        for size in VIEWS[args.engine]:
            check(browser, args.engine, *size, args.output)
        browser.close()
