import { adaptiveRecommendation } from "./progression-comparison.js";
import { replayProgression, reportText } from "./progression-replay.js";
const app = window.JYMLog,
  api = app.progressionPolicy;
const $ = (id) => document.getElementById(id);
const configs = {
  barbell: [80, "75, 80, 82.5, 85, 90"],
  dumbbell: [20, "15, 17.5, 20, 25, 30"],
  cable: [60, "48, 54, 60, 66, 72"],
};
let weight, scenario, options, recommendation;
function resetEquipment() {
  [weight, $("weights").value] = configs[$("gear").value];
  render();
}
function choose(mode) {
  scenario = mode;
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.case === mode));
  const stalled = mode === "plateau";
  $("first").value = stalled ? 7 : 8;
  $("last").value = stalled ? 6 : 9;
  $("fatigue").value = stalled ? 5 : 3;
  render();
}
function render() {
  options = api.weightOptions($("weights").value, weight);
  const reps = [+$("first").value, +$("last").value],
    stalled = scenario === "plateau";
  const equipment = $("gear").value;
  $("weight").textContent = weight + " kg";
  $("down").disabled = !options.values.some((n) => n < weight);
  $("up").disabled = !options.values.some((n) => n > weight);
  $("hint").textContent =
    "목표 8 / 8회 · " +
    (stalled
      ? "벤치프레스와 로우 모두 직전 두 회차 7 / 6회, 피로도 4점"
      : scenario === "stop"
        ? "통증으로 운동 중단"
        : "직전 두 회차 8 / 8회 → 8 / 9회") +
    (equipment === "dumbbell" ? " · 한 손 기준" : "");
  $("notice").textContent =
    options.error ||
    (reps.every((n) => Number.isInteger(n) && n > 0 && n < 100) ? "" : "반복 수를 1~99회로 입력하세요.");
  $("result").hidden = !!$("notice").textContent;
  $("report").textContent = "";
  if ($("result").hidden) return;
  const exercises = (stalled ? ["벤치프레스", "벤트오버 로우"] : ["벤치프레스"]).map((name, i) => {
    const id = i ? "barbell-row" : "bench-press";
    return api.normalizeRoutineExercise(
      {
        id,
        templateId: id,
        name,
        equipment,
        weight,
        sets: 2,
        min: 8,
        max: 8,
        incrementKind: "list",
        availableWeights: options.values,
        progressionPolicy: { strategy: "load", recommendationMode: "adaptive", requiredSuccesses: 2 },
      },
      { routineId: "demo", index: i },
    );
  });
  const userId = "sample";
  const sessions = [30, 20, 10].map((t) => ({
    id: String(t),
    userId,
    routineId: "demo",
    startedAtMillis: t - 1,
    completedAtMillis: t,
    stopReason: scenario === "stop" && t === 30 ? "pain" : null,
    fatigue: t === 30 ? +$("fatigue").value : stalled ? 4 : 3,
    exercises: exercises.map((ex, i) => ({
      exerciseId: ex.id,
      routineExerciseId: ex.routineExerciseId,
      name: ex.name,
      equipment,
      progressionSnapshot: api.createSnapshot(ex),
      sets: (t === 30 && !i ? reps : stalled ? [7, 6] : t === 20 ? [8, 9] : [8, 8]).map((n) => ({
        weight,
        reps: n,
        done: true,
        kind: "work",
        rir: 1,
      })),
    })),
  }));
  const list = exercises.map((exercise, exerciseIndex) =>
    adaptiveRecommendation({ app, exercise, exerciseIndex, userId, sessions, sessionId: "30" }),
  );
  recommendation = list[0];
  const review = app.progressionEngine.recoveryReview(list);
  $("label").textContent = {
    increase: "증량 추천",
    hold: "목표 유지",
    review: "검토 필요",
    skip: "추천 보류",
  }[recommendation.action];
  $("target").textContent = recommendation.text;
  $("why").textContent = recommendation.reason;
  $("review").textContent = review
    ? "디로딩 검토 · 두 종목이 3회 연속 정체되고 최근 두 회차 피로도가 4점 이상이에요."
    : recommendation.performance?.plateau
      ? "정체 가능성 · 목표에 3회 연속 미달했어요."
      : "";
  $("apply").hidden = recommendation.action !== "increase";
  $("report").textContent = reportText(replayProgression({ app, userId, sessions }));
}
$("gear").onchange = resetEquipment;
for (const id of ["weights", "first", "last", "fatigue"]) $(id).oninput = render;
$("up").onclick = () => {
  weight = options.values.find((n) => n > weight);
  render();
};
$("down").onclick = () => {
  weight = options.values.filter((n) => n < weight).at(-1);
  render();
};
$("apply").onclick = () => {
  weight = recommendation.nextWeight;
  render();
  $("label").textContent = "샘플에 적용 완료";
  $("target").textContent = weight + "kg · 8 / 8회";
  $("why").textContent = "새 목표가 적용됐어요. 샘플 초기화로 돌아갈 수 있습니다.";
  $("apply").hidden = true;
};
for (const b of document.querySelectorAll("nav button")) b.onclick = () => choose(b.dataset.case);
$("reset").onclick = () => {
  $("gear").value = "barbell";
  resetEquipment();
  choose("pass");
};
$("reset").click();
