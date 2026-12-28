(() => {
  const workout =
    window.JYMLog.workout;

  let exercises = workout.exercises;

const homeRoutineName =
  document.getElementById(
    "homeRoutineName"
  );

const homeRoutineDescription =
  document.getElementById(
    "homeRoutineDescription"
  );

const homeRoutineSets =
  document.getElementById(
    "homeRoutineSets"
  );

const homeRoutineDuration =
  document.getElementById(
    "homeRoutineDuration"
  );

const homeRoutineGoal =
  document.getElementById(
    "homeRoutineGoal"
  );

const homeRoutineGoalLabel =
  document.getElementById(
    "homeRoutineGoalLabel"
  );

const routineNameLabel =
  document.getElementById(
    "routineNameLabel"
  );

const routineExerciseCount =
  document.getElementById(
    "routineExerciseCount"
  );

const routineSelector =
  document.getElementById(
    "routineSelector"
  );

const createRoutineBtn =
  document.getElementById(
    "createRoutineBtn"
  );

const duplicateRoutineBtn =
  document.getElementById(
    "duplicateRoutineBtn"
  );

const deleteRoutineBtn =
  document.getElementById(
    "deleteRoutineBtn"
  );

const routineLibraryMessage =
  document.getElementById(
    "routineLibraryMessage"
  );

const routineListElement =
  document.getElementById(
    "routineList"
  );

const routineInfoForm =
  document.getElementById(
    "routineInfoForm"
  );

const routineNameInput =
  document.getElementById(
    "routineNameInput"
  );

const routineDescriptionInput =
  document.getElementById(
    "routineDescriptionInput"
  );

const saveRoutineInfoBtn =
  document.getElementById(
    "saveRoutineInfoBtn"
  );

const routineEditorMessage =
  document.getElementById(
    "routineEditorMessage"
  );

const summaryRoutineName =
  document.getElementById(
    "summaryRoutineName"
  );

const exerciseEditorModal =
  document.getElementById(
    "exerciseEditorModal"
  );

const exerciseEditorForm =
  document.getElementById(
    "exerciseEditorForm"
  );

const exerciseEditorTitle =
  document.getElementById(
    "exerciseEditorTitle"
  );

const exerciseNameInput =
  document.getElementById(
    "exerciseNameInput"
  );

const exerciseMemoInput =
  document.getElementById(
    "exerciseMemoInput"
  );

const recommendationMode = document.getElementById("exerciseRecommendationMode");
const exerciseGoalInput = document.getElementById("exerciseGoalInput");
const exerciseTypeInput =
  document.getElementById(
    "exerciseTypeInput"
  );

const exerciseProgressionHelp =
  document.getElementById(
    "exerciseProgressionHelp"
  );

const exerciseSuccessRuleField =
  document.getElementById(
    "exerciseSuccessRuleField"
  );

const exerciseRequiredSuccessesInput =
  document.getElementById(
    "exerciseRequiredSuccessesInput"
  );

const exerciseStageEditor =
  document.getElementById(
    "exerciseStageEditor"
  );

const exerciseStageList =
  document.getElementById(
    "exerciseStageList"
  );

const addExerciseStageBtn =
  document.getElementById(
    "addExerciseStageBtn"
  );

const exerciseWeightInput =
  document.getElementById(
    "exerciseWeightInput"
  );

const exerciseSetsInput =
  document.getElementById(
    "exerciseSetsInput"
  );

const exerciseMinRepsInput =
  document.getElementById(
    "exerciseMinRepsInput"
  );

const exerciseMaxRepsInput =
  document.getElementById(
    "exerciseMaxRepsInput"
  );

const exerciseRestInput =
  document.getElementById(
    "exerciseRestInput"
  );

const exerciseIncrementInput =
  document.getElementById(
    "exerciseIncrementInput"
  );

const exerciseEditorMessage =
  document.getElementById(
    "exerciseEditorMessage"
  );

const saveExerciseEditorBtn =
  document.getElementById(
    "saveExerciseEditorBtn"
  );

const cancelExerciseEditorBtn =
  document.getElementById(
    "cancelExerciseEditorBtn"
  );

const closeExerciseEditorBtn =
  document.getElementById(
    "closeExerciseEditorBtn"
  );

const deleteExerciseEditorBtn =
  document.getElementById(
    "deleteExerciseEditorBtn"
  );

const exerciseEditorTabs =
  document.getElementById(
    "exerciseEditorTabs"
  );

const exerciseEditorTabBasic =
  document.getElementById(
    "exerciseEditorTabBasic"
  );

const exerciseEditorTabAdvanced =
  document.getElementById(
    "exerciseEditorTabAdvanced"
  );

const exerciseEditorPanelBasic =
  document.getElementById(
    "exerciseEditorPanelBasic"
  );

const exerciseEditorPanelAdvanced =
  document.getElementById(
    "exerciseEditorPanelAdvanced"
  );

const exerciseEditorBody =
  document.getElementById(
    "exerciseEditorBody"
  );

const exerciseCatalogDetails =
  document.getElementById(
    "exerciseCatalogDetails"
  );

const routineInfoSummaryMeta =
  document.getElementById(
    "routineInfoSummaryMeta"
  );

const addExerciseBtn =
  document.getElementById(
    "addExerciseBtn"
  );

const exerciseSetModeInput = document.getElementById("exerciseSetModeInput");
const exerciseAutoregRuleInput = document.getElementById("exerciseAutoregRuleInput");
const exerciseAutoregRuleSummary = document.getElementById("exerciseAutoregRuleSummary");
const presetPreviewModal = document.getElementById("presetPreviewModal");
const presetPreviewTitle = document.getElementById("presetPreviewTitle");
const presetPreviewBody = document.getElementById("presetPreviewBody");
const presetPreviewMessage = document.getElementById("presetPreviewMessage");
const closePresetPreviewBtn = document.getElementById("closePresetPreviewBtn");
const cancelPresetPreviewBtn = document.getElementById("cancelPresetPreviewBtn");
const confirmApplyPresetBtn = document.getElementById("confirmApplyPresetBtn");
let pendingPresetId = null;
let presetApplyBusy = false;
const exerciseSetPlansEditor = document.getElementById("exerciseSetPlansEditor");
const exerciseBackoffBasisInput = document.getElementById("exerciseBackoffBasisInput");
const exerciseSetPlanList = document.getElementById("exerciseSetPlanList");
const addSetPlanRowBtn = document.getElementById("addSetPlanRowBtn");

const homeProgramCard = document.getElementById("homeProgramCard");
const homeRoutineSheetModal = document.getElementById("homeRoutineSheetModal");
const openHomeRoutineSheetBtn = document.getElementById("openHomeRoutineSheetBtn");
const closeHomeRoutineSheetBtn = document.getElementById("closeHomeRoutineSheetBtn");
const homeRoutineSheetProgramSection = document.getElementById("homeRoutineSheetProgramSection");
const homeRoutineSheetProgramBody = document.getElementById("homeRoutineSheetProgramBody");
const programPanel = document.getElementById("programPanel");

let programPanelBusy = false;
let programPanelMessage = "";

const layerManager =
  window.JYMLog.layerManager;

let editingExerciseIndex = null;
let exerciseEditorMode = "edit";
let activeExerciseEditorTab = "basic";
let exerciseStageDrafts = [];
let setPlanMode = "uniform";
let setPlanDrafts = [];

let routineOrderSaving = false;

let routineLibraryBusy =
  false;
let initialized = false;

let showToast = () => {};

let onRoutineChanged = () => {};

let exerciseEditorBusy =
  false;

function setExerciseEditorBusy(
  isBusy
) {
  exerciseEditorBusy =
    Boolean(isBusy);

  exerciseEditorModal
    ?.setAttribute(
      "aria-busy",
      String(
        exerciseEditorBusy
      )
    );
}

const incrementKind = document.getElementById("exerciseIncrementKind");
const totalIncrement = document.getElementById("exerciseTotalIncrement");
const incrementPreview = document.getElementById("exerciseIncrementPreview");
const weightList = document.getElementById("exerciseWeightList");
const incrementLabels = {
  list: "사용 가능한 중량(kg)",
  direct: "총 증량(kg)",
  plates: "한쪽 최소 원판 한 장(kg)",
  dumbbell: "덤벨 한 개의 다음 무게까지 간격(kg)",
  cable: "케이블 추 한 칸의 표시 중량 차이(kg)",
  machine: "머신 추 한 칸의 표시 중량 차이(kg)"
};

function updateIncrementPreview() {
  const kind = incrementKind.value;
  document.getElementById("exerciseIncrementLabel").textContent = incrementLabels[kind];
  const listed = kind === "list";
  document.getElementById("weightListFields").hidden = !listed;
  document.getElementById("fixedStepFields").hidden = listed;
  exerciseIncrementInput.required = !listed;
  weightList.disabled = !listed;
  weightList.setCustomValidity("");
  if (listed) {
    exerciseIncrementInput.setCustomValidity("");
    const current = Number(exerciseWeightInput.value);
    const options = window.JYMLog.progressionPolicy.weightOptions(weightList.value, current);
    weightList.setCustomValidity(options.error || "");
    totalIncrement.value = options.step ?? "";
    const weights = options.values.join(",");
    if (exerciseWeightInput.dataset.weights !== weights) {
      exerciseWeightInput.dataset.weights = weights;
      window.JYMLog.numericScrubber?.syncAll?.(exerciseWeightInput.closest(".exercise-editor-field"));
    }
    incrementPreview.textContent = options.error || options.values.length + "단계 · " +
      (options.next ? current + " → " + options.next + "kg (+" + options.step + "kg)" :
        current + "kg · 최고 중량 도달");
    return;
  }
  if (exerciseWeightInput.dataset?.weights != null) {
    delete exerciseWeightInput.dataset.weights;
    totalIncrement.value = "";
  }
  const step = window.JYMLog.progressionPolicy.equipmentStep(
    kind, Number(exerciseIncrementInput.value)
  );
  const previousStep = totalIncrement.value;
  totalIncrement.value = step ?? "";
  if (step && previousStep !== totalIncrement.value) {
    window.JYMLog.numericScrubber?.syncAll?.(exerciseWeightInput.closest(".exercise-editor-field"));
  }
  const error = step == null
    ? "소수 두 자리 이내로 입력해 주세요. 총 조절 간격은 0.01~100kg입니다."
    : "";
  exerciseIncrementInput.setCustomValidity(error);
  const weight = Number(exerciseWeightInput.value);
  const unit = kind === "dumbbell" ? "한 손" : kind === "plates" ? "양쪽 합계" : "한 단계";
  const next = Math.round((weight + step) * 100) / 100;
  incrementPreview.textContent = error || [unit + " +" + step + "kg",
    exerciseWeightInput.value && weight >= 0 ? weight + " → " + next + "kg" : ""
  ].filter(Boolean).join(" · ");
}

function loadIncrement(exercise) {
  const kind = exercise?.incrementKind;
  incrementKind.value = Object.hasOwn(incrementLabels, kind) ? kind : "direct";
  weightList.value = exercise?.availableWeights?.join(", ") || "";
  exerciseIncrementInput.value = (kind === "list" ? 2.5 : exercise?.increment ?? 2.5) /
    (incrementKind.value === "plates" ? 2 : 1);
  updateIncrementPreview();
}

function setExerciseEditorTab(tabName) {
  const nextTab = tabName === "advanced" ? "advanced" : "basic";
  activeExerciseEditorTab = nextTab;
  const isBasic = nextTab === "basic";

  window.JYMLog.customSelect?.close?.();

  if (exerciseEditorTabBasic) {
    exerciseEditorTabBasic.classList.toggle("is-active", isBasic);
    exerciseEditorTabBasic.setAttribute("aria-selected", String(isBasic));
    exerciseEditorTabBasic.tabIndex = isBasic ? 0 : -1;
  }

  if (exerciseEditorTabAdvanced) {
    exerciseEditorTabAdvanced.classList.toggle("is-active", !isBasic);
    exerciseEditorTabAdvanced.setAttribute("aria-selected", String(!isBasic));
    exerciseEditorTabAdvanced.tabIndex = !isBasic ? 0 : -1;
  }

  if (exerciseEditorPanelBasic) {
    exerciseEditorPanelBasic.hidden = !isBasic;
  }

  if (exerciseEditorPanelAdvanced) {
    exerciseEditorPanelAdvanced.hidden = isBasic;
  }

  if (exerciseEditorBody) {
    exerciseEditorBody.scrollTop = 0;
  }

  syncNumericScrubbers();
  window.JYMLog.customSelect?.syncAll?.(exerciseEditorForm);
}

function syncNumericScrubbers() {
  window.JYMLog
    .numericScrubber
    ?.syncAll?.(
      exerciseEditorForm
    );
}

function showExerciseEditorLayer() {
  if (layerManager) {
    const opened =
      layerManager.open(
        "exercise-editor"
      );

    if (!opened) {
      toast(
        "열려 있는 창을 닫은 뒤 다시 시도해 주세요."
      );
    }

    return opened;
  }

  exerciseEditorModal
    ?.classList.remove(
      "hidden"
    );

  exerciseNameInput
    ?.focus();

  return true;
}

function toast(message) {
  showToast(message);
}

function setRoutineLibraryMessage(
  message,
  status = "default"
) {
  if (!routineLibraryMessage) {
    return;
  }

  routineLibraryMessage.textContent =
    message;

  routineLibraryMessage.classList.toggle(
    "success",
    status === "success"
  );

  routineLibraryMessage.classList.toggle(
    "error",
    status === "error"
  );
}

function setRoutineLibraryBusy(
  isBusy
) {
  routineLibraryBusy =
    isBusy;

  if (routineSelector) {
    routineSelector.disabled =
      isBusy;
  }

  if (createRoutineBtn) {
    createRoutineBtn.disabled =
      isBusy;
  }

  if (duplicateRoutineBtn) {
    duplicateRoutineBtn.disabled =
      isBusy;
  }

  if (deleteRoutineBtn) {
    deleteRoutineBtn.disabled =
      isBusy ||
      !window.JYMLog.routines
        ?.canDeleteActiveRoutine;
  }
}

function renderRoutineLibrary(
  routine =
    window.JYMLog.routines
      ?.editingRoutine,

  routines =
    window.JYMLog.routines
      ?.routines,

  updateMessage = true
) {
  if (!routineSelector) {
    return;
  }

  const routineList =
    Array.isArray(routines)
      ? routines
      : [];

  routineSelector.innerHTML =
    routineList
      .map(
        (item) => `
          <option
            value="${escapeHtml(
              item.id
            )}"
          >
            ${escapeHtml(
              item.name
            )}
          </option>
        `
      )
      .join("");

  if (routine?.id) {
    routineSelector.value =
      routine.id;
  }

  routineSelector.disabled =
    routineLibraryBusy ||
    routineList.length <= 1;

  if (duplicateRoutineBtn) {
    duplicateRoutineBtn.disabled =
      routineLibraryBusy ||
      !routine;
  }

  if (deleteRoutineBtn) {
    deleteRoutineBtn.disabled =
      routineLibraryBusy ||
      !window.JYMLog.routines
        ?.canDeleteActiveRoutine;
  }

  if (
    updateMessage &&
    routineList.length > 0
  ) {
    setRoutineLibraryMessage(
      `${routineList.length}개 루틴 중 "${routine?.name || "루틴"}"을 선택했습니다.`
    );
  }
}

async function changeActiveRoutine() {
  if (
    routineLibraryBusy ||
    !routineSelector
  ) {
    return;
  }

  const routineApi =
    window.JYMLog.routines;

  const previousRoutineId =
    routineApi?.editingRoutine?.id ||
    "";

  const nextRoutineId =
    routineSelector.value;

  if (
    !routineApi ||
    nextRoutineId ===
      previousRoutineId
  ) {
    return;
  }

  setRoutineLibraryBusy(true);

  setRoutineLibraryMessage(
    "선택한 루틴으로 전환하고 있습니다."
  );

  let finalMessage = "";
  let finalStatus = "default";

  try {
    const routine =
      await routineApi
        .selectForEditing(
          nextRoutineId
        );

    finalMessage =
      `"${routine.name}" 루틴을 선택했습니다.`;

    finalStatus = "success";

    toast(
      finalMessage
    );
  } catch (error) {
    console.error(
      "[JYM Log] 루틴 전환 실패",
      error
    );

    routineSelector.value =
      previousRoutineId;

    finalMessage =
      error.message ||
      "루틴을 전환하지 못했습니다.";

    finalStatus = "error";

    toast(
      finalMessage
    );
  } finally {
    setRoutineLibraryBusy(false);

    /*
     * 목록과 선택값만 다시 그립니다.
     * 오류·성공 메시지는 덮어쓰지 않습니다.
     */
    renderRoutineLibrary(
      undefined,
      undefined,
      false
    );

    if (finalMessage) {
      setRoutineLibraryMessage(
        finalMessage,
        finalStatus
      );
    }
  }
}

async function createNewRoutine() {
  if (routineLibraryBusy) {
    return;
  }

  const routineApi =
    window.JYMLog.routines;

  if (!routineApi) {
    return;
  }

  const name =
    await window.JYMLog.dialog.prompt({
      title: "새 루틴 만들기",
      description: "새 루틴 이름을 입력해 주세요.",
      defaultValue: "새 운동 루틴",
      placeholder: "루틴 이름",
      maxLength: 30,
      confirmLabel: "만들기"
    });

  if (name === null) {
    return;
  }

  setRoutineLibraryBusy(true);

  setRoutineLibraryMessage(
    "새 루틴을 만들고 있습니다."
  );

  try {
    const routine =
      await routineApi
        .createRoutine(
          name,
          "사용자 설정 루틴"
        );

    setRoutineLibraryMessage(
      `"${routine.name}" 루틴을 만들었습니다.`,
      "success"
    );

    toast(
      `"${routine.name}" 루틴이 생성되었습니다.`
    );
  } catch (error) {
    console.error(
      "[JYM Log] 새 루틴 생성 실패",
      error
    );

    setRoutineLibraryMessage(
      error.message ||
      "새 루틴을 만들지 못했습니다.",
      "error"
    );
  } finally {
    setRoutineLibraryBusy(false);

    renderRoutineLibrary(
      undefined,
      undefined,
      false
    );
  }
}

async function duplicateCurrentRoutine() {
  if (routineLibraryBusy) {
    return;
  }

  const routineApi =
    window.JYMLog.routines;

  const currentRoutine =
    routineApi?.editingRoutine;

  if (!currentRoutine) {
    return;
  }

  const rawSuggestedName =
    `${currentRoutine.name} 복사본`;

  const suggestedName =
    Array.from(
      rawSuggestedName
    )
      .slice(0, 30)
      .join("");

  const name =
    await window.JYMLog.dialog.prompt({
      title: "루틴 복제",
      description: "복제할 루틴의 이름을 입력해 주세요.",
      defaultValue: suggestedName,
      placeholder: "루틴 이름",
      maxLength: 30,
      confirmLabel: "복제"
    });

  if (name === null) {
    return;
  }

  setRoutineLibraryBusy(true);

  setRoutineLibraryMessage(
    "현재 루틴을 복제하고 있습니다."
  );

  try {
    const routine =
      await routineApi
        .duplicateActiveRoutine(
          name
        );

    setRoutineLibraryMessage(
      `"${routine.name}" 루틴을 만들었습니다.`,
      "success"
    );

    toast(
      `"${currentRoutine.name}" 루틴을 복제했습니다.`
    );
  } catch (error) {
    console.error(
      "[JYM Log] 루틴 복제 실패",
      error
    );

    setRoutineLibraryMessage(
      error.message ||
      "루틴을 복제하지 못했습니다.",
      "error"
    );
  } finally {
    setRoutineLibraryBusy(false);

    renderRoutineLibrary(
      undefined,
      undefined,
      false
    );
  }
}

async function deleteCurrentRoutine() {
  if (routineLibraryBusy) {
    return;
  }

  const routineApi =
    window.JYMLog.routines;

  const currentRoutine =
    routineApi?.editingRoutine;

  if (!currentRoutine) {
    return;
  }

  if (
    !routineApi
      .canDeleteActiveRoutine
  ) {
    const message =
      currentRoutine.id === "main"
        ? "기본 루틴은 삭제할 수 없습니다."
        : "마지막 남은 루틴은 삭제할 수 없습니다.";

    setRoutineLibraryMessage(
      message,
      "error"
    );

    toast(message);
    return;
  }

  const confirmed =
    await window.JYMLog.dialog.confirm({
      title: "루틴 삭제",
      description: [
        `"${currentRoutine.name}" 루틴을 삭제할까요?`,
        "",
        "루틴에 설정된 운동과 진행 단계가 삭제됩니다.",
        "완료된 과거 운동 기록은 유지됩니다."
      ].join("\n"),
      confirmLabel: "삭제",
      tone: "danger"
    });

  if (!confirmed) {
    return;
  }

  setRoutineLibraryBusy(true);

  setRoutineLibraryMessage(
    "루틴을 삭제하고 있습니다."
  );

  let finalMessage = "";
  let finalStatus = "default";

  try {
    const result =
      await routineApi
        .deleteActiveRoutine();

    finalMessage =
      `"${result.deletedRoutine.name}" 루틴을 삭제하고 "${result.activeRoutine.name}" 루틴을 선택했습니다.`;

    finalStatus = "success";

    toast(
      `"${result.deletedRoutine.name}" 루틴을 삭제했습니다.`
    );
  } catch (error) {
    console.error(
      "[JYM Log] 루틴 삭제 실패",
      error
    );

    finalMessage =
      error.message ||
      "루틴을 삭제하지 못했습니다.";

    finalStatus = "error";

    toast(finalMessage);
  } finally {
    setRoutineLibraryBusy(false);

    renderRoutineLibrary(
      undefined,
      undefined,
      false
    );

    if (finalMessage) {
      setRoutineLibraryMessage(
        finalMessage,
        finalStatus
      );
    }
  }
}

function setRoutineEditorMessage(
  message,
  status = "default"
) {
  if (!routineEditorMessage) {
    return;
  }

  routineEditorMessage.textContent =
    message;

  routineEditorMessage.classList.toggle(
    "success",
    status === "success"
  );

  routineEditorMessage.classList.toggle(
    "error",
    status === "error"
  );
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderRoutineMetadata(
  routine =
    window.JYMLog.routines
      ?.editingRoutine
) {
  if (!routine) {
    return;
  }

  const home = window.JYMLog.routines?.activeRoutine || routine;
  const programApi = window.JYMLog.programPeriodization;
  const homeProgramCtx = window.JYMLog.routines?.getProgramContextForRoutine?.(home.id) || null;
  const homeDisplayExercises =
    homeProgramCtx?.isDeload && programApi?.applyDeloadToExercises
      ? programApi.applyDeloadToExercises(workout.exercises, homeProgramCtx.deloadConfig)
      : workout.exercises;
  const totalSets =
    homeDisplayExercises.reduce(
      (total, exercise) =>
        total +
        (
          Number(exercise.sets) ||
          0
        ),
      0
    );

  const firstExercise =
    homeDisplayExercises[0];

  if (homeRoutineName) {
    homeRoutineName.textContent = home.name;
  }

  if (homeRoutineDescription) {
    const deloadTag = homeProgramCtx?.isDeload ? " · 디로딩 적용" : "";
    homeRoutineDescription.textContent =
      `${home.description} · 총 ${homeDisplayExercises.length}개 운동${deloadTag}`;
  }

  if (homeRoutineSets) {
    homeRoutineSets.textContent =
      `${totalSets}세트`;
  }

  if (homeRoutineDuration) {
    const estimatedMinutes =
      workout.estimateWorkoutDurationMinutes?.(homeDisplayExercises) || 0;
    homeRoutineDuration.textContent =
      workout.formatEstimatedDuration?.(estimatedMinutes) ||
      (estimatedMinutes > 0 ? `약 ${estimatedMinutes}분` : "-");
  }

  if (homeRoutineGoal) {
    homeRoutineGoal.textContent =
      firstExercise
        ? `${firstExercise.weight}kg`
        : "—";
  }

  if (homeRoutineGoalLabel) {
    homeRoutineGoalLabel.textContent =
      firstExercise
        ? `${firstExercise.name} 목표`
        : "운동 목표 준비 중";
  }

  if (routineNameLabel) {
    routineNameLabel.textContent =
      routine.name;
  }

  if (routineExerciseCount) {
    routineExerciseCount.textContent =
      `${exercises.length}개 운동`;
  }

  if (summaryRoutineName) {
    summaryRoutineName.textContent = home.name;
  }

  if (routineNameInput) {
    routineNameInput.value =
      routine.name;
  }

  if (routineDescriptionInput) {
    routineDescriptionInput.value =
      routine.description;
  }

  if (routineInfoSummaryMeta) {
    const desc = String(routine.description || "").trim();
    routineInfoSummaryMeta.textContent = desc
      ? (desc.length > 18 ? `${desc.slice(0, 18)}…` : desc)
      : "이름·설명 변경";
  }
}

async function saveRoutineInfo(
  event
) {
  event.preventDefault();

  const routineApi =
    window.JYMLog.routines;

  if (
    !routineApi ||
    !routineNameInput ||
    !routineDescriptionInput ||
    !saveRoutineInfoBtn
  ) {
    setRoutineEditorMessage(
      "루틴 편집 기능을 불러오지 못했습니다.",
      "error"
    );

    return;
  }

  saveRoutineInfoBtn.disabled = true;
  routineNameInput.disabled = true;
  routineDescriptionInput.disabled = true;

  saveRoutineInfoBtn.textContent =
    "저장 중...";

  setRoutineEditorMessage(
    "루틴 정보를 저장하고 있습니다."
  );

  try {
    const routine =
      await routineApi
        .updateActiveRoutineMetadata(
          routineNameInput.value,
          routineDescriptionInput.value
        );

    renderRoutineMetadata(
      routine
    );

    onRoutineChanged(routine);

    setRoutineEditorMessage(
      "루틴 정보가 저장되었습니다.",
      "success"
    );

    toast(
      "루틴 정보가 저장되었습니다."
    );
  } catch (error) {
    console.error(
      "[JYM Log] 루틴 정보 저장 실패",
      error
    );

    setRoutineEditorMessage(
      error.message ||
      "루틴 정보를 저장하지 못했습니다.",
      "error"
    );
  } finally {
    saveRoutineInfoBtn.disabled = false;
    routineNameInput.disabled = false;
    routineDescriptionInput.disabled = false;

    saveRoutineInfoBtn.textContent =
      "루틴 정보 저장";
  }
}

function renderRoutine() {
  if (!routineListElement) {
    return;
  }

  routineListElement.innerHTML =
    exercises
      .map(
        (exercise, index) => {
          const isFirst =
            index === 0;

          const isLast =
            index ===
            exercises.length - 1;

          const catalog =
            window.JYMLog
              .exerciseCatalog;

          const equipmentLabel =
            catalog
              ?.getEquipmentLabel(
                exercise.equipment
              ) ||
            "기타";

          const increment =
            Number(
              exercise.increment
            ) || 0;

          const reorderKey =
            exercise.routineExerciseId ||
            exercise.id ||
            String(index);

          return `
            <div
              class="card routine-card"
              data-routine-index="${index}"
              data-reorder-key="${escapeHtml(reorderKey)}"
            >
              <button
                class="routine-drag-handle reorder-drag-handle"
                type="button"
                tabindex="-1"
                data-reorder-handle="true"
                data-drag-exercise-index="${index}"
                aria-label="${escapeHtml(
                  exercise.name
                )} 운동을 끌어서 순서 변경"
                title="끌어서 순서 변경"
              >
                <span
                  class="routine-grip"
                  aria-hidden="true"
                >
                  ⋮⋮
                </span>

                <span
                  class="exercise-icon"
                  aria-hidden="true"
                >
                  ${escapeHtml(
                    exercise.icon
                  )}
                </span>
              </button>

              <div class="routine-card-copy">
                <h3>
                  ${escapeHtml(
                    exercise.name
                  )}
                </h3>

                <p>
                  ${escapeHtml(
                    equipmentLabel
                  )} ·
                  ${exercise.weight}kg ·
                  ${exercise.sets}세트 ·
                  ${
                    exercise.min ===
                    exercise.max
                      ? exercise.min
                      : `${exercise.min}–${exercise.max}`
                  }회
                  ${exercise.setMode === "per-set" ? "· 세트별 목표" : ""}
                  ${exercise.progressionPolicy?.recommendationMode === "adaptive" ? "· 자동 추천" : ""}
                  · ${exercise.incrementKind === "list" ? "중량 목록 " + exercise.availableWeights.length + "단계" : "조절 " + increment + "kg"}
                  · 휴식 ${exercise.rest}초
                </p>
              </div>

              <div class="routine-card-actions">
                <div
                  class="routine-order-buttons"
                  aria-label="${escapeHtml(
                    exercise.name
                  )} 순서 변경"
                >
                  <button
                    class="routine-order-btn"
                    type="button"
                    data-move-exercise="up"
                    data-exercise-index="${index}"
                    aria-label="위로 이동"
                    ${isFirst ? "disabled" : ""}
                  >
                    ↑
                  </button>

                  <button
                    class="routine-order-btn"
                    type="button"
                    data-move-exercise="down"
                    data-exercise-index="${index}"
                    aria-label="아래로 이동"
                    ${isLast ? "disabled" : ""}
                  >
                    ↓
                  </button>
                </div>

                <button
                  class="routine-edit-btn"
                  type="button"
                  data-edit-exercise-index="${index}"
                >
                  편집
                </button>
              </div>
            </div>
          `;
        }
      )
      .join("");
}

function setRoutineOrderBusy(
  isBusy
) {
  routineOrderSaving =
    isBusy;

  if (!routineListElement) {
    return;
  }

  routineListElement.setAttribute(
    "aria-busy",
    String(isBusy)
  );

  if (!isBusy) {
    return;
  }

  routineListElement
    .querySelectorAll("button")
    .forEach((button) => {
      button.disabled = true;
    });
}

async function moveExerciseByButton(
  exerciseIndex,
  direction
) {
  if (routineOrderSaving) {
    return;
  }

  const targetIndex =
    direction === "up"
      ? exerciseIndex - 1
      : exerciseIndex + 1;

  if (
    targetIndex < 0 ||
    targetIndex >= exercises.length
  ) {
    return;
  }

  const routineApi =
    window.JYMLog.routines;

  if (!routineApi) {
    toast(
      "루틴 기능을 불러오지 못했습니다."
    );

    return;
  }

  const motion = window.JYMLog.reorderMotion;
  const movedExercise = exercises[exerciseIndex];
  const movedKey = movedExercise?.routineExerciseId || movedExercise?.id || String(exerciseIndex);
  const flipSnapshot = motion?.capture(routineListElement, { itemSelector: ".routine-card" }) || null;

  setRoutineOrderBusy(true);

  try {
    await routineApi
      .moveActiveRoutineExercise(
        exerciseIndex,
        direction
      );

    toast(
      "운동 순서가 변경되었습니다."
    );
  } catch (error) {
    console.error(
      "[JYM Log] 운동 순서 변경 실패",
      error
    );

    toast(
      error.message ||
      "운동 순서를 변경하지 못했습니다."
    );
  } finally {
    routineOrderSaving = false;

    if (routineListElement) {
      routineListElement.setAttribute(
        "aria-busy",
        "false"
      );
    }

    /*
     * 첫 번째·마지막 버튼의
     * 비활성 상태까지 다시 계산합니다.
     */
    renderRoutine();
    if (flipSnapshot) {
      motion?.playFlip(routineListElement, flipSnapshot, {
        itemSelector: ".routine-card",
        movedKey
      });
    }
  }
}

async function commitRoutineDragReorder({ fromIndex, toIndex, key, dropRect }) {
  if (routineOrderSaving || fromIndex === toIndex) {
    renderRoutine();
    return;
  }

  const routineApi = window.JYMLog.routines;
  if (!routineApi) {
    renderRoutine();
    toast("루틴 기능을 불러오지 못했습니다.");
    return;
  }

  const motion = window.JYMLog.reorderMotion;
  const flipSnapshot = motion?.capture(routineListElement, { itemSelector: ".routine-card" }) || null;
  const overrideRects = dropRect && key ? new Map([[String(key), dropRect]]) : null;

  setRoutineOrderBusy(true);

  try {
    await routineApi.reorderActiveRoutineExercises(fromIndex, toIndex);
    toast("운동 순서가 저장되었습니다.");
  } catch (error) {
    console.error("[JYM Log] 드래그 순서 저장 실패", error);
    toast(error.message || "운동 순서를 저장하지 못했습니다.");
  } finally {
    routineOrderSaving = false;
    if (routineListElement) {
      routineListElement.setAttribute("aria-busy", "false");
    }
    renderRoutine();
    if (flipSnapshot) {
      motion?.playFlip(routineListElement, flipSnapshot, {
        itemSelector: ".routine-card",
        movedKey: key,
        overrideRects
      });
    }
  }
}

function setExerciseEditorMessage(
  message,
  isError = false
) {
  if (!exerciseEditorMessage) {
    return;
  }

  exerciseEditorMessage.textContent =
    message;

  exerciseEditorMessage.classList.toggle(
    "error",
    isError
  );
}

function getExerciseStrategy(exercise) {
  const strategy =
    exercise?.progressionPolicy
      ?.strategy;

  if (
    [
      "load",
      "rep-range",
      "stage",
      "manual"
    ].includes(strategy)
  ) {
    return strategy;
  }

  if (exercise?.type === "반복 단계형") {
    return "stage";
  }

  if (exercise?.type === "수동 관리형") {
    return "manual";
  }

  return exercise?.type ===
    "고정 반복형"
    ? "load"
    : "rep-range";
}

function formatStageTargets(targets) {
  return (Array.isArray(targets) ? targets : [])
    .join(" / ");
}

function parseStageTargets(value) {
  const parts = String(value || "")
    .trim()
    .split(/[\\s,\\/]+/)
    .filter(Boolean)
    .map(Number);

  if (
    parts.length < 1 ||
    parts.length > 20 ||
    parts.some(
      (part) =>
        !Number.isInteger(part) ||
        part < 1 ||
        part > 100
    )
  ) {
    throw new Error(
      "각 단계는 1~20개의 반복 수를 1~100 사이 정수로 입력해 주세요."
    );
  }

  return parts;
}

function createDefaultStageTargets() {
  const setCount = Math.max(
    1,
    Number(exerciseSetsInput?.value) || 3
  );
  const reps = Math.max(
    1,
    Number(exerciseMinRepsInput?.value) || 5
  );

  return Array.from(
    { length: setCount },
    () => reps
  );
}

let stageUidSeq = 1;

function ensureStageUid(stage) {
  if (!stage._uid) {
    stage._uid = `stuid-${stageUidSeq++}`;
  }
  return stage._uid;
}

function renderExerciseStages() {
  if (!exerciseStageList) {
    return;
  }

  exerciseStageList.innerHTML =
    exerciseStageDrafts
      .map(
        (stage, index) => `
          <div
            class="progression-stage-row"
            data-stage-index="${index}"
            data-reorder-key="${escapeHtml(ensureStageUid(stage))}"
          >
            <button
              class="stage-drag-handle reorder-drag-handle"
              type="button"
              tabindex="-1"
              data-reorder-handle="true"
              aria-label="${index + 1}단계 순서 드래그 이동"
              title="끌어서 순서 변경"
            >⋮⋮</button>

            <span class="progression-stage-number">
              ${index + 1}
            </span>

            <input
              class="progression-stage-target-input"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              data-stage-target-index="${index}"
              aria-label="${index + 1}단계 세트별 반복 목표"
              value="${escapeHtml(
                formatStageTargets(
                  stage.setTargets
                )
              )}"
            >

            <div class="progression-stage-actions">
              <button
                class="progression-stage-action"
                type="button"
                data-stage-action="up"
                data-stage-index="${index}"
                aria-label="${index + 1}단계를 위로 이동"
                ${index === 0 ? "disabled" : ""}
              >↑</button>

              <button
                class="progression-stage-action"
                type="button"
                data-stage-action="down"
                data-stage-index="${index}"
                aria-label="${index + 1}단계를 아래로 이동"
                ${index === exerciseStageDrafts.length - 1 ? "disabled" : ""}
              >↓</button>

              <button
                class="progression-stage-action"
                type="button"
                data-stage-action="delete"
                data-stage-index="${index}"
                aria-label="${index + 1}단계 삭제"
                ${exerciseStageDrafts.length <= 1 ? "disabled" : ""}
              >×</button>
            </div>
          </div>
        `
      )
      .join("");
}

function getEditorBaseExerciseForSetPlans() {
  const stepValue = Number(totalIncrement?.value || exerciseIncrementInput?.value);
  return {
    weight: Math.max(0, Number(exerciseWeightInput?.value) || 0),
    sets: Math.max(1, Number(exerciseSetsInput?.value) || 4),
    min: Math.max(1, Number(exerciseMinRepsInput?.value) || 5),
    max: Math.max(1, Number(exerciseMaxRepsInput?.value) || Number(exerciseMinRepsInput?.value) || 5),
    incrementKind: incrementKind?.value || "direct",
    increment: Number.isFinite(stepValue) && stepValue > 0 ? stepValue : 2.5,
    availableWeights: incrementKind?.value === "list"
      ? window.JYMLog.progressionPolicy.weightOptions(weightList?.value || "", Number(exerciseWeightInput?.value) || 0).values
      : undefined
  };
}

function formatSetPlanLinkBadge(plan) {
  if (!plan?.link) return "";
  const val = Number(plan.link.value) || 0;
  const unit = plan.link.mode === "offset" ? "kg" : "%";
  const sign = val > 0 ? `+${val}` : String(val);
  const basisLabel = plan.link.basis === "actual" ? " · 실시간" : "";
  return `탑 연동 ${sign}${unit}${basisLabel}`;
}

function renderSetPlansEditor() {
  if (!exerciseSetPlanList) return;
  const policyApi = window.JYMLog.progressionPolicy;
  const resolved = policyApi.resolveLinkedSetPlans(setPlanDrafts, getEditorBaseExerciseForSetPlans());
  setPlanDrafts = resolved;

  exerciseSetPlanList.innerHTML = setPlanDrafts
    .map((plan, idx) => {
      const linkBadge = formatSetPlanLinkBadge(plan);
      const isLinked = Boolean(plan.link);
      return `
        <div class="set-plan-row" data-set-plan-index="${idx}">
          <div class="set-plan-row-head">
            <span class="set-plan-index">${idx + 1}</span>
            <select data-set-plan-field="kind" data-set-plan-index="${idx}" aria-label="${idx + 1}세트 유형">
              <option value="warmup" ${plan.kind === "warmup" ? "selected" : ""}>워밍업</option>
              <option value="top" ${plan.kind === "top" ? "selected" : ""}>탑세트</option>
              <option value="backoff" ${plan.kind === "backoff" ? "selected" : ""}>백오프</option>
              <option value="work" ${plan.kind === "work" ? "selected" : ""}>작업 세트</option>
            </select>
            ${linkBadge ? `<span class="set-plan-link-badge">${escapeHtml(linkBadge)}</span>` : ""}
            <button type="button" class="ghost-btn set-plan-remove-btn" data-set-plan-remove="${idx}" aria-label="${idx + 1}세트 삭제" ${setPlanDrafts.length <= 1 ? "disabled" : ""}>×</button>
          </div>
          <div class="set-plan-row-grid">
            <label>
              <span>중량</span>
              <input type="number" inputmode="decimal" min="0" max="1000" step="any" data-set-plan-field="targetWeight" data-set-plan-index="${idx}" value="${plan.targetWeight}" ${isLinked ? "readonly" : ""}>
            </label>
            <label>
              <span>최소</span>
              <input type="number" inputmode="numeric" min="1" max="100" step="1" data-set-plan-field="minReps" data-set-plan-index="${idx}" value="${plan.minReps}">
            </label>
            <label>
              <span>최대</span>
              <input type="number" inputmode="numeric" min="1" max="100" step="1" data-set-plan-field="maxReps" data-set-plan-index="${idx}" value="${plan.maxReps}">
            </label>
            <label>
              <span>RIR</span>
              <select data-set-plan-field="targetRir" data-set-plan-index="${idx}">
                <option value="" ${plan.targetRir == null ? "selected" : ""}>미지정</option>
                <option value="0" ${plan.targetRir === 0 ? "selected" : ""}>0</option>
                <option value="1" ${plan.targetRir === 1 ? "selected" : ""}>1</option>
                <option value="2" ${plan.targetRir === 2 ? "selected" : ""}>2</option>
                <option value="3" ${plan.targetRir === 3 ? "selected" : ""}>3</option>
                <option value="4" ${plan.targetRir === 4 ? "selected" : ""}>4+</option>
              </select>
            </label>
          </div>
        </div>
      `;
    })
    .join("");
}

function syncSetPlanModeFields() {
  const isPerSet = setPlanMode === "per-set";
  if (exerciseSetModeInput) {
    exerciseSetModeInput.value = setPlanMode;
  }
  exerciseSetPlansEditor?.classList.toggle("hidden", !isPerSet);
  if (isPerSet) {
    if (setPlanDrafts.length === 0) {
      setPlanDrafts = window.JYMLog.progressionPolicy.buildSetPlanPreset(
        "top-backoff-10",
        getEditorBaseExerciseForSetPlans(),
        { basis: exerciseBackoffBasisInput?.value || "planned" }
      );
    }
    renderSetPlansEditor();
  }
}

function loadSetPlansForEditor(exercise = null) {
  if (
    exercise?.setMode === "per-set" &&
    Array.isArray(exercise?.setPlans) &&
    exercise.setPlans.length > 0
  ) {
    setPlanMode = "per-set";
    setPlanDrafts = JSON.parse(JSON.stringify(exercise.setPlans));
    const linkedBackoff = setPlanDrafts.find((p) => p.kind === "backoff" && p.link);
    if (exerciseBackoffBasisInput) {
      exerciseBackoffBasisInput.value = linkedBackoff?.link?.basis === "actual" ? "actual" : "planned";
    }
  } else {
    setPlanMode = "uniform";
    setPlanDrafts = [];
    if (exerciseBackoffBasisInput) {
      exerciseBackoffBasisInput.value = "planned";
    }
  }
  syncSetPlanModeFields();
}

function syncStageDerivedFields() {
  if (exerciseStageDrafts.length === 0) {
    return;
  }

  const targets =
    exerciseStageDrafts.flatMap(
      (stage) => stage.setTargets
    );

  exerciseSetsInput.value =
    exerciseStageDrafts[0]
      .setTargets.length;
  exerciseMinRepsInput.value =
    Math.min(...targets);
  exerciseMaxRepsInput.value =
    Math.max(...targets);

  syncNumericScrubbers();
}

function syncExerciseTypeFields() {
  if (
    !exerciseTypeInput ||
    !exerciseMinRepsInput ||
    !exerciseMaxRepsInput
  ) {
    return;
  }

  const strategy =
    exerciseTypeInput.value;
  const isLoad = strategy === "load";
  const isStage = strategy === "stage";
  const isManual = strategy === "manual";
  recommendationMode.disabled = isStage || isManual;
  if (recommendationMode.disabled) recommendationMode.value = "legacy";

  exerciseStageEditor?.classList.toggle(
    "hidden",
    !isStage
  );

  if (exerciseSuccessRuleField) {
    exerciseSuccessRuleField.classList.toggle(
      "hidden",
      isManual
    );
  }

  exerciseRequiredSuccessesInput.disabled =
    isManual;
  exerciseIncrementInput.disabled =
    false;
  exerciseSetsInput.disabled =
    isStage;
  exerciseMinRepsInput.disabled =
    isStage;
  exerciseMaxRepsInput.disabled =
    isStage || isLoad;

  const derivedInputs = [
    exerciseSetsInput,
    exerciseMinRepsInput,
    exerciseMaxRepsInput
  ];

  derivedInputs.forEach(
    (input) => {
      input?.removeAttribute(
        "title"
      );
    }
  );

  if (isStage) {
    const stageDerivedMessage =
      "반복 단계형에서는 아래 반복 단계의 세트별 목표로 자동 계산됩니다.";

    derivedInputs.forEach(
      (input) => {
        input?.setAttribute(
          "title",
          stageDerivedMessage
        );
      }
    );
  } else if (isLoad) {
    exerciseMaxRepsInput
      ?.setAttribute(
        "title",
        "중량 증가형에서는 최대 반복이 최소 반복과 동일하게 자동 설정됩니다."
      );
  }

  if (isLoad) {
    exerciseMaxRepsInput.value =
      exerciseMinRepsInput.value;
  }

  if (isStage) {
    if (exerciseStageDrafts.length === 0) {
      exerciseStageDrafts = [{
        id: "stage-1",
        label: "1단계",
        setTargets:
          createDefaultStageTargets()
      }];
    }

    renderExerciseStages();
    syncStageDerivedFields();
  }

  if (exerciseProgressionHelp) {
    const help = {
      load:
        "최대 반복은 최소 반복과 동일하게 자동 설정됩니다. 정해진 세트와 반복을 달성하면 중량을 증가합니다.",

      "rep-range":
        "세트 수와 최소·최대 반복을 직접 설정합니다. 모든 세트가 최대 반복에 도달하면 중량을 증가합니다.",

      stage:
        "세트 수와 최소·최대 반복은 아래 반복 단계에서 자동 계산됩니다. 반복 단계의 세트별 목표를 수정해 주세요.",

      manual:
        "자동 증량 추천은 사용하지 않습니다. 중량 조절 간격은 운동 화면의 중량 변경 단위로 사용됩니다."
    };

    exerciseProgressionHelp.textContent =
      recommendationMode.value === "adaptive"
        ? (isLoad
          ? "모든 작업 세트 목표를 채우고 마지막 세트에서 1회 이상 더 수행한 회차를 셉니다."
          : "범위 안에서 반복을 먼저 늘리고 전 세트가 상한에 도달한 회차를 셉니다.") +
          " 마지막 RIR 0은 유지, 10% 초과 증량은 검토로 표시합니다. 적용 전에는 목표가 바뀌지 않습니다."
        : help[strategy] || help.load;
  }

  syncNumericScrubbers();
}

function readExerciseStageDrafts() {
  if (
    exerciseTypeInput.value !== "stage"
  ) {
    return [];
  }

  const inputs =
    exerciseStageList?.querySelectorAll(
      "[data-stage-target-index]"
    ) || [];

  const stages =
    [...inputs].map(
      (input, index) => ({
        id: `stage-${index + 1}`,
        label: `${index + 1}단계`,
        setTargets:
          parseStageTargets(
            input.value
          )
      })
    );

  const setCount =
    stages[0]?.setTargets.length;

  if (
    stages.some(
      (stage) =>
        stage.setTargets.length !==
        setCount
    )
  ) {
    throw new Error(
      "모든 반복 단계는 같은 세트 수를 사용해야 합니다."
    );
  }

  exerciseStageDrafts = stages;
  syncStageDerivedFields();
  return stages;
}

function syncAutoregRuleSummary() {
  if (!exerciseAutoregRuleSummary || !exerciseAutoregRuleInput) return;
  const ruleId = exerciseAutoregRuleInput.value || "";
  const meta = window.JYMLog.autoregProgression?.RULE_META?.[ruleId];
  exerciseAutoregRuleSummary.textContent = meta
    ? meta.summary
    : "기존 v0.7.0 더블 프로그레션 규칙으로 동작합니다.";
}

function openPresetPreviewModal(presetId) {
  const presetsApi = window.JYMLog.programPresets;
  const preset = presetsApi?.getPresetById?.(presetId);
  if (!preset || !presetPreviewModal || !presetPreviewBody) return;
  pendingPresetId = preset.id;
  if (presetPreviewTitle) {
    presetPreviewTitle.textContent = preset.shortName || preset.name;
  }
  const alreadyExists = (window.JYMLog.routines?.programs || []).some((p) => p.templateId === preset.id);
  const routineCards = preset.routines.map((r) => {
    const dayTag = r.scheduleDay
      ? ({ monday: "월요일", tuesday: "화요일", thursday: "목요일", friday: "금요일 (기본)" }[r.scheduleDay] || r.scheduleDay)
      : "예비 (미배정)";
    const items = (r.exercises || []).map((ex) => {
      const targetText = ex.setMode === "per-set"
        ? `탑·백오프 ${ex.sets}세트`
        : `${ex.sets}×${ex.min === ex.max ? ex.min : `${ex.min}~${ex.max}`}`;
      const ruleTag = ex.autoregRule ? " · 자동조절" : "";
      return `<li><span>${escapeProgramHtml(ex.name)}</span><span>${escapeProgramHtml(targetText + ruleTag)}</span></li>`;
    }).join("");
    return `
      <div class="preset-routine-card">
        <div class="preset-routine-head">
          <strong>${escapeProgramHtml(r.name)}</strong>
          <span class="preset-routine-day">${escapeProgramHtml(dayTag)}</span>
        </div>
        <ul class="preset-routine-list">${items}</ul>
      </div>
    `;
  }).join("");
  presetPreviewBody.innerHTML = `
    <div class="preset-preview-meta">
      <strong>비파괴 적용 안내</strong><br>
      기존 루틴과 운동 기록을 삭제하지 않고 <strong>${preset.routines.length}개 루틴</strong>과 주간 일정(월·화·목·금A), <strong>12주 주기화</strong>(7주 디로딩 · 11주 테이퍼 · 12주 5회 RPE 9 측정)를 추가합니다.
    </div>
    ${routineCards}
  `;
  if (presetPreviewMessage) {
    presetPreviewMessage.textContent = alreadyExists
      ? "이미 적용된 프리셋입니다. 중복 방지를 위해 추가 적용이 안내됩니다."
      : "적용 후에도 모든 루틴·메모·규칙을 자유롭게 편집할 수 있습니다.";
    presetPreviewMessage.classList.remove("is-error");
  }
  if (confirmApplyPresetBtn) {
    confirmApplyPresetBtn.disabled = false;
    confirmApplyPresetBtn.textContent = alreadyExists ? "이미 적용됨" : "원탭 적용하기";
  }
  if (layerManager?.open) {
    layerManager.open("preset-preview");
  } else {
    presetPreviewModal.classList.add("show");
    presetPreviewModal.setAttribute("aria-hidden", "false");
  }
}

function closePresetPreviewModal() {
  if (presetApplyBusy) return false;
  pendingPresetId = null;
  if (layerManager?.isOpen?.("preset-preview")) {
    layerManager.close("preset-preview");
  } else if (presetPreviewModal) {
    presetPreviewModal.classList.remove("show");
    presetPreviewModal.setAttribute("aria-hidden", "true");
  }
  return true;
}

async function handleConfirmApplyPreset() {
  if (presetApplyBusy || !pendingPresetId) return;
  const presetsApi = window.JYMLog.programPresets;
  const routinesApi = window.JYMLog.routines;
  const preset = presetsApi?.getPresetById?.(pendingPresetId);
  if (!preset || !routinesApi?.applyProgramPreset) return;

  presetApplyBusy = true;
  if (confirmApplyPresetBtn) {
    confirmApplyPresetBtn.disabled = true;
    confirmApplyPresetBtn.textContent = "적용 중...";
  }
  if (presetPreviewMessage) {
    presetPreviewMessage.textContent = "5개 루틴과 주간 일정·12주 프로그램을 추가하고 있습니다.";
    presetPreviewMessage.classList.remove("is-error");
  }
  try {
    const result = await routinesApi.applyProgramPreset(preset);
    if (result?.alreadyExists) {
      if (presetPreviewMessage) {
        presetPreviewMessage.textContent = "이미 동일한 v3.1 프리셋이 적용되어 있어 중복 추가를 건너뛰었습니다.";
      }
      showToast("이미 적용된 v3.1 프리셋입니다.");
      if (confirmApplyPresetBtn) {
        confirmApplyPresetBtn.disabled = false;
        confirmApplyPresetBtn.textContent = "이미 적용됨";
      }
      return;
    }
    showToast(`"${preset.shortName}" 5개 루틴 적용 완료`);
    programPanelMessage = `"${preset.shortName}" 프리셋(${result.routines.length}개 루틴 · 월/화/목/금A)을 추가했습니다.`;
    presetApplyBusy = false;
    closePresetPreviewModal();
    refresh();
  } catch (error) {
    console.error("[JYM Log] 프리셋 적용 실패", error);
    const msg = error?.message || "프리셋을 적용하지 못했습니다.";
    if (presetPreviewMessage) {
      presetPreviewMessage.textContent = msg;
      presetPreviewMessage.classList.add("is-error");
    }
    showToast(msg);
    if (confirmApplyPresetBtn) {
      confirmApplyPresetBtn.disabled = false;
      confirmApplyPresetBtn.textContent = "원탭 적용하기";
    }
  } finally {
    presetApplyBusy = false;
  }
}

function openExerciseEditor(
  exerciseIndex
) {
  if (
    window.JYMLog.routines?.editorLocked
  ) {
    toast(
      "운동 진행 중에는 루틴을 수정할 수 없습니다."
    );

    return;
  }

  const exercise =
    exercises[exerciseIndex];

  if (!exercise) {
    toast(
      "편집할 운동을 찾을 수 없습니다."
    );

    return;
  }

  editingExerciseIndex =
    exerciseIndex;

  exerciseEditorMode =
    "edit";

  exerciseEditorTitle.textContent =
    exercise.name;

  exerciseNameInput.value =
    exercise.name;

  const exerciseStrategy =
    getExerciseStrategy(exercise);

  recommendationMode.value = exercise.progressionPolicy?.recommendationMode || "legacy";
  if (exerciseAutoregRuleInput) {
    exerciseAutoregRuleInput.value = exercise.autoregRule || "";
    syncAutoregRuleSummary();
  }
  exerciseGoalInput.value = window.JYMLog.progressionPolicy.normalizeGoal(exercise.goal);
  exerciseTypeInput.value =
    exerciseStrategy;

  exerciseRequiredSuccessesInput.value =
    exercise.progressionPolicy
      ?.requiredSuccesses ||
    (exerciseStrategy === "stage" ? 1 : 2);

  exerciseStageDrafts =
    exerciseStrategy === "stage"
      ? exercise.progressionPolicy
          .stages.map(
            (stage, index) => ({
              id:
                stage.id ||
                `stage-${index + 1}`,
              label:
                stage.label ||
                `${index + 1}단계`,
              setTargets:
                [...stage.setTargets]
            })
          )
      : [{
          id: "stage-1",
          label: "1단계",
          setTargets:
            Array.from(
              { length: exercise.sets },
              () => exercise.min
            )
        }];

  exerciseWeightInput.value =
    exercise.weight;

  exerciseSetsInput.value =
    exercise.sets;

  exerciseMinRepsInput.value =
    exercise.min;

  exerciseMaxRepsInput.value =
    exercise.max;

  exerciseRestInput.value =
    exercise.rest;

  if (exerciseMemoInput) {
    exerciseMemoInput.value = exercise.memo || "";
  }

  loadIncrement(exercise);

  window.JYMLog
    .exerciseCatalogUI
    ?.openForExercise?.(
      exercise
    );

  syncNumericScrubbers();

  saveExerciseEditorBtn.textContent =
    "운동 설정 저장";

  deleteExerciseEditorBtn.classList.remove(
    "hidden"
  );

  setExerciseEditorMessage(
    "변경한 설정은 다음 운동부터 적용됩니다."
  );

  syncExerciseTypeFields();
  loadSetPlansForEditor(exercise);
  window.JYMLog.customSelect?.syncAll?.(exerciseEditorModal);
  if (exerciseCatalogDetails) {
    const suggestionEl = document.getElementById("exerciseTemplateSuggestion");
    exerciseCatalogDetails.open = Boolean(suggestionEl && !suggestionEl.classList.contains("hidden"));
  }
  setExerciseEditorTab("basic");

  showExerciseEditorLayer();
}

function openExerciseCreator() {
  if (
    window.JYMLog.routines?.editorLocked
  ) {
    toast(
      "운동 진행 중에는 운동을 추가할 수 없습니다."
    );

    return;
  }

  exerciseEditorMode =
    "create";

  editingExerciseIndex =
    null;

  exerciseEditorTitle.textContent =
    "새 운동 추가";

  exerciseNameInput.value =
    "";

  recommendationMode.value = "legacy";
  if (exerciseAutoregRuleInput) {
    exerciseAutoregRuleInput.value = "";
    syncAutoregRuleSummary();
  }
  exerciseGoalInput.value = "unspecified";
  exerciseTypeInput.value =
    "rep-range";

  exerciseRequiredSuccessesInput.value =
    2;

  exerciseStageDrafts = [{
    id: "stage-1",
    label: "1단계",
    setTargets: [5, 5, 5]
  }];

  exerciseWeightInput.value =
    0;

  exerciseSetsInput.value =
    3;

  exerciseMinRepsInput.value =
    8;

  exerciseMaxRepsInput.value =
    12;

  exerciseRestInput.value =
    90;

  if (exerciseMemoInput) {
    exerciseMemoInput.value = "";
  }

  loadIncrement();

  window.JYMLog
    .exerciseCatalogUI
    ?.openForCreate?.();

  syncNumericScrubbers();

  saveExerciseEditorBtn.textContent =
    "운동 추가";

  deleteExerciseEditorBtn.classList.add(
    "hidden"
  );

  setExerciseEditorMessage(
    "새 운동의 기본 설정을 입력해 주세요."
  );

  syncExerciseTypeFields();
  loadSetPlansForEditor(null);
  window.JYMLog.customSelect?.syncAll?.(exerciseEditorModal);
  if (exerciseCatalogDetails) {
    exerciseCatalogDetails.open = true;
  }
  setExerciseEditorTab("basic");

  showExerciseEditorLayer();
}

function closeExerciseEditor(
  options = {}
) {
  if (
    layerManager?.isOpen(
      "exercise-editor"
    )
  ) {
    layerManager.close(
      "exercise-editor",
      options
    );
  } else {
    exerciseEditorModal
      ?.classList.add(
        "hidden"
      );
  }

  editingExerciseIndex =
    null;

  exerciseEditorMode =
    "edit";

  exerciseStageDrafts =
    [];

  deleteExerciseEditorBtn
    ?.classList.add(
      "hidden"
    );

  if (
    saveExerciseEditorBtn
  ) {
    saveExerciseEditorBtn
      .textContent =
        "운동 설정 저장";
  }
}

function requestCloseExerciseEditor() {
  if (exerciseEditorBusy) {
    return false;
  }

  closeExerciseEditor();

  return true;
}

async function saveExerciseEditor(
  event
) {
  event.preventDefault();

  if (
    exerciseEditorMode === "edit" &&
    editingExerciseIndex === null
  ) {
    return;
  }

  const routineApi =
    window.JYMLog.routines;

  if (!routineApi) {
    setExerciseEditorMessage(
      "루틴 기능을 불러오지 못했습니다.",
      true
    );

    return;
  }

  let progressionStages;

  try {
    progressionStages =
      readExerciseStageDrafts();
  } catch (error) {
    setExerciseEditorTab("advanced");
    setExerciseEditorMessage(
      error.message,
      true
    );
    return;
  }

  updateIncrementPreview();

  if (exerciseEditorForm?.elements) {
    for (const control of exerciseEditorForm.elements) {
      if (
        !control ||
        control.disabled ||
        control.type === "hidden" ||
        typeof control.checkValidity !== "function"
      ) {
        continue;
      }
      if (!control.checkValidity()) {
        const panel = control.closest("[data-editor-panel]")?.dataset?.editorPanel;
        if (panel === "basic" || panel === "advanced") {
          setExerciseEditorTab(panel);
        }
        setExerciseEditorMessage(
          control.validationMessage || "입력값을 확인해 주세요.",
          true
        );
        try {
          control.focus?.({ preventScroll: true });
        } catch {
          // Ignore focus failures on hidden/native wrapped controls.
        }
        return;
      }
    }
  }

  const strategy =
    exerciseTypeInput.value;

  const typeLabels = {
    load: "고정 반복형",
    "rep-range": "반복 범위형",
    stage: "반복 단계형",
    manual: "수동 관리형"
  };

  const catalogDraft =
    window.JYMLog
      .exerciseCatalogUI
      ?.getDraft?.() || {
        templateId: "",
        equipment: "other",
        primaryBodyPart:
          "other",
        source: "custom"
      };

  const exerciseInput = {
    goal: exerciseGoalInput.value,
    recommendationMode: recommendationMode.value,
    templateId:
      catalogDraft
        .templateId,

    equipment:
      catalogDraft
        .equipment,

    primaryBodyPart:
      catalogDraft
        .primaryBodyPart,

    source:
      catalogDraft
        .source,

    name:
      exerciseNameInput.value,

    memo:
      exerciseMemoInput
        ? exerciseMemoInput.value
        : "",

    type:
      typeLabels[strategy],

    progressionStrategy:
      strategy,

    autoregRule:
      exerciseAutoregRuleInput
        ? (exerciseAutoregRuleInput.value || null)
        : undefined,

    requiredSuccesses:
      Number(
        exerciseRequiredSuccessesInput
          .value
      ) || 1,

    progressionStages,

    weight:
      exerciseWeightInput.value,

    sets:
      Number(
        exerciseSetsInput.value
      ),

    min:
      Number(
        exerciseMinRepsInput.value
      ),

    max:
      Number(
        exerciseMaxRepsInput.value
      ),

    rest:
      Number(
        exerciseRestInput.value
      ),

    incrementKind: incrementKind.value,
    availableWeights: weightList.value,
    incrementUnit: exerciseIncrementInput.value,
    increment: totalIncrement.value,
    setMode: setPlanMode,
    ...(setPlanMode === "per-set"
      ? {
          setPlans: window.JYMLog.progressionPolicy.normalizeSetPlans(
            setPlanDrafts,
            getEditorBaseExerciseForSetPlans()
          )
        }
      : {})
  };

  setExerciseEditorBusy(true);

  saveExerciseEditorBtn.disabled =
    true;

  deleteExerciseEditorBtn.disabled =
    true;

  saveExerciseEditorBtn.textContent =
    exerciseEditorMode === "create"
      ? "추가 중..."
      : "저장 중...";

  setExerciseEditorMessage(
    exerciseEditorMode === "create"
      ? "새 운동을 추가하고 있습니다."
      : "운동 설정을 저장하고 있습니다."
  );

  try {
    if (
      exerciseEditorMode ===
      "create"
    ) {
      await routineApi
        .addActiveRoutineExercise(
          exerciseInput
        );

      toast(
        "새 운동이 추가되었습니다."
      );
    } else {
      await routineApi
        .updateActiveRoutineExercise(
          editingExerciseIndex,
          exerciseInput
        );

      toast(
        "운동 설정이 저장되었습니다."
      );
    }

    if (
      catalogDraft.templateId
    ) {
      window.JYMLog
        .exerciseLibraryPreferences
        ?.markRecent?.(
          catalogDraft.templateId
        );
    }

    closeExerciseEditor();
  } catch (error) {
    console.error(
      "[JYM Log] 운동 설정 처리 실패",
      error
    );

    setExerciseEditorMessage(
      error.message ||
        "운동 설정을 처리하지 못했습니다.",
      true
    );
  } finally {
    setExerciseEditorBusy(
      false
    );

    saveExerciseEditorBtn.disabled =
      false;

    deleteExerciseEditorBtn.disabled =
      false;

    if (
      !exerciseEditorModal
        .classList
        .contains("hidden")
    ) {
      saveExerciseEditorBtn.textContent =
        exerciseEditorMode ===
        "create"
          ? "운동 추가"
          : "운동 설정 저장";
    }
  }
}

async function deleteExerciseFromRoutine() {
  if (
    exerciseEditorMode !== "edit" ||
    editingExerciseIndex === null
  ) {
    return;
  }

  const exercise =
    exercises[editingExerciseIndex];

  if (!exercise) {
    setExerciseEditorMessage(
      "삭제할 운동을 찾을 수 없습니다.",
      true
    );

    return;
  }

  const confirmed =
    await window.JYMLog.dialog.confirm({
      title: "운동 삭제",
      description: `"${exercise.name}" 운동을 루틴에서 삭제할까요?\n\n기존에 완료된 과거 운동 기록은 삭제되지 않습니다.`,
      confirmLabel: "삭제",
      tone: "danger"
    });

  if (!confirmed) {
    return;
  }

  const routineApi =
    window.JYMLog.routines;

  if (!routineApi) {
    setExerciseEditorMessage(
      "루틴 기능을 불러오지 못했습니다.",
      true
    );

    return;
  }

  setExerciseEditorBusy(
    true
  );

  deleteExerciseEditorBtn.disabled =
    true;

  saveExerciseEditorBtn.disabled =
    true;

  deleteExerciseEditorBtn.textContent =
    "삭제 중...";

  setExerciseEditorMessage(
    "운동을 삭제하고 있습니다."
  );

  try {
    await routineApi
      .deleteActiveRoutineExercise(
        editingExerciseIndex
      );

    toast(
      `"${exercise.name}" 운동이 삭제되었습니다.`
    );

    closeExerciseEditor();
  } catch (error) {
    console.error(
      "[JYM Log] 운동 삭제 실패",
      error
    );

    setExerciseEditorMessage(
      error.message ||
      "운동을 삭제하지 못했습니다.",
      true
    );

    setExerciseEditorBusy(
      false
    );

  } finally {
    deleteExerciseEditorBtn.disabled =
      false;

    saveExerciseEditorBtn.disabled =
      false;

    deleteExerciseEditorBtn.textContent =
      "삭제";
  }
}



function handleRoutineListClick(
  event
) {
  if (!(event.target instanceof Element)) {
    return;
  }

  const exerciseMoveButton =
    event.target.closest(
      "[data-move-exercise]"
    );

  if (exerciseMoveButton) {
    void moveExerciseByButton(
      Number(
        exerciseMoveButton.dataset
          .exerciseIndex
      ),
      exerciseMoveButton.dataset
        .moveExercise
    );

    return;
  }

  const exerciseEditButton =
    event.target.closest(
      "[data-edit-exercise-index]"
    );

  if (exerciseEditButton) {
    openExerciseEditor(
      Number(
        exerciseEditButton.dataset
          .editExerciseIndex
      )
    );
  }
}

function escapeProgramHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderHomeProgramCard() {
  if (!homeProgramCard) return;
  const routinesApi = window.JYMLog.routines;
  const programApi = window.JYMLog.programPeriodization;
  const activeProgram = routinesApi?.activeProgram || null;
  if (!activeProgram || !programApi) {
    homeProgramCard.hidden = true;
    homeProgramCard.innerHTML = "";
    renderHomeRoutineSheet();
    return;
  }

  const progress = programApi.getProgramProgress(activeProgram);
  if (!progress) {
    homeProgramCard.hidden = true;
    homeProgramCard.innerHTML = "";
    renderHomeRoutineSheet();
    return;
  }

  const blockKey = progress.isDeload ? "deload" : activeProgram.blockType;
  const blockLabel = programApi.BLOCK_TYPES[blockKey] || blockKey;
  const nextDay = progress.nextDay;
  const dayLabel = nextDay?.label || `Day ${progress.currentDayIndex + 1}`;

  homeProgramCard.hidden = false;
  homeProgramCard.innerHTML = `
    <div class="hero-program-strip-row">
      <div class="hero-program-strip-info">
        <strong class="hero-program-strip-name">${escapeProgramHtml(activeProgram.name)}</strong>
        <span class="hero-program-strip-meta">W${progress.currentWeek}/${progress.totalWeeks} · ${escapeProgramHtml(dayLabel)}</span>
      </div>
      <div class="hero-program-strip-badges">
        <span class="program-block-badge is-${escapeProgramHtml(blockKey)}">${escapeProgramHtml(progress.isDeload ? "디로딩" : blockLabel)}</span>
        <span class="hero-program-strip-pct">${progress.percent}%</span>
      </div>
    </div>
    <div class="hero-program-strip-track" role="progressbar" aria-valuenow="${progress.percent}" aria-valuemin="0" aria-valuemax="100" aria-label="프로그램 진행률">
      <div class="hero-program-strip-fill ${progress.isDeload ? "is-deload" : ""}" style="width:${progress.percent}%"></div>
    </div>
  `;
  renderHomeRoutineSheet();
}

function renderHomeRoutineSheet() {
  if (!homeRoutineSheetProgramSection || !homeRoutineSheetProgramBody) return;
  const routinesApi = window.JYMLog.routines;
  const programApi = window.JYMLog.programPeriodization;
  const activeProgram = routinesApi?.activeProgram || null;
  if (!activeProgram || !programApi) {
    homeRoutineSheetProgramSection.hidden = true;
    homeRoutineSheetProgramBody.innerHTML = "";
    return;
  }

  const progress = programApi.getProgramProgress(activeProgram);
  if (!progress) {
    homeRoutineSheetProgramSection.hidden = true;
    homeRoutineSheetProgramBody.innerHTML = "";
    return;
  }

  const blockKey = progress.isDeload ? "deload" : activeProgram.blockType;
  const blockLabel = programApi.BLOCK_TYPES[blockKey] || blockKey;
  const nextDay = progress.nextDay;
  const isDifferentRoutine = Boolean(nextDay?.routineId && routinesApi.activeRoutineId !== nextDay.routineId);
  const running = workout.state.started && !workout.state.completed;
  const deloadSummary = programApi.getDeloadSummaryText(activeProgram.deloadConfig);

  const dayOptions = (activeProgram.days || [])
    .map(
      (day, idx) =>
        `<option value="${idx}" ${idx === progress.currentDayIndex ? "selected" : ""}>${escapeProgramHtml(day.label || `Day ${idx + 1}`)}${day.routineName ? ` · ${escapeProgramHtml(day.routineName)}` : ""}</option>`
    )
    .join("");

  homeRoutineSheetProgramSection.hidden = false;
  homeRoutineSheetProgramBody.innerHTML = `
    <div class="sheet-program-summary">
      <div class="sheet-program-head">
        <div>
          <strong>${escapeProgramHtml(activeProgram.name)}</strong>
          <p class="sheet-program-meta">사이클 ${progress.cycleCount} · W${progress.currentWeek}/${progress.totalWeeks} · ${progress.completedCount}/${progress.totalSlots} (${progress.percent}%)</p>
        </div>
        <span class="program-block-badge is-${escapeProgramHtml(blockKey)}">${escapeProgramHtml(blockLabel)}</span>
      </div>
      ${progress.isDeload ? `<div class="program-deload-banner" role="status"><strong>${progress.deloadSource === "manual" ? "수동 디로딩 활성" : `디로딩 주차 (W${progress.currentWeek})`}</strong> · ${escapeProgramHtml(deloadSummary)}</div>` : ""}
      <div class="sheet-program-day-row">
        <label class="sr-only" for="homeSheetProgramDaySelect">일차 이동</label>
        <select id="homeSheetProgramDaySelect" ${programPanelBusy || running ? "disabled" : ""}>
          ${dayOptions}
        </select>
        <button type="button" class="secondary-btn" data-program-action="jump-day" ${programPanelBusy || running ? "disabled" : ""}>이동</button>
      </div>
      <div class="sheet-program-actions">
        ${isDifferentRoutine ? `<button type="button" class="secondary-btn" data-program-action="go-next-day" ${programPanelBusy || running ? "disabled" : ""}>다음 일차 루틴 열기</button>` : ""}
        <button type="button" class="ghost-btn" data-program-action="toggle-deload" data-program-id="${escapeProgramHtml(activeProgram.id)}" ${programPanelBusy || running ? "disabled" : ""}>
          ${activeProgram.manualDeload ? "수동 디로딩 해제" : "수동 디로딩 전환"}
        </button>
      </div>
    </div>
  `;
}

function openHomeRoutineSheet() {
  if (!homeRoutineSheetModal) return;
  renderHomeRoutineSheet();
  layerManager?.open("home-routine-sheet");
}

function closeHomeRoutineSheet() {
  layerManager?.close("home-routine-sheet");
}

function renderProgramPanel() {
  if (!programPanel) return;
  const routinesApi = window.JYMLog.routines;
  const programApi = window.JYMLog.programPeriodization;
  if (!routinesApi || !programApi) {
    programPanel.innerHTML = "";
    return;
  }

  const allPrograms = routinesApi.programs || [];
  const activeProgram = routinesApi.activeProgram || null;
  const templates = programApi.getTemplates();
  const running = workout.state.started && !workout.state.completed;
  const presets = window.JYMLog.programPresets?.getPresets?.() || [];
  const featuredPresetsHtml = presets.map((preset) => {
    const applied = allPrograms.some((p) => p.templateId === preset.id);
    return `
      <div class="preset-featured-card" data-preset-card="${escapeProgramHtml(preset.id)}">
        <div class="preset-featured-top">
          <strong>${escapeProgramHtml(preset.name)}</strong>
          <span class="preset-featured-badge ${applied ? "is-applied" : ""}">${applied ? "적용됨" : "원탭 추천"}</span>
        </div>
        <p class="preset-featured-desc">${escapeProgramHtml(preset.summary)}</p>
        <button
          type="button"
          class="${applied ? "ghost-btn" : "primary-btn"} preset-featured-btn"
          data-program-action="preview-preset"
          data-preset-id="${escapeProgramHtml(preset.id)}"
          ${programPanelBusy || running ? "disabled" : ""}
        >
          ${applied ? "구성 다시 보기" : "미리보기 · 원탭 적용"}
        </button>
      </div>
    `;
  }).join("");

  const templateCardsHtml = templates.map((tpl) => {
    const blockLabel = programApi.BLOCK_TYPES[tpl.blockType] || tpl.blockType;
    return `
      <div class="program-template-item">
        <div class="program-template-top">
          <strong>${escapeProgramHtml(tpl.name)}</strong>
          <span class="program-block-badge is-${escapeProgramHtml(tpl.blockType)}">${escapeProgramHtml(blockLabel)}</span>
        </div>
        <p class="program-template-desc">${escapeProgramHtml(tpl.summary)}</p>
        <button
          type="button"
          class="secondary-btn program-template-btn"
          data-program-action="create-template"
          data-template-id="${escapeProgramHtml(tpl.id)}"
          ${programPanelBusy || running ? "disabled" : ""}
        >
          이 템플릿으로 시작
        </button>
      </div>
    `;
  }).join("");

  let activeCardHtml = "";
  if (activeProgram) {
    const progress = programApi.getProgramProgress(activeProgram);
    const blockKey = progress.isDeload ? "deload" : activeProgram.blockType;
    const blockLabel = programApi.BLOCK_TYPES[blockKey] || blockKey;
    const deloadSummary = programApi.getDeloadSummaryText(activeProgram.deloadConfig);
    const weekOptions = Array.from({ length: activeProgram.totalWeeks }, (_, i) => {
      const w = i + 1;
      const isScheduledDeload = (activeProgram.deloadWeeks || []).includes(w);
      return `<option value="${w}" ${w === activeProgram.currentWeek ? "selected" : ""}>${w}주차${isScheduledDeload ? " (디로딩)" : ""}</option>`;
    }).join("");
    const dayOptions = (activeProgram.days || []).map((d) =>
      `<option value="${d.dayIndex}" ${d.dayIndex === activeProgram.currentDayIndex ? "selected" : ""}>${escapeProgramHtml(d.label)}</option>`
    ).join("");

    activeCardHtml = `
      <div class="card program-panel-details">
        <div class="home-program-head">
          <div>
            <strong>${escapeProgramHtml(activeProgram.name)}</strong>
            <p class="home-program-meta">진행률 ${progress.completedCount}/${progress.totalSlots} (${progress.percent}%) · 사이클 ${progress.cycleCount}</p>
          </div>
          <span class="program-block-badge is-${escapeProgramHtml(blockKey)}">${escapeProgramHtml(blockLabel)}</span>
        </div>
        <div class="program-progress-track" style="margin:10px 0">
          <div class="program-progress-fill ${progress.isDeload ? "is-deload" : ""}" style="width:${progress.percent}%"></div>
        </div>
        <div class="program-position-grid">
          <div class="program-field">
            <label for="programWeekSelect">현재 주차</label>
            <select id="programWeekSelect" data-program-id="${escapeProgramHtml(activeProgram.id)}" ${programPanelBusy || running ? "disabled" : ""}>
              ${weekOptions}
            </select>
          </div>
          <div class="program-field">
            <label for="programDaySelect">현재 일차</label>
            <select id="programDaySelect" data-program-id="${escapeProgramHtml(activeProgram.id)}" ${programPanelBusy || running ? "disabled" : ""}>
              ${dayOptions}
            </select>
          </div>
        </div>
        ${progress.isDeload ? `<div class="program-deload-banner" style="margin-top:10px">
          <strong>${progress.deloadSource === "manual" ? "수동 디로딩 활성" : "계획된 디로딩 주차"}</strong> · ${escapeProgramHtml(deloadSummary)}<br>
          증량 연속 성공·실패 판정이 자동으로 보호됩니다.
        </div>` : `<p class="program-panel-meta home-program-meta" style="margin-top:8px">디로딩 주차: ${(activeProgram.deloadWeeks || []).map((w) => `${w}주차`).join(", ") || "없음"} (${escapeProgramHtml(deloadSummary)})</p>`}
        ${activeProgram.weekNotes?.[String(activeProgram.currentWeek)] ? `<p class="program-week-note">${escapeProgramHtml(activeProgram.weekNotes[String(activeProgram.currentWeek)])}</p>` : ""}
        <div class="program-card-actions" style="margin-top:10px">
          <button type="button" class="ghost-btn" data-program-action="toggle-deload" data-program-id="${escapeProgramHtml(activeProgram.id)}" ${programPanelBusy || running ? "disabled" : ""}>
            ${activeProgram.manualDeload ? "수동 디로딩 해제" : "디로딩 전환"}
          </button>
          <button type="button" class="ghost-btn" data-program-action="deactivate-program" ${programPanelBusy ? "disabled" : ""}>
            단일 루틴 모드
          </button>
          <button type="button" class="ghost-btn routine-delete-btn" data-program-action="delete-program" data-program-id="${escapeProgramHtml(activeProgram.id)}" ${programPanelBusy || running ? "disabled" : ""}>
            프로그램 삭제
          </button>
        </div>
      </div>
    `;
  }

  const inactivePrograms = allPrograms.filter((p) => p.id !== activeProgram?.id);
  const savedListHtml = inactivePrograms.length > 0
    ? `<div class="program-saved-list">
        ${inactivePrograms.map((p) => `
          <div class="program-saved-row">
            <div class="program-saved-row-info">
              <strong>${escapeProgramHtml(p.name)}</strong>
              <small>W${p.currentWeek}/${p.totalWeeks} · Day ${p.currentDayIndex + 1}/${p.days.length}</small>
            </div>
            <button type="button" class="secondary-btn" data-program-action="activate-program" data-program-id="${escapeProgramHtml(p.id)}" ${programPanelBusy || running ? "disabled" : ""}>활성화</button>
          </div>
        `).join("")}
      </div>`
    : "";

  const messageHtml = programPanelMessage
    ? `<p class="program-panel-message" role="status" aria-live="polite">${escapeProgramHtml(programPanelMessage)}</p>`
    : "";

  programPanel.innerHTML = `
    ${featuredPresetsHtml}
    ${activeCardHtml}
    <details class="program-panel-details" ${activeProgram ? "" : ""}>
      <summary>프로그램 · 주기화 템플릿 (${templates.length}종)</summary>
      <p class="program-panel-subtitle">
        여러 분할 루틴을 4주 블록으로 묶고 탑세트·백오프와 디로딩 자동 전환을 함께 관리합니다. 기존 단일 루틴은 그대로 유지됩니다.
      </p>
      <div class="program-template-list">
        ${templateCardsHtml}
      </div>
      ${savedListHtml}
    </details>
    ${messageHtml}
  `;
}

async function handleProgramAction(event) {
  const button = event.target.closest("[data-program-action]");
  if (!button || programPanelBusy) return;
  const action = button.dataset.programAction;
  const routinesApi = window.JYMLog.routines;
  if (!routinesApi) return;

  programPanelBusy = true;
  renderHomeProgramCard();
  renderProgramPanel();
  try {
    if (action === "preview-preset") {
      const presetId = button.dataset.presetId;
      programPanelBusy = false;
      openPresetPreviewModal(presetId);
      return;
    } else if (action === "create-template") {
      const templateId = button.dataset.templateId;
      const result = await routinesApi.createProgramFromTemplate(templateId);
      programPanelMessage = `"${result.program.name}" 프로그램을 생성했습니다 (${result.routines.length}개 루틴).`;
      showToast(`"${result.program.name}" 시작 준비 완료`);
    } else if (action === "toggle-deload") {
      const programId = button.dataset.programId;
      const updated = await routinesApi.toggleProgramManualDeload(programId);
      const label = updated.manualDeload ? "수동 디로딩을 켰습니다." : "수동 디로딩을 해제했습니다.";
      programPanelMessage = label;
      showToast(label);
    } else if (action === "deactivate-program") {
      await routinesApi.setActiveProgram(null);
      programPanelMessage = "단일 루틴 모드로 전환했습니다.";
      showToast("단일 루틴 모드로 전환했습니다.");
    } else if (action === "activate-program") {
      const programId = button.dataset.programId;
      const updated = await routinesApi.setActiveProgram(programId);
      programPanelMessage = `"${updated.name}" 프로그램을 활성화했습니다.`;
      showToast(`"${updated.name}" 활성화`);
    } else if (action === "go-next-day") {
      const prog = routinesApi.activeProgram;
      const nextDay = prog?.days?.[prog.currentDayIndex];
      if (nextDay?.routineId) {
        await routinesApi.switchActiveRoutine(nextDay.routineId);
        showToast(`${nextDay.label} 루틴으로 전환했습니다.`);
      }
    } else if (action === "jump-day") {
      const prog = routinesApi.activeProgram;
      const daySelect = document.getElementById("homeSheetProgramDaySelect");
      const targetDayIndex = Number(daySelect?.value ?? prog?.currentDayIndex ?? 0);
      if (prog && Number.isInteger(targetDayIndex) && targetDayIndex >= 0 && targetDayIndex < (prog.days?.length || 0)) {
        await routinesApi.updateProgramPosition(prog.id, prog.currentWeek, targetDayIndex);
        const day = prog.days[targetDayIndex];
        if (day?.routineId && routinesApi.activeRoutineId !== day.routineId) {
          await routinesApi.switchActiveRoutine(day.routineId);
        }
        showToast(`${day?.label || `Day ${targetDayIndex + 1}`}로 이동했습니다.`);
      }
    } else if (action === "delete-program") {
      const programId = button.dataset.programId;
      const confirmed = await window.JYMLog.dialog.confirm({
        title: "프로그램 삭제",
        description: "이 프로그램을 삭제할까요?\n생성된 루틴은 내 루틴 목록에 그대로 유지됩니다.",
        confirmLabel: "삭제",
        tone: "danger"
      });
      if (confirmed) {
        await routinesApi.deleteProgram(programId, { deleteRoutines: false });
        programPanelMessage = "프로그램을 삭제했습니다.";
        showToast("프로그램을 삭제했습니다.");
      }
    }
  } catch (error) {
    console.error("[JYM Log] 프로그램 작업 실패", error);
    const msg = error?.message || "프로그램 작업을 완료하지 못했습니다.";
    programPanelMessage = msg;
    showToast(msg);
  } finally {
    programPanelBusy = false;
    refresh();
  }
}

async function handleProgramPositionChange(event) {
  const weekSelect = event.target.closest("#programWeekSelect");
  const daySelect = event.target.closest("#programDaySelect");
  if (!weekSelect && !daySelect) return;
  const routinesApi = window.JYMLog.routines;
  const activeProgram = routinesApi?.activeProgram;
  if (!activeProgram || programPanelBusy) return;

  const nextWeek = Number(document.getElementById("programWeekSelect")?.value || activeProgram.currentWeek);
  const nextDayIndex = Number(document.getElementById("programDaySelect")?.value ?? activeProgram.currentDayIndex);

  programPanelBusy = true;
  try {
    await routinesApi.updateProgramPosition(activeProgram.id, nextWeek, nextDayIndex);
    programPanelMessage = `W${nextWeek} · Day ${nextDayIndex + 1}로 이동했습니다.`;
    showToast(programPanelMessage);
  } catch (error) {
    console.error("[JYM Log] 프로그램 위치 변경 실패", error);
    showToast(error?.message || "주차·일차를 변경하지 못했습니다.");
  } finally {
    programPanelBusy = false;
    refresh();
  }
}

function refresh(
  routine =
    window.JYMLog.routines
      ?.editingRoutine,

  routines =
    window.JYMLog.routines
      ?.routines
) {
  const api = window.JYMLog.routines;
  const running = workout.state.started && !workout.state.completed;
  const startButton = document.getElementById("startWorkoutBtn");
  if (startButton) startButton.textContent = running ? "운동 이어하기" : "운동 시작하기";
  const locked = !!api?.editorLocked;
  routine = api?.editingRoutine || routine;
  exercises = routine?.exercises || workout.exercises;
  document.getElementById("workoutRoutineNotice").hidden = !running;
  document.getElementById("workoutRoutineStatus").textContent = running
    ? "진행 중 · " + workout.state.routineName + " — " + (locked
      ? "수정하려면 복제하거나 다른 루틴을 선택하세요."
      : "다른 루틴을 편집해도 현재 운동은 유지됩니다.")
    : "";
  for (const control of [routineNameInput, routineDescriptionInput, saveRoutineInfoBtn, addExerciseBtn]) {
    if (control) control.disabled = locked;
  }
  renderRoutineLibrary(
    routine,
    routines
  );

  renderRoutineMetadata(
    routine
  );

  renderRoutine();
  renderHomeProgramCard();
  renderProgramPanel();
  if (locked) routineListElement?.querySelectorAll("button").forEach(button => button.disabled = true);
}

function initialize(options = {}) {
  if (initialized) {
    return;
  }

  initialized = true;

  window.JYMLog
    .exerciseCatalogUI
    ?.initialize?.();

  window.JYMLog
    .numericScrubber
    ?.enhanceAll?.(
      exerciseEditorForm
    );

  if (
    typeof options.toast ===
    "function"
  ) {
    showToast = options.toast;
  }

  if (
    typeof options.onRoutineChanged ===
    "function"
  ) {
    onRoutineChanged =
      options.onRoutineChanged;
  }

  if (routineListElement) {
    routineListElement.addEventListener(
      "click",
      handleRoutineListClick
    );

    window.JYMLog.reorderMotion?.attachDrag(routineListElement, {
      itemSelector: ".routine-card",
      handleSelector: ".routine-drag-handle",
      canDrag: () => {
        if (routineOrderSaving) return false;
        if (window.JYMLog.routines?.editorLocked) {
          toast("운동 진행 중에는 순서를 변경할 수 없습니다.");
          return false;
        }
        return true;
      },
      onCommit: (payload) => {
        void commitRoutineDragReorder(payload);
      }
    });
  }

  if (routineSelector) {
    routineSelector.addEventListener(
      "change",
      () => {
        void changeActiveRoutine();
      }
    );
  }

  if (createRoutineBtn) {
    createRoutineBtn.addEventListener(
      "click",
      () => {
        void createNewRoutine();
      }
    );
  }

  if (duplicateRoutineBtn) {
    duplicateRoutineBtn.addEventListener(
      "click",
      () => {
        void duplicateCurrentRoutine();
      }
    );
  }

  if (deleteRoutineBtn) {
    deleteRoutineBtn.addEventListener(
      "click",
      () => {
        void deleteCurrentRoutine();
      }
    );
  }

  if (routineInfoForm) {
    routineInfoForm.addEventListener(
      "submit",
      saveRoutineInfo
    );
  }

  if (exerciseEditorTabs) {
    exerciseEditorTabs.addEventListener("click", (event) => {
      const tabBtn = event.target.closest("[data-editor-tab]");
      if (!tabBtn) return;
      setExerciseEditorTab(tabBtn.dataset.editorTab);
    });

    exerciseEditorTabs.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const nextTab = activeExerciseEditorTab === "basic" ? "advanced" : "basic";
      setExerciseEditorTab(nextTab);
      (nextTab === "basic" ? exerciseEditorTabBasic : exerciseEditorTabAdvanced)?.focus({ preventScroll: true });
    });
  }

  if (exerciseEditorForm) {
    for (const field of [incrementKind, weightList, exerciseIncrementInput, exerciseWeightInput]) {
      field.addEventListener("input", updateIncrementPreview);
      field.addEventListener("change", updateIncrementPreview);
      field.addEventListener("blur", updateIncrementPreview);
      field.addEventListener("keydown", event => {
        if (event.key === "Escape") updateIncrementPreview();
      });
    }
    exerciseEditorForm.addEventListener(
      "submit",
      saveExerciseEditor
    );
  }

  recommendationMode.addEventListener("change", syncExerciseTypeFields);
  exerciseAutoregRuleInput?.addEventListener("change", syncAutoregRuleSummary);
  closePresetPreviewBtn?.addEventListener("click", closePresetPreviewModal);
  cancelPresetPreviewBtn?.addEventListener("click", closePresetPreviewModal);
  confirmApplyPresetBtn?.addEventListener("click", () => { void handleConfirmApplyPreset(); });
  layerManager?.register({
    id: "preset-preview",
    element: presetPreviewModal,
    showClass: "show",
    initialFocus: () => confirmApplyPresetBtn || closePresetPreviewBtn,
    closeOnBackdrop: true,
    canClose: () => !presetApplyBusy,
    onRequestClose: closePresetPreviewModal
  });

  exerciseSetModeInput?.addEventListener("change", () => {
    setPlanMode = exerciseSetModeInput.value === "per-set" ? "per-set" : "uniform";
    syncSetPlanModeFields();
  });

  exerciseBackoffBasisInput?.addEventListener("change", () => {
    const nextBasis = exerciseBackoffBasisInput.value === "actual" ? "actual" : "planned";
    setPlanDrafts = setPlanDrafts.map((p) =>
      p.kind === "backoff" && p.link
        ? { ...p, link: { ...p.link, basis: nextBasis } }
        : p
    );
    renderSetPlansEditor();
  });

  exerciseSetPlansEditor?.addEventListener("click", (event) => {
    const presetBtn = event.target.closest("[data-set-preset]");
    if (presetBtn) {
      const preset = presetBtn.dataset.setPreset;
      setPlanMode = "per-set";
      setPlanDrafts = window.JYMLog.progressionPolicy.buildSetPlanPreset(
        preset,
        getEditorBaseExerciseForSetPlans(),
        { basis: exerciseBackoffBasisInput?.value || "planned" }
      );
      renderSetPlansEditor();
      return;
    }
    const removeBtn = event.target.closest("[data-set-plan-remove]");
    if (removeBtn) {
      const removeIdx = Number(removeBtn.dataset.setPlanRemove);
      if (setPlanDrafts.length <= 1 || !Number.isInteger(removeIdx)) return;
      setPlanDrafts.splice(removeIdx, 1);
      renderSetPlansEditor();
    }
  });

  addSetPlanRowBtn?.addEventListener("click", () => {
    if (setPlanDrafts.length >= 20) return;
    const prev = setPlanDrafts[setPlanDrafts.length - 1];
    const base = getEditorBaseExerciseForSetPlans();
    setPlanDrafts.push({
      planSetId: `pset-custom-${Date.now().toString(36)}-${setPlanDrafts.length + 1}`,
      kind: prev?.kind === "warmup" ? "work" : (prev?.kind || "work"),
      progressionRole: prev?.link ? "follow" : "independent",
      targetWeight: prev?.targetWeight ?? base.weight,
      minReps: prev?.minReps ?? base.min,
      maxReps: prev?.maxReps ?? base.max,
      targetRir: prev?.targetRir ?? null,
      link: prev?.link ? { ...prev.link } : null
    });
    renderSetPlansEditor();
  });

  exerciseSetPlanList?.addEventListener("input", (event) => {
    const el = event.target.closest("[data-set-plan-field]");
    if (!el) return;
    const idx = Number(el.dataset.setPlanIndex);
    const field = el.dataset.setPlanField;
    const row = setPlanDrafts[idx];
    if (!row) return;
    if (field === "targetWeight") {
      row.targetWeight = Math.max(0, Number(el.value) || 0);
      if (row.progressionRole === "driver" || !row.link) {
        const resolved = window.JYMLog.progressionPolicy.resolveLinkedSetPlans(
          setPlanDrafts,
          getEditorBaseExerciseForSetPlans()
        );
        setPlanDrafts = resolved;
        resolved.forEach((p, rIdx) => {
          if (rIdx === idx) return;
          const weightInput = exerciseSetPlanList.querySelector(
            `input[data-set-plan-field="targetWeight"][data-set-plan-index="${rIdx}"]`
          );
          if (weightInput) weightInput.value = p.targetWeight;
        });
      }
    } else if (field === "minReps") {
      row.minReps = Math.min(100, Math.max(1, Math.round(Number(el.value) || 1)));
      if (row.maxReps < row.minReps) row.maxReps = row.minReps;
    } else if (field === "maxReps") {
      row.maxReps = Math.min(100, Math.max(row.minReps, Math.round(Number(el.value) || row.minReps)));
    }
  });

  exerciseSetPlanList?.addEventListener("change", (event) => {
    const el = event.target.closest("[data-set-plan-field]");
    if (!el) return;
    const idx = Number(el.dataset.setPlanIndex);
    const field = el.dataset.setPlanField;
    const row = setPlanDrafts[idx];
    if (!row) return;
    if (field === "kind") {
      row.kind = el.value;
      if (row.kind === "warmup") {
        row.progressionRole = "excluded";
      } else if (row.kind === "top") {
        row.progressionRole = "driver";
        row.link = null;
      } else if (row.kind === "backoff") {
        row.progressionRole = row.link ? "follow" : "independent";
      } else {
        row.progressionRole = row.link ? "follow" : "independent";
      }
      renderSetPlansEditor();
    } else if (field === "targetRir") {
      row.targetRir = el.value === "" ? null : Number(el.value);
    }
  });
  if (exerciseTypeInput) {
    exerciseTypeInput.addEventListener(
      "change",
      syncExerciseTypeFields
    );
  }

  if (exerciseMinRepsInput) {
    exerciseMinRepsInput.addEventListener(
      "input",
      () => {
        if (
          exerciseTypeInput.value ===
          "load"
        ) {
          exerciseMaxRepsInput.value =
            exerciseMinRepsInput.value;
        }
      }
    );
  }

  if (exerciseStageList) {
    exerciseStageList.addEventListener(
      "input",
      (event) => {
        const input =
          event.target.closest(
            "[data-stage-target-index]"
          );

        if (!input) {
          return;
        }

        const stageIndex =
          Number(
            input.dataset
              .stageTargetIndex
          );

        try {
          exerciseStageDrafts[
            stageIndex
          ].setTargets =
            parseStageTargets(
              input.value
            );
          syncStageDerivedFields();
          setExerciseEditorMessage(
            "반복 단계 설정을 편집하고 있습니다."
          );
        } catch {
          // 입력 중에는 완성되지 않은 값을 허용하고 저장 시 검증합니다.
        }
      }
    );

    layerManager?.register({
      id: "exercise-editor",

      element:
        exerciseEditorModal,

      hiddenClass:
        "hidden",

      initialFocus: () =>
        (exerciseCatalogDetails?.open && document.getElementById("exerciseCatalogSearchInput")) ||
        exerciseNameInput,

      closeOnBackdrop:
        true,

      canClose:
        () =>
          !exerciseEditorBusy,

      onRequestClose:
        requestCloseExerciseEditor
    });

    exerciseStageList.addEventListener(
      "click",
      (event) => {
        const button =
          event.target.closest(
            "[data-stage-action]"
          );

        if (!button) {
          return;
        }

        const stageIndex = Number(
          button.dataset.stageIndex
        );
        const action =
          button.dataset.stageAction;
        const motion = window.JYMLog.reorderMotion;
        const flipSnapshot =
          action === "up" || action === "down"
            ? motion?.capture(exerciseStageList, { itemSelector: ".progression-stage-row" })
            : null;
        const movedKey = exerciseStageDrafts[stageIndex]
          ? ensureStageUid(exerciseStageDrafts[stageIndex])
          : null;

        if (action === "delete") {
          if (exerciseStageDrafts.length <= 1) {
            return;
          }
          exerciseStageDrafts.splice(
            stageIndex,
            1
          );
        } else {
          const targetIndex =
            action === "up"
              ? stageIndex - 1
              : stageIndex + 1;

          if (
            targetIndex < 0 ||
            targetIndex >=
              exerciseStageDrafts.length
          ) {
            return;
          }

          const [stage] =
            exerciseStageDrafts.splice(
              stageIndex,
              1
            );
          exerciseStageDrafts.splice(
            targetIndex,
            0,
            stage
          );
        }

        exerciseStageDrafts =
          exerciseStageDrafts.map(
            (stage, index) => ({
              ...stage,
              id: `stage-${index + 1}`,
              label: `${index + 1}단계`
            })
          );

        renderExerciseStages();
        syncStageDerivedFields();
        if (flipSnapshot) {
          motion?.playFlip(exerciseStageList, flipSnapshot, {
            itemSelector: ".progression-stage-row",
            movedKey
          });
        }
      }
    );

    window.JYMLog.reorderMotion?.attachDrag(exerciseStageList, {
      itemSelector: ".progression-stage-row",
      handleSelector: ".stage-drag-handle",
      scrollContainer: () => exerciseEditorBody,
      onCommit: ({ fromIndex, toIndex, key, dropRect }) => {
        if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return;
        const motion = window.JYMLog.reorderMotion;
        const flipSnapshot = motion?.capture(exerciseStageList, { itemSelector: ".progression-stage-row" });
        const overrideRects = dropRect && key ? new Map([[String(key), dropRect]]) : null;
        const [stage] = exerciseStageDrafts.splice(fromIndex, 1);
        exerciseStageDrafts.splice(toIndex, 0, stage);
        exerciseStageDrafts = exerciseStageDrafts.map((item, idx) => ({
          ...item,
          id: `stage-${idx + 1}`,
          label: `${idx + 1}단계`
        }));
        renderExerciseStages();
        syncStageDerivedFields();
        if (flipSnapshot) {
          motion?.playFlip(exerciseStageList, flipSnapshot, {
            itemSelector: ".progression-stage-row",
            movedKey: key,
            overrideRects
          });
        }
      }
    });
  }

  if (addExerciseStageBtn) {
    addExerciseStageBtn.addEventListener(
      "click",
      () => {
        if (
          exerciseStageDrafts.length >= 12
        ) {
          setExerciseEditorMessage(
            "반복 단계는 최대 12개까지 추가할 수 있습니다.",
            true
          );
          return;
        }

        const previousTargets =
          exerciseStageDrafts[
            exerciseStageDrafts.length - 1
          ]?.setTargets ||
          createDefaultStageTargets();

        exerciseStageDrafts.push({
          id:
            `stage-${exerciseStageDrafts.length + 1}`,
          label:
            `${exerciseStageDrafts.length + 1}단계`,
          setTargets:
            previousTargets.map(
              (target) =>
                Math.min(100, target + 1)
            )
        });

        renderExerciseStages();
        syncStageDerivedFields();
      }
    );
  }

  if (cancelExerciseEditorBtn) {
    cancelExerciseEditorBtn.addEventListener(
      "click",
      requestCloseExerciseEditor
    );
  }

  if (closeExerciseEditorBtn) {
    closeExerciseEditorBtn.addEventListener(
      "click",
      requestCloseExerciseEditor
    );
  }

  if (addExerciseBtn) {
    addExerciseBtn.addEventListener(
      "click",
      openExerciseCreator
    );
  }

  if (deleteExerciseEditorBtn) {
    deleteExerciseEditorBtn.addEventListener(
      "click",
      deleteExerciseFromRoutine
    );
  }

  if (homeProgramCard) {
    homeProgramCard.addEventListener("click", handleProgramAction);
  }

  if (homeRoutineSheetModal) {
    layerManager?.register({
      id: "home-routine-sheet",
      element: homeRoutineSheetModal,
      showClass: "show",
      initialFocus: "#closeHomeRoutineSheetBtn",
      closeOnBackdrop: true,
      onRequestClose: closeHomeRoutineSheet
    });
  }

  if (openHomeRoutineSheetBtn) {
    openHomeRoutineSheetBtn.addEventListener("click", openHomeRoutineSheet);
  }

  if (closeHomeRoutineSheetBtn) {
    closeHomeRoutineSheetBtn.addEventListener("click", closeHomeRoutineSheet);
  }

  if (homeRoutineSheetProgramBody) {
    homeRoutineSheetProgramBody.addEventListener("click", handleProgramAction);
  }

  if (programPanel) {
    programPanel.addEventListener("click", handleProgramAction);
    programPanel.addEventListener("change", handleProgramPositionChange);
  }

  window.addEventListener(
    "jym-log:program-changed",
    () => {
      refresh();
    }
  );

  window.addEventListener(
    "jym-log:routine-ready",
    (event) => {
      const routine =
        event.detail?.routine;

      const routines =
        event.detail?.routines;

      refresh(
        routine,
        routines
      );
      onRoutineChanged(routine);
    }
  );

  refresh();
}

window.JYMLog.routineUI = {
  initialize,
  refresh,
  render: renderRoutine,
  renderMetadata:
    renderRoutineMetadata
};
})();

