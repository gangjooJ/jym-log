(() => {
  window.JYMLog = window.JYMLog || {};

  const POLICY_SCHEMA_VERSION = 1;
  const goals = Object.freeze({
    unspecified: "미지정", strength: "근력 향상", hypertrophy: "근비대", powerbuilding: "파워빌딩"
  });
  const setKinds = Object.freeze({
    work: "본세트", warmup: "워밍업", top: "탑세트", backoff: "백오프"
  });
  function normalizeGoal(value) {
    return Object.hasOwn(goals, value) ? value : "unspecified";
  }
  function isRir(value) {
    return Number.isInteger(value) && value >= 0 && value <= 4;
  }

  const STRATEGIES = Object.freeze({
    LOAD: "load",
    REP_RANGE: "rep-range",
    STAGE: "stage",
    MANUAL: "manual"
  });

  const VALID_STRATEGIES = new Set(
    Object.values(STRATEGIES)
  );

  // Store the effective step in increment so existing workouts keep using kg.
  function equipmentStep(kind, unit) {
    if (!["direct", "plates", "dumbbell", "cable", "machine"].includes(kind)) return null;
    const hundredths = Math.round(unit * 100);
    if (!Number.isFinite(unit) || unit <= 0 || hundredths / 100 !== unit) return null;
    const total = hundredths * (kind === "plates" ? 2 : 1);
    return total <= 10000 ? total / 100 : null;
  }

  // Keep list parsing identical in the editor, routine writes and restored snapshots.
  function weightOptions(input, weight) {
    const entries = typeof input === "string" ? input.trim().split(/[,，\s]+/) : input;
    const invalid = {values: [], step: null, error: "0.01~1000kg 범위에서 소수 둘째 자리까지 입력해 주세요."};
    if (entries?.length > 500) return {...invalid, error:"중량은 최대 500개까지 입력할 수 있습니다."};
    if (!Array.isArray(entries) ||
        entries.some(v => !(typeof v === "number" || typeof v === "string" && /^\d+(\.\d{1,2})?$/.test(v)) ||
          !(Number(v) > 0 && Number(v) <= 1000 && Math.round(v*100)/100 === Number(v)))) return invalid;
    const values = [...new Set(entries.map(Number))].sort((a,b) => a-b);
    if (values.length < 2) return {...invalid, error: "서로 다른 중량을 2개 이상 입력해 주세요."};
    const index = values.indexOf(weight);
    if (index < 0) return {values, step:null, error:"목표 중량을 목록에 넣거나 목록에서 목표를 골라 주세요."};
    const next = values[index+1];
    return {values, next, step:next == null ? 0 : Math.round((next-weight)*100)/100};
  }

  function cloneValue(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function toFiniteNumber(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function toPositiveInteger(value, fallback = 1) {
    return Math.max(
      1,
      Math.round(toFiniteNumber(value, fallback))
    );
  }

  function clampInteger(value, minimum, maximum, fallback) {
    return Math.min(
      maximum,
      Math.max(
        minimum,
        Math.round(toFiniteNumber(value, fallback))
      )
    );
  }

  function normalizeIdentifier(value, fallback) {
    const identifier = String(value || "").trim();
    return identifier || fallback;
  }

  function buildRepeatedTargets(setCount, reps) {
    return Array.from(
      { length: toPositiveInteger(setCount, 1) },
      () => toPositiveInteger(reps, 1)
    );
  }

  function normalizeSetTargets(value, fallbackTargets) {
    const fallback = Array.isArray(fallbackTargets) && fallbackTargets.length > 0
      ? fallbackTargets.map((target) => toPositiveInteger(target, 1))
      : [1];

    if (!Array.isArray(value) || value.length === 0) {
      return [...fallback];
    }

    return value.map((target, index) =>
      toPositiveInteger(target, fallback[index] || fallback[fallback.length - 1] || 1)
    );
  }

  function inferStrategy(exercise, inputPolicy = {}) {
    const requested = String(inputPolicy?.strategy || "").trim();

    if (VALID_STRATEGIES.has(requested)) {
      return requested;
    }

    if (inputPolicy?.enabled === false) {
      return STRATEGIES.MANUAL;
    }

    if (exercise?.type === "반복 단계형") {
      return STRATEGIES.STAGE;
    }

    if (exercise?.type === "수동 관리형") {
      return STRATEGIES.MANUAL;
    }

    const minReps = toPositiveInteger(exercise?.min, 1);
    const maxReps = Math.max(
      minReps,
      toPositiveInteger(exercise?.max, minReps)
    );

    return (
      exercise?.type === "고정 반복형" ||
      minReps === maxReps
    )
      ? STRATEGIES.LOAD
      : STRATEGIES.REP_RANGE;
  }

  function normalizeStage(stage, index, fallbackTargets) {
    const setTargets = normalizeSetTargets(
      stage?.setTargets ?? stage?.reps,
      fallbackTargets
    );

    return {
      id: normalizeIdentifier(stage?.id, `stage-${index + 1}`),
      label: String(stage?.label || `${index + 1}단계`).trim() || `${index + 1}단계`,
      setTargets
    };
  }

  function normalizePolicy(exercise, inputPolicy = exercise?.progressionPolicy) {
    const source = inputPolicy && typeof inputPolicy === "object"
      ? inputPolicy
      : {};

    const strategy = inferStrategy(exercise, source);
    const setCount = toPositiveInteger(exercise?.sets, 1);
    const minReps = toPositiveInteger(exercise?.min, 1);
    const maxReps = Math.max(
      minReps,
      toPositiveInteger(exercise?.max, minReps)
    );

    const fixedFallback = buildRepeatedTargets(setCount, maxReps);
    const stageFallback = buildRepeatedTargets(setCount, minReps);

    let stages;

    if (
      strategy === STRATEGIES.STAGE &&
      Array.isArray(source.stages) &&
      source.stages.length > 0
    ) {
      stages = source.stages.map((stage, index) =>
        normalizeStage(stage, index, stageFallback)
      );
    } else {
      stages = [
        normalizeStage(
          source.stages?.[0],
          0,
          fixedFallback
        )
      ];
    }

    const defaultRequiredSuccesses =
      strategy === STRATEGIES.STAGE ? 1 : 2;

    return {
      schemaVersion: POLICY_SCHEMA_VERSION,
      recommendationMode: source.recommendationMode === "adaptive" &&
        [STRATEGIES.LOAD, STRATEGIES.REP_RANGE].includes(strategy) ? "adaptive" : "legacy",
      strategy,
      enabled:
        strategy !== STRATEGIES.MANUAL &&
        source.enabled !== false,
      requiredSuccesses: clampInteger(
        source.requiredSuccesses,
        1,
        10,
        defaultRequiredSuccesses
      ),
      stages,
      stageSuccessAction:
        strategy === STRATEGIES.STAGE
          ? "advance-stage"
          : "repeat",
      finalStageAction:
        strategy === STRATEGIES.MANUAL
          ? "manual"
          : "increase-load",
      failureAction: "hold",
      resetStageIndex: clampInteger(
        source.resetStageIndex,
        0,
        Math.max(0, stages.length - 1),
        0
      )
    };
  }

  function normalizeState(policy, inputState = {}) {
    const stageCount = Math.max(1, policy?.stages?.length || 1);

    return {
      currentStageIndex: clampInteger(
        inputState?.currentStageIndex,
        0,
        stageCount - 1,
        0
      ),
      successStreak: Math.max(
        0,
        Math.round(toFiniteNumber(inputState?.successStreak, 0))
      ),
      failureStreak: Math.max(
        0,
        Math.round(toFiniteNumber(inputState?.failureStreak, 0))
      )
    };
  }

  function createRoutineExerciseId(routineId, exerciseId, index = 0) {
    const normalizedRoutineId = normalizeIdentifier(routineId, "main");
    const normalizedExerciseId = normalizeIdentifier(
      exerciseId,
      `exercise-${index + 1}`
    );

    return `${normalizedRoutineId}::${normalizedExerciseId}`;
  }

  function getCurrentTarget(exercise, policyInput, stateInput) {
    const policy = normalizePolicy(exercise, policyInput);
    const state = normalizeState(policy, stateInput ?? exercise?.progressionState);
    const stage = policy.stages[state.currentStageIndex] || policy.stages[0];

    const setCount = Math.max(
      1,
      stage?.setTargets?.length || toPositiveInteger(exercise?.sets, 1)
    );

    const minReps = toPositiveInteger(exercise?.min, 1);
    const maxReps = Math.max(
      minReps,
      toPositiveInteger(exercise?.max, minReps)
    );

    const successSetTargets = normalizeSetTargets(
      stage?.setTargets,
      buildRepeatedTargets(setCount, maxReps)
    );

    const customReps = policy.recommendationMode === "adaptive" &&
      policy.strategy === STRATEGIES.REP_RANGE && Array.isArray(exercise?.plannedReps) &&
      exercise.plannedReps.length === setCount &&
      exercise.plannedReps.every(n => Number.isInteger(n) && n >= minReps && n <= maxReps);
    const inputSetTargets = customReps ? [...exercise.plannedReps] :
      policy.strategy === STRATEGIES.REP_RANGE ||
      policy.strategy === STRATEGIES.MANUAL
        ? buildRepeatedTargets(setCount, minReps)
        : [...successSetTargets];

    return {
      strategy: policy.strategy,
      stageId: stage?.id || "stage-1",
      stageLabel: stage?.label || "1단계",
      stageIndex: state.currentStageIndex,
      stageCount: policy.stages.length,
      weight: Math.max(0, toFiniteNumber(exercise?.weight, 0)),
      setCount,
      inputSetTargets,
      successSetTargets,
      minReps: customReps ? minReps : Math.min(...inputSetTargets, ...successSetTargets),
      maxReps: Math.max(...inputSetTargets, ...successSetTargets)
    };
  }

  function normalizeRoutineExercise(exercise, options = {}) {
    const index = Math.max(0, Math.round(toFiniteNumber(options.index, exercise?.order || 0)));
    const id = normalizeIdentifier(exercise?.id, `exercise-${index + 1}`);

        const catalog =
      window.JYMLog
        .exerciseCatalog;

    const requestedTemplateId =
      String(
        exercise?.templateId ||
        ""
      ).trim();

    const templateId =
      catalog
        ?.normalizeTemplateId?.(
          requestedTemplateId
        ) ||
      "";

    const template =
      templateId
        ? catalog
            ?.getTemplateById?.(
              templateId
            )
        : null;

    const equipment =
      catalog
        ?.normalizeEquipment?.(
          exercise?.equipment
        ) ||
      "other";

    const primaryBodyPart =
      catalog
        ?.normalizeBodyPart?.(
          exercise
            ?.primaryBodyPart ||
          template
            ?.primaryBodyPart
        ) ||
      "other";

    const requestedSource =
      String(
        exercise?.source ||
        ""
      ).trim();

    const source =
      templateId
        ? "builtin"
        : requestedSource ===
            "custom"
          ? "custom"
          : "legacy";

    const routineId = normalizeIdentifier(
      exercise?.routineId || options.routineId,
      "main"
    );

        const name =
      String(
        exercise?.name ||
        template?.name ||
        `운동 ${index + 1}`
      ).trim() ||
      `운동 ${index + 1}`;
    const minReps = toPositiveInteger(exercise?.min, 1);
    const maxReps = Math.max(
      minReps,
      toPositiveInteger(exercise?.max, minReps)
    );
    const increment = toFiniteNumber(exercise?.increment, 2.5);

    const baseExercise = {
      ...cloneValue(exercise || {}),
      id,
      routineId,
      routineExerciseId: normalizeIdentifier(
        exercise?.routineExerciseId,
        createRoutineExerciseId(routineId, id, index)
      ),
      templateId,
      equipment,
      primaryBodyPart,
      source,
      order: index,
      goal: normalizeGoal(exercise?.goal),
      name,
      icon: String(exercise?.icon || name.charAt(0) || "E").slice(0, 2),
      type: String(
        exercise?.type ||
        (minReps === maxReps ? "고정 반복형" : "반복 범위형")
      ),
      weight: Math.max(0, toFiniteNumber(exercise?.weight, 0)),
      sets: toPositiveInteger(exercise?.sets, 1),
      min: minReps,
      max: maxReps,
      previous: String(exercise?.previous || "이전 기록 없음"),
      rest: Math.max(0, Math.round(toFiniteNumber(exercise?.rest, 0))),
      increment:
        Number.isFinite(increment) && increment > 0
          ? increment
          : 2.5
    };

    if (baseExercise.incrementKind === "list") {
      const options = weightOptions(baseExercise.availableWeights, baseExercise.weight);
      baseExercise.availableWeights = options.values;
      baseExercise.increment = options.step ?? 0;
    } else {
      delete baseExercise.availableWeights;
    }
    const progressionPolicy = normalizePolicy(
      baseExercise,
      exercise?.progressionPolicy
    );
    const progressionState = normalizeState(
      progressionPolicy,
      exercise?.progressionState
    );
    const target = getCurrentTarget(
      baseExercise,
      progressionPolicy,
      progressionState
    );

    return {
      ...baseExercise,
      sets: target.setCount,
      min: target.minReps,
      max: target.maxReps,
      progressionPolicy,
      progressionState,
      setTargets: [...target.inputSetTargets],
      successSetTargets: [...target.successSetTargets]
    };
  }

  function evaluateSets(sets, target, minimumWeight = target?.weight) {
    const normalizedSets = Array.isArray(sets) ? sets : [];
    // Legacy records have no role. Explicit non-work sets cannot satisfy uniform targets.
    const mixedKinds = normalizedSets.some(set => set?.kind != null && set.kind !== "work");
    const successTargets = normalizeSetTargets(
      target?.successSetTargets,
      [toPositiveInteger(target?.maxReps, 1)]
    );
    const setCount = Math.max(
      1,
      toPositiveInteger(target?.setCount, successTargets.length)
    );

    let missingSets = 0;
    let incompleteSets = 0;
    let belowWeightSets = 0;
    let belowRepSets = 0;

    for (let setIndex = 0; setIndex < setCount; setIndex += 1) {
      const set = normalizedSets[setIndex];
      const targetReps = successTargets[setIndex] ?? successTargets[successTargets.length - 1];

      if (!set) {
        missingSets += 1;
        continue;
      }

      if (!set.done) {
        incompleteSets += 1;
      }

      if (toFiniteNumber(set.weight, 0) < toFiniteNumber(minimumWeight, 0)) {
        belowWeightSets += 1;
      }

      if (toFiniteNumber(set.reps, 0) < targetReps) {
        belowRepSets += 1;
      }
    }

    return {
      mixedKinds,
      success:
        !mixedKinds && missingSets === 0 &&
        incompleteSets === 0 &&
        belowWeightSets === 0 &&
        belowRepSets === 0,
      missingSets,
      incompleteSets,
      belowWeightSets,
      belowRepSets
    };
  }

  function getTransition({
    exercise,
    policy: policyInput,
    state: stateInput,
    success
  }) {
    const normalizedExercise = normalizeRoutineExercise(exercise, {
      routineId: exercise?.routineId,
      index: exercise?.order || 0
    });
    const policy = normalizePolicy(normalizedExercise, policyInput);
    const state = normalizeState(policy, stateInput);
    const currentTarget = getCurrentTarget(normalizedExercise, policy, state);

    if (!policy.enabled || policy.strategy === STRATEGIES.MANUAL) {
      return {
        action: "manual",
        currentTarget,
        nextTarget: currentTarget,
        nextWeight: normalizedExercise.weight,
        nextState: state
      };
    }

    if (!success) {
      return {
        action: "maintain",
        currentTarget,
        nextTarget: currentTarget,
        nextWeight: normalizedExercise.weight,
        nextState: {
          ...state,
          successStreak: 0,
          failureStreak: state.failureStreak + 1
        }
      };
    }

    const nextSuccessStreak = state.successStreak + 1;

    if (nextSuccessStreak < policy.requiredSuccesses) {
      return {
        action: "repeat",
        currentTarget,
        nextTarget: currentTarget,
        nextWeight: normalizedExercise.weight,
        nextState: {
          ...state,
          successStreak: nextSuccessStreak,
          failureStreak: 0
        }
      };
    }

    const isFinalStage =
      state.currentStageIndex >= policy.stages.length - 1;

    if (policy.strategy === STRATEGIES.STAGE && !isFinalStage) {
      const nextState = {
        currentStageIndex: state.currentStageIndex + 1,
        successStreak: 0,
        failureStreak: 0
      };

      return {
        action: "advance-stage",
        currentTarget,
        nextTarget: getCurrentTarget(normalizedExercise, policy, nextState),
        nextWeight: normalizedExercise.weight,
        nextState
      };
    }

    if (normalizedExercise.incrementKind === "list" && !normalizedExercise.increment) {
      return {action:"at-limit", currentTarget, nextTarget:currentTarget,
        nextWeight:normalizedExercise.weight, nextState:state};
    }
    const nextWeight = Math.round(
      (normalizedExercise.weight + normalizedExercise.increment) * 100
    ) / 100;
    const nextState = {
      currentStageIndex: policy.resetStageIndex,
      successStreak: 0,
      failureStreak: 0
    };
    const nextExercise = {
      ...normalizedExercise,
      weight: nextWeight
    };

    return {
      action: "increase",
      currentTarget,
      nextTarget: getCurrentTarget(nextExercise, policy, nextState),
      nextWeight,
      nextState
    };
  }

  function createSnapshot(exercise, options = {}) {
    const normalizedExercise = normalizeRoutineExercise(exercise, options);
    const target = getCurrentTarget(
      normalizedExercise,
      normalizedExercise.progressionPolicy,
      normalizedExercise.progressionState
    );

    return {
      schemaVersion: POLICY_SCHEMA_VERSION,
      routineId: normalizedExercise.routineId,
      routineExerciseId: normalizedExercise.routineExerciseId,
      exerciseId: normalizedExercise.id,
      goal: normalizedExercise.goal,
      increment: normalizedExercise.increment,
      ...(normalizedExercise.incrementKind === "list" ? {availableWeights:normalizedExercise.availableWeights} : {}),
      incrementKind: normalizedExercise.incrementKind || "direct",
      policy: cloneValue(normalizedExercise.progressionPolicy),
      state: cloneValue(normalizedExercise.progressionState),
      target: cloneValue(target)
    };
  }

  function recommendationKey(exercise) {
    const snapshot = createSnapshot(exercise);
    return JSON.stringify([snapshot.routineId, snapshot.routineExerciseId, snapshot.exerciseId,
      snapshot.goal, exercise.equipment, snapshot.incrementKind, snapshot.increment,
      snapshot.policy, snapshot.target, ...(snapshot.availableWeights ? [snapshot.availableWeights] : [])]);
  }

  window.JYMLog.progressionPolicy = Object.freeze({
    recommendationKey,
    schemaVersion: POLICY_SCHEMA_VERSION,
    strategies: STRATEGIES,
    goals, setKinds, normalizeGoal, isRir,
    equipmentStep, weightOptions,
    buildRepeatedTargets,
    normalizeSetTargets,
    normalizePolicy,
    normalizeState,
    normalizeRoutineExercise,
    createRoutineExerciseId,
    getCurrentTarget,
    evaluateSets,
    getTransition,
    createSnapshot
  });
})();

