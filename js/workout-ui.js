(() => {
  window.JYMLog =
    window.JYMLog || {};

  const workout =
    window.JYMLog.workout;

  const exercises =
    workout.exercises;

  let state =
    workout.state;

  let initialized = false;
  let navigate = null;
  let toast = null;
  let finishInProgress = false;
  let retryPendingInProgress = false;
  let doneActionLocked = false;
  let recommendationRequestId = 0;
  let latestRecommendations = [];
  let recommendationApplyInProgress =
    false;
  let activeRecommendationIndex =
    null;
  let selectedRecommendationIndexes =
    new Set();

  const startWorkoutBtn =
    document.getElementById(
      "startWorkoutBtn"
    );

  const workoutStep =
    document.getElementById(
      "workoutStep"
    );

  const workoutRoutineLabel =
    document.getElementById(
      "workoutRoutineLabel"
    );

  const workoutStepCount =
    document.getElementById(
      "workoutStepCount"
    );

  const workoutPlanToolbar =
    document.getElementById(
      "workoutPlanToolbar"
    );

  const workoutTitle =
    document.getElementById(
      "workoutTitle"
    );

  const workoutProgress =
    document.getElementById(
      "workoutProgress"
    );

  const targetText =
    document.getElementById(
      "targetText"
    );

  const previousText =
    document.getElementById(
      "previousText"
    );

  const setList =
    document.getElementById(
      "setList"
    );

  const prevExerciseBtn =
    document.getElementById(
      "prevExerciseBtn"
    );

  const nextExerciseBtn =
    document.getElementById(
      "nextExerciseBtn"
    );

  const finishWorkoutBtn =
    document.getElementById(
      "finishWorkoutBtn"
    );

  const workoutNavCounter =
    document.getElementById(
      "workoutNavCounter"
    );

  const workoutMoreBtn =
    document.getElementById(
      "workoutMoreBtn"
    );

  const workoutMoreModal =
    document.getElementById(
      "workoutMoreModal"
    );

  const closeWorkoutMoreBtn =
    document.getElementById(
      "closeWorkoutMoreBtn"
    );

  const elapsed =
    document.getElementById(
      "elapsed"
    );

  const workoutScreen =
    document.getElementById(
      "screen-workout"
    );

    const timerCard =
    document.getElementById(
      "timerCard"
    );

  const timerTime =
    document.getElementById(
      "timerTime"
    );

  const sub15Btn =
    document.getElementById(
      "sub15Btn"
    );

  const add15Btn =
    document.getElementById(
      "add15Btn"
    );

  const add30Btn =
    document.getElementById(
      "add30Btn"
    );

  const stopTimerBtn =
    document.getElementById(
      "stopTimerBtn"
    );

  const fatigueModal =
    document.getElementById(
      "fatigueModal"
    );

  const scoreRow =
    document.getElementById(
      "scoreRow"
    );

  const confirmFinishBtn =
    document.getElementById(
      "confirmFinishBtn"
    );

  const summaryDuration =
    document.getElementById(
      "summaryDuration"
    );

  const summarySets =
    document.getElementById(
      "summarySets"
    );

  const summaryVolume =
    document.getElementById(
      "summaryVolume"
    );

  const summaryPrCard =
    document.getElementById(
      "summaryPrCard"
    );

  const summaryPrCount =
    document.getElementById(
      "summaryPrCount"
    );

  const summaryPrList =
    document.getElementById(
      "summaryPrList"
    );

  const summaryViewAnalysisBtn =
    document.getElementById(
      "summaryViewAnalysisBtn"
    );

  let summaryPrRequestId = 0;

  const fatigueCompletionSummary =
    document.getElementById(
      "fatigueCompletionSummary"
    );

  const pendingSessionBanner =
    document.getElementById(
      "pendingSessionBanner"
    );

  const pendingSessionMessage =
    document.getElementById(
      "pendingSessionMessage"
    );

  const retrySaveSessionBtn =
    document.getElementById(
      "retrySaveSessionBtn"
    );

  const pendingRoutineUpdateBanner =
    document.getElementById(
      "pendingRoutineUpdateBanner"
    );

  const pendingRoutineUpdateMessage =
    document.getElementById(
      "pendingRoutineUpdateMessage"
    );

  const retryRoutineUpdateBtn =
    document.getElementById(
      "retryRoutineUpdateBtn"
    );

  const dismissRoutineUpdateBtn =
    document.getElementById(
      "dismissRoutineUpdateBtn"
    );

  const openSessionPlanBtn =
    document.getElementById(
      "openSessionPlanBtn"
    );

  const openSessionPlanFromEmptyBtn =
    document.getElementById(
      "openSessionPlanFromEmptyBtn"
    );

  const workoutPlanStatus =
    document.getElementById(
      "workoutPlanStatus"
    );

  const workoutEntryStatusBadge =
    document.getElementById(
      "workoutEntryStatusBadge"
    );

  const workoutAllSkippedEmpty =
    document.getElementById(
      "workoutAllSkippedEmpty"
    );

  const workoutTargetBox =
    document.getElementById(
      "workoutTargetBox"
    );

  const workoutPreviousBox =
    document.getElementById(
      "workoutPreviousBox"
    );

  const workoutQuickTools =
    document.getElementById(
      "workoutQuickTools"
    );

  const openPlateCalcBtn =
    document.getElementById(
      "openPlateCalcBtn"
    );

  const openWarmupGenBtn =
    document.getElementById(
      "openWarmupGenBtn"
    );

  const openWorkoutMemoBtn =
    document.getElementById(
      "openWorkoutMemoBtn"
    );

  const openWorkoutMemoFromMoreBtn =
    document.getElementById(
      "openWorkoutMemoFromMoreBtn"
    );

  const exerciseMemoModal =
    document.getElementById(
      "exerciseMemoModal"
    );

  const exerciseMemoSubtitle =
    document.getElementById(
      "exerciseMemoSubtitle"
    );

  const closeExerciseMemoBtn =
    document.getElementById(
      "closeExerciseMemoBtn"
    );

  const workoutMemoTextarea =
    document.getElementById(
      "workoutMemoTextarea"
    );

  const workoutMemoCounter =
    document.getElementById(
      "workoutMemoCounter"
    );

  const clearWorkoutMemoBtn =
    document.getElementById(
      "clearWorkoutMemoBtn"
    );

  const saveWorkoutMemoBtn =
    document.getElementById(
      "saveWorkoutMemoBtn"
    );

  let memoEditTarget = null;

  const openPlateCalcFromMoreBtn =
    document.getElementById(
      "openPlateCalcFromMoreBtn"
    );

  const openWarmupGenFromMoreBtn =
    document.getElementById(
      "openWarmupGenFromMoreBtn"
    );

  const plateCalculatorModal =
    document.getElementById(
      "plateCalculatorModal"
    );

  const closePlateCalcBtn =
    document.getElementById(
      "closePlateCalcBtn"
    );

  const plateTargetWeightInput =
    document.getElementById(
      "plateTargetWeightInput"
    );

  const plateExerciseHint =
    document.getElementById(
      "plateExerciseHint"
    );

  const plateStepDownBtn =
    document.getElementById(
      "plateStepDownBtn"
    );

  const plateStepUpBtn =
    document.getElementById(
      "plateStepUpBtn"
    );

  const plateBarPresetGrid =
    document.getElementById(
      "plateBarPresetGrid"
    );

  const plateAchievedTotal =
    document.getElementById(
      "plateAchievedTotal"
    );

  const platePerSideText =
    document.getElementById(
      "platePerSideText"
    );

  const plateBarbellStage =
    document.getElementById(
      "plateBarbellStage"
    );

  const plateBadgeList =
    document.getElementById(
      "plateBadgeList"
    );

  const plateStatusBanner =
    document.getElementById(
      "plateStatusBanner"
    );

  const plateInventoryGrid =
    document.getElementById(
      "plateInventoryGrid"
    );

  const applyPlateWeightBtn =
    document.getElementById(
      "applyPlateWeightBtn"
    );

  const warmupPresetBar =
    document.getElementById(
      "warmupPresetBar"
    );

  const warmupGuideArea =
    document.getElementById(
      "warmupGuideArea"
    );

  const workoutMoreWarmupStatus =
    document.getElementById(
      "workoutMoreWarmupStatus"
    );

  const customWarmupModal =
    document.getElementById(
      "customWarmupModal"
    );

  const closeCustomWarmupBtn =
    document.getElementById(
      "closeCustomWarmupBtn"
    );

  const customWarmupExerciseHint =
    document.getElementById(
      "customWarmupExerciseHint"
    );

  const customWarmupList =
    document.getElementById(
      "customWarmupList"
    );

  const addCustomWarmupStepBtn =
    document.getElementById(
      "addCustomWarmupStepBtn"
    );

  const resetCustomWarmupBtn =
    document.getElementById(
      "resetCustomWarmupBtn"
    );

  const saveCustomWarmupBtn =
    document.getElementById(
      "saveCustomWarmupBtn"
    );

  let plateCalcState = {
    targetWeight: 80,
    barWeight: 20,
    availablePlates: [25, 20, 15, 10, 5, 2.5, 1.25],
    targetSetIndex: 0
  };

  const warmupUiByEntry = new Map();
  let renderWarmupGuide = () => {};
  let customWarmupDraft = {
    exercise: null,
    steps: []
  };

  const workoutSetSectionTitle =
    document.getElementById(
      "workoutSetSectionTitle"
    );

  const workoutSetOptionsHead =
    document.getElementById(
      "workoutSetOptionsHead"
    );

  const routineApplyPolicyBox =
    document.getElementById(
      "routineApplyPolicyBox"
    );

  const routineUpdatePreviewArea =
    document.getElementById(
      "routineUpdatePreviewArea"
    );

  const routineUpdatePreviewList =
    document.getElementById(
      "routineUpdatePreviewList"
    );

  const sessionPlanModal =
    document.getElementById(
      "sessionPlanModal"
    );

  const sessionPlanList =
    document.getElementById(
      "sessionPlanList"
    );

  const sessionExercisePickerModal =
    document.getElementById(
      "sessionExercisePickerModal"
    );

  const sessionExercisePickerTitle =
    document.getElementById(
      "sessionExercisePickerTitle"
    );

  const sessionPickerSearchInput =
    document.getElementById(
      "sessionPickerSearchInput"
    );

  const sessionPickerEquipmentFilter =
    document.getElementById(
      "sessionPickerEquipmentFilter"
    );

  const sessionPickerResults =
    document.getElementById(
      "sessionPickerResults"
    );

  const sessionPickerNameInput =
    document.getElementById(
      "sessionPickerNameInput"
    );

  const sessionPickerEquipmentSelect =
    document.getElementById(
      "sessionPickerEquipmentSelect"
    );

  const sessionPickerHistoryNotice =
    document.getElementById(
      "sessionPickerHistoryNotice"
    );

  const sessionPickerWeightInput =
    document.getElementById(
      "sessionPickerWeightInput"
    );

  const sessionPickerSetsInput =
    document.getElementById(
      "sessionPickerSetsInput"
    );

  const sessionPickerRepsInput =
    document.getElementById(
      "sessionPickerRepsInput"
    );

  const addSessionSetBtn =
    document.getElementById(
      "addSessionSetBtn"
    );
  const addOptionalBackoffBtn =
    document.getElementById(
      "addOptionalBackoffBtn"
    );
  const summaryAutoregCard =
    document.getElementById(
      "summaryAutoregCard"
    );
  const deferredAutoregIndexes = new Set();
  const autoregBackoffHolds = new Map();

  const confirmSetDeleteModal =
    document.getElementById(
      "confirmSetDeleteModal"
    );

  const confirmSetDeleteDescription =
    document.getElementById(
      "confirmSetDeleteDescription"
    );

  let pendingSetDeleteTarget = null;
  let pendingRoutineUpdatePayload = null;
  let pickerContext = null;
  let pickerSelectedTemplate = null;
  let pickerHistoryLookupSeq = 0;
  let pickerResolvedDefaults = null;

  const progressionRecommendation =
    document.getElementById(
      "progressionRecommendation"
    );

  const recommendTitle =
    document.getElementById(
      "recommendTitle"
    );

  const recommendText =
    document.getElementById(
      "recommendText"
    );

  const recommendReason1 =
    document.getElementById(
      "recommendReason1"
    );

  const recommendReason2 =
    document.getElementById(
      "recommendReason2"
    );

  const recommendationList =
    document.getElementById(
      "recommendationList"
    );

  const recommendationListMessage =
    document.getElementById(
      "recommendationListMessage"
    );

  const recommendationBatchArea =
    document.getElementById(
      "recommendationBatchArea"
    );

  const recommendationSelectAll =
    document.getElementById(
      "recommendationSelectAll"
    );

  const recommendationBatchSummary =
    document.getElementById(
      "recommendationBatchSummary"
    );

  const applySelectedRecommendationsBtn =
    document.getElementById(
      "applySelectedRecommendationsBtn"
    );

  const recommendationBatchMessage =
    document.getElementById(
      "recommendationBatchMessage"
    );

  const layerManager =
    window.JYMLog.layerManager;

  function showToast(message) {
    if (
      typeof toast === "function"
    ) {
      toast(message);
    }
  }

  function syncState() {
    state = workout.state;
    return state;
  }

  function hasWorkoutElements() {
    return Boolean(
      workoutStep &&
      workoutTitle &&
      workoutProgress &&
      targetText &&
      previousText &&
      setList &&
      prevExerciseBtn &&
      nextExerciseBtn
    );
  }

  const policy = window.JYMLog.progressionPolicy;
  const optionsToggle = document.getElementById("toggleSetOptions");

  function cleanDisplayNumber(value) {
    const num = Math.round((Number(value) || 0) * 100) / 100;
    return String(num);
  }

  function formatPreviousPerformanceComparison(previousRaw, targetWeight) {
    const raw = String(previousRaw || "").trim();
    if (!raw || raw === "이전 기록 없음") {
      return {
        hasRecord: false,
        plainText: "이전 기록 없음",
        html: "이전 기록 없음",
        direction: "none",
        previousWeight: null,
        delta: null
      };
    }

    const weightMatch = raw.match(/^(\d+(?:\.\d+)?)\s*kg/i);
    if (!weightMatch) {
      return {
        hasRecord: true,
        plainText: raw,
        html: escapeRecommendationHtml(raw),
        direction: "none",
        previousWeight: null,
        delta: null
      };
    }

    const prevWeight = Number(weightMatch[1]);
    const prevLabel = cleanDisplayNumber(prevWeight);
    const targetNum = Number(targetWeight);
    const hasValidTarget = Number.isFinite(targetNum) && targetNum >= 0;
    const prevCents = Math.round(prevWeight * 100);
    const targetCents = hasValidTarget ? Math.round(targetNum * 100) : prevCents;
    const diffCents = prevCents - targetCents;

    let direction = "same";
    let deltaPlain = "";
    let deltaHtml = "";
    if (diffCents < 0) {
      const absDiff = cleanDisplayNumber(Math.abs(diffCents) / 100);
      direction = "down";
      deltaPlain = `(▼${absDiff})`;
      deltaHtml = `<span class="prev-delta is-down">(▼${escapeRecommendationHtml(absDiff)})</span>`;
    } else if (diffCents > 0) {
      const absDiff = cleanDisplayNumber(Math.abs(diffCents) / 100);
      direction = "up";
      deltaPlain = `(▲${absDiff})`;
      deltaHtml = `<span class="prev-delta is-up">(▲${escapeRecommendationHtml(absDiff)})</span>`;
    }

    let setsRepsText = "";
    const parts = raw.split("·");
    if (parts.length >= 2) {
      const restPart = parts.slice(1).join("·").trim();
      const crossMatch = restPart.match(/^(\d+)\s*[×xX]\s*([0-9]+(?:\s*[–-]\s*[0-9]+)?)/);
      if (crossMatch) {
        setsRepsText = `${crossMatch[1]} × ${crossMatch[2].replace(/\s+/g, "")}`;
      } else if (restPart.includes("/")) {
        const repTokens = restPart
          .split("/")
          .map((t) => Number(String(t).replace(/[^\d.]/g, "")))
          .filter((n) => Number.isFinite(n) && n > 0);
        if (repTokens.length > 0) {
          const minR = Math.min(...repTokens);
          const maxR = Math.max(...repTokens);
          setsRepsText = `${repTokens.length} × ${minR === maxR ? minR : `${minR}–${maxR}`}`;
        }
      } else if (restPart) {
        setsRepsText = restPart;
      }
    }

    const suffixPlain = setsRepsText ? ` · ${setsRepsText}` : "";
    const suffixHtml = setsRepsText ? ` · ${escapeRecommendationHtml(setsRepsText)}` : "";

    return {
      hasRecord: true,
      plainText: `${prevLabel}${deltaPlain}${suffixPlain}`,
      html: `${escapeRecommendationHtml(prevLabel)}${deltaHtml}${suffixHtml}`,
      direction,
      previousWeight: prevWeight,
      delta: diffCents / 100
    };
  }

  function formatRirRpeText(rir) {
    if (!policy.isRir(rir)) return "";
    if (rir >= 4) return "RIR 4+";
    const rpe = policy.rirToRpe ? policy.rirToRpe(rir) : (10 - rir);
    const fmt = (n) => Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
    return `RPE ${fmt(rpe)} (RIR ${fmt(rir)})`;
  }

  function detailText(set, options = {}) {
    const hasPlanMeta = Boolean(options?.hasPlanMeta);
    const kind = Object.hasOwn(policy.setKinds, set.kind) ? policy.setKinds[set.kind] : "미분류";
    const kindToken = hasPlanMeta || kind === "작업 세트" ? "" : kind;
    const rir = formatRirRpeText(set.rir);
    return [kindToken, rir, set.maxEffort === true ? "최대 반복 평가" : ""].filter(Boolean).join(" · ");
  }

  function setOptions(set, index, exercise, totalSets = exercise.sets, canEditSets = false, hasPlanMeta = false) {
    const lastAdaptive = index === totalSets-1 && exercise.progressionPolicy?.recommendationMode === "adaptive";
    const options = (labels, value) => Object.entries(labels).map(([id, label]) =>
      `<option value="${id}" ${id === String(value) ? "selected" : ""}>${label}</option>`
    ).join("");
    const rpeOptions = [
      ["3", "RPE 7 (RIR 3)"],
      ["2.5", "RPE 7.5 (RIR 2.5)"],
      ["2", "RPE 8 (RIR 2)"],
      ["1.5", "RPE 8.5 (RIR 1.5)"],
      ["1", "RPE 9 (RIR 1)"],
      ["0.5", "RPE 9.5 (RIR 0.5)"],
      ["0", "RPE 10 (RIR 0)"],
      ["4", "RIR 4+"],
      ["3.5", "RPE 6.5 (RIR 3.5)"]
    ];
    const currentRirKey = policy.isRir(set.rir) ? String(set.rir) : "";
    const rpeOptionsHtml = rpeOptions.map(([val, label]) =>
      `<option value="${val}" ${val === currentRirKey ? "selected" : ""}>${label}</option>`
    ).join("");
    const title = (index + 1) + "세트 ";
    const setIdAttr = set?.setId ? `data-set-id="${escapeRecommendationHtml(set.setId)}"` : "";
    const summaryText = detailText(set, { hasPlanMeta });
    const actionsHtml = canEditSets && set?.setId
      ? `<div class="set-detail-actions">
          <div class="set-detail-move-group">
            <button type="button" class="ghost-btn set-move-btn set-move-up" data-set-action="up" ${setIdAttr} ${index === 0 ? "disabled" : ""} aria-label="${title}위로 이동">▲</button>
            <button type="button" class="ghost-btn set-move-btn set-move-down" data-set-action="down" ${setIdAttr} ${index === totalSets - 1 ? "disabled" : ""} aria-label="${title}아래로 이동">▼</button>
          </div>
          <button type="button" class="ghost-btn routine-delete-btn set-delete-btn" data-set-action="remove" ${setIdAttr} ${totalSets <= 1 ? "disabled" : ""} aria-label="${title}삭제">삭제</button>
        </div>`
      : "";
    return `
      <small class="set-detail-summary"${summaryText ? "" : " hidden"}>${escapeRecommendationHtml(summaryText)}</small>
      <div class="set-detail-fields">
        <select data-detail="kind" aria-label="${title}유형">
          ${!Object.hasOwn(policy.setKinds, set.kind) ? '<option value="" disabled selected>미분류</option>' : ""}
          ${options(policy.setKinds, set.kind)}
        </select>
        <select data-detail="rir" aria-label="${title}RPE/RIR">
          <option value="">RPE/RIR 선택</option>
          ${rpeOptionsHtml}
        </select>
        ${lastAdaptive ? `<label class="set-assessment" ${set.kind==="work"&&set.rir===0?"":"hidden"}>
          <input type="checkbox" data-detail="maxEffort" ${set.maxEffort===true?"checked":""}>
          최대 반복 평가로 기록 (선택)
        </label>` : ""}
        ${actionsHtml}
      </div>`;
  }

  function updateSetHelp() {
    const hasSpecialSet = [...setList.querySelectorAll('[data-detail="kind"]')]
      .some(input => input.value && input.value !== "work");
    document.getElementById("setOptionsHelp").textContent = hasSpecialSet
      ? "워밍업·탑세트·백오프가 포함된 운동은 이번 회차에 일괄 증량을 추천하지 않아요."
      : "RIR은 세트를 마친 뒤 더 할 수 있었던 횟수예요. 입력은 선택 사항입니다.";
  }

  function handleDetailChange(event) {
    const input = event.target.closest("[data-detail]");
    if (!input) return;
    const row = input.closest(".set-row");
    const field = input.dataset.detail;
    const value = field === "maxEffort" ? input.checked : field === "rir" ? (input.value === "" ? null : Number(input.value)) : input.value;
    try {
      const set = workout.updateSetDetail(workout.state.activeExercise, Number(row.dataset.set), field, value);
      const hasPlanMeta = row.dataset.hasPlanMeta === "true";
      const summaryEl = row.querySelector(".set-detail-summary");
      const nextSummary = detailText(set, { hasPlanMeta });
      if (summaryEl) {
        summaryEl.textContent = nextSummary;
        summaryEl.hidden = !nextSummary;
      }
      const assessment=row.querySelector(".set-assessment");
      if (assessment) {
        assessment.hidden = set.kind!=="work" || set.rir!==0;
        assessment.querySelector("input").checked = set.maxEffort===true;
      }
      if (field === "kind" && hasPlanMeta) {
        renderWorkout();
        return;
      }
      updateSetHelp();
    } catch (error) {
      showToast(error.message);
      renderWorkout();
    }
  }

  function setWorkoutContentVisible(visible) {
    if (workoutAllSkippedEmpty) {
      workoutAllSkippedEmpty.hidden = visible;
    }
    if (workoutTargetBox) {
      workoutTargetBox.hidden = !visible;
    }
    if (workoutPreviousBox) {
      workoutPreviousBox.hidden = !visible;
    }
    if (workoutQuickTools) {
      workoutQuickTools.hidden = !visible;
    }
    if (workoutSetSectionTitle) {
      workoutSetSectionTitle.hidden = !visible;
    }
    if (workoutSetOptionsHead) {
      workoutSetOptionsHead.hidden = !visible;
    }
    if (setList) {
      setList.hidden = !visible;
    }
    if (addSessionSetBtn) {
      addSessionSetBtn.hidden = !visible;
    }
    if (addOptionalBackoffBtn && !visible) {
      addOptionalBackoffBtn.hidden = true;
    }
    if (warmupPresetBar && !visible) {
      warmupPresetBar.hidden = true;
    }
    if (warmupGuideArea && !visible) {
      warmupGuideArea.hidden = true;
    }
    if (!visible) {
      document.getElementById("setOptionsHelp")?.classList.add("hidden");
    }
  }

  function renderWorkout() {
    syncState();

    if (!hasWorkoutElements()) {
      return;
    }

    const planEntries = workout.getSessionEntries?.() || [];
    const usingPlan = planEntries.length > 0;
    const navigableEntries = usingPlan
      ? planEntries.filter((entry) => entry.status !== "skipped")
      : [];

    const routineLabelText = String(
      state.routineName ||
      window.JYMLog.routines?.activeRoutine?.name ||
      "오늘의 운동"
    ).trim() || "오늘의 운동";

    if (workoutPlanStatus) {
      const skippedCount = planEntries.filter((e) => e.status === "skipped").length;
      const plan = workout.getSessionPlan?.();
      const modified = Boolean(plan?.modified);
      const progCtx = plan?.programContext;
      const parts = [];
      if (progCtx?.isDeload) {
        parts.push(
          progCtx.deloadSource === "manual"
            ? "디로딩(수동) · 증량 보호"
            : `디로딩(W${progCtx.weekIndex}) · 증량 보호`
        );
      } else if (progCtx?.programId) {
        parts.push(`W${progCtx.weekIndex} D${progCtx.dayIndex + 1}`);
      }
      if (modified) {
        parts.push(`오늘 변경됨${skippedCount > 0 ? ` · 건너뜀 ${skippedCount}개` : ""}`);
      }
      workoutPlanStatus.textContent = parts.join(" · ");
      workoutPlanStatus.classList.toggle("is-deload", Boolean(progCtx?.isDeload));
      if (workoutPlanToolbar) {
        workoutPlanToolbar.hidden = parts.length === 0;
      }
    }

    if (usingPlan && navigableEntries.length === 0) {
      setWorkoutContentVisible(false);
      if (workoutEntryStatusBadge) {
        workoutEntryStatusBadge.hidden = true;
      }
      if (workoutRoutineLabel && workoutStepCount) {
        workoutRoutineLabel.textContent = routineLabelText;
        workoutStepCount.textContent = `0 / ${planEntries.length}`;
      } else {
        workoutStep.textContent = `${routineLabelText} 0 / ${planEntries.length}`;
      }
      workoutTitle.textContent = "모든 운동 건너뜀";
      workoutProgress.style.width = "0%";
      prevExerciseBtn.disabled = true;
      nextExerciseBtn.disabled = true;
      nextExerciseBtn.textContent = "다음 →";
      nextExerciseBtn.classList.remove("is-finish");
      delete nextExerciseBtn.dataset.action;
      if (workoutNavCounter) {
        workoutNavCounter.textContent = `0 / ${planEntries.length}`;
      }
      const guideButton = document.getElementById("workoutGuide");
      if (guideButton) guideButton.hidden = true;
      setList.innerHTML = "";
      return;
    }

    setWorkoutContentVisible(true);
    nextExerciseBtn.disabled = false;

    const activeEntry = usingPlan ? workout.getActiveEntry?.() : null;
    const exerciseIndex = usingPlan
      ? (activeEntry
          ? planEntries.findIndex((e) => e.entryId === activeEntry.entryId)
          : Math.max(0, planEntries.findIndex((e) => e.status !== "skipped")))
      : (Number(state.activeExercise) || 0);

    const currentEntry = usingPlan ? planEntries[exerciseIndex] : null;
    if (workoutEntryStatusBadge) {
      const isPartialPreserved = currentEntry?.status === "partial-replaced";
      workoutEntryStatusBadge.hidden = !isPartialPreserved;
      if (isPartialPreserved) {
        workoutEntryStatusBadge.textContent = "부분 교체(보존) · 완료 기록 수정 가능";
      }
    }

    const exercise = usingPlan
      ? currentEntry?.exercise
      : exercises[exerciseIndex];

    if (!exercise) {
      console.warn(
        "[JYM Log] 표시할 운동을 찾을 수 없습니다."
      );
      return;
    }

    const totalCount = usingPlan ? navigableEntries.length : exercises.length;
    const activePos = usingPlan
      ? navigableEntries.findIndex((e) => e.entryId === currentEntry?.entryId)
      : exerciseIndex;
    const displayPos = activePos >= 0 ? activePos : 0;

    if (workoutRoutineLabel && workoutStepCount) {
      workoutRoutineLabel.textContent = routineLabelText;
      workoutStepCount.textContent = `${displayPos + 1} / ${totalCount}`;
    } else {
      workoutStep.textContent = `${routineLabelText} ${displayPos + 1} / ${totalCount}`;
    }

    const goal = policy.normalizeGoal(exercise.goal);
    document.getElementById("workoutGoal").textContent =
      goal === "unspecified" ? "기본 기록" : policy.goals[goal];

    workoutTitle.textContent =
      exercise.name;

    const currentMemo = typeof policy.normalizeExerciseMemo === "function"
      ? policy.normalizeExerciseMemo(exercise.memo)
      : String(exercise.memo || "").trim();
    if (openWorkoutMemoBtn) {
      openWorkoutMemoBtn.classList.toggle("has-memo", Boolean(currentMemo));
    }

    const guideButton = document.getElementById("workoutGuide");
    if (guideButton) {
      const guide = window.JYMLog.exerciseGuides?.resolve(exercise);
      guideButton.hidden = !guide;
      if (guide) {
        guideButton.dataset.guideId = guide.id;
        guideButton.setAttribute("aria-label", guide.name + " 3D 가이드");
      } else {
        delete guideButton.dataset.guideId;
        guideButton.removeAttribute("aria-label");
      }
    }

    workoutProgress.style.width =
      `${((displayPos + 1) / Math.max(1, totalCount)) * 100}%`;

    const setCount = usingPlan
      ? (planEntries[exerciseIndex]?.sets?.length || exercise.sets)
      : exercise.sets;

    targetText.textContent =
      `${cleanDisplayNumber(exercise.weight)}kg · ${setCount} × ${
        exercise.min === exercise.max
          ? exercise.min
          : `${exercise.min}–${exercise.max}`
      }`;

    const autoregApi = window.JYMLog.autoregProgression;
    const autoregTarget = exercise.autoregRule && autoregApi?.getRuleTarget
      ? autoregApi.getRuleTarget(exercise, exercise.autoregState)
      : null;
    if (exercise.autoregRule === "LOGIC_OHP_STEP_DOWN" && autoregTarget) {
      targetText.textContent = `${cleanDisplayNumber(exercise.weight)}kg · ${autoregTarget.successSetTargets.join(" / ")} · RPE ${cleanDisplayNumber(autoregTarget.targetRpe)}`;
    } else if (exercise.progressionPolicy?.recommendationMode === "adaptive" && exercise.plannedReps) {
      targetText.textContent = cleanDisplayNumber(exercise.weight) + "kg · " + exercise.setTargets.join(" / ") + "회";
    }
    if (addOptionalBackoffBtn) {
      const entrySets = currentEntry?.sets || [];
      const hasBackoffAlready = entrySets.some((s) => s?.kind === "backoff");
      const canOfferBackoff = Boolean(
        usingPlan &&
        currentEntry?.status === "active" &&
        !hasBackoffAlready &&
        autoregTarget &&
        (exercise.autoregRule === "LOGIC_STEP_DOWN" || exercise.autoregRule === "LOGIC_OHP_STEP_DOWN") &&
        autoregTarget.stageIndex === 2
      );
      addOptionalBackoffBtn.hidden = !canOfferBackoff;
      if (canOfferBackoff) {
        const boSpec = autoregApi?.buildOptionalBackoffSet?.(exercise.weight, exercise, 0.75);
        addOptionalBackoffBtn.textContent = boSpec
          ? `+ 선택 백오프 1×8~10 추가 (${cleanDisplayNumber(boSpec.targetWeight)}kg)`
          : "+ 선택 백오프 1×8~10 추가";
        addOptionalBackoffBtn.dataset.entryId = currentEntry.entryId;
      }
    }
    const prevComparison = formatPreviousPerformanceComparison(
      exercise.previous,
      exercise.weight
    );
    previousText.innerHTML = prevComparison.html;

    prevExerciseBtn.disabled =
      displayPos === 0;

    if (workoutNavCounter) {
      workoutNavCounter.textContent =
        `${displayPos + 1} / ${totalCount}`;
    }

    const isLastExercise =
      displayPos === totalCount - 1;

    nextExerciseBtn.textContent =
      isLastExercise
        ? "운동 완료"
        : "다음 →";
    nextExerciseBtn.classList.toggle(
      "is-finish",
      isLastExercise
    );
    nextExerciseBtn.dataset.action =
      isLastExercise ? "finish" : "next";

    const rows = [];
    const canEditSets = Boolean(
      usingPlan &&
      currentEntry &&
      currentEntry.status === "active"
    );
    if (addSessionSetBtn) {
      addSessionSetBtn.hidden = !canEditSets && usingPlan;
    }
    if (openWarmupGenBtn) {
      openWarmupGenBtn.disabled = false;
    }
    if (openWarmupGenFromMoreBtn) {
      openWarmupGenFromMoreBtn.disabled = false;
    }

    for (
      let setIndex = 0;
      setIndex < setCount;
      setIndex += 1
    ) {
      const set =
        workout.readSet(
          exerciseIndex,
          setIndex
        );

      const setValidation =
        workout.validateSet(set);

      const weightStep =
        Math.max(
          0.01,
          Number(
            exercise.increment
          ) || 1
        );

      const setIdValue = set?.setId ? escapeRecommendationHtml(set.setId) : "";
      const rowEditable = canEditSets && Boolean(set?.setId);

      const dragHandleMarkup = rowEditable
        ? `<div class="set-drag-handle reorder-drag-handle" data-set-drag-handle="true" data-reorder-handle="true" role="button" tabindex="-1" aria-label="${setIndex + 1}세트 순서 드래그 이동"><span aria-hidden="true">⋮⋮</span></div>`
        : "";

      let planMetaMarkup = "";
      if (exercise?.setMode === "per-set" || set?.planSetId) {
        const kindLabels = { warmup: "워밍업", top: "탑세트", backoff: "백오프", work: "작업 세트" };
        const kindLabel = kindLabels[set.kind] || "작업 세트";
        const linkText = set.link
          ? ` ${Number(set.link.value) > 0 ? "+" : ""}${set.link.value}${set.link.mode === "offset" ? "kg" : "%"}${set.link.basis === "actual" ? "·실시간" : ""}`
          : "";
        const repsLabel = set.minReps != null && set.maxReps != null
          ? (set.minReps === set.maxReps ? `${set.minReps}회` : `${set.minReps}–${set.maxReps}회`)
          : "";
        const rirLabel = set.targetRir != null ? ` · ${formatRirRpeText(set.targetRir)}` : "";
        const overrideLabel = set.manualWeightOverride ? " · 수동" : "";
        planMetaMarkup = `
          <div class="set-plan-meta">
            <span class="set-plan-badge is-${escapeRecommendationHtml(set.kind || "work")}">${escapeRecommendationHtml(kindLabel + linkText)}</span>
            <span class="set-plan-target-text">목표 ${Number(set.targetWeight ?? set.weight ?? 0)}kg × ${escapeRecommendationHtml(repsLabel)}${escapeRecommendationHtml(rirLabel + overrideLabel)}</span>
          </div>
        `;
      } else if (
        autoregTarget &&
        exercise.autoregRule === "LOGIC_OHP_STEP_DOWN" &&
        set.kind !== "warmup" &&
        set.kind !== "backoff"
      ) {
        const targetRepsForSet = autoregTarget.successSetTargets?.[setIndex];
        if (targetRepsForSet != null) {
          const rpeLabel = autoregTarget.targetRpe != null ? ` · RPE ${cleanDisplayNumber(autoregTarget.targetRpe)}` : "";
          planMetaMarkup = `
            <div class="set-autoreg-target-strip">
              <span>목표 ${cleanDisplayNumber(exercise.weight)}kg × ${targetRepsForSet}회${escapeRecommendationHtml(rpeLabel)}</span>
              <span>${setIndex + 1}세트</span>
            </div>
          `;
        }
      }

      const hasPlanMeta = Boolean(planMetaMarkup);

      rows.push(`
        <div
          class="set-row-wrap"
          data-set="${setIndex}"
          data-set-id="${setIdValue}"
          data-set-editable="${rowEditable ? "true" : "false"}"
        >
        <div
          class="set-row ${rowEditable ? "has-drag-handle" : ""} ${hasPlanMeta ? "has-plan-meta" : ""} ${set.kind === "warmup" ? "is-warmup" : ""} ${set.done ? "done" : ""}"
          data-set="${setIndex}"
          data-set-id="${setIdValue}"
          data-set-kind="${escapeRecommendationHtml(set.kind || "work")}"
          data-has-plan-meta="${hasPlanMeta ? "true" : "false"}"
          data-set-editable="${rowEditable ? "true" : "false"}"
        >
          ${planMetaMarkup}
          ${dragHandleMarkup}
          <div class="set-number">
            ${setIndex + 1}
          </div>

          <div class="set-value-control">
            <span
              class="set-value-label"
              aria-hidden="true"
            >
              중량
            </span>

            <input
              type="number"
              inputmode="decimal"
              enterkeyhint="done"
              min="0"
              max="1000"
              step="any"
              required
              value="${set.weight}"
              data-field="weight"
              data-set="${setIndex}"
              data-numeric-scrubber
              data-scrubber-unit="kg"
              data-scrubber-step="${weightStep}"
              data-weights="${exercise.incrementKind === "list" ? exercise.availableWeights.map(Number).join(",") : ""}"
              data-scrubber-pixels-per-step="38"
              aria-label="${setIndex + 1}세트 중량"
            >
          </div>

          <div class="set-value-control">
            <span
              class="set-value-label"
              aria-hidden="true"
            >
              반복
            </span>

            <input
              type="number"
              inputmode="numeric"
              enterkeyhint="done"
              min="0"
              max="100"
              step="1"
              required
              value="${set.reps}"
              data-field="reps"
              data-set="${setIndex}"
              data-numeric-scrubber
              data-scrubber-unit="회"
              data-scrubber-step="1"
              data-scrubber-pixels-per-step="38"
              aria-label="${setIndex + 1}세트 반복"
            >
          </div>

          <button
            class="set-done-btn"
            data-action="done"
            data-set="${setIndex}"
            type="button"
            aria-pressed="${String(Boolean(set.done))}"
            ${
              !set.done &&
              !setValidation.valid
                ? "disabled"
                : ""
            }
          >
            ${set.done ? "✓" : "완료"}
          </button>
          ${setOptions(set, setIndex, exercise, setCount, canEditSets, hasPlanMeta)}
        </div>
        </div>
      `);
    }

    setList.innerHTML =
      rows.join("");
    updateSetHelp();
    renderWarmupGuide({ exercise, sets: currentEntry?.sets || [], entry: currentEntry });

    window.JYMLog
      .numericScrubber
      ?.enhanceAll?.(
        setList
      );
  }

  function setRestTimerVisible(
    isVisible
  ) {
    const visible =
      Boolean(isVisible);

    timerCard?.classList.toggle(
      "hidden",
      !visible
    );

    timerCard?.setAttribute(
      "aria-hidden",
      String(!visible)
    );

    workoutScreen
      ?.classList.toggle(
        "has-rest-timer",
        visible
      );

    if (!visible) {
      timerCard?.classList.remove(
        "is-ending"
      );
    }
  }

  function renderRestTimer(
    remainingSeconds
  ) {
    const safeRemaining =
      Math.max(
        0,
        Math.floor(
          Number(
            remainingSeconds
          ) || 0
        )
      );

    if (timerTime) {
      timerTime.textContent =
        workout.formatTime(
          safeRemaining
        );
    }

    timerCard?.classList.toggle(
      "is-ending",
      safeRemaining > 0 &&
      safeRemaining <= 10
    );

    if (sub15Btn) {
      sub15Btn.disabled =
        safeRemaining <= 0;
    }

    if (add15Btn) {
      add15Btn.disabled =
        safeRemaining <= 0;
    }

    if (add30Btn) {
      add30Btn.disabled =
        safeRemaining <= 0;
    }

    if (stopTimerBtn) {
      stopTimerBtn.disabled =
        safeRemaining <= 0;
    }
  }

  function handleRestTimerFinish() {
    renderRestTimer(0);

    setRestTimerVisible(
      false
    );

    if (window.JYMLog.gymEnvironment?.notifyRestFinished) {
      window.JYMLog.gymEnvironment.notifyRestFinished();
    } else {
      try {
        navigator.vibrate?.([160, 80, 160]);
      } catch {
        // 진동 미지원 환경은 무시합니다.
      }
    }

    showToast(
      "휴식 시간이 끝났습니다."
    );
  }

  function startRest(seconds) {
    window.JYMLog.gymEnvironment?.unlockAudioContext?.();
    setRestTimerVisible(
      true
    );

    const started =
      workout.startRestTimer(
        seconds,
        renderRestTimer,
        handleRestTimerFinish
      );

    if (!started) {
      setRestTimerVisible(
        false
      );
    }
  }

  function restoreRestTimer() {
    const resumed =
      workout.resumeRestTimer(
        renderRestTimer,
        handleRestTimerFinish
      );

    setRestTimerVisible(
      resumed
    );

    return resumed;
  }

  function startElapsed() {
    if (!elapsed) {
      return;
    }

    workout.startElapsedTimer(
      (elapsedSeconds) => {
        elapsed.textContent =
          workout.formatTime(
            elapsedSeconds
          );
      }
    );
  }

  function startWorkout() {
    if (
      exercises.length === 0
    ) {
      showToast(
        "루틴에 운동을 먼저 추가해 주세요."
      );
      return;
    }

    const workoutContext =
      window.JYMLog
        .routineOverride
        ?.getWorkoutContext?.() ||
      {};
    const activeRoutineId =
      workoutContext.overrideRoutineId ||
      window.JYMLog.routines?.activeRoutineId ||
      workout.state.routineId;
    const programContext =
      window.JYMLog.routines?.getProgramContextForRoutine?.(activeRoutineId) ||
      null;

    workout.beginWorkout({
      ...workoutContext,
      programContext
    });
    window.JYMLog.gymEnvironment?.unlockAudioContext?.();
    window.JYMLog.gymEnvironment?.setWorkoutScreenActive?.(true);
    window.JYMLog.routineUI?.refresh();

    syncState();

    setFinishBusy(false);
    renderWorkout();
    startElapsed();
    restoreRestTimer();

    if (
      typeof navigate === "function"
    ) {
      navigate("workout");
    }
  }

  function setRecommendationBusy(
    isBusy
  ) {
    progressionRecommendation
      ?.setAttribute(
        "aria-busy",
        String(isBusy)
      );
  }

  function formatWeight(value) {
    const number = Number(value);

    if (!Number.isFinite(number)) {
      return "0";
    }

    return Number.isInteger(number)
      ? String(number)
      : String(
          Math.round(number * 100) /
          100
        );
  }

  function areWeightsEqual(
    first,
    second
  ) {
    return Math.abs(
      Number(first) - Number(second)
    ) <= 0.001;
  }

  function formatSetTargets(
    targets
  ) {
    return (Array.isArray(targets) ? targets : [])
      .map(
        (target) =>
          Number(target) || 0
      )
      .join(" / ");
  }

  function getRecommendationTransitionText(
    recommendation
  ) {
    if (recommendation?.setMode === "per-set" && recommendation.transitionSummary) {
      return recommendation.transitionSummary + (recommendation.backoffNotice ? `\n${recommendation.backoffNotice}` : "");
    }
    const current =
      `${formatWeight(
        recommendation.currentWeight
      )}kg · ${formatSetTargets(
        recommendation.currentSetTargets
      )}`;
    const next =
      `${formatWeight(
        recommendation.nextWeight
      )}kg · ${formatSetTargets(
        recommendation.nextSetTargets
      )}`;

    return `${current} → ${next}`;
  }

  function isProgressionAction(action) {
    return (
      action === "increase" || action === "add-rep" ||
      action === "advance-stage"
    );
  }

  function normalizeExerciseName(value) {
    return String(value || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
  }

  function escapeRecommendationHtml(
    value
  ) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function setRecommendationListMessage(
    message,
    isError = false
  ) {
    if (!recommendationListMessage) {
      return;
    }

    recommendationListMessage.textContent =
      message;

    recommendationListMessage.classList.toggle(
      "error",
      isError
    );
  }

  function resetRecommendationList() {
    latestRecommendations = [];
    recommendationApplyInProgress =
      false;
    activeRecommendationIndex =
      null;
    selectedRecommendationIndexes =
      new Set();

    if (recommendationBatchArea) {
      recommendationBatchArea.classList.add(
        "hidden"
      );
    }

    if (recommendationList) {
      recommendationList.innerHTML = "";
    }

    setRecommendationListMessage("");
  }

  function isSameRecommendedExercise(
    exercise,
    recommendation
  ) {
    if (!exercise || !recommendation) {
      return false;
    }

    const recommendationId =
      String(
        recommendation.exerciseId ||
        ""
      );

    const exerciseId =
      String(exercise.id || "");

    if (
      recommendationId &&
      exerciseId
    ) {
      return (
        recommendationId ===
        exerciseId
      );
    }

    return (
      normalizeExerciseName(
        exercise.name
      ) ===
      normalizeExerciseName(
        recommendation.exerciseName
      )
    );
  }

  function findExerciseForRecommendation(
    recommendation
  ) {
    if (!recommendation) {
      return null;
    }

    const preferredIndex =
      Number(
        recommendation.exerciseIndex
      );

    if (
      Number.isInteger(
        preferredIndex
      ) &&
      preferredIndex >= 0 &&
      isSameRecommendedExercise(
        exercises[preferredIndex],
        recommendation
      )
    ) {
      return {
        exercise:
          exercises[preferredIndex],
        exerciseIndex:
          preferredIndex
      };
    }

    const matchedIndex =
      exercises.findIndex(
        (exercise) =>
          isSameRecommendedExercise(
            exercise,
            recommendation
          )
      );

    if (matchedIndex < 0) {
      return null;
    }

    return {
      exercise:
        exercises[matchedIndex],
      exerciseIndex:
        matchedIndex
    };
  }

  function getRecommendationApplyState(
    recommendation
  ) {
    if (
      recommendation?.autoregRule ||
      !isProgressionAction(
        recommendation?.action
      )
    ) {
      return {
        showButton: false,
        canApply: false,
        state: "not-needed"
      };
    }

    const matched =
      findExerciseForRecommendation(
        recommendation
      );

    if (!matched) {
      return {
        showButton: true,
        canApply: false,
        state: "missing",
        buttonText:
          "추천 대상 확인 필요",
        message:
          "추천 대상 운동을 현재 루틴에서 찾을 수 없습니다.",
        isError: true
      };
    }

    if (
      !recommendation
        .currentSessionSaved
    ) {
      return {
        ...matched,
        showButton: true,
        canApply: false,
        state: "waiting",
        buttonText:
          "완료 기록 저장 후 적용",
        message:
          "완료 기록이 저장되면 다음 목표를 적용할 수 있습니다.",
        isError: false
      };
    }

    const currentStageIndex =
      Number(
        matched.exercise
          .progressionState
          ?.currentStageIndex
      ) || 0;
    const expectedCurrentStage =
      Number(
        recommendation
          .currentStageIndex
      ) || 0;
    const expectedNextStage =
      Number(
        recommendation
          .nextStageIndex
      ) || 0;

    const alreadyApplied = recommendation.recommendationKey
      ? Boolean(recommendation.sessionId && matched.exercise.lastRecommendationSession === recommendation.sessionId)
      : recommendation.action ===
        "increase"
        ? areWeightsEqual(
            matched.exercise.weight,
            recommendation.nextWeight
          ) &&
          currentStageIndex ===
            expectedNextStage
        : areWeightsEqual(
            matched.exercise.weight,
            recommendation.currentWeight
          ) &&
          currentStageIndex ===
            expectedNextStage;

    if (alreadyApplied) {
      return {
        ...matched,
        showButton: true,
        canApply: false,
        state: "applied",
        buttonText:
          "다음 목표 적용 완료",
        message:
          "추천된 중량과 반복 단계가 이미 현재 루틴에 적용되어 있습니다.",
        isError: false
      };
    }

    if (
      (recommendation.recommendationKey && policy.recommendationKey(matched.exercise) !== recommendation.recommendationKey) ||
      !areWeightsEqual(
        matched.exercise.weight,
        recommendation.currentWeight
      ) ||
      currentStageIndex !==
        expectedCurrentStage
    ) {
      return {
        ...matched,
        showButton: true,
        canApply: false,
        state: "stale",
        buttonText:
          "루틴 목표 확인 필요",
        message:
          "추천 계산 후 루틴의 중량 또는 반복 단계가 변경되어 자동 적용을 중단했습니다.",
        isError: true
      };
    }

    return {
      ...matched,
      showButton: true,
      canApply: true,
      state: "ready",
      buttonText: recommendation.action === "add-rep" ? "세트별 반복 목표 적용" :
        recommendation.action ===
          "advance-stage"
          ? "다음 반복 단계 적용"
          : `${formatWeight(
              recommendation.nextWeight
            )}kg와 다음 목표 적용`,
      message:
        "다음 운동의 목표만 변경되며 완료된 과거 기록은 유지됩니다.",
      isError: false
    };
  }

  function getRecommendationBadge(
    action
  ) {
    if (action === "add-rep") return {label:"반복 증가", className:"advance"};
    if (action === "step-down") return {label:"단계 하향", className:"repeat"};
    if (action === "reset-proposal") return {label:"리셋 제안", className:"repeat"};
    if (action === "review") return {label:"검토", className:"repeat"};
    if (action === "skip") return {label:"판정 보류", className:"manual"};
    if (action === "increase") {
      return {
        label: "증량",
        className: "increase"
      };
    }

    if (action === "advance-stage") {
      return {
        label: "반복 증가",
        className: "advance"
      };
    }

    if (action === "repeat") {
      return {
        label: "한 번 더",
        className: "repeat"
      };
    }

    if (action === "manual") {
      return {
        label: "수동",
        className: "manual"
      };
    }

    return {
      label: "유지",
      className: "maintain"
    };
  }

  function renderPerformance(performance) {
    if (!performance || (!performance.plateau && performance.estimate == null && !performance.assessment)) return "";
    const {estimate,delta,assessment,plateau}=performance;
    const sign=n=>n>0?"+"+n:String(n);
    const comparison=delta==null?"":delta===0?" · 직전과 동일":` · 직전 대비 ${sign(delta)}kg`;
    return `<div class="performance-review">
      ${estimate==null ? "" : `<p><strong>추정 1RM ${estimate}kg</strong>${comparison}</p>
        <small>가장 많이 반복한 작업 세트 기준 · RIR 미보정</small>`}
      ${assessment ? `<p><strong>최대 반복 평가 · APRE 응용</strong><br>마지막 작업 세트 ${assessment.actual}회 · 목표 ${assessment.target}회 대비 ${sign(assessment.difference)}회</p>`:""}
      ${plateau ? `<p><strong>정체 가능성</strong><br>같은 목표에 세 번 연속 미달했어요. 총 반복 수 ${performance.totals.join(" → ")}회. 세트별 기록과 휴식 시간을 확인해 보세요.</p>`:""}
    </div>`;
  }

  function renderEvidence(recommendation) {
    if (!recommendation.evidence?.length) return "";
    const escape = escapeRecommendationHtml;
    const target = recommendation.currentSetTargets.join(" / ");
    const rows = recommendation.evidence.map(({reps, rir}, index) => {
      const last = rir == null ? "미입력" : rir === 4 ? "4+" : String(rir);
      return `<div><span>${["이번", "직전", "두 회 전"][index]}</span>
        <strong>${escape(reps.join(" / "))}회</strong><span>RIR ${escape(last)}</span></div>`;
    });
    return `<details class="progression-evidence">
      <summary>같은 목표로 수행한 기록 ${rows.length}회</summary>
      <p>목표 ${escape(formatWeight(recommendation.currentWeight))}kg · ${escape(target)}회</p>
      ${rows.join("")}
      <p>작업 세트별 반복 수와 마지막 세트의 RIR입니다.</p>
    </details>`;
  }

  function renderRecommendationItem(
    recommendation,
    recommendationIndex
  ) {
    const badge =
      getRecommendationBadge(
        recommendation.action
      );

    const applyState =
      getRecommendationApplyState(
        recommendation
      );

    const selectionMarkup =
      applyState.canApply
        ? `
          <label class="progression-select-item">
            <input
              type="checkbox"
              data-select-recommendation-index="${recommendationIndex}"
              checked
            >

            <span>
              일괄 적용에 포함
            </span>
          </label>
        `
        : "";

    const applyMarkup =
      applyState.showButton
        ? `
          <button
            class="secondary-btn full progression-apply-btn"
            type="button"
            data-apply-recommendation-index="${recommendationIndex}"
            aria-busy="false"
            ${
              applyState.canApply
                ? ""
                : "disabled"
            }
          >
            ${escapeRecommendationHtml(
              applyState.buttonText
            )}
          </button>

          <p
            class="progression-item-message ${
              applyState.isError
                ? "error"
                : ""
            }"
            data-recommendation-message-index="${recommendationIndex}"
            role="status"
            aria-live="polite"
          >
            ${escapeRecommendationHtml(
              applyState.message
            )}
          </p>
        `
        : "";

    return `
      <article
        class="card progression-item"
        data-recommendation-action="${escapeRecommendationHtml(
          recommendation.action
        )}"
      >
        <div class="progression-item-head">
          <div class="progression-item-title">
            <span class="progression-order">
              ${String(
                recommendationIndex + 1
              ).padStart(2, "0")}
            </span>

            <strong>
              ${escapeRecommendationHtml(
                recommendation.exerciseName
              )}
            </strong>
          </div>

          <span
            class="progression-badge ${badge.className}"
          >
            ${badge.label}
          </span>
        </div>

        ${selectionMarkup}
        ${applyState.canApply && Array.isArray(recommendation.currentSetTargets) ?
          `<p class="current-target">현재 ${escapeRecommendationHtml(recommendation.currentWeight+"kg · "+recommendation.currentSetTargets.join(" / ")+"회")} → 다음 목표</p>` : ""}

        <div class="progression-target">
          ${escapeRecommendationHtml(
            recommendation.text
          )}
        </div>

        <p class="progression-reason">
          ${escapeRecommendationHtml(
            recommendation.reason
          )}
        </p>

        <p class="progression-increment">
          ${escapeRecommendationHtml(
            recommendation.incrementReason
          )}
        </p>

        ${renderPerformance(recommendation.performance)}
        ${renderEvidence(recommendation)}
        ${applyMarkup}
      </article>
    `;
  }

  function getAutoregBadgeLabel(action, isDeload) {
    if (isDeload) return "디로딩 동결";
    if (action === "increase") return "증량";
    if (action === "advance-stage") return "반복 누적";
    if (action === "step-down") return "단계 하향";
    if (action === "reset-proposal") return "리셋 제안";
    if (action === "maintain") return "유지";
    return "보류";
  }

  function renderSummaryAutoregCard(recommendations) {
    if (!summaryAutoregCard) return;
    const autoregApi = window.JYMLog.autoregProgression;
    const autoregItems = (Array.isArray(recommendations) ? recommendations : [])
      .map((rec, index) => ({ rec, index }))
      .filter(({ rec }) => Boolean(rec?.autoregRule));
    if (autoregItems.length === 0) {
      summaryAutoregCard.hidden = true;
      summaryAutoregCard.innerHTML = "";
      return;
    }

    const deloadEval = autoregApi?.evaluateDeloadVsReset
      ? autoregApi.evaluateDeloadVsReset(autoregItems.map((x) => x.rec))
      : { recommendation: "none" };

    const deloadBannerHtml = deloadEval.recommendation === "full_deload"
      ? `<div class="autoreg-deload-banner" data-autoreg-deload-banner>
          <strong>전신 디로딩 권장 (1주)</strong>
          <p>${escapeRecommendationHtml(deloadEval.reason)}</p>
          <p>권장 계획: 무게 유지 · 세트 50% 축소 · 자동 조절 상태 동결</p>
          <div class="autoreg-verdict-actions">
            <button type="button" class="primary-btn" data-autoreg-action="apply-full-deload">1주 디로딩 적용</button>
            <button type="button" class="ghost-btn" data-autoreg-action="dismiss-deload">보류</button>
          </div>
        </div>`
      : "";

    const itemsHtml = autoregItems.map(({ rec, index }) => {
      const badgeClass = rec.isDeload ? "is-deload" : `is-${rec.action}`;
      const badgeLabel = getAutoregBadgeLabel(rec.action, rec.isDeload);
      const isDeferred = deferredAutoregIndexes.has(index);
      const holdBackoff = autoregBackoffHolds.get(index) ?? Boolean(rec.holdBackoff);
      const matched = findExerciseForRecommendation(rec);
      const alreadyApplied = Boolean(
        rec.sessionId &&
        matched?.exercise?.lastRecommendationSession === rec.sessionId
      );
      const canApplyAction = Boolean(
        !rec.isDeload &&
        !isDeferred &&
        !alreadyApplied &&
        matched?.exercise &&
        ["increase", "advance-stage", "step-down", "reset-proposal"].includes(rec.action)
      );
      const holdToggleHtml = rec.supportsBackoffHold && !rec.isDeload
        ? `<label class="autoreg-backoff-hold-toggle">
            <input type="checkbox" data-autoreg-backoff-hold="${index}" ${holdBackoff ? "checked" : ""}>
            <span>백오프 피로 보류 (백오프 중량 유지)</span>
          </label>`
        : "";
      let actionHtml = "";
      if (alreadyApplied) {
        actionHtml = `<p class="autoreg-verdict-status">다음 세션 목표에 적용 완료</p>`;
      } else if (isDeferred) {
        actionHtml = `<p class="autoreg-verdict-status is-deferred">이번 제안은 보류했습니다.</p>`;
      } else if (canApplyAction) {
        const applyLabel = rec.action === "reset-proposal"
          ? "리셋 적용"
          : rec.action === "step-down"
            ? "단계 전환 적용"
            : "다음 목표 적용";
        actionHtml = `
          <div class="autoreg-verdict-actions">
            <button type="button" class="primary-btn" data-autoreg-action="apply" data-autoreg-index="${index}">${applyLabel}</button>
            <button type="button" class="ghost-btn" data-autoreg-action="defer" data-autoreg-index="${index}">보류</button>
          </div>
        `;
      }
      return `
        <article class="autoreg-verdict-item" data-autoreg-rule="${escapeRecommendationHtml(rec.autoregRule)}" data-autoreg-verdict-action="${escapeRecommendationHtml(rec.action)}">
          <div class="autoreg-verdict-top">
            <span class="autoreg-verdict-name">${escapeRecommendationHtml(rec.exerciseName)}</span>
            <span class="autoreg-verdict-badge ${badgeClass}">${escapeRecommendationHtml(badgeLabel)}</span>
          </div>
          <div class="autoreg-verdict-headline">${escapeRecommendationHtml(rec.text)}</div>
          <p class="autoreg-verdict-reason">${escapeRecommendationHtml(rec.reason)}</p>
          ${rec.incrementReason ? `<p class="autoreg-verdict-note">${escapeRecommendationHtml(rec.incrementReason)}</p>` : ""}
          ${holdToggleHtml}
          ${actionHtml}
        </article>
      `;
    }).join("");

    summaryAutoregCard.innerHTML = `
      <div class="summary-autoreg-head">
        <div class="summary-autoreg-head-left">
          <span class="summary-autoreg-eyebrow">RPE/RIR 자동 조절</span>
          <h2>다음 세션 자동 판정</h2>
        </div>
        <span class="summary-autoreg-count">${autoregItems.length}개 종목</span>
      </div>
      ${deloadBannerHtml}
      <div class="summary-autoreg-list">${itemsHtml}</div>
    `;
    summaryAutoregCard.hidden = false;
  }

  function renderRecommendationList(
    recommendations
  ) {
    const list =
      Array.isArray(recommendations)
        ? recommendations
        : [];

    latestRecommendations =
      list.map(
        (recommendation) => ({
          ...recommendation
        })
      );
    renderSummaryAutoregCard(latestRecommendations);

    selectedRecommendationIndexes =
      new Set(
        list
          .map(
            (recommendation, index) =>
              getRecommendationApplyState(
                recommendation
              ).canApply
                ? index
                : null
          )
          .filter(
            (index) =>
              index !== null
          )
      );

    const increaseCount =
      list.filter(
        (recommendation) =>
          recommendation.action ===
          "increase"
      ).length;

    const advanceCount =
      list.filter(
        (recommendation) =>
          ["advance-stage", "add-rep"].includes(recommendation.action)
      ).length;

    const repeatCount =
      list.filter(
        (recommendation) =>
          recommendation.action ===
          "repeat"
      ).length;

    const manualCount =
      list.filter(
        (recommendation) =>
          recommendation.action ===
          "manual"
      ).length;

    const maintainCount =
      list.length -
      increaseCount -
      advanceCount -
      repeatCount -
      manualCount;

    const allDeload =
      list.length > 0 &&
      list.every((recommendation) => recommendation.reasonCode === "deload");

    if (recommendTitle) {
      recommendTitle.textContent = allDeload
        ? "디로딩 세션 보호"
        : "루틴 전체 추천";
    }

    if (recommendText) {
      recommendText.textContent = allDeload
        ? "디로딩 · 기존 목표 중량 유지"
        : `증량 ${increaseCount}개 · ` +
          `반복 증가 ${advanceCount}개 · ` +
          `한 번 더 ${repeatCount}개 · ` +
          `유지·검토 등 ${maintainCount + manualCount}개`;
    }

    if (recommendReason1) {
      recommendReason1.textContent = allDeload
        ? "디로딩 세션은 연속 성공·실패 기록을 오염시키지 않습니다."
        : "종목별 추천 근거와 판정 보류 사유를 아래에서 확인하세요.";
    }

    if (recommendReason2) {
      recommendReason2.textContent = allDeload
        ? "다음 일반 주차에서 원래 목표 중량으로 자동 복귀합니다."
        : increaseCount + advanceCount > 0
          ? `적용 가능한 다음 목표 ${increaseCount + advanceCount}개는 개별 또는 선택 일괄 적용할 수 있습니다.`
          : "이번 세션에는 자동 적용할 다음 목표가 없습니다.";
    }

    if (!recommendationList) {
      return;
    }

    if (list.length === 0) {
      recommendationList.innerHTML = `
        <div class="card progression-empty">
          추천할 운동이 없습니다.
        </div>
      `;

      setRecommendationListMessage(
        "루틴에 운동을 추가한 뒤 다시 확인해 주세요."
      );

      updateRecommendationBatchControls();
      return;
    }

    const review = window.JYMLog.progressionEngine?.recoveryReview?.(list);
    const notice = review ? `<aside class="card recovery-review">
        <strong>디로딩 검토</strong>
        <p>${escapeRecommendationHtml(review.names.join(" · "))} / 피로도 ${review.fatigue.join(" → ")}점</p>
        <p>${review.count}개 종목이 같은 세 회차에서 정체 신호를 보였고 최근 두 회차의 피로도는 모두 4점 이상이었어요.</p>
        <p>다음 주에는 세트 수나 운동 강도를 일시적으로 낮출지 검토해 보세요. 루틴은 그대로 유지됩니다.</p>
      </aside>` : "";
    const checkCount = list.filter(r=>["skip","review"].includes(r.action)).length;
    const replay = window.JYMLog.history?.replayReport ? `
      <details class="card replay-panel"><summary>과거 기록으로 추천 비교</summary>
      <p aria-live="polite">최근 50회까지 비교합니다.</p></details>` : "";
    recommendationList.innerHTML = notice + (checkCount ? `<p class="review-count">확인 필요 ${checkCount}개 · 검토 또는 판정 보류</p>` : "") +
      list.map(renderRecommendationItem).join("") + replay;
    const panel = recommendationList.querySelector(".replay-panel");
    panel?.addEventListener("toggle", async () => {
      if (!panel.open || panel.dataset.loaded) return;
      panel.dataset.loaded="1";
      const output=panel.querySelector("p");
      output.textContent="기록을 비교하고 있어요.";
      try { output.textContent=await window.JYMLog.history.replayReport(); }
      catch { delete panel.dataset.loaded; output.textContent="기록을 확인할 수 없습니다. 닫았다가 다시 열어 주세요."; }
    });

    setRecommendationListMessage(
      `총 ${list.length}개 운동의 다음 목표를 분석했습니다.`
    );

    updateRecommendationBatchControls(
      "적용할 다음 목표를 선택한 뒤 일괄 적용할 수 있습니다."
    );
  }

  function setRecommendationBatchMessage(
    message,
    isError = false
  ) {
    if (!recommendationBatchMessage) {
      return;
    }

    recommendationBatchMessage.textContent =
      message;

    recommendationBatchMessage.classList.toggle(
      "error",
      isError
    );
  }

  function getReadyRecommendationIndexes() {
    return latestRecommendations
      .map(
        (recommendation, index) =>
          getRecommendationApplyState(
            recommendation
          ).canApply
            ? index
            : null
      )
      .filter(
        (index) =>
          index !== null
      );
  }

  function updateRecommendationBatchControls(
    message = null,
    isError = false
  ) {
    const applicableCount =
      latestRecommendations.filter(
        (recommendation) =>
          isProgressionAction(
            recommendation.action
          )
      ).length;

    const readyIndexes =
      getReadyRecommendationIndexes();

    const readyIndexSet =
      new Set(readyIndexes);

    selectedRecommendationIndexes =
      new Set(
        [...selectedRecommendationIndexes]
          .filter(
            (index) =>
              readyIndexSet.has(index)
          )
      );

    const selectedCount =
      selectedRecommendationIndexes.size;

    recommendationBatchArea
      ?.classList.toggle(
        "hidden",
        applicableCount === 0
      );

    if (recommendationBatchSummary) {
      recommendationBatchSummary.textContent =
        `적용 가능 ${readyIndexes.length}개 · 선택 ${selectedCount}개`;
    }

    if (recommendationSelectAll) {
      recommendationSelectAll.checked =
        readyIndexes.length > 0 &&
        selectedCount ===
          readyIndexes.length;

      recommendationSelectAll.indeterminate =
        selectedCount > 0 &&
        selectedCount <
          readyIndexes.length;

      recommendationSelectAll.disabled =
        recommendationApplyInProgress ||
        readyIndexes.length === 0;
    }

    recommendationList
      ?.querySelectorAll(
        "[data-select-recommendation-index]"
      )
      .forEach(
        (checkbox) => {
          const index = Number(
            checkbox.dataset
              .selectRecommendationIndex
          );

          checkbox.checked =
            selectedRecommendationIndexes
              .has(index);

          checkbox.disabled =
            recommendationApplyInProgress;
        }
      );

    if (applySelectedRecommendationsBtn) {
      applySelectedRecommendationsBtn.disabled =
        recommendationApplyInProgress ||
        selectedCount === 0;

      applySelectedRecommendationsBtn.setAttribute(
        "aria-busy",
        String(
          recommendationApplyInProgress &&
          activeRecommendationIndex ===
            null
        )
      );

      applySelectedRecommendationsBtn.textContent =
        recommendationApplyInProgress
          ? activeRecommendationIndex ===
              null
            ? "선택 추천 적용 중..."
            : "다른 추천 적용 중..."
          : `선택 ${selectedCount}개 일괄 적용`;
    }

    if (message !== null) {
      setRecommendationBatchMessage(
        message,
        isError
      );
    } else if (
      applicableCount > 0 &&
      readyIndexes.length === 0 &&
      !recommendationApplyInProgress
    ) {
      setRecommendationBatchMessage(
        "현재 바로 적용할 수 있는 다음 목표가 없습니다. 완료 기록 저장 또는 루틴 목표를 확인해 주세요."
      );
    }
  }

  function setRecommendationItemMessage(
    recommendationIndex,
    message,
    isError = false
  ) {
    const messageElement =
      recommendationList
        ?.querySelector(
          `[data-recommendation-message-index="${recommendationIndex}"]`
        );

    if (!messageElement) {
      setRecommendationListMessage(
        message,
        isError
      );
      return;
    }

    messageElement.textContent =
      message;

    messageElement.classList.toggle(
      "error",
      isError
    );
  }

  function setRecommendationApplyBusy(
    isBusy,
    recommendationIndex = null
  ) {
    recommendationApplyInProgress =
      isBusy;

    activeRecommendationIndex =
      isBusy
        ? recommendationIndex
        : null;

    if (recommendationBatchArea) {
      recommendationBatchArea.setAttribute(
        "aria-busy",
        String(isBusy)
      );
    }

    recommendationList
      ?.querySelectorAll(
        "[data-apply-recommendation-index]"
      )
      .forEach(
        (button) => {
          const buttonIndex =
            Number(
              button.dataset
                .applyRecommendationIndex
            );

          button.disabled =
            isBusy ||
            button.disabled;

          button.setAttribute(
            "aria-busy",
            String(
              isBusy &&
              buttonIndex ===
                recommendationIndex
            )
          );

          if (
            isBusy &&
            buttonIndex ===
              recommendationIndex
          ) {
            button.textContent =
              "다음 목표 적용 중...";
          }
        }
      );

    updateRecommendationBatchControls();
  }


  async function applyProgressionRecommendation(
    recommendationIndex
  ) {
    if (
      recommendationApplyInProgress
    ) {
      return;
    }

    const recommendation =
      latestRecommendations[
        recommendationIndex
      ];

    const applyState =
      getRecommendationApplyState(
        recommendation
      );

    if (
      !recommendation ||
      !applyState.canApply ||
      !applyState.exercise
    ) {
      setRecommendationItemMessage(
        recommendationIndex,
        applyState.message ||
          "적용할 수 있는 다음 목표가 없습니다.",
        Boolean(applyState.isError)
      );
      return;
    }

    const routineApi =
      window.JYMLog.routines;

    if (
      !routineApi
        ?.applyActiveRoutineProgressionTransition
    ) {
      setRecommendationItemMessage(
        recommendationIndex,
        "루틴 저장 기능을 불러오지 못했습니다.",
        true
      );
      return;
    }

    const exercise =
      applyState.exercise;

    const exerciseIndex =
      applyState.exerciseIndex;

    const transitionText =
      getRecommendationTransitionText(
        recommendation
      );

    const confirmed =
      await window.JYMLog.dialog.confirm({
        title: "다음 목표 적용",
        description: `"${exercise.name}"의 다음 목표를 적용할까요?\n\n${transitionText}\n\n다음 운동부터 적용되며 완료된 과거 기록은 변경되지 않습니다.`,
        confirmLabel: "적용"
      });

    if (!confirmed) {
      return;
    }

    setRecommendationApplyBusy(
      true,
      recommendationIndex
    );

    setRecommendationItemMessage(
      recommendationIndex,
      "다음 목표를 루틴에 저장하고 있습니다."
    );

    try {
      await routineApi
        .applyActiveRoutineProgressionTransition(
          exerciseIndex,
          {
            sessionId: recommendation.sessionId,
            recommendationKey: recommendation.recommendationKey,
            nextSetTargets: recommendation.nextSetTargets,
            ...(recommendation.setMode === "per-set" && Array.isArray(recommendation.nextSetPlans)
              ? { nextSetPlans: recommendation.nextSetPlans }
              : {}),
            action:
              recommendation.action,
            routineExerciseId:
              recommendation.routineExerciseId,
            currentWeight:
              recommendation.currentWeight,
            nextWeight:
              recommendation.nextWeight,
            currentStageIndex:
              recommendation.currentStageIndex,
            nextStageIndex:
              recommendation.nextStageIndex
          }
        );

      window.JYMLog.routineUI
        ?.refresh?.();

      renderRecommendationList(
        latestRecommendations
      );

      showToast(
        `${exercise.name}의 다음 목표를 적용했습니다.`
      );
    } catch (error) {
      console.error(
        "[JYM Log] 운동별 다음 목표 적용 실패",
        error
      );

      recommendationApplyInProgress =
        false;
      activeRecommendationIndex =
        null;

      renderRecommendationList(
        latestRecommendations
      );

      setRecommendationItemMessage(
        recommendationIndex,
        error.message ||
          "다음 목표를 루틴에 저장하지 못했습니다.",
        true
      );
    } finally {
      recommendationApplyInProgress =
        false;
      activeRecommendationIndex =
        null;
      updateRecommendationBatchControls();
    }
  }

  async function applySelectedProgressionRecommendations() {
    if (
      recommendationApplyInProgress
    ) {
      return;
    }

    const selectedEntries =
      [...selectedRecommendationIndexes]
        .sort(
          (first, second) =>
            first - second
        )
        .map(
          (recommendationIndex) => {
            const recommendation =
              latestRecommendations[
                recommendationIndex
              ];

            return {
              recommendationIndex,
              recommendation,
              applyState:
                getRecommendationApplyState(
                  recommendation
                )
            };
          }
        )
        .filter(
          (entry) =>
            entry.recommendation &&
            entry.applyState.canApply &&
            entry.applyState.exercise
        );

    if (selectedEntries.length === 0) {
      updateRecommendationBatchControls(
        "선택한 항목 중 현재 적용할 수 있는 다음 목표가 없습니다.",
        true
      );
      return;
    }

    const routineApi =
      window.JYMLog.routines;

    if (
      !routineApi
        ?.applyActiveRoutineProgressionTransition
    ) {
      updateRecommendationBatchControls(
        "루틴 저장 기능을 불러오지 못했습니다.",
        true
      );
      return;
    }

    const changeLines =
      selectedEntries.map(
        ({
          recommendation,
          applyState
        }) =>
          `• ${applyState.exercise.name}: ` +
          getRecommendationTransitionText(
            recommendation
          )
      );

    const confirmed =
      await window.JYMLog.dialog.confirm({
        title: "선택한 다음 목표 적용",
        description:
          `선택한 ${selectedEntries.length}개 운동의 다음 목표를 적용할까요?\n\n` +
          `${changeLines.join("\n")}\n\n` +
          "다음 운동부터 적용되며 완료된 과거 기록은 변경되지 않습니다.",
        confirmLabel: "일괄 적용"
      });

    if (!confirmed) {
      return;
    }

    setRecommendationApplyBusy(
      true,
      null
    );

    setRecommendationBatchMessage(
      `선택한 ${selectedEntries.length}개 추천을 순서대로 저장하고 있습니다.`
    );

    const successes = [];
    const failures = [];

    for (const entry of selectedEntries) {
      const {
        recommendationIndex,
        recommendation
      } = entry;

      const currentApplyState =
        getRecommendationApplyState(
          recommendation
        );

      if (
        !currentApplyState.canApply ||
        !currentApplyState.exercise
      ) {
        failures.push({
          exerciseName:
            recommendation.exerciseName,
          message:
            currentApplyState.message ||
            "현재 루틴 상태와 추천이 일치하지 않습니다."
        });
        continue;
      }

      const exercise =
        currentApplyState.exercise;

      const exerciseIndex =
        currentApplyState.exerciseIndex;

      setRecommendationItemMessage(
        recommendationIndex,
        "다음 목표를 저장하고 있습니다."
      );

      try {
        await routineApi
          .applyActiveRoutineProgressionTransition(
            exerciseIndex,
            {
              sessionId: recommendation.sessionId,
              recommendationKey: recommendation.recommendationKey,
              nextSetTargets: recommendation.nextSetTargets,
              action:
                recommendation.action,
              routineExerciseId:
                recommendation.routineExerciseId,
              currentWeight:
                recommendation.currentWeight,
              nextWeight:
                recommendation.nextWeight,
              currentStageIndex:
                recommendation.currentStageIndex,
              nextStageIndex:
                recommendation.nextStageIndex
            }
          );

        successes.push({
          exerciseName: exercise.name,
          action: recommendation.action
        });
      } catch (error) {
        console.error(
          "[JYM Log] 다음 목표 일괄 적용 항목 저장 실패",
          {
            exerciseName:
              exercise.name,
            error
          }
        );

        failures.push({
          exerciseName:
            exercise.name,
          message:
            error.message ||
            "다음 목표를 저장하지 못했습니다."
        });
      }
    }

    try {
      window.JYMLog.routineUI
        ?.refresh?.();

      renderRecommendationList(
        latestRecommendations
      );

      if (failures.length > 0) {
        const failedNames =
          failures
            .map(
              (failure) =>
                failure.exerciseName
            )
            .join(", ");

        setRecommendationListMessage(
          `${successes.length}개 적용 완료 · ${failures.length}개 실패 (${failedNames}). 실패한 추천만 다시 확인해 주세요.`,
          true
        );

        showToast(
          `${successes.length}개 적용, ${failures.length}개 확인 필요`
        );
      } else {
        setRecommendationListMessage(
          `${successes.length}개 운동의 다음 목표를 적용했습니다.`
        );

        showToast(
          `${successes.length}개 다음 목표를 적용했습니다.`
        );
      }
    } finally {
      recommendationApplyInProgress =
        false;
      activeRecommendationIndex =
        null;
      updateRecommendationBatchControls();
    }
  }

  function renderRecommendationFallback() {
    const fallbackRecommendations =
      exercises.map(
        (exercise, exerciseIndex) => ({
          action: "maintain",
          success: false,
          exerciseIndex,
          exerciseId:
            String(exercise.id || ""),
          exerciseName:
            exercise.name || "운동",
          currentSessionSaved: false,
          successStreak: 0,
          currentWeight:
            Number(exercise.weight) || 0,
          nextWeight:
            Number(exercise.weight) || 0,
          increment:
            Number(exercise.increment) || 0,
          text:
            `${formatWeight(
              exercise.weight
            )}kg · ` +
            `${Number(exercise.sets) || 0} × ` +
            `${
              Number(exercise.min) ===
              Number(exercise.max)
                ? Number(exercise.max) || 0
                : `${Number(exercise.min) || 0}–${Number(exercise.max) || 0}`
            } 유지`,
          reason:
            "추천 엔진을 불러오지 못해 현재 목표를 유지합니다.",
          incrementReason:
            `설정된 증량 단위는 ${formatWeight(
              exercise.increment
            )}kg입니다.`
        })
      );

    renderRecommendationList(
      fallbackRecommendations
    );

    setRecommendationListMessage(
      "추천 엔진을 불러오지 못해 현재 루틴 목표를 표시했습니다.",
      true
    );
  }

  async function renderProgressionRecommendations() {
    syncState();

    const requestId =
      recommendationRequestId + 1;

    recommendationRequestId =
      requestId;

    resetRecommendationList();

    if (recommendTitle) {
      recommendTitle.textContent =
        "루틴 전체 추천";
    }

    if (recommendText) {
      recommendText.textContent =
        "모든 운동의 수행 기록을 분석하고 있습니다.";
    }

    if (recommendReason1) {
      recommendReason1.textContent =
        "이번 세션의 운동별 세트 달성 여부를 확인합니다.";
    }

    if (recommendReason2) {
      recommendReason2.textContent =
        "동일 목표의 최근 성공 기록을 비교합니다.";
    }

    if (recommendationList) {
      recommendationList.innerHTML = `
        <div
          class="card progression-empty"
          aria-live="polite"
        >
          운동별 추천을 계산하고 있습니다.
        </div>
      `;
    }

    setRecommendationBusy(true);

    const engine =
      window.JYMLog
        .progressionEngine;

    if (!engine?.loadRecommendations) {
      setRecommendationBusy(false);
      renderRecommendationFallback();
      return;
    }

    try {
      const recommendationExercises =
        typeof workout.getActiveWorkoutExercises === "function"
          ? workout.getActiveWorkoutExercises()
          : [...exercises];
      const recommendations =
        await engine
          .loadRecommendations({
            exercises: recommendationExercises,
            state
          });

      if (
        requestId !==
        recommendationRequestId
      ) {
        return;
      }

      renderRecommendationList(
        recommendations
      );
    } catch (error) {
      console.error(
        "[JYM Log] 루틴 전체 증량 추천 표시 실패",
        error
      );

      if (
        requestId ===
        recommendationRequestId
      ) {
        renderRecommendationFallback();
      }
    } finally {
      if (
        requestId ===
        recommendationRequestId
      ) {
        setRecommendationBusy(false);
      }
    }
  }

  function buildSummarySessionSnapshot(completedState = state) {
    const startedAt = Number(completedState?.startedAt) || 0;
    const completedAt = Number(completedState?.completedAt) || Date.now();
    const sessionId =
      window.JYMLog.sessions?.getCompletedWorkoutSessionId?.(completedState) ||
      (startedAt > 0 ? `session-${Math.floor(startedAt)}` : "");

    const planEntries =
      completedState?.sessionPlan &&
      Array.isArray(completedState.sessionPlan.entries) &&
      completedState.sessionPlan.entries.length > 0
        ? completedState.sessionPlan.entries
        : null;

    const exercises = planEntries
      ? planEntries.map((entry) => ({
          status: entry?.status || "active",
          name: String(entry?.exercise?.name || "").trim(),
          sets: (Array.isArray(entry?.sets) ? entry.sets : []).map((set) => ({
            done: Boolean(set?.done),
            weight: Number(set?.weight) || 0,
            reps: Number(set?.reps) || 0,
            kind: set?.kind || set?.setType || null
          }))
        }))
      : (Array.isArray(workout.exercises) ? workout.exercises : []).map((ex, idx) => {
          const totalSets = Math.max(1, Number(ex?.sets) || 1);
          const sets = [];
          for (let sIdx = 0; sIdx < totalSets; sIdx += 1) {
            const saved = completedState?.sets?.[`${idx}-${sIdx}`];
            sets.push({
              done: Boolean(saved?.done),
              weight: Number(saved?.weight ?? ex?.weight) || 0,
              reps: Number(saved?.reps ?? ex?.min) || 0,
              kind: saved?.kind || null
            });
          }
          return {
            status: "active",
            name: String(ex?.name || "").trim(),
            sets
          };
        });

    return {
      id: sessionId,
      completedAtMillis: completedAt,
      programContext: completedState?.sessionPlan?.programContext || null,
      exercises
    };
  }

  function findFirstCompletedWorkingExerciseName(sessionSnapshot) {
    const list = Array.isArray(sessionSnapshot?.exercises)
      ? sessionSnapshot.exercises
      : [];
    for (const ex of list) {
      if (ex?.status === "skipped") continue;
      const name = String(ex?.name || "").trim();
      if (!name) continue;
      const hasValidWorkingSet = (Array.isArray(ex?.sets) ? ex.sets : []).some((set) => {
        if (set?.done !== true) return false;
        const kind = String(set?.kind || "").toLowerCase();
        if (kind === "warmup") return false;
        return (Number(set?.weight) || 0) > 0 && (Number(set?.reps) || 0) > 0;
      });
      if (hasValidWorkingSet) return name;
    }
    return "";
  }

  function resetSummaryPersonalRecords() {
    summaryPrRequestId += 1;
    if (summaryPrCard) summaryPrCard.hidden = true;
    if (summaryPrCount) summaryPrCount.textContent = "0개 종목";
    if (summaryPrList) summaryPrList.replaceChildren();
    if (summaryViewAnalysisBtn) {
      summaryViewAnalysisBtn.hidden = true;
      delete summaryViewAnalysisBtn.dataset.trendExercise;
      summaryViewAnalysisBtn.textContent = "분석에서 추세 보기";
    }
  }

  function openSummaryExerciseAnalysis(exerciseName) {
    const targetName = String(exerciseName || "").trim();
    if (!targetName) return;
    window.JYMLog.analysisUI?.selectExercise?.(targetName);
    if (typeof navigate === "function") {
      navigate("analysis", { direction: "forward", scrollMode: "top" });
    }
  }

  function renderSummaryPrItems(prItems) {
    if (!summaryPrCard || !summaryPrList) return;
    const list = Array.isArray(prItems) ? prItems : [];

    if (list.length === 0) {
      summaryPrCard.hidden = true;
      summaryPrList.replaceChildren();
      if (summaryPrCount) summaryPrCount.textContent = "0개 종목";
      return;
    }

    if (summaryPrCount) {
      summaryPrCount.textContent = `${list.length}개 종목`;
    }
    summaryPrList.replaceChildren();

    list.forEach((item) => {
      const row = document.createElement("div");
      row.className = "summary-pr-item";

      const copy = document.createElement("div");
      copy.className = "summary-pr-item-copy";

      const title = document.createElement("div");
      title.className = "summary-pr-item-title";

      const nameEl = document.createElement("strong");
      nameEl.textContent = item.exerciseName;
      title.appendChild(nameEl);

      if (item.isOneRmPr) {
        const badge = document.createElement("span");
        badge.className = "summary-pr-badge";
        badge.textContent = "1RM PR";
        title.appendChild(badge);
      }
      if (item.isTopWeightPr) {
        const badge = document.createElement("span");
        badge.className = "summary-pr-badge";
        badge.textContent = "최고 중량 PR";
        title.appendChild(badge);
      }

      const meta = document.createElement("div");
      meta.className = "summary-pr-item-meta";
      const parts = [];
      if (item.isOneRmPr && item.estimatedOneRm > 0) {
        parts.push(
          item.oneRmGain > 0 && item.previousBestOneRm > 0
            ? `추정 1RM ${item.estimatedOneRm}kg (+${item.oneRmGain}kg)`
            : `추정 1RM ${item.estimatedOneRm}kg`
        );
      }
      if (item.isTopWeightPr && item.topWeight > 0) {
        parts.push(
          item.topWeightGain > 0 && item.previousBestTopWeight > 0
            ? `최고 ${item.topWeight}kg (+${item.topWeightGain}kg)`
            : `최고 ${item.topWeight}kg`
        );
      }
      meta.textContent = parts.join(" · ") || `${item.topWeight}kg`;

      copy.append(title, meta);

      const trendBtn = document.createElement("button");
      trendBtn.type = "button";
      trendBtn.className = "summary-pr-trend-btn";
      trendBtn.dataset.summaryTrendExercise = item.exerciseName;
      trendBtn.textContent = "추세 보기 ↗";

      row.append(copy, trendBtn);
      summaryPrList.appendChild(row);
    });

    summaryPrCard.hidden = false;
  }

  async function renderSummaryPersonalRecords(completedState = state) {
    const requestId = ++summaryPrRequestId;
    const sessionSnapshot = buildSummarySessionSnapshot(completedState);
    const fallbackExercise = findFirstCompletedWorkingExerciseName(sessionSnapshot);

    // 먼저 대표 종목이 있으면 하단 단축 버튼을 즉시 활성화
    if (summaryViewAnalysisBtn) {
      if (fallbackExercise) {
        summaryViewAnalysisBtn.hidden = false;
        summaryViewAnalysisBtn.dataset.trendExercise = fallbackExercise;
        summaryViewAnalysisBtn.textContent = "분석에서 추세 보기";
      } else {
        summaryViewAnalysisBtn.hidden = true;
        delete summaryViewAnalysisBtn.dataset.trendExercise;
      }
    }

    const engine = window.JYMLog.analyticsEngine;
    const isDeload =
      Boolean(sessionSnapshot?.programContext?.isDeload === true) ||
      sessionSnapshot?.programContext?.blockType === "deload";

    if (isDeload || !engine?.detectSessionPersonalRecords || !fallbackExercise) {
      renderSummaryPrItems([]);
      return [];
    }

    try {
      let allSessions = [];
      if (typeof window.JYMLog.analysis?.loadAllWorkoutSessionsForAnalysis === "function") {
        allSessions = await window.JYMLog.analysis.loadAllWorkoutSessionsForAnalysis();
      } else if (typeof window.JYMLog.history?.loadRecentWorkoutSessions === "function") {
        allSessions = await window.JYMLog.history.loadRecentWorkoutSessions(200);
      } else {
        renderSummaryPrItems([]);
        return [];
      }

      if (requestId !== summaryPrRequestId) {
        return [];
      }

      const prItems = engine.detectSessionPersonalRecords(sessionSnapshot, allSessions);
      renderSummaryPrItems(prItems);

      if (summaryViewAnalysisBtn) {
        const preferred = prItems[0]?.exerciseName || fallbackExercise;
        if (preferred) {
          summaryViewAnalysisBtn.hidden = false;
          summaryViewAnalysisBtn.dataset.trendExercise = preferred;
          summaryViewAnalysisBtn.textContent = "분석에서 추세 보기";
        }
      }

      return prItems;
    } catch (error) {
      if (requestId === summaryPrRequestId) {
        console.warn("[JYM Log] 요약 PR 판정 실패", error);
        renderSummaryPrItems([]);
      }
      return [];
    }
  }

  function renderSummary(options = {}) {
    syncState();

    if (
      !summaryDuration ||
      !summarySets ||
      !summaryVolume
    ) {
      return;
    }

    const endAt =
      state.completedAt ||
      Date.now();

    const durationSeconds =
      state.startedAt
        ? Math.max(
            60,
            Math.floor(
              (
                endAt -
                state.startedAt
              ) / 1000
            )
          )
        : 0;

    summaryDuration.textContent =
      `${Math.round(
        durationSeconds / 60
      )}분`;

    summarySets.textContent =
      workout.getCompletedSetCount();

    summaryVolume.textContent =
      `${workout
        .getTotalVolume()
        .toLocaleString()}kg`;

    if (options.skipRecommendations !== true) {
      void renderProgressionRecommendations();
    }

    if (options.skipPersonalRecords !== true) {
      void renderSummaryPersonalRecords(state);
    }
  }

  function setFinishBusy(
    isBusy
  ) {
    finishInProgress =
      isBusy;

    if (confirmFinishBtn) {
      confirmFinishBtn.disabled =
        isBusy;

      confirmFinishBtn.textContent =
        isBusy
          ? "기록 저장 중..."
          : "기록 저장하고 완료";

      confirmFinishBtn.setAttribute(
        "aria-busy",
        String(isBusy)
      );
    }

    if (finishWorkoutBtn) {
      finishWorkoutBtn.disabled =
        isBusy;
    }
  }

  function updatePendingSessionBanner() {
    if (!pendingSessionBanner) {
      return 0;
    }

    const pending =
      window.JYMLog.sessions
        ?.getPendingWorkoutSessions?.() ||
      [];
    const count = pending.length;

    pendingSessionBanner.hidden =
      count === 0;

    if (
      count > 0 &&
      pendingSessionMessage
    ) {
      pendingSessionMessage.textContent =
        count === 1
          ? "저장되지 않은 완료 운동 기록이 1건 있습니다. 기기에 임시 보관되어 있습니다."
          : `저장되지 않은 완료 운동 기록이 ${count}건 있습니다. 기기에 임시 보관되어 있습니다.`;
    }

    return count;
  }

  async function handleRetryPendingSessions() {
    if (retryPendingInProgress) {
      return;
    }

    const sessionsApi =
      window.JYMLog.sessions;

    if (
      !sessionsApi?.retryPendingWorkoutSessions
    ) {
      return;
    }

    retryPendingInProgress = true;

    if (retrySaveSessionBtn) {
      retrySaveSessionBtn.disabled = true;
      retrySaveSessionBtn.textContent =
        "다시 저장 중...";
    }

    try {
      const result =
        await sessionsApi.retryPendingWorkoutSessions();
      const remaining =
        updatePendingSessionBanner();

      if (result.savedIds.length > 0) {
        if (
          document
            .getElementById("screen-summary")
            ?.classList.contains("active")
        ) {
          await renderProgressionRecommendations();
          void renderSummaryPersonalRecords(state);

          const completedProgramContext = state.sessionPlan?.programContext || null;
          if (completedProgramContext && window.JYMLog.routines?.recordProgramSessionCompletion) {
            try {
              const completedSessionId = window.JYMLog.sessions?.getCompletedWorkoutSessionId?.(state) || null;
              await window.JYMLog.routines.recordProgramSessionCompletion(
                completedProgramContext,
                completedSessionId,
                state.completedAt || Date.now()
              );
            } catch (progError) {
              console.warn("[JYM Log] 프로그램 진행 상태 갱신 실패", progError);
            }
          }
        }

        showToast(
          remaining === 0
            ? "완료한 운동 기록이 모두 저장되었습니다."
            : `${result.savedIds.length}건을 저장했습니다. 남은 ${remaining}건은 다시 시도해 주세요.`
        );
      } else if (result.failedIds.length > 0) {
        showToast(
          "기록 저장에 실패했습니다. 네트워크 연결을 확인한 뒤 다시 시도해 주세요."
        );
      }
    } finally {
      retryPendingInProgress = false;

      if (retrySaveSessionBtn) {
        retrySaveSessionBtn.disabled = false;
        retrySaveSessionBtn.textContent =
          "완료 기록 저장 다시 시도";
      }
    }
  }

  function updatePendingRoutineUpdateBanner() {
    if (!pendingRoutineUpdateBanner) {
      return;
    }
    if (!pendingRoutineUpdatePayload) {
      pendingRoutineUpdateBanner.hidden = true;
      return;
    }
    pendingRoutineUpdateBanner.hidden = false;
    if (pendingRoutineUpdateMessage) {
      pendingRoutineUpdateMessage.textContent =
        pendingRoutineUpdatePayload.message ||
        "기존 루틴 반영을 완료하지 못했습니다. 완료 기록은 안전하게 저장되었습니다.";
    }
  }

  async function tryApplyRoutineUpdate(payload) {
    const routinesApi = window.JYMLog.routines;
    if (!routinesApi?.applySessionPlanToRoutine) {
      throw new Error("루틴 반영 기능을 불러오지 못했습니다.");
    }
    await routinesApi.applySessionPlanToRoutine(payload);
    pendingRoutineUpdatePayload = null;
    updatePendingRoutineUpdateBanner();
  }

  async function handleRetryRoutineUpdate() {
    if (!pendingRoutineUpdatePayload) {
      return;
    }
    if (retryRoutineUpdateBtn) {
      retryRoutineUpdateBtn.disabled = true;
      retryRoutineUpdateBtn.textContent = "반영 중...";
    }
    try {
      await tryApplyRoutineUpdate(pendingRoutineUpdatePayload);
      showToast("기존 루틴에도 변경 사항을 반영했습니다.");
    } catch (error) {
      const message =
        error?.code === "routine/conflict"
          ? "다른 기기에서 원본 루틴이 변경되어 자동 덮어쓰기를 중단했습니다. 루틴 관리에서 확인해 주세요."
          : (error?.message || "기존 루틴 반영에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      pendingRoutineUpdatePayload = {
        ...pendingRoutineUpdatePayload,
        message
      };
      updatePendingRoutineUpdateBanner();
      showToast(message);
    } finally {
      if (retryRoutineUpdateBtn) {
        retryRoutineUpdateBtn.disabled = false;
        retryRoutineUpdateBtn.textContent = "루틴 반영 다시 시도";
      }
    }
  }

  async function confirmWorkoutFinish() {
    if (finishInProgress) {
      return;
    }

    syncState();

    const validation =
      workout
        .validateWorkoutCompletion(
          state
        );

    if (!validation.valid) {
      showToast(
        validation.message
      );
      return;
    }

    const selectedPolicy =
      document.querySelector('input[name="routineApplyPolicy"]:checked')?.value ||
      "today-only";
    const plan = workout.getSessionPlan?.();
    const shouldUpdateRoutine =
      selectedPolicy === "update-routine" &&
      Boolean(plan?.modified);
    const routineUpdatePreview = shouldUpdateRoutine
      ? workout.buildRoutineUpdatePreview?.(
          window.JYMLog.routines?.routines?.find(
            (item) => item.id === (plan?.sourceRoutineId || state.routineId)
          ) || window.JYMLog.routines?.activeRoutine
        )
      : null;

    setFinishBusy(true);

    closeFatigueModal({
      restoreFocus: false
    });

    let sessionSaved = false;

    try {
      syncState();

      if (!state.completed) {
        workout.finishWorkout(document.getElementById("workoutStopReason")?.value);
        window.JYMLog.gymEnvironment?.setWorkoutScreenActive?.(false);
        window.JYMLog.routineUI?.refresh();
        syncState();
      }

      setRestTimerVisible(
        false
      );

      renderSummary({
        skipRecommendations: true,
        skipPersonalRecords: true
      });

      if (
        typeof navigate === "function"
      ) {
        navigate("summary");
      }

      const sessionsApi =
        window.JYMLog.sessions;

      if (
        !sessionsApi
          ?.saveCompletedWorkoutSession
      ) {
        throw new Error(
          "완료 운동 저장 기능을 불러오지 못했습니다."
        );
      }

      await sessionsApi
        .saveCompletedWorkoutSession(
          state
        );

      sessionSaved = true;
      updatePendingSessionBanner();

      /*
       * 완료 세션이 기록된 뒤 다시 계산해야
       * 추천 적용 버튼을 안전하게 활성화할 수 있습니다.
       */
      await renderProgressionRecommendations();
      void renderSummaryPersonalRecords(state);

      const completedProgramContext = state.sessionPlan?.programContext || null;
      if (completedProgramContext && window.JYMLog.routines?.recordProgramSessionCompletion) {
        try {
          const completedSessionId = window.JYMLog.sessions?.getCompletedWorkoutSessionId?.(state) || null;
          await window.JYMLog.routines.recordProgramSessionCompletion(
            completedProgramContext,
            completedSessionId,
            state.completedAt || Date.now()
          );
        } catch (progError) {
          console.warn("[JYM Log] 프로그램 진행 상태 갱신 실패", progError);
        }
      }
    } catch (error) {
      console.error(
        "[JYM Log] 완료 운동 세션 저장 실패",
        error
      );

      updatePendingSessionBanner();

      showToast(
        "기록을 기기에 임시 보관했습니다. 상단의 '다시 시도' 버튼으로 저장해 주세요."
      );
    } finally {
      setFinishBusy(false);
    }

    if (shouldUpdateRoutine && routineUpdatePreview?.nextExercises?.length > 0) {
      const routinePayload = {
        routineId: plan.sourceRoutineId || state.routineId,
        baseUpdatedAtMillis: plan.baseRoutineUpdatedAtMillis || 0,
        baseFingerprint: plan.baseRoutineFingerprint || null,
        nextExercises: routineUpdatePreview.nextExercises,
        message: ""
      };
      try {
        await tryApplyRoutineUpdate(routinePayload);
        if (sessionSaved) {
          showToast("완료 기록과 기존 루틴을 모두 저장했습니다.");
        }
      } catch (error) {
        const message =
          error?.code === "routine/conflict"
            ? "다른 기기에서 원본 루틴이 변경되어 자동 덮어쓰기를 중단했습니다. 완료 기록은 유지됩니다."
            : (error?.message || "기존 루틴 반영에 실패했습니다. 완료 기록은 유지되며 루틴만 다시 시도할 수 있습니다.");
        pendingRoutineUpdatePayload = {
          ...routinePayload,
          message
        };
        updatePendingRoutineUpdateBanner();
        showToast(message);
      }
    } else if (sessionSaved) {
      showToast("완료한 운동 기록이 저장되었습니다.");
    }
  }

  function handleSetAction(
    actionButton
  ) {
    const action =
      actionButton.dataset.action;

    /*
    * 숫자 변경은 numericScrubber와
    * handleSetChange가 처리합니다.
    * 이 함수는 세트 완료만 처리합니다.
    */
    if (action !== "done") {
      return;
    }

    if (doneActionLocked) {
      return;
    }

    doneActionLocked = true;

    actionButton.disabled =
      true;

    window.setTimeout(
      () => {
        doneActionLocked =
          false;
      },
      240
    );

    syncState();

    const exerciseIndex =
      Number(
        state.activeExercise
      ) || 0;

    const setIndex =
      Number(
        actionButton.dataset.set
      );

    const planEntries = workout.getSessionEntries?.() || [];
    const exercise =
      planEntries.length > 0
        ? planEntries[exerciseIndex]?.exercise
        : exercises[exerciseIndex];

    if (
      !exercise ||
      !Number.isInteger(
        setIndex
      ) ||
      setIndex < 0
    ) {
      return;
    }

    try {
      const isDone =
        workout.toggleSetDone(
          exerciseIndex,
          setIndex
        );

      if (isDone) {
        startRest(
          exercise.rest
        );
      }
    } catch (error) {
      showToast(
        error.message ||
        "세트 입력값을 확인해 주세요."
      );
    }

    syncState();
    renderWorkout();
  }

  function handleSetInput(event) {
    const input =
      event.target.closest(
        "[data-field]"
      );

    if (!input) {
      return;
    }

    const setRow =
      input.closest(
        ".set-row"
      );

    if (!setRow) {
      return;
    }

    const weightInput =
      setRow.querySelector(
        '[data-field="weight"]'
      );

    const repsInput =
      setRow.querySelector(
        '[data-field="reps"]'
      );

    const doneButton =
      setRow.querySelector(
        '[data-action="done"]'
      );

    if (
      !weightInput ||
      !repsInput ||
      !doneButton
    ) {
      return;
    }

    const weightValid =
      weightInput.checkValidity();

    const repsValid =
      repsInput.checkValidity() &&
      Number(repsInput.value) >= 1;

    weightInput.setAttribute(
      "aria-invalid",
      String(!weightValid)
    );

    repsInput.setAttribute(
      "aria-invalid",
      String(!repsValid)
    );

    /*
    * 완료된 세트는 완료 취소를 위해
    * 버튼을 비활성화하지 않습니다.
    */
    const isAlreadyDone =
      setRow.classList.contains(
        "done"
      );

    doneButton.disabled =
      !isAlreadyDone &&
      (
        !weightValid ||
        !repsValid
      );

    if (input.dataset.field === "weight") {
      renderWarmupGuide();
    }
  }

  function handleSetChange(event) {
    const input =
      event.target.closest(
        "[data-field]"
      );

    if (!input) {
      return;
    }

    syncState();

    const exerciseIndex =
      Number(
        state.activeExercise
      ) || 0;

    const setIndex =
      Number(
        input.dataset.set
      );

    const field =
      input.dataset.field;

    if (
      !Number.isInteger(setIndex) ||
      setIndex < 0 ||
      (
        field !== "weight" &&
        field !== "reps"
      )
    ) {
      return;
    }

    try {
      workout.updateSet(
        exerciseIndex,
        setIndex,
        field,
        input.value
      );
    } catch (error) {
      showToast(
        error.message ||
        "입력값을 확인해 주세요."
      );
    }

    syncState();
    renderWorkout();
  }

  function selectFatigueScore(
    scoreButton
  ) {
    scoreRow
      ?.querySelectorAll(
        ".score-btn"
      )
      .forEach(
        (button) => {
          button.classList.remove(
            "selected"
          );

          button.setAttribute(
            "aria-pressed",
            "false"
          );
        }
      );

    scoreButton.classList.add(
      "selected"
    );

    scoreButton.setAttribute(
      "aria-pressed",
      "true"
    );

    workout.setFatigue(
      Number(
        scoreButton.textContent
      )
    );

    syncState();
  }

  function moveExercise(direction) {
    syncState();

    const planEntries = workout.getSessionEntries?.() || [];
    if (planEntries.length > 0) {
      const navigableEntries = planEntries.filter((entry) => entry.status !== "skipped");
      if (navigableEntries.length === 0) {
        renderWorkout();
        return;
      }
      const currentEntry = workout.getActiveEntry?.();
      const currentPos = currentEntry
        ? navigableEntries.findIndex((entry) => entry.entryId === currentEntry.entryId)
        : 0;
      let nextPos = currentPos + direction;
      if (direction > 0) {
        nextPos = nextPos % navigableEntries.length;
      }
      if (nextPos < 0 || nextPos >= navigableEntries.length) {
        return;
      }
      workout.setActiveEntryById(navigableEntries[nextPos].entryId);
      syncState();
      renderWorkout();
      window.scrollTo(0, 0);
      return;
    }

    if (
      exercises.length === 0
    ) {
      return;
    }

    const currentIndex =
      Number(state.activeExercise) || 0;

    let nextIndex =
      currentIndex + direction;

    if (direction > 0) {
      nextIndex =
        nextIndex %
        exercises.length;
    }

    if (
      nextIndex < 0 ||
      nextIndex >= exercises.length
    ) {
      return;
    }

    workout.setActiveExercise(
      nextIndex
    );

    syncState();
    renderWorkout();
    window.scrollTo(0, 0);
  }

  function syncFatigueButtons(value) {
    const targetScore = Number(value) || 3;

    scoreRow
      ?.querySelectorAll(".score-btn")
      .forEach((button) => {
        const isSelected =
          Number(button.textContent) ===
          targetScore;

        button.classList.toggle(
          "selected",
          isSelected
        );

        button.setAttribute(
          "aria-pressed",
          String(isSelected)
        );
      });
  }

  function flushFocusedSetInput() {
    const active = document.activeElement;
    if (
      !active ||
      !setList ||
      !setList.contains(active)
    ) {
      return;
    }

    const field = active.dataset?.field;
    if (
      field !== "weight" &&
      field !== "reps"
    ) {
      return;
    }

    const setIndex = Number(
      active.dataset?.set
    );
    if (
      !Number.isInteger(setIndex) ||
      setIndex < 0
    ) {
      return;
    }

    syncState();
    if (!state.started || state.completed) {
      return;
    }

    const exerciseIndex =
      Number(state.activeExercise) || 0;

    try {
      workout.updateSet(
        exerciseIndex,
        setIndex,
        field,
        active.value
      );
    } catch {
      // 유효하지 않은 임시 입력은 강제 저장하지 않습니다.
    }
  }

  function handleUserStateReady() {
    syncState();
    setFinishBusy(false);
    syncFatigueButtons(state.fatigue);

    if (
      state.started &&
      !state.completed
    ) {
      renderWorkout();
      startElapsed();
      restoreRestTimer();
    } else {
      workout.stopElapsedTimer();

      setRestTimerVisible(
        false
      );
    }

    if (state.completed) {
      renderSummary();
    }

    const pendingCount =
      updatePendingSessionBanner();

    if (
      pendingCount > 0 &&
      navigator.onLine !== false
    ) {
      void window.JYMLog.sessions
        ?.retryPendingWorkoutSessions?.();
    }
  }

  function refreshAfterSync() {
    syncState();
    syncFatigueButtons(state.fatigue);
    renderWorkout();

    if (
      state.started &&
      !state.completed
    ) {
      startElapsed();
      restoreRestTimer();
    } else {
      workout.stopRestTimer();
      workout.stopElapsedTimer();

      setRestTimerVisible(
        false
      );
    }

    if (state.completed) {
      renderSummary();
    }

    updatePendingSessionBanner();
  }

  function requestWorkoutFinish() {
    syncState();

    if (
      finishInProgress ||
      state.completed
    ) {
      return false;
    }

    const validation =
      workout
        .validateWorkoutCompletion(
          state
        );

    if (!validation.valid) {
      showToast(
        validation.message
      );

      return false;
    }

    return openFatigueModal();
  }

  function renderRoutineUpdatePreview() {
    if (!routineUpdatePreviewArea || !routineUpdatePreviewList) {
      return;
    }
    const selected =
      document.querySelector('input[name="routineApplyPolicy"]:checked')?.value ||
      "today-only";
    if (selected !== "update-routine") {
      routineUpdatePreviewArea.hidden = true;
      routineUpdatePreviewList.innerHTML = "";
      return;
    }

    const plan = workout.getSessionPlan?.();
    const originalRoutine =
      window.JYMLog.routines?.routines?.find(
        (item) => item.id === (plan?.sourceRoutineId || state.routineId)
      ) || window.JYMLog.routines?.activeRoutine;
    const preview = workout.buildRoutineUpdatePreview?.(originalRoutine);
    routineUpdatePreviewArea.hidden = false;

    if (!preview || preview.changes.length === 0) {
      routineUpdatePreviewList.innerHTML = "<li>순서 또는 구성 변경 사항을 원본 루틴에 반영합니다.</li>";
      return;
    }

    routineUpdatePreviewList.innerHTML = preview.changes
      .map((change) => {
        if (change.type === "partial-replace" || change.type === "replace") {
          return `<li>${escapeRecommendationHtml(change.before)} → <strong>${escapeRecommendationHtml(change.after)}</strong></li>`;
        }
        if (change.type === "add") {
          return `<li><strong>${escapeRecommendationHtml(change.after)}</strong></li>`;
        }
        if (change.type === "skipped-kept") {
          return `<li>${escapeRecommendationHtml(change.before)}: ${escapeRecommendationHtml(change.after)}</li>`;
        }
        if (change.type === "sets-changed") {
          return `<li>${escapeRecommendationHtml(change.before)} → <strong>${escapeRecommendationHtml(change.after)}</strong></li>`;
        }
        return `<li>순서 변경: ${escapeRecommendationHtml(change.after)}</li>`;
      })
      .join("");
  }

  function openFatigueModal() {
    const reason = document.getElementById("workoutStopReason");
    if (reason) reason.value = state.stopReason || "";
    syncFatigueButtons(state.fatigue);

    const plan = workout.getSessionPlan?.();
    if (routineApplyPolicyBox) {
      const showPolicy = Boolean(plan?.modified);
      routineApplyPolicyBox.hidden = !showPolicy;
      const defaultRadio = document.querySelector(
        'input[name="routineApplyPolicy"][value="today-only"]'
      );
      if (defaultRadio) {
        defaultRadio.checked = true;
      }
      renderRoutineUpdatePreview();
    }

    if (fatigueCompletionSummary) {
      const completed =
        workout.getCompletedSetCount(state);
      const total =
        typeof workout.getTotalPlannedSetCount ===
        "function"
          ? workout.getTotalPlannedSetCount()
          : completed;

      fatigueCompletionSummary.textContent =
        total > 0 && completed < total
          ? `완료 ${completed} / 전체 ${total}세트 · 미완료 세트는 건너뛴 것으로 기록됩니다.`
          : `완료 ${completed} / 전체 ${total}세트`;
    }

    if (!fatigueModal) {
      return false;
    }

    if (layerManager) {
      const opened =
        layerManager.open(
          "fatigue"
        );

      if (!opened) {
        showToast(
          "열려 있는 창을 닫은 뒤 다시 시도해 주세요."
        );
      }

      return opened;
    }

    /*
    * 레이어 관리자를 불러오지 못한 경우에도
    * 모달이 클릭 가능한 상태로 열리게 합니다.
    */
    fatigueModal.classList.add(
      "show"
    );

    fatigueModal.setAttribute(
      "aria-hidden",
      "false"
    );

    return true;
  }

  function closeFatigueModal(
    options = {}
  ) {
    if (!fatigueModal) {
      return false;
    }

    if (
      layerManager?.isOpen(
        "fatigue"
      )
    ) {
      return layerManager.close(
        "fatigue",
        options
      );
    }

    fatigueModal.classList.remove(
      "show"
    );

    fatigueModal.setAttribute(
      "aria-hidden",
      "true"
    );

    return true;
  }

  function initialize(options = {}) {
    if (initialized) {
      return;
    }

    initialized = true;

    navigate =
      typeof options.navigate ===
        "function"
        ? options.navigate
        : null;

    toast =
      typeof options.toast ===
        "function"
        ? options.toast
        : null;

    if (!hasWorkoutElements()) {
      console.warn(
        "[JYM Log] 운동 진행 UI 요소를 모두 찾지 못했습니다."
      );
    }

    layerManager?.register({
      id: "fatigue",

      element:
        fatigueModal,

      showClass:
        "show",

      initialFocus:
        () =>
          scoreRow?.querySelector(
            ".score-btn.selected"
          ) ||
          confirmFinishBtn,

      closeOnBackdrop:
        true,

      canClose:
        () =>
          !finishInProgress,

      onRequestClose:
        () => {
          closeFatigueModal();
        }
    });

    startWorkoutBtn?.addEventListener(
      "click",
      startWorkout
    );

    prevExerciseBtn?.addEventListener(
      "click",
      () => moveExercise(-1)
    );

    nextExerciseBtn?.addEventListener(
      "click",
      () => {
        if (nextExerciseBtn.dataset.action === "finish") {
          requestWorkoutFinish();
          return;
        }
        moveExercise(1);
      }
    );

    const closeWorkoutMore = (options) => {
      workoutMoreBtn?.setAttribute("aria-expanded", "false");
      if (layerManager?.isOpen("workout-more")) {
        layerManager.close("workout-more", options);
      }
    };

    if (workoutMoreModal) {
      layerManager?.register({
        id: "workout-more",
        element: workoutMoreModal,
        showClass: "show",
        initialFocus: "#openSessionPlanBtn",
        closeOnBackdrop: true,
        onRequestClose: () => {
          workoutMoreBtn?.setAttribute("aria-expanded", "false");
          layerManager?.close("workout-more");
        }
      });
    }

    workoutMoreBtn?.addEventListener("click", () => {
      if (layerManager?.isOpen("workout-more")) {
        closeWorkoutMore();
        return;
      }
      if (layerManager?.open("workout-more")) {
        workoutMoreBtn.setAttribute("aria-expanded", "true");
      }
    });

    closeWorkoutMoreBtn?.addEventListener("click", () => closeWorkoutMore());

    function getActiveWorkoutContext() {
      syncState();
      const planEntries = workout.getSessionEntries?.() || [];
      const usingPlan = planEntries.length > 0;
      const activeEntry = usingPlan ? workout.getActiveEntry?.() : null;
      const exerciseIndex = usingPlan
        ? (activeEntry
            ? planEntries.findIndex((e) => e.entryId === activeEntry.entryId)
            : Math.max(0, planEntries.findIndex((e) => e.status !== "skipped")))
        : (Number(state.activeExercise) || 0);
      const currentEntry = usingPlan ? planEntries[exerciseIndex] || null : null;
      const exercise = usingPlan ? currentEntry?.exercise || null : exercises[exerciseIndex] || null;
      const setCount = usingPlan
        ? (currentEntry?.sets?.length || 0)
        : (Number(exercise?.sets) || 0);
      const sets = usingPlan
        ? (currentEntry?.sets || [])
        : Array.from({ length: setCount }, (_, idx) => workout.readSet(exerciseIndex, idx));
      return {
        usingPlan,
        exerciseIndex,
        currentEntry,
        exercise,
        sets,
        canEdit: !usingPlan || currentEntry?.status === "active"
      };
    }

    function formatKgNumber(value) {
      const num = Math.round((Number(value) || 0) * 100) / 100;
      return String(num);
    }

    function renderPlateCalculator() {
      const calc = window.JYMLog.plateCalculator;
      if (!calc || !plateCalculatorModal) return;

      const ctx = getActiveWorkoutContext();
      if (plateExerciseHint) {
        plateExerciseHint.textContent = ctx.exercise?.name
          ? `${ctx.exercise.name} · ${plateCalcState.targetSetIndex + 1}세트`
          : "현재 종목";
      }

      if (plateBarPresetGrid) {
        plateBarPresetGrid.innerHTML = calc.BAR_PRESETS.map((preset) => {
          const active = Number(plateCalcState.barWeight) === Number(preset.weight);
          return `<button type="button" class="plate-bar-chip ${active ? "is-active" : ""}" data-bar-weight="${preset.weight}" aria-pressed="${String(active)}">${escapeRecommendationHtml(preset.shortLabel)}</button>`;
        }).join("");
      }

      if (plateInventoryGrid) {
        const selectedSet = new Set(plateCalcState.availablePlates.map((v) => Math.round(Number(v) * 100)));
        plateInventoryGrid.innerHTML = calc.DEFAULT_PLATES.map((plate) => {
          const meta = calc.getPlateVisualMeta(plate);
          const selected = selectedSet.has(Math.round(plate * 100));
          return `<button type="button" class="plate-inv-chip ${selected ? "is-selected" : ""}" data-plate-weight="${plate}" aria-pressed="${String(selected)}"><span class="plate-inv-dot" style="background:${meta.color}" aria-hidden="true"></span><span>${formatKgNumber(plate)}</span></button>`;
        }).join("");
      }

      const result = calc.calculateBarbellPlates({
        targetWeight: plateCalcState.targetWeight,
        barWeight: plateCalcState.barWeight,
        availablePlates: plateCalcState.availablePlates
      });

      if (plateAchievedTotal) {
        plateAchievedTotal.textContent = `${formatKgNumber(result.achievedWeight)}kg`;
      }
      if (platePerSideText) {
        platePerSideText.textContent = result.barWeight > 0
          ? `봉 ${formatKgNumber(result.barWeight)}kg · 편측 ${formatKgNumber(result.perSideWeight)}kg`
          : `편측 ${formatKgNumber(result.perSideWeight)}kg`;
      }

      if (plateBarbellStage) {
        const discsHtml = result.expandedPerSide.length > 0
          ? result.expandedPerSide.map((weight) => {
              const meta = calc.getPlateVisualMeta(weight);
              const heightPx = Math.round(64 * meta.heightRatio);
              const innerLabel = meta.widthPx >= 11 ? formatKgNumber(weight) : "";
              return `<div class="plate-disc" style="width:${meta.widthPx}px;height:${heightPx}px;background:${meta.color}" title="${formatKgNumber(weight)}kg" aria-label="${formatKgNumber(weight)}kg 원판">${innerLabel}</div>`;
            }).join("")
          : `<span class="plate-empty-label">${result.barWeight > 0 ? "빈 봉 (원판 없음)" : "원판 없음"}</span>`;

        const barPrefix = result.barWeight > 0
          ? `<div class="plate-bar-shaft" aria-hidden="true"></div><div class="plate-bar-collar" aria-hidden="true"></div>`
          : "";

        plateBarbellStage.innerHTML = `<div class="plate-barbell-assembly">${barPrefix}<div class="plate-bar-sleeve ${result.barWeight === 0 ? "is-no-bar" : ""}">${discsHtml}</div></div>`;
      }

      if (plateBadgeList) {
        if (result.perSidePlates.length === 0) {
          plateBadgeList.innerHTML = `<span class="plate-badge-chip">${escapeRecommendationHtml(result.badgeText)}</span>`;
        } else {
          plateBadgeList.innerHTML = result.perSidePlates.map((item) => {
            const meta = calc.getPlateVisualMeta(item.weight);
            return `<span class="plate-badge-chip"><span class="plate-badge-dot" style="background:${meta.color}" aria-hidden="true"></span>${formatKgNumber(item.weight)}kg × ${item.count}</span>`;
          }).join("");
        }
      }

      if (plateStatusBanner) {
        plateStatusBanner.classList.toggle("is-exact", result.exact);
        plateStatusBanner.classList.toggle("is-warn", !result.exact);
        plateStatusBanner.textContent = result.message;
      }

      if (applyPlateWeightBtn) {
        applyPlateWeightBtn.disabled = !ctx.canEdit || !ctx.sets.length;
        applyPlateWeightBtn.textContent = !ctx.canEdit
          ? "읽기 전용 종목"
          : `${formatKgNumber(result.achievedWeight)}kg 현재 세트에 적용`;
      }
    }

    function openPlateCalculatorModal() {
      const calc = window.JYMLog.plateCalculator;
      if (!calc || !plateCalculatorModal) {
        showToast("원판 계산기를 불러오지 못했습니다.");
        return;
      }
      const ctx = getActiveWorkoutContext();
      if (!ctx.exercise) {
        showToast("진행 중인 종목이 없습니다.");
        return;
      }
      const prefs = calc.loadPlatePreferences();
      const firstIncompleteIdx = ctx.sets.findIndex((s) => !s?.done);
      const targetIdx = firstIncompleteIdx >= 0 ? firstIncompleteIdx : 0;
      const initialWeight = Number(ctx.sets[targetIdx]?.weight ?? ctx.exercise?.weight ?? 60);
      plateCalcState = {
        targetWeight: Number.isFinite(initialWeight) && initialWeight >= 0 ? initialWeight : 60,
        barWeight: prefs.barWeight,
        availablePlates: [...prefs.availablePlates],
        targetSetIndex: targetIdx
      };
      if (plateTargetWeightInput) {
        plateTargetWeightInput.value = formatKgNumber(plateCalcState.targetWeight);
      }
      renderPlateCalculator();
      layerManager?.open("plate-calculator");
    }

    function getWarmupUiKey(ctx) {
      if (ctx?.currentEntry?.entryId) {
        return `entry:${ctx.currentEntry.entryId}`;
      }
      if (ctx?.exercise?.id) {
        return `ex:${ctx.exercise.id}`;
      }
      return `idx:${ctx?.exerciseIndex ?? 0}`;
    }

    function getWarmupUiState(ctx) {
      const key = getWarmupUiKey(ctx);
      if (!warmupUiByEntry.has(key)) {
        warmupUiByEntry.set(key, { enabled: false, presetId: "standard" });
      }
      return warmupUiByEntry.get(key);
    }

    function getLiveReferenceWorkingWeight(ctx) {
      const gen = window.JYMLog.warmupGenerator;
      const sets = Array.isArray(ctx?.sets) ? ctx.sets : [];
      // Live DOM input override so typing/stepping updates warmup guide immediately
      const liveRows = setList ? [...setList.querySelectorAll(".set-row")] : [];
      const topRow = liveRows.find((row) => row.dataset.setKind === "top");
      const firstWorkRow = liveRows.find((row) => row.dataset.setKind !== "warmup");
      const chosenRow = topRow || firstWorkRow;
      if (chosenRow) {
        const weightInput = chosenRow.querySelector('[data-field="weight"]');
        const liveVal = Number(weightInput?.value);
        if (Number.isFinite(liveVal) && liveVal > 0) {
          return Math.round(liveVal * 100) / 100;
        }
      }
      if (gen?.resolveReferenceWorkingWeight) {
        return gen.resolveReferenceWorkingWeight(ctx?.exercise || {}, sets);
      }
      const fallback = Number(ctx?.exercise?.weight);
      return Number.isFinite(fallback) && fallback > 0 ? Math.round(fallback * 100) / 100 : 0;
    }

    renderWarmupGuide = function renderWarmupGuideImpl(overrideCtx = null) {
      const gen = window.JYMLog.warmupGenerator;
      const baseCtx = getActiveWorkoutContext();
      const ctx = overrideCtx
        ? {
            ...baseCtx,
            exercise: overrideCtx.exercise || baseCtx.exercise,
            sets: overrideCtx.sets?.length ? overrideCtx.sets : baseCtx.sets,
            currentEntry: overrideCtx.entry ?? baseCtx.currentEntry
          }
        : baseCtx;
      const ui = getWarmupUiState(ctx);
      const enabled = Boolean(ui.enabled && ctx.exercise);
      const presetId = ui.presetId || "standard";

      if (openWarmupGenBtn) {
        openWarmupGenBtn.classList.toggle("is-active", enabled);
        openWarmupGenBtn.setAttribute("aria-pressed", String(enabled));
      }
      if (openWarmupGenFromMoreBtn) {
        openWarmupGenFromMoreBtn.setAttribute("aria-pressed", String(enabled));
      }
      if (workoutMoreWarmupStatus) {
        workoutMoreWarmupStatus.textContent = enabled ? "켜짐" : "꺼짐";
        workoutMoreWarmupStatus.classList.toggle("is-on", enabled);
      }
      if (warmupPresetBar) {
        warmupPresetBar.hidden = !enabled;
        warmupPresetBar.querySelectorAll("[data-warmup-preset]").forEach((btn) => {
          const active = btn.dataset.warmupPreset === presetId;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-pressed", String(active));
        });
      }
      if (!warmupGuideArea) return;
      if (!enabled || !gen) {
        warmupGuideArea.hidden = true;
        warmupGuideArea.innerHTML = "";
        return;
      }

      const prefBar = window.JYMLog.plateCalculator?.loadPlatePreferences?.().barWeight ?? 20;
      const workingWeight = getLiveReferenceWorkingWeight(ctx);
      const barWeight = gen.inferDefaultBarWeight(ctx.exercise || {}, prefBar);

      let guideSets = [];
      let emptyReason = null;
      let metaText = "";
      let showEditBtn = false;

      if (presetId === "custom") {
        showEditBtn = true;
        const saved = gen.getCustomWarmupSteps?.(ctx.exercise || {});
        if (saved && saved.length > 0) {
          guideSets = saved;
          metaText = `커스텀 · ${saved.length}단계`;
        } else {
          emptyReason = "저장된 커스텀 워밍업이 없습니다. 편집 버튼으로 단계를 설정하세요.";
          metaText = "커스텀 미설정";
        }
      } else {
        const result = gen.generateWarmupSets({
          workingWeight,
          presetId,
          barWeight,
          exercise: ctx.exercise || {}
        });
        guideSets = result.sets || [];
        emptyReason = result.emptyReason || null;
        const presetLabel = gen.WARMUP_PRESETS?.[presetId]?.shortLabel || "표준";
        metaText = workingWeight > 0
          ? `${presetLabel} · 기준 ${formatKgNumber(workingWeight)}kg`
          : presetLabel;
      }

      const editBtnHtml = showEditBtn
        ? `<button type="button" class="warmup-custom-edit-btn" data-warmup-action="edit-custom">편집</button>`
        : "";
      const cardsHtml = guideSets.length === 0
        ? `<div class="warmup-preview-empty">${escapeRecommendationHtml(emptyReason || "표시할 워밍업 가이드가 없습니다.")}</div>`
        : `<div class="warmup-preview-list">${guideSets.map((item, idx) => `
            <div class="warmup-preview-item" data-warmup-guide-step="${idx + 1}">
              <div class="warmup-preview-left">
                <span class="warmup-step-badge">W${idx + 1}</span>
                <div class="warmup-preview-main">
                  <strong class="warmup-preview-weight">${formatKgNumber(item.weight)}kg × ${item.reps}회</strong>
                  <span class="warmup-preview-sub">${escapeRecommendationHtml(item.label || "커스텀")}</span>
                </div>
              </div>
              <span class="warmup-kind-pill">워밍업</span>
            </div>
          `).join("")}</div>`;

      warmupGuideArea.innerHTML = `
        <div class="warmup-guide-head">
          <span class="warmup-guide-title">워밍업 가이드 (참고용)</span>
          <div class="warmup-guide-head-right">
            <span class="warmup-guide-meta">${escapeRecommendationHtml(metaText)}</span>
            ${editBtnHtml}
          </div>
        </div>
        ${cardsHtml}
      `;
      warmupGuideArea.hidden = false;
    }

    function toggleWarmupGuide() {
      const ctx = getActiveWorkoutContext();
      if (!ctx.exercise) {
        showToast("진행 중인 종목이 없습니다.");
        return;
      }
      const ui = getWarmupUiState(ctx);
      ui.enabled = !ui.enabled;
      renderWarmupGuide(ctx);
    }

    function buildDefaultCustomStepsForExercise(ctx) {
      const gen = window.JYMLog.warmupGenerator;
      if (!gen) return [{ weight: 20, reps: 10, label: "커스텀" }];
      const prefBar = window.JYMLog.plateCalculator?.loadPlatePreferences?.().barWeight ?? 20;
      const workingWeight = getLiveReferenceWorkingWeight(ctx);
      const barWeight = gen.inferDefaultBarWeight(ctx.exercise || {}, prefBar);
      const std = gen.generateWarmupSets({
        workingWeight: workingWeight > 0 ? workingWeight : (Number(ctx.exercise?.weight) || 0),
        presetId: "standard",
        barWeight,
        exercise: ctx.exercise || {}
      });
      if (std.sets.length > 0) {
        return std.sets.map((s) => ({
          weight: s.weight,
          reps: s.reps,
          label: s.label || "커스텀"
        }));
      }
      return [{ weight: barWeight > 0 ? barWeight : 20, reps: 10, label: "커스텀" }];
    }

    function renderCustomWarmupEditor() {
      if (!customWarmupList) return;
      if (customWarmupExerciseHint) {
        customWarmupExerciseHint.textContent = customWarmupDraft.exercise?.name || "현재 종목";
      }
      if (customWarmupDraft.steps.length === 0) {
        customWarmupList.innerHTML = `<div class="warmup-preview-empty">아래 버튼으로 워밍업 단계를 추가해 주세요.</div>`;
        return;
      }
      customWarmupList.innerHTML = customWarmupDraft.steps.map((step, idx) => `
        <div class="custom-warmup-row" data-custom-step-index="${idx}">
          <span class="warmup-step-badge">W${idx + 1}</span>
          <label class="custom-warmup-field">
            <input type="number" inputmode="decimal" min="0" max="1000" step="0.5" value="${formatKgNumber(step.weight)}" data-custom-warmup-field="weight" data-custom-step-index="${idx}" aria-label="W${idx + 1} 중량 kg" />
            <span class="custom-warmup-unit">kg</span>
          </label>
          <label class="custom-warmup-field">
            <input type="number" inputmode="numeric" min="1" max="100" step="1" value="${Math.max(1, Math.round(Number(step.reps) || 1))}" data-custom-warmup-field="reps" data-custom-step-index="${idx}" aria-label="W${idx + 1} 반복 횟수" />
            <span class="custom-warmup-unit">회</span>
          </label>
          <button type="button" class="custom-warmup-del-btn" data-custom-warmup-remove="${idx}" aria-label="W${idx + 1} 삭제" ${customWarmupDraft.steps.length <= 1 ? "disabled" : ""}>×</button>
        </div>
      `).join("");
    }

    function openCustomWarmupModal() {
      const gen = window.JYMLog.warmupGenerator;
      if (!gen || !customWarmupModal) return;
      const ctx = getActiveWorkoutContext();
      if (!ctx.exercise) {
        showToast("진행 중인 종목이 없습니다.");
        return;
      }
      const saved = gen.getCustomWarmupSteps?.(ctx.exercise);
      customWarmupDraft = {
        exercise: ctx.exercise,
        steps: saved && saved.length > 0
          ? saved.map((s) => ({ weight: s.weight, reps: s.reps, label: s.label || "커스텀" }))
          : buildDefaultCustomStepsForExercise(ctx)
      };
      renderCustomWarmupEditor();
      layerManager?.open("custom-warmup");
    }

    function selectWarmupPreset(presetId) {
      const ctx = getActiveWorkoutContext();
      if (!ctx.exercise) return;
      const valid = ["standard", "quick", "heavy", "custom"].includes(presetId) ? presetId : "standard";
      const ui = getWarmupUiState(ctx);
      ui.enabled = true;
      ui.presetId = valid;
      renderWarmupGuide(ctx);
      if (valid === "custom") {
        const saved = window.JYMLog.warmupGenerator?.getCustomWarmupSteps?.(ctx.exercise);
        if (!saved || saved.length === 0) {
          openCustomWarmupModal();
        }
      }
    }

    if (plateCalculatorModal) {
      layerManager?.register({
        id: "plate-calculator",
        element: plateCalculatorModal,
        showClass: "show",
        initialFocus: "#plateTargetWeightInput",
        closeOnBackdrop: true,
        onRequestClose: () => layerManager?.close("plate-calculator")
      });
    }

    if (customWarmupModal) {
      layerManager?.register({
        id: "custom-warmup",
        element: customWarmupModal,
        showClass: "show",
        initialFocus: "#saveCustomWarmupBtn",
        closeOnBackdrop: true,
        onRequestClose: () => layerManager?.close("custom-warmup")
      });
    }

    function updateMemoCounter() {
      if (!workoutMemoCounter || !workoutMemoTextarea) return;
      const maxLen = policy.MAX_EXERCISE_MEMO_LENGTH || 300;
      const len = String(workoutMemoTextarea.value || "").length;
      workoutMemoCounter.textContent = `${len} / ${maxLen}`;
    }

    function openExerciseMemoModal() {
      if (!exerciseMemoModal || !workoutMemoTextarea) return;
      const ctx = getActiveWorkoutContext();
      if (!ctx.exercise) {
        showToast("진행 중인 종목이 없습니다.");
        return;
      }
      memoEditTarget = {
        entryId: ctx.currentEntry?.entryId ?? ctx.exerciseIndex,
        exerciseIndex: ctx.exerciseIndex,
        exerciseId: ctx.currentEntry?.originExerciseId || ctx.exercise?.id || "",
        routineId: state.routineId || ""
      };
      if (exerciseMemoSubtitle) {
        exerciseMemoSubtitle.textContent = ctx.exercise.name || "종목 메모";
      }
      workoutMemoTextarea.value = ctx.exercise.memo || "";
      updateMemoCounter();
      layerManager?.open("exercise-memo");
    }

    if (exerciseMemoModal) {
      layerManager?.register({
        id: "exercise-memo",
        element: exerciseMemoModal,
        showClass: "show",
        initialFocus: "#workoutMemoTextarea",
        closeOnBackdrop: true,
        onRequestClose: () => layerManager?.close("exercise-memo")
      });
    }

    openWorkoutMemoBtn?.addEventListener("click", openExerciseMemoModal);
    openWorkoutMemoFromMoreBtn?.addEventListener("click", () => {
      closeWorkoutMore({ restoreFocus: false });
      openExerciseMemoModal();
    });
    closeExerciseMemoBtn?.addEventListener("click", () => layerManager?.close("exercise-memo"));
    workoutMemoTextarea?.addEventListener("input", updateMemoCounter);
    clearWorkoutMemoBtn?.addEventListener("click", () => {
      if (!workoutMemoTextarea) return;
      workoutMemoTextarea.value = "";
      updateMemoCounter();
      workoutMemoTextarea.focus();
    });
    saveWorkoutMemoBtn?.addEventListener("click", async () => {
      if (!memoEditTarget || !workoutMemoTextarea) return;
      const rawValue = workoutMemoTextarea.value;
      const memo = typeof policy.normalizeExerciseMemo === "function"
        ? policy.normalizeExerciseMemo(rawValue)
        : String(rawValue || "").replace(/\r\n?/g, "\n").trim().slice(0, 300);
      saveWorkoutMemoBtn.disabled = true;
      try {
        workout.updateSessionEntryMemo?.(memoEditTarget.entryId, memo);
        let syncedRoutine = false;
        if (memoEditTarget.exerciseId && typeof window.JYMLog.routines?.updateExerciseMemo === "function") {
          try {
            const res = await window.JYMLog.routines.updateExerciseMemo(
              memoEditTarget.routineId,
              memoEditTarget.exerciseId,
              memo
            );
            syncedRoutine = Boolean(res?.updated);
          } catch (error) {
            console.warn("[JYM Log] 원본 루틴 메모 동기화 실패:", error);
          }
        }
        renderWorkout();
        layerManager?.close("exercise-memo");
        if (!memo) {
          showToast(syncedRoutine ? "종목 메모를 비웠습니다." : "오늘 세션의 메모를 비웠습니다.");
        } else {
          showToast(syncedRoutine ? "메모를 저장하고 루틴에 반영했습니다." : "오늘 세션에 메모를 저장했습니다.");
        }
      } finally {
        saveWorkoutMemoBtn.disabled = false;
      }
    });

    openPlateCalcBtn?.addEventListener("click", openPlateCalculatorModal);
    openWarmupGenBtn?.addEventListener("click", toggleWarmupGuide);
    openPlateCalcFromMoreBtn?.addEventListener("click", () => {
      closeWorkoutMore({ restoreFocus: false });
      openPlateCalculatorModal();
    });
    openWarmupGenFromMoreBtn?.addEventListener("click", () => {
      closeWorkoutMore({ restoreFocus: false });
      toggleWarmupGuide();
    });
    closePlateCalcBtn?.addEventListener("click", () => layerManager?.close("plate-calculator"));
    closeCustomWarmupBtn?.addEventListener("click", () => layerManager?.close("custom-warmup"));

    warmupPresetBar?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-warmup-preset]");
      if (!btn) return;
      selectWarmupPreset(btn.dataset.warmupPreset || "standard");
    });

    warmupGuideArea?.addEventListener("click", (event) => {
      const editBtn = event.target.closest('[data-warmup-action="edit-custom"]');
      if (!editBtn) return;
      openCustomWarmupModal();
    });

    customWarmupList?.addEventListener("input", (event) => {
      const input = event.target.closest("[data-custom-warmup-field]");
      if (!input) return;
      const idx = Number(input.dataset.customStepIndex);
      const field = input.dataset.customWarmupField;
      if (!Number.isInteger(idx) || !customWarmupDraft.steps[idx]) return;
      const val = Number(input.value);
      if (field === "weight") {
        customWarmupDraft.steps[idx].weight = Number.isFinite(val) && val >= 0 ? Math.min(1000, Math.round(val * 100) / 100) : 0;
      } else if (field === "reps") {
        customWarmupDraft.steps[idx].reps = Number.isFinite(val) && val >= 1 ? Math.min(100, Math.round(val)) : 1;
      }
    });

    customWarmupList?.addEventListener("click", (event) => {
      const delBtn = event.target.closest("[data-custom-warmup-remove]");
      if (!delBtn || customWarmupDraft.steps.length <= 1) return;
      const idx = Number(delBtn.dataset.customWarmupRemove);
      if (!Number.isInteger(idx)) return;
      customWarmupDraft.steps.splice(idx, 1);
      renderCustomWarmupEditor();
    });

    addCustomWarmupStepBtn?.addEventListener("click", () => {
      if (customWarmupDraft.steps.length >= 10) {
        showToast("커스텀 워밍업은 최대 10단계까지 설정할 수 있습니다.");
        return;
      }
      const last = customWarmupDraft.steps[customWarmupDraft.steps.length - 1];
      customWarmupDraft.steps.push({
        weight: last ? last.weight : 20,
        reps: last ? last.reps : 5,
        label: "커스텀"
      });
      renderCustomWarmupEditor();
    });

    resetCustomWarmupBtn?.addEventListener("click", () => {
      customWarmupDraft.steps = buildDefaultCustomStepsForExercise(getActiveWorkoutContext());
      renderCustomWarmupEditor();
      showToast("표준 프리셋 값을 불러왔습니다.");
    });

    saveCustomWarmupBtn?.addEventListener("click", () => {
      const gen = window.JYMLog.warmupGenerator;
      if (!gen || !customWarmupDraft.exercise) return;
      const saved = gen.saveCustomWarmupSteps(customWarmupDraft.exercise, customWarmupDraft.steps);
      const ctx = getActiveWorkoutContext();
      const ui = getWarmupUiState(ctx);
      ui.enabled = true;
      ui.presetId = "custom";
      renderWarmupGuide(ctx);
      layerManager?.close("custom-warmup");
      showToast(`커스텀 워밍업 ${saved.length}단계를 저장했습니다.`);
    });

    plateTargetWeightInput?.addEventListener("input", () => {
      const value = Number(plateTargetWeightInput.value);
      plateCalcState.targetWeight = Number.isFinite(value) && value >= 0 ? Math.min(1000, value) : 0;
      renderPlateCalculator();
    });

    plateStepDownBtn?.addEventListener("click", () => {
      plateCalcState.targetWeight = Math.max(0, Math.round((plateCalcState.targetWeight - 2.5) * 100) / 100);
      if (plateTargetWeightInput) {
        plateTargetWeightInput.value = formatKgNumber(plateCalcState.targetWeight);
      }
      renderPlateCalculator();
    });

    plateStepUpBtn?.addEventListener("click", () => {
      plateCalcState.targetWeight = Math.min(1000, Math.round((plateCalcState.targetWeight + 2.5) * 100) / 100);
      if (plateTargetWeightInput) {
        plateTargetWeightInput.value = formatKgNumber(plateCalcState.targetWeight);
      }
      renderPlateCalculator();
    });

    plateBarPresetGrid?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-bar-weight]");
      if (!btn) return;
      const weight = Number(btn.dataset.barWeight);
      if (!Number.isFinite(weight)) return;
      plateCalcState.barWeight = weight;
      window.JYMLog.plateCalculator?.savePlatePreferences?.({
        barWeight: plateCalcState.barWeight,
        availablePlates: plateCalcState.availablePlates
      });
      renderPlateCalculator();
    });

    plateInventoryGrid?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-plate-weight]");
      if (!btn) return;
      const plate = Number(btn.dataset.plateWeight);
      if (!Number.isFinite(plate) || plate <= 0) return;
      const plateCents = Math.round(plate * 100);
      const exists = plateCalcState.availablePlates.some((v) => Math.round(Number(v) * 100) === plateCents);
      plateCalcState.availablePlates = exists
        ? plateCalcState.availablePlates.filter((v) => Math.round(Number(v) * 100) !== plateCents)
        : [...plateCalcState.availablePlates, plate].sort((a, b) => b - a);
      window.JYMLog.plateCalculator?.savePlatePreferences?.({
        barWeight: plateCalcState.barWeight,
        availablePlates: plateCalcState.availablePlates
      });
      renderPlateCalculator();
    });

    applyPlateWeightBtn?.addEventListener("click", () => {
      const calc = window.JYMLog.plateCalculator;
      if (!calc) return;
      const ctx = getActiveWorkoutContext();
      if (!ctx.canEdit || !ctx.sets.length) return;
      const result = calc.calculateBarbellPlates({
        targetWeight: plateCalcState.targetWeight,
        barWeight: plateCalcState.barWeight,
        availablePlates: plateCalcState.availablePlates
      });
      try {
        workout.updateSet(ctx.exerciseIndex, plateCalcState.targetSetIndex, "weight", result.achievedWeight);
        renderWorkout();
        layerManager?.close("plate-calculator");
        showToast(`${formatKgNumber(result.achievedWeight)}kg 적용됨`);
      } catch (error) {
        showToast(error.message || "중량을 적용하지 못했습니다.");
      }
    });

    setList?.addEventListener(
      "click",
      (event) => {
        const setActionButton =
          event.target.closest(
            "[data-set-action]"
          );

        if (setActionButton) {
          const action = setActionButton.dataset.setAction;
          const setId = setActionButton.dataset.setId;
          const entry = workout.getActiveEntry?.();
          if (!entry || !setId) return;
          try {
            if (action === "up") {
              const motion = window.JYMLog.reorderMotion;
              const flipSnapshot = motion?.capture(setList, {
                itemSelector: ".set-row-wrap",
                getKey: (el) => el.dataset.setId
              });
              workout.moveSessionSet(entry.entryId, setId, -1);
              renderWorkout();
              if (flipSnapshot) {
                motion?.playFlip(setList, flipSnapshot, {
                  itemSelector: ".set-row-wrap",
                  getKey: (el) => el.dataset.setId,
                  movedKey: setId
                });
              }
            } else if (action === "down") {
              const motion = window.JYMLog.reorderMotion;
              const flipSnapshot = motion?.capture(setList, {
                itemSelector: ".set-row-wrap",
                getKey: (el) => el.dataset.setId
              });
              workout.moveSessionSet(entry.entryId, setId, 1);
              renderWorkout();
              if (flipSnapshot) {
                motion?.playFlip(setList, flipSnapshot, {
                  itemSelector: ".set-row-wrap",
                  getKey: (el) => el.dataset.setId,
                  movedKey: setId
                });
              }
            } else if (action === "remove") {
              const result = workout.removeSessionSet(entry.entryId, setId);
              if (result.needsConfirm) {
                pendingSetDeleteTarget = {
                  entryId: entry.entryId,
                  setId
                };
                if (confirmSetDeleteDescription) {
                  confirmSetDeleteDescription.textContent =
                    `완료한 ${result.setNumber}세트(${result.set.weight}kg × ${result.set.reps}회)를 삭제할까요? 삭제 후에는 되돌릴 수 없습니다.`;
                }
                layerManager?.open("confirm-set-delete");
                return;
              }
              renderWorkout();
              showToast("세트를 삭제했습니다.");
            }
          } catch (error) {
            showToast(error?.message || "세트 변경 중 오류가 발생했습니다.");
          }
          return;
        }

        const actionButton =
          event.target.closest(
            "[data-action]"
          );

        if (actionButton) {
          handleSetAction(
            actionButton
          );
        }
      }
    );

    const closeConfirmSetDelete = () => {
      pendingSetDeleteTarget = null;
      layerManager?.close("confirm-set-delete");
    };

    layerManager?.register({
      id: "confirm-set-delete",
      element: confirmSetDeleteModal,
      showClass: "show",
      initialFocus: "#cancelSetDeleteBtn",
      closeOnBackdrop: true,
      onRequestClose: closeConfirmSetDelete
    });

    document.getElementById("cancelSetDeleteBtn")?.addEventListener("click", closeConfirmSetDelete);
    document.getElementById("confirmSetDeleteBtn")?.addEventListener("click", () => {
      const target = pendingSetDeleteTarget;
      closeConfirmSetDelete();
      if (!target) return;
      try {
        workout.removeSessionSet(target.entryId, target.setId, { force: true });
        renderWorkout();
        showToast("완료한 세트를 삭제했습니다.");
      } catch (error) {
        showToast(error?.message || "세트 삭제에 실패했습니다.");
      }
    });

    addSessionSetBtn?.addEventListener("click", () => {
      syncState();
      if (!state.started || state.completed) {
        return showToast("진행 중인 운동이 없습니다.");
      }
      workout.ensureSessionPlan?.();
      const entry = workout.getActiveEntry?.();
      if (!entry || entry.status !== "active") {
        return showToast("현재 종목에는 세트를 추가할 수 없습니다.");
      }
      try {
        workout.addSessionSet(entry.entryId);
        renderWorkout();
        showToast("세트를 추가했습니다.");
      } catch (error) {
        showToast(error?.message || "세트를 추가하지 못했습니다.");
      }
    });

    addOptionalBackoffBtn?.addEventListener("click", () => {
      syncState();
      if (!state.started || state.completed) {
        return showToast("진행 중인 운동이 없습니다.");
      }
      const entryId = addOptionalBackoffBtn.dataset.entryId || workout.getActiveEntry?.()?.entryId;
      if (!entryId) return;
      try {
        const added = workout.addOptionalBackoffSet(entryId);
        renderWorkout();
        showToast(`선택 백오프 ${cleanDisplayNumber(added.weight)}kg × 8~10회 추가`);
      } catch (error) {
        showToast(error?.message || "선택 백오프 세트를 추가하지 못했습니다.");
      }
    });

    summaryAutoregCard?.addEventListener("change", (event) => {
      const holdInput = event.target.closest("[data-autoreg-backoff-hold]");
      if (!holdInput) return;
      const index = Number(holdInput.dataset.autoregBackoffHold);
      const rec = latestRecommendations[index];
      if (!rec || !rec.autoregRule) return;
      autoregBackoffHolds.set(index, Boolean(holdInput.checked));
      const matched = findExerciseForRecommendation(rec);
      const autoregApi = window.JYMLog.autoregProgression;
      if (autoregApi?.evaluateExercise && matched?.exercise) {
        const recomputed = autoregApi.evaluateExercise({
          exercise: matched.exercise,
          exerciseIndex: matched.exerciseIndex,
          state: workout.state,
          currentSessionId: rec.sessionId || null,
          currentSessionSaved: rec.currentSessionSaved,
          options: { holdBackoff: Boolean(holdInput.checked) }
        });
        if (recomputed) {
          latestRecommendations[index] = { ...recomputed };
          renderSummaryAutoregCard(latestRecommendations);
        }
      }
    });

    summaryAutoregCard?.addEventListener("click", async (event) => {
      const btn = event.target.closest("[data-autoreg-action]");
      if (!btn) return;
      const action = btn.dataset.autoregAction;
      if (action === "dismiss-deload") {
        btn.closest("[data-autoreg-deload-banner]")?.remove();
        showToast("전신 디로딩 제안을 보류했습니다.");
        return;
      }
      if (action === "apply-full-deload") {
        const routinesApi = window.JYMLog.routines;
        if (!routinesApi?.activeProgramId || !routinesApi?.applyFullDeloadWeek) {
          return showToast("활성 프로그램을 먼저 선택해 주세요.");
        }
        try {
          await routinesApi.applyFullDeloadWeek(routinesApi.activeProgramId, {
            mode: "volume",
            intensityReductionPct: 0,
            volumeReductionSets: 2
          });
          showToast("1주 전신 디로딩(무게 유지·세트 축소)을 적용했습니다.");
          btn.closest("[data-autoreg-deload-banner]")?.remove();
          window.JYMLog.routineUI?.refresh?.();
        } catch (error) {
          showToast(error?.message || "디로딩을 적용하지 못했습니다.");
        }
        return;
      }
      const index = Number(btn.dataset.autoregIndex);
      const rec = latestRecommendations[index];
      if (!rec) return;
      if (action === "defer") {
        deferredAutoregIndexes.add(index);
        renderSummaryAutoregCard(latestRecommendations);
        showToast(`${rec.exerciseName} 판정을 보류했습니다.`);
        return;
      }
      if (action === "apply") {
        const routinesApi = window.JYMLog.routines;
        const matched = findExerciseForRecommendation(rec);
        if (!routinesApi?.applyActiveRoutineProgressionTransition || !matched?.exercise) {
          return showToast("대상 루틴 종목을 찾을 수 없습니다.");
        }
        btn.disabled = true;
        try {
          await routinesApi.applyActiveRoutineProgressionTransition(matched.exerciseIndex, {
            isAutoreg: true,
            autoregRule: rec.autoregRule,
            action: rec.action,
            sessionId: rec.sessionId || `autoreg-${Date.now()}`,
            routineExerciseId: rec.routineExerciseId,
            currentWeight: rec.currentWeight,
            nextWeight: rec.nextWeight,
            currentStageIndex: rec.currentStageIndex,
            nextStageIndex: rec.nextStageIndex,
            nextAutoregState: rec.nextAutoregState,
            ...(rec.setMode === "per-set" && Array.isArray(rec.nextSetPlans)
              ? { nextSetPlans: rec.nextSetPlans }
              : {})
          });
          showToast(`${rec.exerciseName} 다음 목표를 적용했습니다.`);
          window.JYMLog.routineUI?.refresh?.();
          renderSummaryAutoregCard(latestRecommendations);
        } catch (error) {
          btn.disabled = false;
          showToast(error?.message || "다음 목표를 적용하지 못했습니다.");
        }
      }
    });

    optionsToggle?.addEventListener("click", () => {
      const open = setList.classList.toggle("show-set-details");
      optionsToggle.setAttribute("aria-expanded", String(open));
      document.getElementById("setOptionsHelp").classList.toggle("hidden", !open);
    });
    setList?.addEventListener("change", handleDetailChange);

    setList?.addEventListener(
      "input",
      handleSetInput
    );

    setList?.addEventListener(
      "change",
      handleSetChange
    );

    document.getElementById("manageWorkoutRoutines")?.addEventListener("click", () => {
      closeWorkoutMore({ restoreFocus: false });
      if (!finishInProgress) navigate("routine", {force: true});
    });
    document.getElementById("resumeCurrentWorkout")?.addEventListener("click", () => {
      if (workout.state.started && !workout.state.completed) startWorkout();
    });
    let cancelTarget = null;
    const closeCancel = () => {
      cancelTarget = null;
      layerManager?.close("cancel-workout");
    };
    layerManager?.register({
      id: "cancel-workout",
      element: document.getElementById("cancelWorkoutModal"),
      showClass: "show",
      initialFocus: "#keepWorkoutBtn",
      closeOnBackdrop: true,
      onRequestClose: closeCancel
    });
    document.getElementById("keepWorkoutBtn")?.addEventListener("click", closeCancel);
    document.getElementById("cancelWorkoutBtn")?.addEventListener("click", () => {
      closeWorkoutMore({ restoreFocus: false });
      syncState();
      if (finishInProgress) return showToast("운동 기록을 저장하고 있습니다.");
      if (!state.started || state.completed) return showToast("진행 중인 운동이 없습니다.");
      const count = workout.getCompletedSetCount();
      document.getElementById("cancelWorkoutDescription").textContent =
        "‘" + state.routineName + "’에서 완료한 " + count + "세트를 포함해 이번 운동의 입력 내용이 삭제됩니다. 루틴과 이전 기록은 유지됩니다.";
      if (!layerManager?.open("cancel-workout")) return showToast("확인창을 열 수 없습니다. 앱을 다시 열어 주세요.");
      cancelTarget = {user: window.JYMLog.storage.activeUserId, start: state.startedAt, routine: state.routineId};
    });
    document.getElementById("confirmCancelWorkoutBtn")?.addEventListener("click", () => {
      const target = cancelTarget;
      if (!target || !layerManager?.isOpen("cancel-workout")) return;
      closeCancel();
      syncState();
      if (finishInProgress || !state.started || state.completed ||
          target.user !== window.JYMLog.storage.activeUserId ||
          target.start !== state.startedAt || target.routine !== state.routineId) {
        return showToast("운동 상태가 변경되어 취소하지 않았습니다.");
      }
      const preserveRoutineId =
        window.JYMLog.routines?.activeRoutine?.id ||
        exercises[0]?.routineId ||
        "main";
      workout.resetWorkout({ routineId: preserveRoutineId });
      window.JYMLog.gymEnvironment?.setWorkoutScreenActive?.(false);
      const saved = workout.saveState();
      syncState();
      renderRestTimer(0);
      setRestTimerVisible(false);
      if (elapsed) {
        elapsed.textContent = "00:00";
      }
      const reasonSelect =
        document.getElementById("workoutStopReason");
      if (reasonSelect) {
        reasonSelect.value = "";
      }
      syncFatigueButtons(3);
      if (setList) {
        setList.classList.remove("show-set-details");
      }
      optionsToggle?.setAttribute("aria-expanded", "false");
      document.getElementById("setOptionsHelp")?.classList.add("hidden");
      window.JYMLog.routineUI?.refresh();
      navigate("home", {historyMode: "replace", force: true});
      showToast(saved ? "이번 운동을 취소했습니다." : "취소 상태를 저장하지 못했습니다. 기기 저장 공간을 확인해 주세요.");
    });

    finishWorkoutBtn
      ?.addEventListener(
        "click",
        requestWorkoutFinish
      );

    confirmFinishBtn
      ?.addEventListener(
        "click",
        confirmWorkoutFinish
      );

    scoreRow?.addEventListener(
      "click",
      (event) => {
        const scoreButton =
          event.target.closest(
            ".score-btn"
          );

        if (scoreButton) {
          selectFatigueScore(
            scoreButton
          );
        }
      }
    );

    recommendationList
      ?.addEventListener(
        "click",
        (event) => {
          const applyButton =
            event.target.closest(
              "[data-apply-recommendation-index]"
            );

          if (!applyButton) {
            return;
          }

          const recommendationIndex =
            Number(
              applyButton.dataset
                .applyRecommendationIndex
            );

          if (
            !Number.isInteger(
              recommendationIndex
            ) ||
            recommendationIndex < 0
          ) {
            return;
          }

          void applyProgressionRecommendation(
            recommendationIndex
          );
        }
      );

    recommendationList
      ?.addEventListener(
        "change",
        (event) => {
          const checkbox =
            event.target.closest(
              "[data-select-recommendation-index]"
            );

          if (!checkbox) {
            return;
          }

          const recommendationIndex =
            Number(
              checkbox.dataset
                .selectRecommendationIndex
            );

          if (
            !Number.isInteger(
              recommendationIndex
            ) ||
            recommendationIndex < 0
          ) {
            return;
          }

          if (checkbox.checked) {
            selectedRecommendationIndexes.add(
              recommendationIndex
            );
          } else {
            selectedRecommendationIndexes.delete(
              recommendationIndex
            );
          }

          updateRecommendationBatchControls(
            "선택한 추천만 일괄 적용됩니다."
          );
        }
      );

    recommendationSelectAll
      ?.addEventListener(
        "change",
        () => {
          const readyIndexes =
            getReadyRecommendationIndexes();

          selectedRecommendationIndexes =
            recommendationSelectAll.checked
              ? new Set(readyIndexes)
              : new Set();

          updateRecommendationBatchControls(
            recommendationSelectAll.checked
              ? "적용 가능한 증량 추천을 모두 선택했습니다."
              : "일괄 적용 선택을 모두 해제했습니다."
          );
        }
      );

    applySelectedRecommendationsBtn
      ?.addEventListener(
        "click",
        () => {
          void applySelectedProgressionRecommendations();
        }
      );

    sub15Btn?.addEventListener(
      "click",
      () => {
        if (typeof workout.adjustRestTime === "function") {
          workout.adjustRestTime(-15, renderRestTimer, handleRestTimerFinish);
        }
      }
    );

    add15Btn?.addEventListener(
      "click",
      () => {
        if (typeof workout.adjustRestTime === "function") {
          const remaining = workout.adjustRestTime(15, renderRestTimer, handleRestTimerFinish);
          if (remaining <= 0) {
            setRestTimerVisible(false);
          }
        } else {
          const remaining = workout.addRestTime(15, renderRestTimer);
          if (remaining <= 0) {
            setRestTimerVisible(false);
          }
        }
      }
    );

    add30Btn?.addEventListener(
      "click",
      () => {
        const remaining =
          workout.addRestTime(
            30,
            renderRestTimer
          );

        if (remaining <= 0) {
          setRestTimerVisible(
            false
          );
        }
      }
    );

    stopTimerBtn?.addEventListener(
      "click",
      () => {
        workout.stopRestTimer();

        renderRestTimer(0);

        setRestTimerVisible(
          false
        );
      }
    );

    retrySaveSessionBtn?.addEventListener(
      "click",
      () => {
        void handleRetryPendingSessions();
      }
    );

    retryRoutineUpdateBtn?.addEventListener(
      "click",
      () => {
        void handleRetryRoutineUpdate();
      }
    );

    dismissRoutineUpdateBtn?.addEventListener(
      "click",
      () => {
        pendingRoutineUpdatePayload = null;
        updatePendingRoutineUpdateBanner();
      }
    );

    document
      .querySelectorAll('input[name="routineApplyPolicy"]')
      .forEach((radio) => {
        radio.addEventListener("change", renderRoutineUpdatePreview);
      });

    function getEquipmentLabel(id) {
      const catalog = window.JYMLog.exerciseCatalog;
      const found = catalog?.equipmentOptions?.find((item) => item.id === id);
      return found?.label || id || "기타";
    }

    function populatePickerEquipmentSelects() {
      const catalog = window.JYMLog.exerciseCatalog;
      const equipmentList = catalog?.equipmentOptions || [
        { id: "barbell", label: "바벨" },
        { id: "dumbbell", label: "덤벨" },
        { id: "cable", label: "케이블" },
        { id: "machine", label: "머신" },
        { id: "bodyweight", label: "맨몸" },
        { id: "other", label: "기타" }
      ];

      if (sessionPickerEquipmentFilter && sessionPickerEquipmentFilter.options.length === 0) {
        sessionPickerEquipmentFilter.innerHTML = [
          `<option value="all">전체 장비</option>`,
          ...equipmentList.map(
            (eq) => `<option value="${escapeRecommendationHtml(eq.id)}">${escapeRecommendationHtml(eq.label)}</option>`
          )
        ].join("");
      }

      if (sessionPickerEquipmentSelect && sessionPickerEquipmentSelect.options.length === 0) {
        sessionPickerEquipmentSelect.innerHTML = equipmentList
          .map(
            (eq) => `<option value="${escapeRecommendationHtml(eq.id)}">${escapeRecommendationHtml(eq.label)}</option>`
          )
          .join("");
      }
    }

    function renderSessionPlanList() {
      if (!sessionPlanList) {
        return;
      }
      workout.ensureSessionPlan?.();
      const entries = workout.getSessionEntries?.() || [];
      const activeId = workout.state.activeEntryId;

      sessionPlanList.innerHTML = entries
        .map((entry, idx) => {
          const ex = entry.exercise || {};
          const doneCount = (entry.sets || []).filter((s) => Boolean(s?.done)).length;
          const badges = [];
          if (entry.origin === "replaced") {
            badges.push(`<span class="session-badge is-replaced">대체</span>`);
          } else if (entry.origin === "added") {
            badges.push(`<span class="session-badge is-added">추가</span>`);
          }
          if (entry.status === "skipped") {
            badges.push(`<span class="session-badge is-skipped">건너뜀</span>`);
          } else if (entry.status === "partial-replaced") {
            badges.push(`<span class="session-badge is-replaced">부분 교체(보존)</span>`);
          }
          if (entry.entryId === activeId && entry.status !== "skipped") {
            badges.push(`<span class="session-badge">현재</span>`);
          }

          const isPartial = entry.status === "partial-replaced";
          const isSkipped = entry.status === "skipped";
          const isAdded = entry.origin === "added";

          return `
            <div class="session-plan-item ${entry.entryId === activeId ? "is-active" : ""} ${isSkipped ? "is-skipped" : ""}" data-entry-id="${escapeRecommendationHtml(entry.entryId)}" data-reorder-key="${escapeRecommendationHtml(entry.entryId)}">
              <div class="session-plan-item-head">
                <div class="session-plan-item-lead">
                  <button type="button" class="reorder-drag-handle session-plan-drag-handle" data-reorder-handle="true" tabindex="-1" aria-label="${escapeRecommendationHtml(ex.name || "운동")} 순서 드래그 이동" title="끌어서 순서 변경"><span aria-hidden="true">⋮⋮</span></button>
                  <div class="session-plan-item-copy">
                    <p class="session-plan-item-title">${escapeRecommendationHtml(ex.name || "운동")}</p>
                    <p class="session-plan-item-meta">${escapeRecommendationHtml(getEquipmentLabel(ex.equipment))} · ${ex.weight ?? 0}kg · ${doneCount}/${(entry.sets || []).length}세트</p>
                  </div>
                </div>
                <div class="session-plan-badges">${badges.join("")}</div>
              </div>
              <div class="session-plan-actions">
                <button type="button" class="ghost-btn" data-plan-action="up" data-entry-id="${escapeRecommendationHtml(entry.entryId)}" ${idx === 0 ? "disabled" : ""} aria-label="위로 이동">▲</button>
                <button type="button" class="ghost-btn" data-plan-action="down" data-entry-id="${escapeRecommendationHtml(entry.entryId)}" ${idx === entries.length - 1 ? "disabled" : ""} aria-label="아래로 이동">▼</button>
                ${!isSkipped ? `<button type="button" class="secondary-btn" data-plan-action="focus" data-entry-id="${escapeRecommendationHtml(entry.entryId)}">이동</button>` : ""}
                ${!isPartial ? `<button type="button" class="secondary-btn" data-plan-action="replace" data-entry-id="${escapeRecommendationHtml(entry.entryId)}">교체</button>` : ""}
                ${!isPartial ? `<button type="button" class="ghost-btn" data-plan-action="skip" data-entry-id="${escapeRecommendationHtml(entry.entryId)}">${isSkipped ? "복원" : "건너뛰기"}</button>` : ""}
                ${isAdded ? `<button type="button" class="ghost-btn routine-delete-btn" data-plan-action="remove" data-entry-id="${escapeRecommendationHtml(entry.entryId)}">삭제</button>` : ""}
              </div>
            </div>`;
        })
        .join("");
    }

    function openSessionPlanModal() {
      syncState();
      if (!state.started || state.completed) {
        return showToast("진행 중인 운동이 없습니다.");
      }
      workout.ensureSessionPlan?.();
      renderSessionPlanList();
      layerManager?.open("session-plan");
    }

    async function lookupExerciseEquipmentDefaults({ templateId, name, equipment }) {
      const normalizedTargetName = normalizeExerciseName(name);
      const targetEquip = String(equipment || "other");
      const matchesTarget = (ex) => {
        if (!ex) return false;
        const equip = String(ex.equipment || "other");
        if (equip !== targetEquip) return false;
        if (templateId && ex.templateId && String(ex.templateId) === String(templateId)) {
          return true;
        }
        return normalizeExerciseName(ex.name) === normalizedTargetName;
      };

      // 1) 사용자의 다른 루틴에서 동일 종목+장비 증량 설정 탐색
      let routineMatch = null;
      const allRoutines = window.JYMLog.routines?.routines || [];
      for (const r of allRoutines) {
        const hit = (r.exercises || []).find(matchesTarget);
        if (hit) {
          routineMatch = hit;
          break;
        }
      }

      // 2) 최근 완료 세션에서 동일 종목+장비 수행 기록 탐색
      let sessionMatch = null;
      try {
        const recent = await window.JYMLog.history?.loadRecentWorkoutSessions?.(30);
        if (Array.isArray(recent)) {
          for (const s of recent) {
            const hit = (s.exercises || []).find(
              (ex) =>
                ex.status !== "skipped" &&
                matchesTarget(ex) &&
                Array.isArray(ex.sets) &&
                ex.sets.some((st) => st.done)
            );
            if (hit) {
              sessionMatch = hit;
              break;
            }
          }
        }
      } catch {
        // 오프라인/미연결 환경에서는 루틴 정보만 사용
      }

      if (!routineMatch && !sessionMatch) {
        return { found: false };
      }

      const doneSets = sessionMatch
        ? sessionMatch.sets.filter((st) => st.done)
        : [];
      const lastWeight =
        doneSets.length > 0
          ? Number(doneSets[0].weight) || 0
          : Number(routineMatch?.weight) || 0;
      const lastRepsText =
        doneSets.length > 0
          ? `${lastWeight}kg · ${doneSets.map((st) => st.reps).join(" / ")}`
          : (routineMatch?.previous || `${lastWeight}kg`);

      return {
        found: true,
        weight: lastWeight,
        sets: Number(routineMatch?.sets ?? (doneSets.length || 3)) || 3,
        min: Number(routineMatch?.min ?? sessionMatch?.target?.minReps ?? 8) || 8,
        max: Number(routineMatch?.max ?? sessionMatch?.target?.maxReps ?? 12) || 12,
        rest: Number(routineMatch?.rest ?? 90) || 90,
        increment: Number(routineMatch?.increment ?? sessionMatch?.progressionSnapshot?.increment ?? 2.5) || 2.5,
        incrementKind: routineMatch?.incrementKind ?? sessionMatch?.progressionSnapshot?.incrementKind ?? "direct",
        availableWeights: routineMatch?.availableWeights ?? sessionMatch?.progressionSnapshot?.availableWeights ?? null,
        goal: routineMatch?.goal ?? sessionMatch?.goal ?? "unspecified",
        type: routineMatch?.type ?? sessionMatch?.type ?? "반복 범위형",
        previous: lastRepsText,
        progressionPolicy: routineMatch?.progressionPolicy ?? null,
        progressionState: routineMatch?.progressionState ?? null,
        sourceLabel: sessionMatch ? "최근 완료 기록" : "기존 루틴 설정"
      };
    }

    async function refreshPickerHistoryNotice() {
      const seq = ++pickerHistoryLookupSeq;
      if (!sessionPickerHistoryNotice) {
        return;
      }
      const name = String(sessionPickerNameInput?.value || "").trim();
      const equipment = String(sessionPickerEquipmentSelect?.value || "other");
      if (!name) {
        sessionPickerHistoryNotice.hidden = true;
        pickerResolvedDefaults = null;
        return;
      }
      sessionPickerHistoryNotice.hidden = false;
      sessionPickerHistoryNotice.classList.remove("is-warning");
      sessionPickerHistoryNotice.textContent = "선택한 장비의 이전 기록과 증량 설정을 확인하는 중...";

      const defaults = await lookupExerciseEquipmentDefaults({
        templateId: pickerSelectedTemplate?.id || "",
        name,
        equipment
      });
      if (seq !== pickerHistoryLookupSeq) {
        return;
      }

      pickerResolvedDefaults = defaults;
      if (defaults.found) {
        sessionPickerHistoryNotice.classList.remove("is-warning");
        sessionPickerHistoryNotice.textContent =
          `${defaults.sourceLabel}을 불러왔습니다: ${defaults.previous} (증량 단위 ${defaults.increment}kg)`;
        if (sessionPickerWeightInput) sessionPickerWeightInput.value = String(defaults.weight);
        if (sessionPickerSetsInput) sessionPickerSetsInput.value = String(
          pickerContext?.defaultSets ?? defaults.sets
        );
        if (sessionPickerRepsInput) sessionPickerRepsInput.value = String(defaults.min);
      } else {
        sessionPickerHistoryNotice.classList.add("is-warning");
        sessionPickerHistoryNotice.textContent =
          "이 장비의 이전 기록이 없습니다. 사용할 중량을 직접 입력해 주세요.";
        if (sessionPickerWeightInput) sessionPickerWeightInput.value = "0";
      }
    }

    function renderSessionPickerResults() {
      if (!sessionPickerResults) {
        return;
      }
      const catalog = window.JYMLog.exerciseCatalog;
      const query = String(sessionPickerSearchInput?.value || "").trim();
      const eqFilter = String(sessionPickerEquipmentFilter?.value || "all");
      const items = catalog?.searchTemplates
        ? catalog.searchTemplates({
            query,
            equipment: eqFilter === "all" ? "" : eqFilter,
            limit: 20
          })
        : [];

      if (items.length === 0) {
        sessionPickerResults.innerHTML =
          `<p style="font-size:12px;color:var(--muted);margin:4px 0">검색 결과가 없습니다. 아래 입력창에서 직접 입력할 수 있습니다.</p>`;
        return;
      }

      sessionPickerResults.innerHTML = items
        .map(
          (item) => `
            <button type="button" class="session-picker-result-btn ${pickerSelectedTemplate?.id === item.id ? "is-selected" : ""}" data-picker-template-id="${escapeRecommendationHtml(item.id)}">
              <span>${escapeRecommendationHtml(item.name)}</span>
              <small style="color:var(--muted)">${escapeRecommendationHtml(getEquipmentLabel(item.equipment))}</small>
            </button>`
        )
        .join("");
    }

    function openSessionExercisePicker(context) {
      populatePickerEquipmentSelects();
      pickerContext = context;
      pickerSelectedTemplate = null;
      pickerResolvedDefaults = null;
      if (sessionExercisePickerTitle) {
        sessionExercisePickerTitle.textContent =
          context.mode === "replace" ? "종목 교체" : "오늘 운동 추가";
      }
      if (sessionPickerSearchInput) sessionPickerSearchInput.value = "";
      if (sessionPickerEquipmentFilter) sessionPickerEquipmentFilter.value = "all";
      if (sessionPickerNameInput) sessionPickerNameInput.value = "";
      if (sessionPickerEquipmentSelect) {
        sessionPickerEquipmentSelect.value =
          context.mode === "replace" ? "dumbbell" : "barbell";
      }
      if (sessionPickerWeightInput) sessionPickerWeightInput.value = "0";
      if (sessionPickerSetsInput) {
        sessionPickerSetsInput.value = String(context.defaultSets ?? 3);
      }
      if (sessionPickerRepsInput) sessionPickerRepsInput.value = "10";
      if (sessionPickerHistoryNotice) {
        sessionPickerHistoryNotice.hidden = true;
      }
      renderSessionPickerResults();
      if (layerManager?.isOpen("session-plan")) {
        layerManager.close("session-plan", { restoreFocus: false });
      }
      layerManager?.open("session-exercise-picker");
    }

    function returnToSessionPlanModal() {
      layerManager?.close("session-exercise-picker", { restoreFocus: false });
      renderSessionPlanList();
      layerManager?.open("session-plan");
    }

    layerManager?.register({
      id: "session-plan",
      element: sessionPlanModal,
      showClass: "show",
      initialFocus: "#closeSessionPlanBtn",
      closeOnBackdrop: true,
      onRequestClose: () => layerManager?.close("session-plan")
    });

    layerManager?.register({
      id: "session-exercise-picker",
      element: sessionExercisePickerModal,
      showClass: "show",
      initialFocus: "#sessionPickerSearchInput",
      closeOnBackdrop: true,
      onRequestClose: returnToSessionPlanModal
    });

    openSessionPlanBtn?.addEventListener("click", () => {
      closeWorkoutMore({ restoreFocus: false });
      openSessionPlanModal();
    });
    openSessionPlanFromEmptyBtn?.addEventListener("click", openSessionPlanModal);
    document.getElementById("closeSessionPlanBtn")?.addEventListener("click", () => {
      layerManager?.close("session-plan");
    });
    document.getElementById("addSessionExerciseBtn")?.addEventListener("click", () => {
      openSessionExercisePicker({ mode: "add", entryId: null, defaultSets: 3 });
    });
    document.getElementById("cancelSessionPickerBtn")?.addEventListener("click", returnToSessionPlanModal);

    sessionPlanList?.addEventListener("click", async (event) => {
      const btn = event.target.closest("[data-plan-action]");
      if (!btn) return;
      const action = btn.dataset.planAction;
      const entryId = btn.dataset.entryId;
      if (!entryId) return;

      try {
        if (action === "up") {
          const motion = window.JYMLog.reorderMotion;
          const flipSnapshot = motion?.capture(sessionPlanList, {
            itemSelector: ".session-plan-item",
            getKey: (el) => el.dataset.entryId
          });
          workout.moveSessionEntry(entryId, -1);
          renderSessionPlanList();
          if (flipSnapshot) {
            motion?.playFlip(sessionPlanList, flipSnapshot, {
              itemSelector: ".session-plan-item",
              getKey: (el) => el.dataset.entryId,
              movedKey: entryId
            });
          }
          renderWorkout();
        } else if (action === "down") {
          const motion = window.JYMLog.reorderMotion;
          const flipSnapshot = motion?.capture(sessionPlanList, {
            itemSelector: ".session-plan-item",
            getKey: (el) => el.dataset.entryId
          });
          workout.moveSessionEntry(entryId, 1);
          renderSessionPlanList();
          if (flipSnapshot) {
            motion?.playFlip(sessionPlanList, flipSnapshot, {
              itemSelector: ".session-plan-item",
              getKey: (el) => el.dataset.entryId,
              movedKey: entryId
            });
          }
          renderWorkout();
        } else if (action === "focus") {
          workout.setActiveEntryById(entryId);
          layerManager?.close("session-plan");
          renderWorkout();
        } else if (action === "skip") {
          let result = workout.toggleSkipSessionEntry(entryId);
          if (result.needsConfirm) {
            if (!(await window.JYMLog.dialog.confirm({
              title: "종목 건너뛰기",
              description: `완료한 ${result.completedCount}세트가 있습니다. 이 종목을 건너뛸까요?\n완료 세트는 집계에서 제외됩니다.`,
              confirmLabel: "건너뛰기",
              tone: "danger"
            }))) {
              return;
            }
            result = workout.toggleSkipSessionEntry(entryId, { force: true });
          }
          renderSessionPlanList();
          renderWorkout();
          showToast(result.status === "skipped" ? "종목을 건너뛰었습니다." : "종목을 복원했습니다.");
        } else if (action === "remove") {
          let result = workout.removeSessionEntry(entryId);
          if (result.needsConfirm) {
            if (!(await window.JYMLog.dialog.confirm({
              title: "추가 종목 삭제",
              description: `완료한 ${result.completedCount}세트가 있는 추가 종목을 삭제할까요?`,
              confirmLabel: "삭제",
              tone: "danger"
            }))) {
              return;
            }
            result = workout.removeSessionEntry(entryId, { force: true });
          }
          renderSessionPlanList();
          renderWorkout();
          showToast("추가한 운동을 삭제했습니다.");
        } else if (action === "replace") {
          const entry = (workout.getSessionEntries?.() || []).find((item) => item.entryId === entryId);
          const doneCount = (entry?.sets || []).filter((s) => Boolean(s?.done)).length;
          const remainingSets = Math.max(
            1,
            Number(entry?.plannedTotalSets || entry?.exercise?.sets || 3) - doneCount
          );
          openSessionExercisePicker({
            mode: "replace",
            entryId,
            defaultSets: remainingSets
          });
        }
      } catch (error) {
        showToast(error?.message || "구성 변경 중 오류가 발생했습니다.");
      }
    });

    sessionPickerSearchInput?.addEventListener("input", renderSessionPickerResults);
    sessionPickerEquipmentFilter?.addEventListener("change", renderSessionPickerResults);
    sessionPickerResults?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-picker-template-id]");
      if (!btn) return;
      const templateId = btn.dataset.pickerTemplateId;
      const template = window.JYMLog.exerciseCatalog?.getTemplateById?.(templateId);
      if (!template) return;
      pickerSelectedTemplate = template;
      if (sessionPickerNameInput) sessionPickerNameInput.value = template.name;
      if (sessionPickerEquipmentSelect) sessionPickerEquipmentSelect.value = template.equipment || "other";
      renderSessionPickerResults();
      void refreshPickerHistoryNotice();
    });
    sessionPickerEquipmentSelect?.addEventListener("change", () => {
      void refreshPickerHistoryNotice();
    });
    sessionPickerNameInput?.addEventListener("change", () => {
      if (pickerSelectedTemplate && pickerSelectedTemplate.name !== sessionPickerNameInput.value.trim()) {
        pickerSelectedTemplate = null;
      }
      void refreshPickerHistoryNotice();
    });

    document.getElementById("confirmSessionPickerBtn")?.addEventListener("click", () => {
      const name = String(sessionPickerNameInput?.value || "").trim();
      if (name.length < 2) {
        return showToast("운동 이름을 2자 이상 입력해 주세요.");
      }
      const weight = Number(sessionPickerWeightInput?.value);
      const sets = Number(sessionPickerSetsInput?.value);
      const reps = Number(sessionPickerRepsInput?.value);
      if (!Number.isFinite(weight) || weight < 0 || weight > 1000) {
        return showToast("중량은 0~1000kg 사이로 입력해 주세요.");
      }
      if (!Number.isInteger(sets) || sets < 1 || sets > 20) {
        return showToast("세트 수는 1~20 사이의 정수로 입력해 주세요.");
      }
      if (!Number.isInteger(reps) || reps < 1 || reps > 100) {
        return showToast("반복 수는 1~100 사이의 정수로 입력해 주세요.");
      }

      const equipment = String(sessionPickerEquipmentSelect?.value || "other");
      const defaults = pickerResolvedDefaults?.found ? pickerResolvedDefaults : null;
      const idBase = pickerSelectedTemplate?.id || `custom-${Date.now()}`;
      const nextExercise = {
        id: idBase,
        templateId: pickerSelectedTemplate?.id || "",
        equipment,
        primaryBodyPart: pickerSelectedTemplate?.primaryBodyPart || "other",
        source: pickerSelectedTemplate ? "builtin" : "custom",
        name,
        icon: name.charAt(0),
        type: defaults?.type || "반복 범위형",
        weight,
        sets,
        min: reps,
        max: defaults?.max ? Math.max(reps, defaults.max) : reps,
        rest: defaults?.rest ?? 90,
        increment: defaults?.increment ?? (equipment === "dumbbell" ? 2 : 2.5),
        incrementKind: defaults?.incrementKind ?? (equipment === "dumbbell" ? "dumbbell" : "direct"),
        availableWeights: defaults?.availableWeights ?? null,
        goal: defaults?.goal ?? "unspecified",
        previous: defaults?.previous || "이전 기록 없음",
        ...(defaults?.progressionPolicy ? { progressionPolicy: defaults.progressionPolicy } : {}),
        ...(defaults?.progressionState ? { progressionState: defaults.progressionState } : {})
      };

      try {
        if (pickerContext?.mode === "replace" && pickerContext.entryId) {
          const result = workout.replaceSessionEntry(pickerContext.entryId, nextExercise);
          showToast(
            result.mode === "partial-replaced"
              ? "완료 세트를 보존하고 남은 세트를 대체 종목으로 추가했습니다."
              : "오늘 종목을 교체했습니다."
          );
        } else {
          workout.addSessionEntry(nextExercise, {
            insertAfterEntryId: workout.state.activeEntryId
          });
          showToast("오늘 운동에 새 종목을 추가했습니다.");
        }
        returnToSessionPlanModal();
        renderWorkout();
      } catch (error) {
        showToast(error?.message || "종목 변경에 실패했습니다.");
      }
    });

    summaryPrList?.addEventListener("click", (event) => {
      const btn = event.target.closest?.("[data-summary-trend-exercise]");
      if (!btn || !summaryPrList.contains(btn)) {
        return;
      }
      openSummaryExerciseAnalysis(btn.dataset.summaryTrendExercise);
    });

    summaryViewAnalysisBtn?.addEventListener("click", () => {
      openSummaryExerciseAnalysis(summaryViewAnalysisBtn.dataset.trendExercise);
    });

    window.addEventListener(
      "jym-log:workout-session-saved",
      () => {
        updatePendingSessionBanner();
      }
    );

    window.addEventListener(
      "jym-log:workout-session-save-failed",
      () => {
        updatePendingSessionBanner();
      }
    );

    window.addEventListener(
      "jym-log:user-signed-out",
      () => {
        resetSummaryPersonalRecords();
        pendingRoutineUpdatePayload = null;
        pendingSetDeleteTarget = null;
        updatePendingRoutineUpdateBanner();
        if (pendingSessionBanner) {
          pendingSessionBanner.hidden = true;
        }
        setRestTimerVisible(false);
        layerManager?.closeTop?.("sign-out");
      }
    );

    window.addEventListener(
      "online",
      () => {
        if (
          pendingRoutineUpdatePayload &&
          !String(pendingRoutineUpdatePayload.message || "").includes("다른 기기에서 원본 루틴이 변경")
        ) {
          void handleRetryRoutineUpdate();
        }
      }
    );

    // v0.5.3: 공용 플로팅 드래그 앤 드롭 + FLIP 연동 (#setList, #sessionPlanList)
    const DRAG_INTERACTIVE_SELECTOR =
      "input, select, button, label, .numeric-scrubber, .set-done-btn, [data-set-action], [data-detail]";

    if (setList) {
      window.JYMLog.reorderMotion?.attachDrag(setList, {
        itemSelector: '.set-row-wrap[data-set-editable="true"]',
        handleSelector: ".set-drag-handle",
        getKey: (el) => el.dataset.setId,
        longPressMs: 350,
        ignoreSelector: DRAG_INTERACTIVE_SELECTOR,
        onCommit: ({ toIndex, key, dropRect }) => {
          const entry = workout.getActiveEntry?.();
          if (!entry || entry.status !== "active") {
            return;
          }
          const motion = window.JYMLog.reorderMotion;
          const flipSnapshot = motion?.capture(setList, {
            itemSelector: ".set-row-wrap",
            getKey: (el) => el.dataset.setId
          });
          const overrideRects = dropRect && key ? new Map([[String(key), dropRect]]) : null;
          try {
            if (workout.reorderSessionSet?.(entry.entryId, key, toIndex)) {
              renderWorkout();
              if (flipSnapshot) {
                motion?.playFlip(setList, flipSnapshot, {
                  itemSelector: ".set-row-wrap",
                  getKey: (el) => el.dataset.setId,
                  movedKey: key,
                  overrideRects
                });
              }
            }
          } catch (error) {
            showToast(error?.message || "세트 순서 변경에 실패했습니다.");
          }
        }
      });
    }

    if (sessionPlanList) {
      window.JYMLog.reorderMotion?.attachDrag(sessionPlanList, {
        itemSelector: ".session-plan-item",
        handleSelector: ".session-plan-drag-handle",
        getKey: (el) => el.dataset.entryId,
        scrollContainer: () => sessionPlanList.closest(".navigation-sheet"),
        onCommit: ({ toIndex, key, dropRect }) => {
          const motion = window.JYMLog.reorderMotion;
          const flipSnapshot = motion?.capture(sessionPlanList, {
            itemSelector: ".session-plan-item",
            getKey: (el) => el.dataset.entryId
          });
          const overrideRects = dropRect && key ? new Map([[String(key), dropRect]]) : null;
          try {
            if (workout.reorderSessionEntry?.(key, toIndex)) {
              renderSessionPlanList();
              if (flipSnapshot) {
                motion?.playFlip(sessionPlanList, flipSnapshot, {
                  itemSelector: ".session-plan-item",
                  getKey: (el) => el.dataset.entryId,
                  movedKey: key,
                  overrideRects
                });
              }
              renderWorkout();
            }
          } catch (error) {
            showToast(error?.message || "종목 순서 변경에 실패했습니다.");
          }
        }
      });
    }

    const resumeActiveTimersOnForeground = () => {
      syncState();
      if (state.started && !state.completed) {
        startElapsed();
        restoreRestTimer();
      }
    };

    window.addEventListener(
      "pagehide",
      flushFocusedSetInput
    );

    window.addEventListener(
      "pageshow",
      resumeActiveTimersOnForeground
    );

    window.addEventListener(
      "focus",
      resumeActiveTimersOnForeground
    );

    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) {
          flushFocusedSetInput();
          return;
        }
        resumeActiveTimersOnForeground();
      }
    );

    scoreRow
      ?.querySelectorAll(
        ".score-btn"
      )
      .forEach(
        (button) => {
          button.setAttribute(
            "type",
            "button"
          );

          button.setAttribute(
            "aria-pressed",
            String(
              button.classList.contains(
                "selected"
              )
            )
          );
        }
      );

    syncState();

    if (
      state.started &&
      !state.completed
    ) {
      renderWorkout();
      startElapsed();
      restoreRestTimer();
    } else {
      setRestTimerVisible(
        false
      );
    }

    if (state.completed) {
      renderSummary();
    }
  }

  window.JYMLog.workoutUI =
    Object.freeze({
      initialize,
      handleUserStateReady,
      refreshAfterSync,
      renderWorkout,
      renderSummary,
      requestWorkoutFinish,
      formatPreviousPerformanceComparison,
      formatSetDetailSummary: detailText
    });
})();

