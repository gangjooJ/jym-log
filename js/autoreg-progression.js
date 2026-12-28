(() => {
  window.JYMLog = window.JYMLog || {};

  const RULES = Object.freeze({
    LOGIC_STEP_DOWN: "LOGIC_STEP_DOWN",
    LOGIC_TOP_BACK: "LOGIC_TOP_BACK",
    LOGIC_OHP_STEP_DOWN: "LOGIC_OHP_STEP_DOWN",
    LOGIC_DEADLIFT_RPE: "LOGIC_DEADLIFT_RPE"
  });

  const RULE_META = Object.freeze({
    [RULES.LOGIC_STEP_DOWN]: Object.freeze({
      id: RULES.LOGIC_STEP_DOWN,
      label: "스텝다운 (4×5→4×4→3×3)",
      summary: "4×5(RPE≤8)→증량 · 2회 미달/RPE≥9 시 4×4→3×3 하향 · 3×3 한계 시 85~90% 리셋 제안"
    }),
    [RULES.LOGIC_TOP_BACK]: Object.freeze({
      id: RULES.LOGIC_TOP_BACK,
      label: "탑·백오프 독립 증량",
      summary: "탑(상한·RPE≤8.5)과 백오프(12/12·RPE 8~9) 독립 +2.5kg · 탑 하한 2회 RPE≥9 시 탑만 -10%"
    }),
    [RULES.LOGIC_OHP_STEP_DOWN]: Object.freeze({
      id: RULES.LOGIC_OHP_STEP_DOWN,
      label: "OHP 반복 누적 스텝다운",
      summary: "5/5/5/5→6/5/5/5→6/6/5/5→+2.5kg · RPE 8.5 유지 · 2회 미달/RPE≥9 시 4×4→3×3"
    }),
    [RULES.LOGIC_DEADLIFT_RPE]: Object.freeze({
      id: RULES.LOGIC_DEADLIFT_RPE,
      label: "데드리프트 RPE 차등",
      summary: "1×5: RPE≤7.5(+5kg)/8(+2.5kg)/8.5(유지)/9(2×3 제안) · 2×3 한계 시 -10% 1×5 리셋"
    })
  });

  const RULE_LIST = Object.freeze(Object.values(RULE_META));

  const STEP_DOWN_STAGES = Object.freeze([
    Object.freeze({ id: "sd-4x5", label: "4×5", setTargets: Object.freeze([5, 5, 5, 5]), maxRpe: 8 }),
    Object.freeze({ id: "sd-4x4", label: "4×4", setTargets: Object.freeze([4, 4, 4, 4]), maxRpe: 8 }),
    Object.freeze({ id: "sd-3x3", label: "3×3", setTargets: Object.freeze([3, 3, 3]), maxRpe: 8.5 })
  ]);

  const OHP_SEQUENCES = Object.freeze([
    Object.freeze([5, 5, 5, 5]),
    Object.freeze([6, 5, 5, 5]),
    Object.freeze([6, 6, 5, 5])
  ]);

  const OHP_STAGES = Object.freeze([
    Object.freeze({ id: "ohp-4x5", label: "4×5 누적", setTargets: OHP_SEQUENCES[0], maxRpe: 8 }),
    Object.freeze({ id: "ohp-4x4", label: "4×4", setTargets: Object.freeze([4, 4, 4, 4]), maxRpe: 8 }),
    Object.freeze({ id: "ohp-3x3", label: "3×3", setTargets: Object.freeze([3, 3, 3]), maxRpe: 8.5 })
  ]);

  const DEADLIFT_STAGES = Object.freeze([
    Object.freeze({ id: "dl-1x5", label: "1×5", setTargets: Object.freeze([5]), maxRpe: 8 }),
    Object.freeze({ id: "dl-2x3", label: "2×3", setTargets: Object.freeze([3, 3]), maxRpe: 8 })
  ]);

  function cloneValue(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function toFiniteNumber(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function roundWeight(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.round(Math.min(1000, Math.max(0, n)) * 100) / 100;
  }

  function formatNumber(value) {
    const n = toFiniteNumber(value, 0);
    return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
  }

  function normalizeRir(value) {
    if (value === null || value === undefined || value === "" || typeof value === "boolean") {
      return null;
    }
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0 || n > 4) {
      return null;
    }
    if (Math.round(n * 2) !== n * 2) {
      return null;
    }
    return n;
  }

  function rirToRpe(rir) {
    const normalized = normalizeRir(rir);
    if (normalized === null) return null;
    return Math.round((10 - normalized) * 10) / 10;
  }

  function rpeToRir(rpe) {
    if (rpe === null || rpe === undefined || rpe === "" || typeof rpe === "boolean") {
      return null;
    }
    const n = Number(rpe);
    if (!Number.isFinite(n) || n < 6 || n > 10) {
      return null;
    }
    if (Math.round(n * 2) !== n * 2) {
      return null;
    }
    return Math.round((10 - n) * 10) / 10;
  }

  function normalizeAutoregRule(value) {
    const key = String(value || "").trim();
    return Object.hasOwn(RULES, key) ? key : null;
  }

  function snapWeight(rawWeight, exercise = {}) {
    const policy = window.JYMLog.progressionPolicy;
    if (policy?.snapWeightToEquipment) {
      return policy.snapWeightToEquipment(rawWeight, exercise);
    }
    const rawStep = Number(exercise?.increment);
    const step = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : 2.5;
    return roundWeight(Math.round(Math.max(0, toFiniteNumber(rawWeight, 0)) / step) * step);
  }

  function getStepValue(exercise = {}) {
    const rawStep = Number(exercise?.increment);
    return Number.isFinite(rawStep) && rawStep > 0 ? rawStep : 2.5;
  }

  function getSetRpe(set) {
    if (!set || typeof set !== "object") return null;
    if (set.rir !== null && set.rir !== undefined && set.rir !== "") {
      const rpe = rirToRpe(set.rir);
      if (rpe !== null) return rpe;
    }
    if (set.rpe !== null && set.rpe !== undefined && set.rpe !== "") {
      const n = Number(set.rpe);
      if (Number.isFinite(n) && n >= 6 && n <= 10 && Math.round(n * 2) === n * 2) {
        return n;
      }
    }
    return null;
  }

  function getMaxRpe(sets) {
    const values = (Array.isArray(sets) ? sets : [])
      .map(getSetRpe)
      .filter((v) => v !== null);
    return values.length > 0 ? Math.max(...values) : null;
  }

  function formatRirAsRpeLabel(rir) {
    const n = normalizeRir(rir);
    if (n === null) return "";
    if (n >= 4) return "RIR 4+";
    const rpe = rirToRpe(n);
    return `RPE ${formatNumber(rpe)} (RIR ${formatNumber(n)})`;
  }

  function buildOptionalBackoffSet(mainWeight, exercise = {}, ratio = 0.75) {
    const safeMain = Math.max(0, toFiniteNumber(mainWeight, 0));
    const clampedRatio = Math.min(0.8, Math.max(0.7, toFiniteNumber(ratio, 0.75)));
    const targetWeight = snapWeight(safeMain * clampedRatio, exercise);
    return {
      kind: "backoff",
      targetWeight,
      weight: targetWeight,
      minReps: 8,
      maxReps: 10,
      reps: 8,
      targetRir: 2,
      progressionRole: "excluded",
      optional: true
    };
  }

  function getInitialGroupProgression(exercise = {}) {
    const plans = Array.isArray(exercise?.setPlans) ? exercise.setPlans : [];
    const topPlan = plans.find((p) => p.kind === "top");
    const backoffPlan = plans.find((p) => p.kind === "backoff");
    return {
      top: {
        targetWeight: roundWeight(topPlan?.targetWeight ?? exercise?.weight ?? 0),
        stallCount: 0
      },
      backoff: {
        targetWeight: roundWeight(backoffPlan?.targetWeight ?? exercise?.weight ?? 0),
        stallCount: 0,
        holdBackoff: false
      }
    };
  }

  function normalizeAutoregState(ruleId, rawState, exercise = {}) {
    const rule = normalizeAutoregRule(ruleId);
    if (!rule) return null;
    const src = rawState && typeof rawState === "object" ? rawState : {};
    const stallCount = Math.max(0, Math.floor(toFiniteNumber(src.stallCount, 0)));
    const highRpeStreak = Math.max(0, Math.floor(toFiniteNumber(src.highRpeStreak, 0)));
    const lastMaxRpe = src.lastMaxRpe !== null && src.lastMaxRpe !== undefined && Number.isFinite(Number(src.lastMaxRpe))
      ? Number(src.lastMaxRpe)
      : null;
    const lastRecordSignature = src.lastRecordSignature ? String(src.lastRecordSignature) : null;
    const lastEvaluatedSessionId = src.lastEvaluatedSessionId ? String(src.lastEvaluatedSessionId) : null;

    if (rule === RULES.LOGIC_STEP_DOWN) {
      const stageIndex = Math.min(2, Math.max(0, Math.floor(toFiniteNumber(src.stageIndex, 0))));
      return {
        stageIndex,
        stallCount,
        highRpeStreak,
        lastMaxRpe,
        lastRecordSignature,
        lastEvaluatedSessionId
      };
    }

    if (rule === RULES.LOGIC_OHP_STEP_DOWN) {
      const stageIndex = Math.min(2, Math.max(0, Math.floor(toFiniteNumber(src.stageIndex, 0))));
      const sequenceIndex = stageIndex === 0
        ? Math.min(OHP_SEQUENCES.length - 1, Math.max(0, Math.floor(toFiniteNumber(src.sequenceIndex, 0))))
        : 0;
      return {
        stageIndex,
        sequenceIndex,
        stallCount,
        highRpeStreak,
        lastMaxRpe,
        lastRecordSignature,
        lastEvaluatedSessionId
      };
    }

    if (rule === RULES.LOGIC_DEADLIFT_RPE) {
      const stageIndex = Math.min(1, Math.max(0, Math.floor(toFiniteNumber(src.stageIndex, 0))));
      return {
        stageIndex,
        stallCount,
        highRpeStreak,
        lastMaxRpe,
        lastRecordSignature,
        lastEvaluatedSessionId
      };
    }

    if (rule === RULES.LOGIC_TOP_BACK) {
      const defaults = getInitialGroupProgression(exercise);
      const gp = src.groupProgression && typeof src.groupProgression === "object" ? src.groupProgression : {};
      const top = gp.top && typeof gp.top === "object" ? gp.top : {};
      const backoff = gp.backoff && typeof gp.backoff === "object" ? gp.backoff : {};
      return {
        stageIndex: 0,
        stallCount,
        highRpeStreak,
        lastMaxRpe,
        lastRecordSignature,
        lastEvaluatedSessionId,
        groupProgression: {
          top: {
            targetWeight: roundWeight(top.targetWeight ?? defaults.top.targetWeight),
            stallCount: Math.max(0, Math.floor(toFiniteNumber(top.stallCount, 0)))
          },
          backoff: {
            targetWeight: roundWeight(backoff.targetWeight ?? defaults.backoff.targetWeight),
            stallCount: Math.max(0, Math.floor(toFiniteNumber(backoff.stallCount, 0))),
            holdBackoff: Boolean(backoff.holdBackoff)
          }
        }
      };
    }

    return null;
  }

  function getRuleTarget(exercise, rawState = exercise?.autoregState) {
    const rule = normalizeAutoregRule(exercise?.autoregRule);
    if (!rule) return null;
    const state = normalizeAutoregState(rule, rawState, exercise);
    const weight = roundWeight(exercise?.weight ?? 0);

    if (rule === RULES.LOGIC_STEP_DOWN) {
      const stage = STEP_DOWN_STAGES[state.stageIndex] || STEP_DOWN_STAGES[0];
      const targets = [...stage.setTargets];
      return {
        strategy: "stage",
        stageId: stage.id,
        stageLabel: stage.label,
        stageIndex: state.stageIndex,
        stageCount: STEP_DOWN_STAGES.length,
        weight,
        setCount: targets.length,
        inputSetTargets: targets,
        successSetTargets: [...targets],
        minReps: targets[0],
        maxReps: targets[0],
        targetRpe: stage.maxRpe,
        targetRir: rpeToRir(stage.maxRpe)
      };
    }

    if (rule === RULES.LOGIC_OHP_STEP_DOWN) {
      const stage = OHP_STAGES[state.stageIndex] || OHP_STAGES[0];
      const targets = state.stageIndex === 0
        ? [...(OHP_SEQUENCES[state.sequenceIndex] || OHP_SEQUENCES[0])]
        : [...stage.setTargets];
      const label = state.stageIndex === 0 ? targets.join("/") : stage.label;
      return {
        strategy: "stage",
        stageId: stage.id,
        stageLabel: label,
        stageIndex: state.stageIndex,
        sequenceIndex: state.sequenceIndex,
        stageCount: OHP_STAGES.length,
        weight,
        setCount: targets.length,
        inputSetTargets: targets,
        successSetTargets: [...targets],
        minReps: Math.min(...targets),
        maxReps: Math.max(...targets),
        targetRpe: stage.maxRpe,
        targetRir: rpeToRir(stage.maxRpe)
      };
    }

    if (rule === RULES.LOGIC_DEADLIFT_RPE) {
      const stage = DEADLIFT_STAGES[state.stageIndex] || DEADLIFT_STAGES[0];
      const targets = [...stage.setTargets];
      return {
        strategy: "stage",
        stageId: stage.id,
        stageLabel: stage.label,
        stageIndex: state.stageIndex,
        stageCount: DEADLIFT_STAGES.length,
        weight,
        setCount: targets.length,
        inputSetTargets: targets,
        successSetTargets: [...targets],
        minReps: targets[0],
        maxReps: targets[0],
        targetRpe: stage.maxRpe,
        targetRir: rpeToRir(stage.maxRpe)
      };
    }

    if (rule === RULES.LOGIC_TOP_BACK) {
      const plans = Array.isArray(exercise?.setPlans) ? exercise.setPlans : [];
      const topPlan = plans.find((p) => p.kind === "top") || plans[0];
      return {
        strategy: "rep-range",
        stageId: "top-backoff",
        stageLabel: "탑·백오프 독립",
        stageIndex: 0,
        stageCount: 1,
        weight: roundWeight(topPlan?.targetWeight ?? weight),
        setCount: plans.length || Math.max(1, Math.floor(toFiniteNumber(exercise?.sets, 4))),
        inputSetTargets: plans.map((p) => p.minReps),
        successSetTargets: plans.map((p) => p.maxReps),
        minReps: topPlan ? topPlan.minReps : Math.max(1, Math.floor(toFiniteNumber(exercise?.min, 5))),
        maxReps: topPlan ? topPlan.maxReps : Math.max(1, Math.floor(toFiniteNumber(exercise?.max, 7))),
        targetRpe: 8.5,
        targetRir: 1.5
      };
    }

    return null;
  }

  function isDeloadContext(state, currentSession, options) {
    return Boolean(
      options?.isDeload === true ||
      state?.sessionPlan?.programContext?.isDeload === true ||
      state?.programContext?.isDeload === true ||
      currentSession?.programContext?.isDeload === true ||
      state?.isDeload === true
    );
  }

  function getPerformedSets({ exercise, exerciseIndex, state, currentExerciseResult }) {
    if (Array.isArray(currentExerciseResult?.sets) && currentExerciseResult.sets.length > 0) {
      return currentExerciseResult.sets;
    }
    if (state?.sessionPlan?.entries) {
      const byId = state.sessionPlan.entries.find(
        (e) =>
          (exercise?.routineExerciseId && e?.exercise?.routineExerciseId === exercise.routineExerciseId) ||
          (exercise?.id && e?.exercise?.id === exercise.id)
      );
      if (byId && Array.isArray(byId.sets)) {
        return byId.sets;
      }
      if (state.sessionPlan.entries[exerciseIndex]?.sets) {
        return state.sessionPlan.entries[exerciseIndex].sets;
      }
    }
    const count = Math.max(1, Math.floor(toFiniteNumber(exercise?.sets, 1)));
    const fallback = [];
    for (let i = 0; i < count; i += 1) {
      const s = state?.sets?.[`${exerciseIndex}-${i}`];
      if (s) fallback.push(s);
    }
    return fallback;
  }

  function filterMainSets(sets) {
    return (Array.isArray(sets) ? sets : []).filter(
      (s) => s && s.kind !== "warmup" && s.kind !== "backoff" && s.optional !== true
    );
  }

  function buildRecordSignature(weight, sets) {
    const reps = sets.map((s) => Math.max(0, Math.floor(toFiniteNumber(s?.reps, 0))));
    return `${formatNumber(weight)}:${reps.join("/")}`;
  }

  function makeBaseResult({
    exercise,
    exerciseIndex,
    rule,
    action,
    success,
    currentWeight,
    nextWeight,
    currentTarget,
    nextTarget,
    currentState,
    nextState,
    text,
    reason,
    incrementReason = "",
    currentSessionSaved = false,
    currentSessionId = null,
    extra = {}
  }) {
    return {
      isAutoreg: true,
      autoregRule: rule,
      action,
      success: Boolean(success),
      exerciseIndex,
      exerciseId: exercise?.id || `exercise-${exerciseIndex + 1}`,
      routineExerciseId: exercise?.routineExerciseId || null,
      exerciseName: exercise?.name || "운동",
      strategy: currentTarget?.strategy || "stage",
      currentSessionSaved: Boolean(currentSessionSaved),
      sessionId: currentSessionId || null,
      successStreak: action === "increase" || action === "advance-stage" ? 1 : 0,
      requiredSuccesses: 1,
      currentWeight: roundWeight(currentWeight),
      nextWeight: roundWeight(nextWeight),
      increment: getStepValue(exercise),
      currentStageIndex: currentTarget?.stageIndex ?? 0,
      nextStageIndex: nextTarget?.stageIndex ?? currentTarget?.stageIndex ?? 0,
      currentSetTargets: [...(currentTarget?.successSetTargets || [])],
      nextSetTargets: [...(nextTarget?.successSetTargets || currentTarget?.successSetTargets || [])],
      nextProgressionState: {
        currentStageIndex: nextTarget?.stageIndex ?? 0,
        successStreak: 0,
        failureStreak: nextState?.stallCount ?? 0
      },
      currentAutoregState: cloneValue(currentState),
      nextAutoregState: cloneValue(nextState),
      text,
      reason,
      incrementReason,
      atLimit: Boolean(extra.atLimit),
      requiresConfirmation: Boolean(extra.requiresConfirmation),
      maxRpe: extra.maxRpe ?? null,
      ...extra
    };
  }

  function evaluateStepDown({ exercise, exerciseIndex, state, currentState, performedSets, currentSessionSaved, currentSessionId }) {
    const rule = RULES.LOGIC_STEP_DOWN;
    const stageIdx = currentState.stageIndex;
    const stage = STEP_DOWN_STAGES[stageIdx] || STEP_DOWN_STAGES[0];
    const currentWeight = roundWeight(exercise?.weight ?? 0);
    const step = getStepValue(exercise);
    const currentTarget = getRuleTarget(exercise, currentState);
    const mainSets = filterMainSets(performedSets);
    const neededCount = stage.setTargets.length;
    const evalSets = mainSets.slice(0, neededCount);
    const maxRpe = getMaxRpe(evalSets);
    const allDone = evalSets.length === neededCount && evalSets.every((s) => Boolean(s?.done));
    const allMetWeight = allDone && evalSets.every((s) => toFiniteNumber(s?.weight, 0) + 0.0001 >= currentWeight);
    const allMetReps = allMetWeight && evalSets.every((s, idx) => toFiniteNumber(s?.reps, 0) >= stage.setTargets[idx]);
    const recordSignature = buildRecordSignature(currentWeight, evalSets);

    // 1. 목표 달성 & RPE ≤ stage.maxRpe (또는 미입력) -> 증량
    if (allMetReps && (maxRpe === null || maxRpe <= stage.maxRpe)) {
      const nextWeight = roundWeight(currentWeight + step);
      const nextState = {
        ...currentState,
        stageIndex: stageIdx,
        stallCount: 0,
        highRpeStreak: 0,
        lastMaxRpe: maxRpe,
        lastRecordSignature: recordSignature,
        lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
      };
      return makeBaseResult({
        exercise, exerciseIndex, rule,
        action: "increase",
        success: true,
        currentWeight,
        nextWeight,
        currentTarget,
        nextTarget: getRuleTarget({ ...exercise, weight: nextWeight }, nextState),
        currentState, nextState,
        text: `${formatNumber(nextWeight)}kg · ${stage.label} (+${formatNumber(step)}kg)`,
        reason: `${stage.label} 목표를 모두 달성${maxRpe !== null ? `했고 최고 RPE ${formatNumber(maxRpe)}` : ""}입니다.`,
        incrementReason: `기준(RPE ≤ ${formatNumber(stage.maxRpe)}) 통과로 +${formatNumber(step)}kg 증량합니다.`,
        currentSessionSaved, currentSessionId,
        extra: { maxRpe }
      });
    }

    // 2. 미달 또는 과도한 RPE 판단
    const isHighRpe = maxRpe !== null && maxRpe >= 9;
    const isSustainedLimitRpe = stageIdx === 2 && maxRpe !== null && maxRpe >= 8.5;
    const isMiss = !allMetReps;
    const nextStall = isMiss ? currentState.stallCount + 1 : 0;
    const nextHighRpeStreak = isSustainedLimitRpe ? currentState.highRpeStreak + 1 : (isHighRpe ? currentState.highRpeStreak + 1 : 0);

    // Stage 3 (3×3) 한계 -> 개별 리셋 제안 (85~90% → 4×5)
    if (stageIdx === 2 && (isMiss || isHighRpe || nextHighRpeStreak >= 2 || nextStall >= 2)) {
      const resetWeight = snapWeight(currentWeight * 0.875, exercise);
      const resetRangeLow = snapWeight(currentWeight * 0.85, exercise);
      const resetRangeHigh = snapWeight(currentWeight * 0.9, exercise);
      const nextState = {
        ...currentState,
        stageIndex: 0,
        stallCount: 0,
        highRpeStreak: 0,
        lastMaxRpe: maxRpe,
        lastRecordSignature: recordSignature,
        lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
      };
      return makeBaseResult({
        exercise, exerciseIndex, rule,
        action: "reset-proposal",
        success: false,
        currentWeight,
        nextWeight: resetWeight,
        currentTarget,
        nextTarget: getRuleTarget({ ...exercise, weight: resetWeight }, nextState),
        currentState, nextState,
        text: `${formatNumber(resetWeight)}kg · 4×5 개별 리셋 제안`,
        reason: `3×3 단계에서 한계 신호(${isMiss ? "목표 미달" : `RPE ${formatNumber(maxRpe)}`})가 확인되었습니다.`,
        incrementReason: `권장 범위 ${formatNumber(resetRangeLow)}~${formatNumber(resetRangeHigh)}kg (85~90%)으로 4×5 재시작`,
        currentSessionSaved, currentSessionId,
        extra: {
          maxRpe,
          atLimit: true,
          requiresConfirmation: true,
          resetRange: { low: resetRangeLow, high: resetRangeHigh },
          optionalBackoff: buildOptionalBackoffSet(currentWeight, exercise, 0.75)
        }
      });
    }

    // 2회 연속 미달 또는 RPE ≥ 9 -> 다음 단계 하향
    if (stageIdx < 2 && (isHighRpe || nextStall >= 2)) {
      const nextStageIdx = stageIdx + 1;
      const nextStage = STEP_DOWN_STAGES[nextStageIdx];
      const nextState = {
        ...currentState,
        stageIndex: nextStageIdx,
        stallCount: 0,
        highRpeStreak: 0,
        lastMaxRpe: maxRpe,
        lastRecordSignature: recordSignature,
        lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
      };
      const optionalBackoff = nextStageIdx === 2
        ? buildOptionalBackoffSet(currentWeight, exercise, 0.75)
        : null;
      return makeBaseResult({
        exercise, exerciseIndex, rule,
        action: "step-down",
        success: false,
        currentWeight,
        nextWeight: currentWeight,
        currentTarget,
        nextTarget: getRuleTarget(exercise, nextState),
        currentState, nextState,
        text: `${formatNumber(currentWeight)}kg · ${nextStage.label} 단계 하향`,
        reason: isHighRpe
          ? `최고 RPE ${formatNumber(maxRpe)}(≥ 9)로 ${stage.label}에서 ${nextStage.label}로 하향을 제안합니다.`
          : `2회 연속 목표 미달로 ${stage.label}에서 ${nextStage.label}로 하향을 제안합니다.`,
        incrementReason: optionalBackoff
          ? `3×3 진입 시 선택 백오프 1×8~10 (${formatNumber(optionalBackoff.targetWeight)}kg, 75%) 추가 가능`
          : `중량 ${formatNumber(currentWeight)}kg을 유지하며 볼륨 단계를 조절합니다.`,
        currentSessionSaved, currentSessionId,
        extra: {
          maxRpe,
          requiresConfirmation: true,
          optionalBackoff,
          atLimit: nextStageIdx === 2
        }
      });
    }

    // 1회 미달 또는 Stage 3 첫 RPE 8.5 -> 유지
    const nextState = {
      ...currentState,
      stageIndex: stageIdx,
      stallCount: nextStall,
      highRpeStreak: nextHighRpeStreak,
      lastMaxRpe: maxRpe,
      lastRecordSignature: recordSignature,
      lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
    };
    return makeBaseResult({
      exercise, exerciseIndex, rule,
      action: "maintain",
      success: false,
      currentWeight,
      nextWeight: currentWeight,
      currentTarget,
      nextTarget: currentTarget,
      currentState, nextState,
      text: `${formatNumber(currentWeight)}kg · ${stage.label} 유지`,
      reason: isMiss
        ? `1회 미달(정체 ${nextStall}/2)로 다음 세션에서 동일 목표에 재도전합니다.`
        : `최고 RPE ${formatNumber(maxRpe)}로 동일 중량·단계를 유지합니다.`,
      incrementReason: nextStall === 1 ? "다음 세션도 미달 시 단계 하향을 제안합니다." : "안정적으로 완료 시 다음 세션 증량을 판정합니다.",
      currentSessionSaved, currentSessionId,
      extra: {
        maxRpe,
        optionalBackoff: stageIdx === 2 ? buildOptionalBackoffSet(currentWeight, exercise, 0.75) : null
      }
    });
  }

  function evaluateTopBack({ exercise, exerciseIndex, currentState, performedSets, currentSessionSaved, currentSessionId, options }) {
    const rule = RULES.LOGIC_TOP_BACK;
    const step = getStepValue(exercise);
    const plans = Array.isArray(exercise?.setPlans) ? cloneValue(exercise.setPlans) : [];
    const gp = cloneValue(currentState.groupProgression || getInitialGroupProgression(exercise));
    const holdBackoff = Boolean(options?.holdBackoff ?? gp.backoff?.holdBackoff);
    const currentTarget = getRuleTarget(exercise, currentState);

    const topPlans = plans.map((p, idx) => ({ plan: p, idx })).filter(({ plan }) => plan.kind === "top");
    const backoffPlans = plans.map((p, idx) => ({ plan: p, idx })).filter(({ plan }) => plan.kind === "backoff");

    const matchSet = (plan, idx) => {
      if (plan.planSetId) {
        const byId = performedSets.find((s) => s?.planSetId === plan.planSetId);
        if (byId) return byId;
      }
      return performedSets[idx] || null;
    };

    const topSets = topPlans.map(({ plan, idx }) => ({ plan, set: matchSet(plan, idx) }));
    const backoffSets = backoffPlans.map(({ plan, idx }) => ({ plan, set: matchSet(plan, idx) }));

    const topCurrentWeight = roundWeight(topPlans[0]?.plan?.targetWeight ?? gp.top.targetWeight ?? exercise?.weight ?? 0);
    const backoffCurrentWeight = roundWeight(backoffPlans[0]?.plan?.targetWeight ?? gp.backoff.targetWeight ?? 0);
    const topMaxRpe = getMaxRpe(topSets.map((x) => x.set));
    const backoffMaxRpe = getMaxRpe(backoffSets.map((x) => x.set));

    const topAllUpper = topSets.length > 0 && topSets.every(({ plan, set }) =>
      Boolean(set?.done) &&
      toFiniteNumber(set?.weight, 0) + 0.0001 >= toFiniteNumber(plan.targetWeight, 0) &&
      toFiniteNumber(set?.reps, 0) >= toFiniteNumber(plan.maxReps, 1)
    );
    const topAtLowerHardOrFail = topSets.length > 0 && topSets.some(({ plan, set }) => {
      if (!set || !set.done) return true;
      const reps = toFiniteNumber(set.reps, 0);
      const rpe = getSetRpe(set);
      if (reps < toFiniteNumber(plan.minReps, 1)) return true;
      if (reps <= toFiniteNumber(plan.minReps, 1) && rpe !== null && rpe >= 9) return true;
      return false;
    });

    const backoffAllUpper = backoffSets.length > 0 && backoffSets.every(({ plan, set }) =>
      Boolean(set?.done) &&
      toFiniteNumber(set?.weight, 0) + 0.0001 >= toFiniteNumber(plan.targetWeight, 0) &&
      toFiniteNumber(set?.reps, 0) >= toFiniteNumber(plan.maxReps, 1)
    );

    let topAction = "maintain";
    let topNextWeight = topCurrentWeight;
    let topNextStall = gp.top.stallCount || 0;
    let topResetProposal = false;

    if (topAllUpper && (topMaxRpe === null || topMaxRpe <= 8.5)) {
      topAction = "increase";
      topNextWeight = roundWeight(topCurrentWeight + step);
      topNextStall = 0;
    } else if (topAtLowerHardOrFail) {
      topNextStall += 1;
      if (topNextStall >= 2) {
        topAction = "reset-proposal";
        topNextWeight = snapWeight(topCurrentWeight * 0.9, exercise);
        topResetProposal = true;
        topNextStall = 0;
      }
    } else {
      topNextStall = 0;
    }

    let backoffAction = "maintain";
    let backoffNextWeight = backoffCurrentWeight;
    let backoffNextStall = gp.backoff.stallCount || 0;

    if (backoffSets.length > 0) {
      if (holdBackoff) {
        backoffAction = "hold";
      } else if (backoffAllUpper && (backoffMaxRpe === null || (backoffMaxRpe <= 9))) {
        backoffAction = "increase";
        backoffNextWeight = roundWeight(backoffCurrentWeight + step);
        backoffNextStall = 0;
      } else if (backoffSets.some(({ plan, set }) => !set?.done || toFiniteNumber(set?.reps, 0) < toFiniteNumber(plan.minReps, 1))) {
        backoffNextStall += 1;
      } else {
        backoffNextStall = 0;
      }
    }

    // 독립 그룹 반영: link: null 로 강제해 탑/백오프 서로 덮어쓰지 않음
    const nextSetPlans = plans.map((plan) => {
      if (plan.kind === "top") {
        return {
          ...plan,
          targetWeight: topNextWeight,
          progressionRole: "independent",
          link: null
        };
      }
      if (plan.kind === "backoff") {
        return {
          ...plan,
          targetWeight: backoffNextWeight,
          progressionRole: "independent",
          link: null
        };
      }
      return { ...plan, link: plan.link ? { ...plan.link } : null };
    });

    const nextState = {
      stageIndex: 0,
      stallCount: topNextStall,
      highRpeStreak: topMaxRpe !== null && topMaxRpe >= 9 ? currentState.highRpeStreak + 1 : 0,
      lastMaxRpe: topMaxRpe,
      lastRecordSignature: buildRecordSignature(topCurrentWeight, topSets.map((x) => x.set)),
      lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId,
      groupProgression: {
        top: {
          targetWeight: topNextWeight,
          stallCount: topNextStall
        },
        backoff: {
          targetWeight: backoffNextWeight,
          stallCount: backoffNextStall,
          holdBackoff
        }
      }
    };

    const topSummary = topAction === "increase"
      ? `탑 +${formatNumber(step)}kg (${formatNumber(topNextWeight)}kg)`
      : topResetProposal
        ? `탑 -10% 리셋 제안 (${formatNumber(topNextWeight)}kg)`
        : `탑 유지 (${formatNumber(topCurrentWeight)}kg)`;
    const backSummary = backoffSets.length === 0
      ? ""
      : backoffAction === "increase"
        ? `백 +${formatNumber(step)}kg (${formatNumber(backoffNextWeight)}kg)`
        : backoffAction === "hold"
          ? `백 피로 보류 (${formatNumber(backoffCurrentWeight)}kg)`
          : `백 유지 (${formatNumber(backoffCurrentWeight)}kg)`;

    let action = "maintain";
    if (topResetProposal) {
      action = "reset-proposal";
    } else if (topAction === "increase" || backoffAction === "increase") {
      action = "increase";
    }

    const reasonParts = [];
    if (topAction === "increase") {
      reasonParts.push(`탑세트 상한 달성${topMaxRpe !== null ? `(RPE ${formatNumber(topMaxRpe)})` : ""} → 탑만 +${formatNumber(step)}kg.`);
    } else if (topResetProposal) {
      reasonParts.push("탑세트 하한 2회 연속 RPE ≥ 9 또는 실패 → 탑만 -10% 개별 리셋(백오프·세트 구조 유지).");
    } else if (topAtLowerHardOrFail) {
      reasonParts.push(`탑세트 부담/미달(${topNextStall}/2)로 현재 중량 유지.`);
    } else {
      reasonParts.push("탑세트 기준 미충족으로 유지.");
    }
    if (backoffSets.length > 0) {
      if (holdBackoff) {
        reasonParts.push("백오프 피로 보류 토글 활성으로 유지.");
      } else if (backoffAction === "increase") {
        reasonParts.push(`백오프 상한 달성${backoffMaxRpe !== null ? `(RPE ${formatNumber(backoffMaxRpe)})` : ""} → 백오프만 +${formatNumber(step)}kg.`);
      } else {
        reasonParts.push("백오프 유지.");
      }
    }

    return makeBaseResult({
      exercise, exerciseIndex, rule,
      action,
      success: topAction === "increase" || backoffAction === "increase",
      currentWeight: topCurrentWeight,
      nextWeight: topNextWeight,
      currentTarget,
      nextTarget: {
        ...currentTarget,
        weight: topNextWeight
      },
      currentState, nextState,
      text: [topSummary, backSummary].filter(Boolean).join(" / "),
      reason: reasonParts.join(" "),
      incrementReason: "탑세트와 백오프는 독립적으로 증량되며 4×5 전환을 수행하지 않습니다.",
      currentSessionSaved, currentSessionId,
      extra: {
        setMode: "per-set",
        currentSetPlans: plans,
        nextSetPlans,
        groupVerdicts: {
          top: {
            action: topAction,
            currentWeight: topCurrentWeight,
            nextWeight: topNextWeight,
            maxRpe: topMaxRpe,
            stallCount: topNextStall
          },
          backoff: {
            action: backoffAction,
            currentWeight: backoffCurrentWeight,
            nextWeight: backoffNextWeight,
            maxRpe: backoffMaxRpe,
            stallCount: backoffNextStall,
            holdBackoff
          }
        },
        supportsBackoffHold: backoffSets.length > 0,
        holdBackoff,
        requiresConfirmation: topResetProposal,
        atLimit: topResetProposal,
        maxRpe: topMaxRpe
      }
    });
  }

  function evaluateOhpStepDown({ exercise, exerciseIndex, currentState, performedSets, currentSessionSaved, currentSessionId }) {
    const rule = RULES.LOGIC_OHP_STEP_DOWN;
    const stageIdx = currentState.stageIndex;
    const seqIdx = stageIdx === 0 ? currentState.sequenceIndex : 0;
    const currentWeight = roundWeight(exercise?.weight ?? 0);
    const step = getStepValue(exercise);
    const currentTarget = getRuleTarget(exercise, currentState);
    const targetReps = [...currentTarget.successSetTargets];
    const mainSets = filterMainSets(performedSets);
    const evalSets = mainSets.slice(0, targetReps.length);
    const maxRpe = getMaxRpe(evalSets);
    const allDone = evalSets.length === targetReps.length && evalSets.every((s) => Boolean(s?.done));
    const allMetWeight = allDone && evalSets.every((s) => toFiniteNumber(s?.weight, 0) + 0.0001 >= currentWeight);
    const allMetReps = allMetWeight && evalSets.every((s, idx) => toFiniteNumber(s?.reps, 0) >= targetReps[idx]);
    const recordSignature = buildRecordSignature(currentWeight, evalSets);

    // 1. 목표 달성 & RPE ≤ 8 (또는 미입력)
    if (allMetReps && (maxRpe === null || maxRpe <= 8)) {
      if (stageIdx === 0 && seqIdx < OHP_SEQUENCES.length - 1) {
        const nextSeqIdx = seqIdx + 1;
        const nextTargets = [...OHP_SEQUENCES[nextSeqIdx]];
        const nextState = {
          ...currentState,
          stageIndex: 0,
          sequenceIndex: nextSeqIdx,
          stallCount: 0,
          highRpeStreak: 0,
          lastMaxRpe: maxRpe,
          lastRecordSignature: recordSignature,
          lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
        };
        return makeBaseResult({
          exercise, exerciseIndex, rule,
          action: "advance-stage",
          success: true,
          currentWeight,
          nextWeight: currentWeight,
          currentTarget,
          nextTarget: getRuleTarget(exercise, nextState),
          currentState, nextState,
          text: `다음 목표 ${nextTargets.join("/")}`,
          reason: `${targetReps.join("/")} 목표 달성${maxRpe !== null ? `(RPE ${formatNumber(maxRpe)})` : ""} → 비대칭 반복 누적 진행.`,
          incrementReason: "6/6/5/5 달성 시 +2.5kg 증량 후 5/5/5/5로 복귀합니다.",
          currentSessionSaved, currentSessionId,
          extra: { maxRpe }
        });
      }

      // [6,6,5,5] 달성 또는 4×4 / 3×3 달성 -> +2.5kg 증량 및 5/5/5/5 복귀 (Stage 0) 또는 동단계 증량
      const nextWeight = roundWeight(currentWeight + step);
      const resetToSeq0 = stageIdx === 0;
      const nextState = {
        ...currentState,
        stageIndex: resetToSeq0 ? 0 : stageIdx,
        sequenceIndex: 0,
        stallCount: 0,
        highRpeStreak: 0,
        lastMaxRpe: maxRpe,
        lastRecordSignature: recordSignature,
        lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
      };
      const nextLabel = resetToSeq0 ? "5/5/5/5" : (OHP_STAGES[stageIdx]?.label || "4×4");
      return makeBaseResult({
        exercise, exerciseIndex, rule,
        action: "increase",
        success: true,
        currentWeight,
        nextWeight,
        currentTarget,
        nextTarget: getRuleTarget({ ...exercise, weight: nextWeight }, nextState),
        currentState, nextState,
        text: `${formatNumber(nextWeight)}kg · ${nextLabel} (+${formatNumber(step)}kg)`,
        reason: `${targetReps.join("/")} 완료${maxRpe !== null ? `(RPE ${formatNumber(maxRpe)})` : ""} → +${formatNumber(step)}kg 증량.`,
        incrementReason: resetToSeq0 ? "누적 시퀀스 완료로 5/5/5/5로 복귀합니다." : "현재 단계에서 중량을 올립니다.",
        currentSessionSaved, currentSessionId,
        extra: { maxRpe }
      });
    }

    // 2. 목표 달성 & RPE 8.5 -> 동일 중량·반복 유지
    if (allMetReps && maxRpe === 8.5) {
      const nextHighRpeStreak = stageIdx === 2 ? currentState.highRpeStreak + 1 : 0;
      if (stageIdx === 2 && nextHighRpeStreak >= 2) {
        const resetWeight = snapWeight(currentWeight * 0.875, exercise);
        const resetLow = snapWeight(currentWeight * 0.85, exercise);
        const resetHigh = snapWeight(currentWeight * 0.9, exercise);
        const nextState = {
          ...currentState,
          stageIndex: 0,
          sequenceIndex: 0,
          stallCount: 0,
          highRpeStreak: 0,
          lastMaxRpe: maxRpe,
          lastRecordSignature: recordSignature,
          lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
        };
        return makeBaseResult({
          exercise, exerciseIndex, rule,
          action: "reset-proposal",
          success: false,
          currentWeight,
          nextWeight: resetWeight,
          currentTarget,
          nextTarget: getRuleTarget({ ...exercise, weight: resetWeight }, nextState),
          currentState, nextState,
          text: `${formatNumber(resetWeight)}kg · 4×5 개별 리셋 제안`,
          reason: "3×3 단계에서 RPE 8.5 이상이 지속되어 개별 리셋을 제안합니다.",
          incrementReason: `권장 범위 ${formatNumber(resetLow)}~${formatNumber(resetHigh)}kg (85~90%)으로 4×5 재시작`,
          currentSessionSaved, currentSessionId,
          extra: {
            maxRpe,
            atLimit: true,
            requiresConfirmation: true,
            resetRange: { low: resetLow, high: resetHigh },
            optionalBackoff: buildOptionalBackoffSet(currentWeight, exercise, 0.75)
          }
        });
      }
      const nextState = {
        ...currentState,
        stageIndex: stageIdx,
        sequenceIndex: seqIdx,
        stallCount: 0,
        highRpeStreak: nextHighRpeStreak,
        lastMaxRpe: maxRpe,
        lastRecordSignature: recordSignature,
        lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
      };
      return makeBaseResult({
        exercise, exerciseIndex, rule,
        action: "maintain",
        success: true,
        currentWeight,
        nextWeight: currentWeight,
        currentTarget,
        nextTarget: currentTarget,
        currentState, nextState,
        text: `${formatNumber(currentWeight)}kg · ${targetReps.join("/")} 유지 (RPE 8.5)`,
        reason: "목표 반복은 달성했으나 RPE 8.5로 동일 중량·반복 유지를 권장합니다.",
        incrementReason: "RPE ≤ 8로 내려오면 다음 시퀀스 또는 증량으로 진행합니다.",
        currentSessionSaved, currentSessionId,
        extra: { maxRpe }
      });
    }

    // 3. 직전 세션과 동일 기록이지만 RPE 감소 -> 적응 중 판정으로 유지
    if (
      currentState.lastRecordSignature &&
      currentState.lastRecordSignature === recordSignature &&
      currentState.lastMaxRpe !== null &&
      maxRpe !== null &&
      maxRpe < currentState.lastMaxRpe
    ) {
      const nextState = {
        ...currentState,
        stageIndex: stageIdx,
        sequenceIndex: seqIdx,
        stallCount: 0,
        highRpeStreak: 0,
        lastMaxRpe: maxRpe,
        lastRecordSignature: recordSignature,
        lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
      };
      return makeBaseResult({
        exercise, exerciseIndex, rule,
        action: "maintain",
        success: false,
        currentWeight,
        nextWeight: currentWeight,
        currentTarget,
        nextTarget: currentTarget,
        currentState, nextState,
        text: `${formatNumber(currentWeight)}kg · ${targetReps.join("/")} 적응 중 유지`,
        reason: `직전과 동일한 기록이지만 RPE가 ${formatNumber(currentState.lastMaxRpe)} → ${formatNumber(maxRpe)}로 감소했습니다.`,
        incrementReason: "적응 중으로 판정하여 단계 하향 없이 현재 목표를 유지합니다.",
        currentSessionSaved, currentSessionId,
        extra: { maxRpe, adapting: true }
      });
    }

    // 4. 미달 또는 RPE ≥ 9
    const isHighRpe = maxRpe !== null && maxRpe >= 9;
    const isMiss = !allMetReps;
    const nextStall = isMiss ? currentState.stallCount + 1 : 0;

    if (stageIdx === 2 && (isHighRpe || nextStall >= 2 || isMiss)) {
      const resetWeight = snapWeight(currentWeight * 0.875, exercise);
      const resetLow = snapWeight(currentWeight * 0.85, exercise);
      const resetHigh = snapWeight(currentWeight * 0.9, exercise);
      const nextState = {
        ...currentState,
        stageIndex: 0,
        sequenceIndex: 0,
        stallCount: 0,
        highRpeStreak: 0,
        lastMaxRpe: maxRpe,
        lastRecordSignature: recordSignature,
        lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
      };
      return makeBaseResult({
        exercise, exerciseIndex, rule,
        action: "reset-proposal",
        success: false,
        currentWeight,
        nextWeight: resetWeight,
        currentTarget,
        nextTarget: getRuleTarget({ ...exercise, weight: resetWeight }, nextState),
        currentState, nextState,
        text: `${formatNumber(resetWeight)}kg · 4×5 개별 리셋 제안`,
        reason: `3×3 단계에서 한계 신호(${isMiss ? "목표 미달" : `RPE ${formatNumber(maxRpe)}`})가 확인되었습니다.`,
        incrementReason: `권장 범위 ${formatNumber(resetLow)}~${formatNumber(resetHigh)}kg (85~90%)으로 4×5 재시작`,
        currentSessionSaved, currentSessionId,
        extra: {
          maxRpe,
          atLimit: true,
          requiresConfirmation: true,
          resetRange: { low: resetLow, high: resetHigh },
          optionalBackoff: buildOptionalBackoffSet(currentWeight, exercise, 0.75)
        }
      });
    }

    if (stageIdx < 2 && (isHighRpe || nextStall >= 2)) {
      const nextStageIdx = stageIdx + 1;
      const nextStage = OHP_STAGES[nextStageIdx];
      const nextState = {
        ...currentState,
        stageIndex: nextStageIdx,
        sequenceIndex: 0,
        stallCount: 0,
        highRpeStreak: 0,
        lastMaxRpe: maxRpe,
        lastRecordSignature: recordSignature,
        lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
      };
      const optionalBackoff = nextStageIdx === 2
        ? buildOptionalBackoffSet(currentWeight, exercise, 0.75)
        : null;
      return makeBaseResult({
        exercise, exerciseIndex, rule,
        action: "step-down",
        success: false,
        currentWeight,
        nextWeight: currentWeight,
        currentTarget,
        nextTarget: getRuleTarget(exercise, nextState),
        currentState, nextState,
        text: `${formatNumber(currentWeight)}kg · ${nextStage.label} 단계 하향`,
        reason: isHighRpe
          ? `최고 RPE ${formatNumber(maxRpe)}(≥ 9)로 ${nextStage.label} 단계 하향을 제안합니다.`
          : `2회 연속 미달로 ${nextStage.label} 단계 하향을 제안합니다.`,
        incrementReason: optionalBackoff
          ? `3×3 진입 시 선택 백오프 1×8~10 (${formatNumber(optionalBackoff.targetWeight)}kg, 75%) 추가 가능`
          : "중량을 유지하며 볼륨 단계를 조절합니다.",
        currentSessionSaved, currentSessionId,
        extra: {
          maxRpe,
          requiresConfirmation: true,
          optionalBackoff,
          atLimit: nextStageIdx === 2
        }
      });
    }

    const nextState = {
      ...currentState,
      stageIndex: stageIdx,
      sequenceIndex: seqIdx,
      stallCount: nextStall,
      highRpeStreak: 0,
      lastMaxRpe: maxRpe,
      lastRecordSignature: recordSignature,
      lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
    };
    return makeBaseResult({
      exercise, exerciseIndex, rule,
      action: "maintain",
      success: false,
      currentWeight,
      nextWeight: currentWeight,
      currentTarget,
      nextTarget: currentTarget,
      currentState, nextState,
      text: `${formatNumber(currentWeight)}kg · ${targetReps.join("/")} 유지`,
      reason: `1회 미달(정체 ${nextStall}/2)로 동일 목표를 유지합니다.`,
      incrementReason: "다음 세션도 미달 시 단계 하향을 제안합니다.",
      currentSessionSaved, currentSessionId,
      extra: {
        maxRpe,
        optionalBackoff: stageIdx === 2 ? buildOptionalBackoffSet(currentWeight, exercise, 0.75) : null
      }
    });
  }

  function evaluateDeadliftRpe({ exercise, exerciseIndex, currentState, performedSets, currentSessionSaved, currentSessionId }) {
    const rule = RULES.LOGIC_DEADLIFT_RPE;
    const stageIdx = currentState.stageIndex;
    const stage = DEADLIFT_STAGES[stageIdx] || DEADLIFT_STAGES[0];
    const currentWeight = roundWeight(exercise?.weight ?? 0);
    const currentTarget = getRuleTarget(exercise, currentState);
    const mainSets = filterMainSets(performedSets);
    const evalSets = mainSets.slice(0, stage.setTargets.length);
    const maxRpe = getMaxRpe(evalSets);
    const allDone = evalSets.length === stage.setTargets.length && evalSets.every((s) => Boolean(s?.done));
    const allMetWeight = allDone && evalSets.every((s) => toFiniteNumber(s?.weight, 0) + 0.0001 >= currentWeight);
    const allMetReps = allMetWeight && evalSets.every((s, idx) => toFiniteNumber(s?.reps, 0) >= stage.setTargets[idx]);
    const recordSignature = buildRecordSignature(currentWeight, evalSets);

    // Stage 0: 1×5
    if (stageIdx === 0) {
      if (allMetReps && maxRpe !== null && maxRpe <= 7.5) {
        const nextWeight = roundWeight(currentWeight + 5);
        const nextState = {
          ...currentState,
          stageIndex: 0,
          stallCount: 0,
          highRpeStreak: 0,
          lastMaxRpe: maxRpe,
          lastRecordSignature: recordSignature,
          lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
        };
        return makeBaseResult({
          exercise, exerciseIndex, rule,
          action: "increase",
          success: true,
          currentWeight,
          nextWeight,
          currentTarget,
          nextTarget: getRuleTarget({ ...exercise, weight: nextWeight }, nextState),
          currentState, nextState,
          text: `${formatNumber(nextWeight)}kg · 1×5 (+5kg)`,
          reason: `1×5 완료, RPE ${formatNumber(maxRpe)}(≤ 7.5)로 여유가 충분합니다.`,
          incrementReason: "데드리프트 차등 증량 기준(+5kg) 적용.",
          currentSessionSaved, currentSessionId,
          extra: { maxRpe, delta: 5 }
        });
      }

      if (allMetReps && (maxRpe === null || maxRpe <= 8)) {
        const nextWeight = roundWeight(currentWeight + 2.5);
        const nextState = {
          ...currentState,
          stageIndex: 0,
          stallCount: 0,
          highRpeStreak: 0,
          lastMaxRpe: maxRpe,
          lastRecordSignature: recordSignature,
          lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
        };
        return makeBaseResult({
          exercise, exerciseIndex, rule,
          action: "increase",
          success: true,
          currentWeight,
          nextWeight,
          currentTarget,
          nextTarget: getRuleTarget({ ...exercise, weight: nextWeight }, nextState),
          currentState, nextState,
          text: `${formatNumber(nextWeight)}kg · 1×5 (+2.5kg)`,
          reason: `1×5 완료${maxRpe !== null ? `(RPE ${formatNumber(maxRpe)})` : ""} → +2.5kg 표준 증량.`,
          incrementReason: "데드리프트 RPE 8 기준(+2.5kg) 적용.",
          currentSessionSaved, currentSessionId,
          extra: { maxRpe, delta: 2.5 }
        });
      }

      if (allMetReps && maxRpe === 8.5) {
        const nextState = {
          ...currentState,
          stageIndex: 0,
          stallCount: 0,
          highRpeStreak: 0,
          lastMaxRpe: maxRpe,
          lastRecordSignature: recordSignature,
          lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
        };
        return makeBaseResult({
          exercise, exerciseIndex, rule,
          action: "maintain",
          success: true,
          currentWeight,
          nextWeight: currentWeight,
          currentTarget,
          nextTarget: currentTarget,
          currentState, nextState,
          text: `${formatNumber(currentWeight)}kg · 1×5 유지 (RPE 8.5)`,
          reason: "1×5 RPE 8.5로 동일 중량 유지를 권장합니다.",
          incrementReason: "RPE ≤ 8 달성 시 다음 세션 증량합니다.",
          currentSessionSaved, currentSessionId,
          extra: { maxRpe }
        });
      }

      // RPE ≥ 9 또는 미달 -> 2×3 전환 제안
      const nextState = {
        ...currentState,
        stageIndex: 1,
        stallCount: 0,
        highRpeStreak: 0,
        lastMaxRpe: maxRpe,
        lastRecordSignature: recordSignature,
        lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
      };
      return makeBaseResult({
        exercise, exerciseIndex, rule,
        action: "step-down",
        success: false,
        currentWeight,
        nextWeight: currentWeight,
        currentTarget,
        nextTarget: getRuleTarget(exercise, nextState),
        currentState, nextState,
        text: `${formatNumber(currentWeight)}kg · 2×3 전환 제안`,
        reason: maxRpe !== null && maxRpe >= 9
          ? `1×5 RPE ${formatNumber(maxRpe)}(≥ 9)로 자세 보호를 위해 2×3 전환을 제안합니다.`
          : "1×5 목표 미달로 2×3 전환을 제안합니다.",
        incrementReason: "2×3 단계에서 RPE ≤ 8이면 +2.5kg 증량합니다.",
        currentSessionSaved, currentSessionId,
        extra: { maxRpe, requiresConfirmation: true, atLimit: false }
      });
    }

    // Stage 1: 2×3
    if (allMetReps && (maxRpe === null || maxRpe <= 8)) {
      const nextWeight = roundWeight(currentWeight + 2.5);
      const nextState = {
        ...currentState,
        stageIndex: 1,
        stallCount: 0,
        highRpeStreak: 0,
        lastMaxRpe: maxRpe,
        lastRecordSignature: recordSignature,
        lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
      };
      return makeBaseResult({
        exercise, exerciseIndex, rule,
        action: "increase",
        success: true,
        currentWeight,
        nextWeight,
        currentTarget,
        nextTarget: getRuleTarget({ ...exercise, weight: nextWeight }, nextState),
        currentState, nextState,
        text: `${formatNumber(nextWeight)}kg · 2×3 (+2.5kg)`,
        reason: `2×3 완료${maxRpe !== null ? `(RPE ${formatNumber(maxRpe)})` : ""} → +2.5kg 증량.`,
        incrementReason: "2×3 RPE ≤ 8 기준 통과.",
        currentSessionSaved, currentSessionId,
        extra: { maxRpe, delta: 2.5 }
      });
    }

    const isHardRpe = maxRpe !== null && maxRpe >= 8.5;
    const isMiss = !allMetReps;
    const nextHighStreak = (isHardRpe || isMiss) ? currentState.highRpeStreak + 1 : 0;
    const nextStall = isMiss ? currentState.stallCount + 1 : 0;

    if (nextHighStreak >= 2 || isMiss) {
      const resetWeight = snapWeight(currentWeight * 0.9, exercise);
      const nextState = {
        ...currentState,
        stageIndex: 0,
        stallCount: 0,
        highRpeStreak: 0,
        lastMaxRpe: maxRpe,
        lastRecordSignature: recordSignature,
        lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
      };
      return makeBaseResult({
        exercise, exerciseIndex, rule,
        action: "reset-proposal",
        success: false,
        currentWeight,
        nextWeight: resetWeight,
        currentTarget,
        nextTarget: getRuleTarget({ ...exercise, weight: resetWeight }, nextState),
        currentState, nextState,
        text: `${formatNumber(resetWeight)}kg · 1×5 개별 리셋 제안`,
        reason: isMiss
          ? "2×3 목표 미달로 -10% 감량 후 1×5 재시작을 제안합니다."
          : `2×3 RPE 8.5~9가 2회 지속되어 -10% 감량 후 1×5 재시작을 제안합니다.`,
        incrementReason: `${formatNumber(currentWeight)}kg → ${formatNumber(resetWeight)}kg (-10%)`,
        currentSessionSaved, currentSessionId,
        extra: { maxRpe, atLimit: true, requiresConfirmation: true }
      });
    }

    const nextState = {
      ...currentState,
      stageIndex: 1,
      stallCount: nextStall,
      highRpeStreak: nextHighStreak,
      lastMaxRpe: maxRpe,
      lastRecordSignature: recordSignature,
      lastEvaluatedSessionId: currentSessionId || currentState.lastEvaluatedSessionId
    };
    return makeBaseResult({
      exercise, exerciseIndex, rule,
      action: "maintain",
      success: true,
      currentWeight,
      nextWeight: currentWeight,
      currentTarget,
      nextTarget: currentTarget,
      currentState, nextState,
      text: `${formatNumber(currentWeight)}kg · 2×3 유지 (RPE ${formatNumber(maxRpe)})`,
      reason: `RPE 8.5~9 1회 기록(${nextHighStreak}/2)으로 현재 중량을 유지합니다.`,
      incrementReason: "다음 세션도 RPE 8.5~9이면 -10% 1×5 리셋을 제안합니다.",
      currentSessionSaved, currentSessionId,
      extra: { maxRpe }
    });
  }

  function evaluateExercise({
    exercise,
    exerciseIndex = 0,
    state = null,
    sessions = [],
    currentExerciseResult = null,
    currentSession = null,
    currentSessionSaved = false,
    currentSessionId = null,
    options = {}
  }) {
    const rule = normalizeAutoregRule(exercise?.autoregRule);
    if (!rule) return null;

    const currentState = normalizeAutoregState(rule, exercise?.autoregState, exercise);
    const currentTarget = getRuleTarget(exercise, currentState);

    // 디로딩 동결 보호
    if (isDeloadContext(state, currentSession, options)) {
      return makeBaseResult({
        exercise, exerciseIndex, rule,
        action: "skip",
        success: false,
        currentWeight: currentTarget.weight,
        nextWeight: currentTarget.weight,
        currentTarget,
        nextTarget: currentTarget,
        currentState,
        nextState: currentState,
        text: "디로딩 · 자동 조절 동결",
        reason: "디로딩 세션에서는 증량·단계 전환·정체 카운트를 완전 동결합니다.",
        incrementReason: "다음 일반 주차에서 직전 상태를 그대로 이어갑니다.",
        currentSessionSaved,
        currentSessionId,
        extra: { reasonCode: "deload", isDeload: true, frozen: true }
      });
    }

    const performedSets = getPerformedSets({
      exercise, exerciseIndex, state, currentExerciseResult
    });

    if (rule === RULES.LOGIC_STEP_DOWN) {
      return evaluateStepDown({
        exercise, exerciseIndex, state, currentState, performedSets, currentSessionSaved, currentSessionId
      });
    }
    if (rule === RULES.LOGIC_TOP_BACK) {
      return evaluateTopBack({
        exercise, exerciseIndex, currentState, performedSets, currentSessionSaved, currentSessionId, options
      });
    }
    if (rule === RULES.LOGIC_OHP_STEP_DOWN) {
      return evaluateOhpStepDown({
        exercise, exerciseIndex, currentState, performedSets, currentSessionSaved, currentSessionId
      });
    }
    if (rule === RULES.LOGIC_DEADLIFT_RPE) {
      return evaluateDeadliftRpe({
        exercise, exerciseIndex, currentState, performedSets, currentSessionSaved, currentSessionId
      });
    }
    return null;
  }

  function evaluateDeloadVsReset(evaluations = []) {
    const list = Array.isArray(evaluations) ? evaluations : [];
    const distinctStruggling = new Map();

    for (const ev of list) {
      if (!ev || !ev.autoregRule || ev.isDeload || ev.frozen) continue;
      const key = ev.routineExerciseId || ev.exerciseId || ev.exerciseName;
      const prevRpe = ev.currentAutoregState?.lastMaxRpe;
      const rpeRising = prevRpe != null && ev.maxRpe != null && ev.maxRpe > prevRpe;
      const stalledOrLimit = Boolean(
        ev.atLimit ||
        ev.action === "reset-proposal" ||
        (ev.nextAutoregState?.stallCount >= 1 && (ev.maxRpe == null || ev.maxRpe >= 8.5 || rpeRising)) ||
        (ev.action === "step-down" && ev.maxRpe != null && ev.maxRpe >= 9)
      );
      if (stalledOrLimit && key && !distinctStruggling.has(key)) {
        distinctStruggling.set(key, ev);
      }
    }

    const items = [...distinctStruggling.values()];
    if (items.length >= 2) {
      return {
        recommendation: "full_deload",
        count: items.length,
        exercises: items.map((item) => item.exerciseName),
        reason: `${items.length}개 메인 종목(${items.map((i) => i.exerciseName).join(" · ")})에서 동시 정체·RPE 상승이 확인되어 전신 디로딩을 권장합니다.`,
        deloadPlan: {
          weeks: 1,
          keepWeight: true,
          volumeScale: 0.5,
          freezeState: true,
          deloadConfig: {
            mode: "volume",
            intensityReductionPct: 0,
            volumeReductionSets: 2
          }
        }
      };
    }

    if (items.length === 1) {
      return {
        recommendation: "individual_reset",
        count: 1,
        exercises: [items[0].exerciseName],
        reason: `${items[0].exerciseName} 1개 종목만 한계 신호를 보여 개별 리셋(또는 단계 조절)을 권장합니다.`,
        deloadPlan: null
      };
    }

    return {
      recommendation: "none",
      count: 0,
      exercises: [],
      reason: "",
      deloadPlan: null
    };
  }

  window.JYMLog.autoregProgression = Object.freeze({
    RULES,
    RULE_META,
    RULE_LIST,
    STEP_DOWN_STAGES,
    OHP_SEQUENCES,
    OHP_STAGES,
    DEADLIFT_STAGES,
    normalizeRir,
    rirToRpe,
    rpeToRir,
    formatRirAsRpeLabel,
    normalizeAutoregRule,
    getSetRpe,
    buildOptionalBackoffSet,
    normalizeAutoregState,
    getRuleTarget,
    evaluateExercise,
    evaluateDeloadVsReset
  });
})();
