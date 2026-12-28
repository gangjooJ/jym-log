(() => {
  window.JYMLog = window.JYMLog || {};

  const POLICY_SCHEMA_VERSION = 1;
  const MAX_EXERCISE_MEMO_LENGTH = 300;
  function normalizeExerciseMemo(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/\r\n?/g, "\n")
      .trim()
      .slice(0, MAX_EXERCISE_MEMO_LENGTH);
  }
  const goals = Object.freeze({
    unspecified: "미지정", strength: "근력 향상", hypertrophy: "근비대", powerbuilding: "파워빌딩"
  });
  const setKinds = Object.freeze({
    work: "작업 세트", warmup: "워밍업", top: "탑세트", backoff: "백오프"
  });
  const setModes = Object.freeze({
    UNIFORM: "uniform",
    PER_SET: "per-set"
  });
  const progressionRoles = Object.freeze({
    DRIVER: "driver",
    FOLLOW: "follow",
    INDEPENDENT: "independent",
    EXCLUDED: "excluded"
  });
  const VALID_PROGRESSION_ROLES = new Set(Object.values(progressionRoles));
  const AUTOREG_RULES = Object.freeze({
    LOGIC_STEP_DOWN: "LOGIC_STEP_DOWN",
    LOGIC_TOP_BACK: "LOGIC_TOP_BACK",
    LOGIC_OHP_STEP_DOWN: "LOGIC_OHP_STEP_DOWN",
    LOGIC_DEADLIFT_RPE: "LOGIC_DEADLIFT_RPE"
  });
  const VALID_AUTOREG_RULES = new Set(Object.values(AUTOREG_RULES));

  function normalizeAutoregRule(value) {
    const key = String(value || "").trim();
    return VALID_AUTOREG_RULES.has(key) ? key : null;
  }

  function normalizeRir(value) {
    if (value === null || value === undefined || value === "" || typeof value === "boolean") {
      return null;
    }
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0 || n > 4 || Math.round(n * 2) !== n * 2) {
      return null;
    }
    return n;
  }

  function rirToRpe(rir) {
    const normalized = normalizeRir(rir);
    return normalized === null ? null : Math.round((10 - normalized) * 10) / 10;
  }

  function rpeToRir(rpe) {
    if (rpe === null || rpe === undefined || rpe === "" || typeof rpe === "boolean") {
      return null;
    }
    const n = Number(rpe);
    if (!Number.isFinite(n) || n < 6 || n > 10 || Math.round(n * 2) !== n * 2) {
      return null;
    }
    return Math.round((10 - n) * 10) / 10;
  }

  function roundWeight(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 0;
    const clamped = Math.min(1000, Math.max(0, number));
    return Math.round(clamped * 100) / 100;
  }

  function snapWeightToEquipment(rawWeight, exercise = {}) {
    const numeric = Math.max(0, toFiniteNumber(rawWeight, 0));
    const targetCents = Math.round(Math.min(1000, numeric) * 100);

    if (
      exercise?.incrementKind === "list" &&
      Array.isArray(exercise?.availableWeights) &&
      exercise.availableWeights.length >= 2
    ) {
      const sorted = [...new Set(
        exercise.availableWeights
          .map(Number)
          .filter((v) => Number.isFinite(v) && v > 0 && v <= 1000)
      )].sort((a, b) => a - b);
      if (sorted.length > 0) {
        let best = sorted[0];
        let bestDiff = Math.abs(Math.round(best * 100) - targetCents);
        for (let i = 1; i < sorted.length; i += 1) {
          const candidate = sorted[i];
          const diff = Math.abs(Math.round(candidate * 100) - targetCents);
          // 동거리 시 보수적으로 낮은 중량 우선 (strict <)
          if (diff < bestDiff) {
            best = candidate;
            bestDiff = diff;
          }
        }
        return roundWeight(best);
      }
    }

    const rawStep = Number(exercise?.increment);
    const step = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : 2.5;
    const stepCents = Math.max(1, Math.round(step * 100));
    const snappedCents = Math.round(targetCents / stepCents) * stepCents;
    return roundWeight(snappedCents / 100);
  }

  function computeLinkedWeight(baseWeight, link, exercise = {}) {
    const base = Math.max(0, toFiniteNumber(baseWeight, 0));
    if (!link || typeof link !== "object") {
      return snapWeightToEquipment(base, exercise);
    }
    const value = toFiniteNumber(link.value, 0);
    const raw =
      link.mode === "offset"
        ? base + value
        : base * (1 + value / 100);
    return snapWeightToEquipment(Math.max(0, raw), exercise);
  }

  function normalizeLink(rawLink) {
    if (!rawLink || typeof rawLink !== "object") {
      return null;
    }
    const sourceSetId = String(rawLink.sourceSetId || "").trim();
    if (!sourceSetId) {
      return null;
    }
    const mode = rawLink.mode === "offset" ? "offset" : "percent";
    const rawValue = toFiniteNumber(rawLink.value, mode === "percent" ? -10 : -5);
    const clampedValue =
      mode === "offset"
        ? Math.min(500, Math.max(-500, Math.round(rawValue * 100) / 100))
        : Math.min(200, Math.max(-95, Math.round(rawValue * 100) / 100));
    const basis = rawLink.basis === "actual" ? "actual" : "planned";
    return {
      sourceSetId,
      mode,
      value: clampedValue,
      basis
    };
  }

  function resolveLinkedSetPlans(setPlans, exercise = {}, actualWeightByPlanSetId = null) {
    if (!Array.isArray(setPlans) || setPlans.length === 0) {
      return [];
    }
    const cloned = setPlans.map((plan) => ({
      ...plan,
      link: plan?.link ? { ...plan.link } : null
    }));
    const byId = new Map();
    cloned.forEach((plan) => {
      if (plan.planSetId) {
        byId.set(plan.planSetId, plan);
      }
    });

    // 순환/자기 참조 및 follow/excluded 참조 차단
    cloned.forEach((plan) => {
      if (!plan.link) return;
      const source = byId.get(plan.link.sourceSetId);
      if (
        !source ||
        source.planSetId === plan.planSetId ||
        source.progressionRole === progressionRoles.FOLLOW ||
        source.progressionRole === progressionRoles.EXCLUDED ||
        Boolean(source.link)
      ) {
        plan.link = null;
        if (plan.progressionRole === progressionRoles.FOLLOW) {
          plan.progressionRole =
            plan.kind === "warmup"
              ? progressionRoles.EXCLUDED
              : progressionRoles.INDEPENDENT;
        }
        return;
      }

      const actualWeight =
        plan.link.basis === "actual" && actualWeightByPlanSetId
          ? (actualWeightByPlanSetId instanceof Map
              ? actualWeightByPlanSetId.get(source.planSetId)
              : actualWeightByPlanSetId[source.planSetId])
          : null;
      const baseWeight =
        Number.isFinite(Number(actualWeight)) && Number(actualWeight) > 0
          ? Number(actualWeight)
          : Number(source.targetWeight);
      plan.targetWeight = computeLinkedWeight(baseWeight, plan.link, exercise);
    });

    return cloned;
  }

  function defaultProgressionRoleForKind(kind, hasLink) {
    if (kind === "warmup") return progressionRoles.EXCLUDED;
    if (kind === "top") return progressionRoles.DRIVER;
    if (kind === "backoff") {
      return hasLink ? progressionRoles.FOLLOW : progressionRoles.INDEPENDENT;
    }
    return hasLink ? progressionRoles.FOLLOW : progressionRoles.INDEPENDENT;
  }

  function normalizeSetPlans(rawSetPlans, exercise = {}) {
    if (!Array.isArray(rawSetPlans) || rawSetPlans.length === 0) {
      return [];
    }
    const fallbackWeight = Math.max(0, toFiniteNumber(exercise?.weight, 0));
    const fallbackMin = toPositiveInteger(exercise?.min, 1);
    const fallbackMax = Math.max(fallbackMin, toPositiveInteger(exercise?.max, fallbackMin));
    const seenIds = new Set();

    const normalized = rawSetPlans.slice(0, 20).map((raw, index) => {
      let planSetId = normalizeIdentifier(raw?.planSetId, `pset-${index + 1}`);
      if (seenIds.has(planSetId)) {
        let suffix = 2;
        while (seenIds.has(`${planSetId}-${suffix}`)) {
          suffix += 1;
        }
        planSetId = `${planSetId}-${suffix}`;
      }
      seenIds.add(planSetId);

      const kind =
        typeof raw?.kind === "string" && Object.hasOwn(setKinds, raw.kind)
          ? raw.kind
          : "work";
      const link = normalizeLink(raw?.link);
      const requestedRole = String(raw?.progressionRole || "").trim();
      const progressionRole = VALID_PROGRESSION_ROLES.has(requestedRole)
        ? requestedRole
        : defaultProgressionRoleForKind(kind, Boolean(link));
      const minReps = clampInteger(raw?.minReps, 1, 100, fallbackMin);
      const maxReps = clampInteger(raw?.maxReps, minReps, 100, Math.max(minReps, fallbackMax));
      const targetRir = isRir(raw?.targetRir) ? raw.targetRir : null;
      const targetWeight = roundWeight(
        raw?.targetWeight !== undefined && raw?.targetWeight !== null && raw?.targetWeight !== ""
          ? toFiniteNumber(raw.targetWeight, fallbackWeight)
          : fallbackWeight
      );

      return {
        planSetId,
        kind,
        progressionRole:
          kind === "warmup"
            ? progressionRoles.EXCLUDED
            : progressionRole,
        targetWeight,
        minReps,
        maxReps,
        targetRir,
        link
      };
    });

    return resolveLinkedSetPlans(normalized, exercise);
  }

  function buildSetPlanPreset(presetName, exercise = {}, options = {}) {
    const basis = options.basis === "actual" ? "actual" : "planned";
    const baseWeight = roundWeight(Math.max(0, toFiniteNumber(exercise?.weight, 0)));
    const minReps = clampInteger(exercise?.min, 1, 100, 5);
    const maxReps = clampInteger(exercise?.max, minReps, 100, minReps);
    const totalSets = clampInteger(exercise?.sets, 1, 20, 4);
    const backoffMin = Math.min(100, minReps + 2);
    const backoffMax = Math.min(100, Math.max(backoffMin, maxReps + 2));

    let rawPlans = [];
    if (presetName === "top-backoff-10") {
      const backoffCount = Math.max(1, totalSets - 1);
      rawPlans = [
        {
          planSetId: "pset-top-1",
          kind: "top",
          progressionRole: progressionRoles.DRIVER,
          targetWeight: baseWeight,
          minReps,
          maxReps,
          targetRir: 2,
          link: null
        },
        ...Array.from({ length: backoffCount }, (_, i) => ({
          planSetId: `pset-backoff-${i + 1}`,
          kind: "backoff",
          progressionRole: progressionRoles.FOLLOW,
          targetWeight: baseWeight,
          minReps: backoffMin,
          maxReps: backoffMax,
          targetRir: 2,
          link: {
            sourceSetId: "pset-top-1",
            mode: "percent",
            value: -10,
            basis
          }
        }))
      ];
    } else if (presetName === "warmup-top-backoff-15") {
      const backoffCount = Math.max(2, totalSets - 3);
      rawPlans = [
        {
          planSetId: "pset-warmup-1",
          kind: "warmup",
          progressionRole: progressionRoles.EXCLUDED,
          targetWeight: baseWeight,
          minReps: 5,
          maxReps: 5,
          targetRir: null,
          link: {
            sourceSetId: "pset-top-1",
            mode: "percent",
            value: -50,
            basis: "planned"
          }
        },
        {
          planSetId: "pset-warmup-2",
          kind: "warmup",
          progressionRole: progressionRoles.EXCLUDED,
          targetWeight: baseWeight,
          minReps: 3,
          maxReps: 3,
          targetRir: null,
          link: {
            sourceSetId: "pset-top-1",
            mode: "percent",
            value: -25,
            basis: "planned"
          }
        },
        {
          planSetId: "pset-top-1",
          kind: "top",
          progressionRole: progressionRoles.DRIVER,
          targetWeight: baseWeight,
          minReps,
          maxReps,
          targetRir: 2,
          link: null
        },
        ...Array.from({ length: backoffCount }, (_, i) => ({
          planSetId: `pset-backoff-${i + 1}`,
          kind: "backoff",
          progressionRole: progressionRoles.FOLLOW,
          targetWeight: baseWeight,
          minReps: backoffMin,
          maxReps: backoffMax,
          targetRir: 2,
          link: {
            sourceSetId: "pset-top-1",
            mode: "percent",
            value: -15,
            basis
          }
        }))
      ];
    } else {
      rawPlans = Array.from({ length: totalSets }, (_, i) => ({
        planSetId: `pset-work-${i + 1}`,
        kind: "work",
        progressionRole: progressionRoles.INDEPENDENT,
        targetWeight: baseWeight,
        minReps,
        maxReps,
        targetRir: null,
        link: null
      }));
    }

    return normalizeSetPlans(rawPlans, exercise);
  }

  function getRepresentativeSetPlan(setPlans) {
    if (!Array.isArray(setPlans) || setPlans.length === 0) return null;
    return (
      setPlans.find((p) => p.progressionRole === progressionRoles.DRIVER) ||
      setPlans.find((p) => p.kind === "top") ||
      setPlans.find((p) => p.kind !== "warmup" && p.progressionRole !== progressionRoles.EXCLUDED) ||
      setPlans[0]
    );
  }
  function normalizeGoal(value) {
    return Object.hasOwn(goals, value) ? value : "unspecified";
  }
  function isRir(value) {
    return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 4 && Math.round(value * 2) === value * 2;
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
    const autoregRule = normalizeAutoregRule(exercise?.autoregRule);
    const autoregApi = window.JYMLog?.autoregProgression;
    if (autoregRule && autoregApi?.getRuleTarget) {
      const ruleTarget = autoregApi.getRuleTarget(exercise, exercise?.autoregState);
      if (ruleTarget) {
        return ruleTarget;
      }
    }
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
    const normalizedMemo = normalizeExerciseMemo(exercise?.memo);
    if (normalizedMemo) {
      baseExercise.memo = normalizedMemo;
    } else {
      delete baseExercise.memo;
    }
    const autoregRule = normalizeAutoregRule(exercise?.autoregRule);
    if (autoregRule) {
      baseExercise.autoregRule = autoregRule;
      const autoregApi = window.JYMLog?.autoregProgression;
      baseExercise.autoregState = autoregApi?.normalizeAutoregState
        ? autoregApi.normalizeAutoregState(autoregRule, exercise?.autoregState, {
            ...baseExercise,
            setMode: exercise?.setMode,
            setPlans: exercise?.setPlans
          })
        : (exercise?.autoregState && typeof exercise.autoregState === "object"
            ? cloneValue(exercise.autoregState)
            : { stageIndex: 0, stallCount: 0, highRpeStreak: 0 });
    } else {
      delete baseExercise.autoregRule;
      delete baseExercise.autoregState;
    }
    if (isRir(exercise?.targetRir)) {
      baseExercise.targetRir = exercise.targetRir;
    } else {
      delete baseExercise.targetRir;
    }
    const isPerSet =
      exercise?.setMode === setModes.PER_SET &&
      Array.isArray(exercise?.setPlans) &&
      exercise.setPlans.length > 0;

    if (autoregRule && window.JYMLog?.autoregProgression?.normalizeAutoregState) {
      baseExercise.autoregState = window.JYMLog.autoregProgression.normalizeAutoregState(
        autoregRule,
        baseExercise.autoregState,
        isPerSet ? { ...baseExercise, setMode: setModes.PER_SET, setPlans: exercise.setPlans } : baseExercise
      );
    }
    if (isPerSet) {
      const setPlans = normalizeSetPlans(exercise.setPlans, baseExercise);
      const rep = getRepresentativeSetPlan(setPlans);
      if (rep) {
        baseExercise.weight = rep.targetWeight;
        baseExercise.sets = setPlans.length;
        baseExercise.min = rep.minReps;
        baseExercise.max = rep.maxReps;
      }
      const progressionPolicy = normalizePolicy(
        baseExercise,
        exercise?.progressionPolicy
      );
      const progressionState = normalizeState(
        progressionPolicy,
        exercise?.progressionState
      );
      return {
        ...baseExercise,
        setMode: setModes.PER_SET,
        setPlans,
        sets: setPlans.length,
        min: rep ? rep.minReps : baseExercise.min,
        max: rep ? rep.maxReps : baseExercise.max,
        progressionPolicy,
        progressionState,
        setTargets: setPlans.map((p) => p.minReps),
        successSetTargets: setPlans.map((p) => p.maxReps)
      };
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

    const normalizedResult = {
      ...baseExercise,
      setMode: setModes.UNIFORM,
      sets: target.setCount,
      min: target.minReps,
      max: target.maxReps,
      progressionPolicy,
      progressionState,
      setTargets: [...target.inputSetTargets],
      successSetTargets: [...target.successSetTargets]
    };
    delete normalizedResult.setPlans;
    return normalizedResult;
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
      ...(normalizedExercise.setMode === setModes.PER_SET
        ? {
            setMode: setModes.PER_SET,
            setPlans: cloneValue(normalizedExercise.setPlans)
          }
        : {}),
      ...(normalizedExercise.autoregRule
        ? {
            autoregRule: normalizedExercise.autoregRule,
            autoregState: cloneValue(normalizedExercise.autoregState || {})
          }
        : {}),
      policy: cloneValue(normalizedExercise.progressionPolicy),
      state: cloneValue(normalizedExercise.progressionState),
      target: cloneValue(target)
    };
  }

  function recommendationKey(exercise) {
    const snapshot = createSnapshot(exercise);
    return JSON.stringify([snapshot.routineId, snapshot.routineExerciseId, snapshot.exerciseId,
      snapshot.goal, exercise.equipment, snapshot.incrementKind, snapshot.increment,
      snapshot.policy, snapshot.target,
      ...(snapshot.setMode === setModes.PER_SET ? [snapshot.setMode, snapshot.setPlans] : []),
      ...(snapshot.autoregRule ? [snapshot.autoregRule, snapshot.autoregState] : []),
      ...(snapshot.availableWeights ? [snapshot.availableWeights] : [])]);
  }

  window.JYMLog.progressionPolicy = Object.freeze({
    recommendationKey,
    schemaVersion: POLICY_SCHEMA_VERSION,
    strategies: STRATEGIES,
    setModes,
    progressionRoles,
    goals, setKinds, normalizeGoal, isRir,
    normalizeRir, rirToRpe, rpeToRir,
    AUTOREG_RULES, normalizeAutoregRule,
    MAX_EXERCISE_MEMO_LENGTH,
    normalizeExerciseMemo,
    equipmentStep, weightOptions,
    roundWeight,
    snapWeightToEquipment,
    computeLinkedWeight,
    resolveLinkedSetPlans,
    normalizeSetPlans,
    buildSetPlanPreset,
    getRepresentativeSetPlan,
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

