window.JYMLog = window.JYMLog || {};

window.JYMLog.workout = (() => {
  const progressionPolicy =
    window.JYMLog.progressionPolicy;

  if (!progressionPolicy) {
    throw new Error(
      "진행 정책 모듈을 불러오지 못했습니다."
    );
  }

  const rawExercises = [
    {
      id: "bench-press",
      name: "벤치프레스",
      icon: "B",
      weight: 80,
      sets: 5,
      min: 5,
      max: 5,
      previous:
        "80kg · 5 / 5 / 5 / 5 / 4",
      rest: 180,
      increment: 2.5,
      type: "고정 반복형"
    },
    {
      id: "incline-bench-press",
      name: "인클라인 벤치프레스",
      icon: "I",
      weight: 50,
      sets: 3,
      min: 8,
      max: 12,
      previous:
        "50kg · 12 / 11 / 10",
      rest: 120,
      increment: 2.5,
      type: "반복 범위형"
    },
    {
      id: "cable-crossover",
      name: "케이블 크로스오버",
      icon: "C",
      weight: 24,
      sets: 3,
      min: 8,
      max: 12,
      previous:
        "24kg · 12 / 12 / 11",
      rest: 90,
      increment: 6,
      type: "반복 범위형"
    },
    {
      id: "triceps-pushdown",
      name: "트라이셉스 푸시다운",
      icon: "T",
      weight: 30,
      sets: 3,
      min: 8,
      max: 12,
      previous:
        "30kg · 12 / 10 / 10",
      rest: 90,
      increment: 6,
      type: "반복 범위형"
    },
    {
      id: "barbell-curl",
      name: "바벨 컬",
      icon: "A",
      weight: 25,
      sets: 3,
      min: 8,
      max: 12,
      previous:
        "25kg · 11 / 10 / 9",
      rest: 90,
      increment: 2.5,
      type: "반복 범위형"
    }
  ];

  const exercises = rawExercises.map(
    (exercise, index) =>
      progressionPolicy
        .normalizeRoutineExercise(
          exercise,
          {
            routineId: "main",
            index
          }
        )
  );

  const defaultState = {
    routineId: "main",
    routineName: "",
    routineCode: "",

    scheduledDate: null,
    scheduleSource: "manual",
    scheduledType: "manual",
    scheduledRoutineId: null,
    scheduledRoutineName: null,
    overrideRoutineId: null,
    overrideRoutineName: null,

    activeExercise: 0,
    activeEntryId: null,
    started: false,
    startedAt: null,
    completedAt: null,
    sets: {},
    sessionPlan: null,
    fatigue: 3,
    stopReason: null,
    completed: false,
    updatedAt: 0
  };

  function createDefaultState() {
    return {
      ...defaultState,
      sets: {},
      sessionPlan: null
    };
  }

  function createPlanId(prefix) {
    if (
      typeof window !== "undefined" &&
      window.crypto &&
      typeof window.crypto.randomUUID === "function"
    ) {
      return `${prefix}-${window.crypto.randomUUID()}`;
    }

    return [
      prefix,
      Date.now(),
      Math.random().toString(36).slice(2, 8)
    ].join("-");
  }

  function cloneData(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function computeRoutineFingerprint(exerciseList) {
    const normalized = (Array.isArray(exerciseList) ? exerciseList : []).map(
      (ex, idx) => ({
        id: String(ex?.id || ""),
        order: Number(ex?.order ?? idx),
        name: String(ex?.name || ""),
        templateId: String(ex?.templateId || ""),
        equipment: String(ex?.equipment || "other"),
        weight: Number(ex?.weight) || 0,
        sets: Number(ex?.sets) || 0,
        min: Number(ex?.min) || 0,
        max: Number(ex?.max) || 0,
        rest: Number(ex?.rest) || 0,
        increment: Number(ex?.increment) || 0,
        type: String(ex?.type || "")
      })
    );
    return JSON.stringify(normalized);
  }

  function getRoutineUpdatedAtMillis(routine) {
    if (!routine) return 0;
    if (typeof routine.updatedAt?.toMillis === "function") {
      return routine.updatedAt.toMillis();
    }
    const direct = Number(routine.updatedAtMillis ?? routine.updatedAt);
    return Number.isFinite(direct) && direct > 0 ? direct : 0;
  }

  function buildSetTargetFromExercise(exercise, setIndex) {
    const minReps = Number(
      exercise?.setTargets?.[setIndex] ?? exercise?.min ?? 1
    ) || 1;
    const successReps = Number(
      exercise?.successSetTargets?.[setIndex] ?? exercise?.max ?? minReps
    ) || minReps;
    const maxReps = Math.max(minReps, successReps);
    return {
      weight: Number(exercise?.weight) || 0,
      minReps,
      maxReps,
      rir: progressionPolicy.isRir(exercise?.targetRir) ? exercise.targetRir : null
    };
  }

  function buildSessionSet(exercise, setIndex, seed = null, setId = null) {
    const planSet =
      exercise?.setMode === "per-set" && Array.isArray(exercise?.setPlans)
        ? exercise.setPlans[setIndex] || null
        : null;
    const hasKind =
      seed &&
      typeof seed.kind === "string" &&
      Object.hasOwn(progressionPolicy.setKinds, seed.kind);
    const hasRir = seed && progressionPolicy.isRir(seed.rir);
    const resolvedKind = hasKind
      ? seed.kind
      : (planSet?.kind || "work");
    const defaultWeight = planSet
      ? Number(planSet.targetWeight) || 0
      : Number(exercise?.weight ?? 0) || 0;
    const defaultReps = planSet
      ? Number(planSet.minReps) || 1
      : Number(
          exercise?.setTargets?.[setIndex] ??
            exercise?.min ??
            1
        ) || 0;
    const set = {
      setId: setId || seed?.setId || createPlanId("set"),
      order: setIndex,
      weight: Number(seed?.weight ?? defaultWeight) || 0,
      reps: Number(seed?.reps ?? defaultReps) || 0,
      kind: resolvedKind,
      rir: hasRir ? seed.rir : null,
      done: Boolean(seed?.done),
      target:
        seed?.target && typeof seed.target === "object"
          ? cloneData(seed.target)
          : planSet
            ? {
                weight: planSet.targetWeight,
                minReps: planSet.minReps,
                maxReps: planSet.maxReps,
                rir: planSet.targetRir ?? null
              }
            : buildSetTargetFromExercise(exercise, setIndex),
      progression:
        seed?.progression && typeof seed.progression === "object"
          ? cloneData(seed.progression)
          : null
    };
    if (planSet || seed?.planSetId) {
      set.planSetId = seed?.planSetId || planSet?.planSetId || null;
      set.targetWeight = Number(seed?.targetWeight ?? planSet?.targetWeight ?? set.weight) || 0;
      set.minReps = Number(seed?.minReps ?? planSet?.minReps ?? set.reps) || 1;
      set.maxReps = Math.max(set.minReps, Number(seed?.maxReps ?? planSet?.maxReps ?? set.minReps) || set.minReps);
      set.targetRir = progressionPolicy.isRir(seed?.targetRir)
        ? seed.targetRir
        : (progressionPolicy.isRir(planSet?.targetRir) ? planSet.targetRir : null);
      set.progressionRole = seed?.progressionRole || planSet?.progressionRole || "independent";
      set.link = seed?.link !== undefined
        ? (seed.link ? cloneData(seed.link) : null)
        : (planSet?.link ? cloneData(planSet.link) : null);
      set.manualWeightOverride = Boolean(seed?.manualWeightOverride);
    }
    if (seed?.maxEffort === true && set.done && set.kind === "work" && set.rir === 0) {
      set.maxEffort = true;
    }
    return set;
  }

  function buildSessionEntry(exercise, index, options = {}) {
    const normalizedExercise = normalizeExercise(
      cloneData(exercise || {}),
      index
    );
    const plannedTotalSets = Math.max(
      1,
      Math.floor(
        Number(options.plannedTotalSets ?? normalizedExercise.sets) || 1
      )
    );
    const setCount = Math.max(
      0,
      Math.floor(
        Number(
          options.setCount ?? normalizedExercise.sets
        ) || 0
      )
    );
    const seedSets = Array.isArray(options.sets)
      ? options.sets
      : null;

    const sets = seedSets
      ? seedSets.map((s, sIdx) =>
          buildSessionSet(normalizedExercise, sIdx, s, s?.setId)
        )
      : Array.from({ length: setCount }, (_, sIdx) =>
          buildSessionSet(
            normalizedExercise,
            sIdx,
            options.legacySetsMap?.[`${index}-${sIdx}`] || null
          )
        );

    normalizedExercise.order = index;
    if (options.status !== "partial-replaced") {
      normalizedExercise.sets = sets.length;
    }

    return {
      entryId: options.entryId || createPlanId("entry"),
      order: index,
      origin: options.origin || "planned",
      status: options.status || "active",
      originExerciseId:
        options.originExerciseId !== undefined
          ? options.originExerciseId
          : normalizedExercise.id || null,
      replacedFromEntryId: options.replacedFromEntryId || null,
      plannedTotalSets,
      exercise: normalizedExercise,
      sets
    };
  }

  function isEntryNavigable(entry) {
    return Boolean(entry && entry.status !== "skipped");
  }

  function hasSessionPlan() {
    return Boolean(
      state.sessionPlan &&
      Array.isArray(state.sessionPlan.entries) &&
      state.sessionPlan.entries.length > 0
    );
  }

  function syncLegacyStateFromSessionPlan() {
    if (!hasSessionPlan()) {
      return;
    }

    const entries = state.sessionPlan.entries;
    const derivedSets = {};

    entries.forEach((entry, entryIndex) => {
      entry.order = entryIndex;
      if (entry.exercise) {
        entry.exercise.order = entryIndex;
      }
      (entry.sets || []).forEach((set, setIndex) => {
        set.order = setIndex;
        const legacySet = {
          weight: Number(set.weight) || 0,
          reps: Number(set.reps) || 0,
          kind: Object.hasOwn(progressionPolicy.setKinds, set.kind)
            ? set.kind
            : "work",
          rir: progressionPolicy.isRir(set.rir) ? set.rir : null,
          done: Boolean(set.done)
        };
        if (set.maxEffort === true) {
          legacySet.maxEffort = true;
        }
        derivedSets[`${entryIndex}-${setIndex}`] = legacySet;
      });
    });

    state.sets = derivedSets;

    if (state.activeEntryId === null) {
      state.activeExercise = -1;
      return;
    }

    const activeIdx = entries.findIndex(
      (entry) => entry.entryId === state.activeEntryId
    );
    if (activeIdx >= 0 && isEntryNavigable(entries[activeIdx])) {
      state.activeExercise = activeIdx;
      return;
    }

    const firstActiveIdx = entries.findIndex(
      (entry) => isEntryNavigable(entry)
    );
    if (firstActiveIdx >= 0) {
      state.activeEntryId = entries[firstActiveIdx].entryId;
      state.activeExercise = firstActiveIdx;
    } else {
      state.activeEntryId = null;
      state.activeExercise = -1;
    }
  }

  function createSessionPlanFromExercises(
    exerciseList,
    routineMeta = null,
    legacySetsMap = null,
    programContext = null
  ) {
    const normalizedProgramContext = programContext
      ? (window.JYMLog.programPeriodization?.normalizeProgramContext?.(programContext) || programContext)
      : null;
    const isDeload = Boolean(normalizedProgramContext?.isDeload);
    const effectiveExercises =
      isDeload && window.JYMLog.programPeriodization?.applyDeloadToExercises
        ? window.JYMLog.programPeriodization.applyDeloadToExercises(
            exerciseList,
            normalizedProgramContext.deloadConfig
          )
        : (Array.isArray(exerciseList) ? exerciseList : []);

    const entries = effectiveExercises.map(
      (exercise, index) =>
        buildSessionEntry(exercise, index, {
          origin: "planned",
          status: "active",
          legacySetsMap
        })
    );

    return {
      schemaVersion: 1,
      sourceRoutineId: String(
        routineMeta?.id ||
        state.routineId ||
        exerciseList?.[0]?.routineId ||
        "main"
      ),
      baseRoutineUpdatedAtMillis: getRoutineUpdatedAtMillis(routineMeta),
      baseRoutineFingerprint: computeRoutineFingerprint(exerciseList),
      modified: false,
      programContext: normalizedProgramContext || null,
      entries
    };
  }

  function ensureSessionPlan(options = {}) {
    if (hasSessionPlan()) {
      syncLegacyStateFromSessionPlan();
      return state.sessionPlan;
    }

    const activeRoutine =
      window.JYMLog.routines?.routines?.find(
        (item) => item.id === state.routineId
      ) || window.JYMLog.routines?.activeRoutine;

    state.sessionPlan = createSessionPlanFromExercises(
      exercises,
      activeRoutine,
      state.sets || {}
    );

    const legacyIndex = Number(state.activeExercise);
    const targetIndex =
      Number.isInteger(legacyIndex) &&
      legacyIndex >= 0 &&
      legacyIndex < state.sessionPlan.entries.length
        ? legacyIndex
        : 0;
    state.activeEntryId =
      state.sessionPlan.entries[targetIndex]?.entryId || null;

    syncLegacyStateFromSessionPlan();

    if (options.persist) {
      saveState();
    }

    return state.sessionPlan;
  }

  function getSessionPlan() {
    return hasSessionPlan() ? state.sessionPlan : null;
  }

  function getSessionEntries() {
    return hasSessionPlan() ? state.sessionPlan.entries : [];
  }

  function getActiveEntry() {
    if (!hasSessionPlan()) {
      return null;
    }
    if (!state.activeEntryId) {
      return null;
    }
    const found = state.sessionPlan.entries.find(
      (entry) =>
        entry.entryId === state.activeEntryId &&
        isEntryNavigable(entry)
    );
    return found || null;
  }

  function findNextActiveEntryId(fromIndex) {
    const entries = getSessionEntries();
    if (entries.length === 0) {
      return null;
    }
    for (let i = fromIndex + 1; i < entries.length; i += 1) {
      if (isEntryNavigable(entries[i])) {
        return entries[i].entryId;
      }
    }
    for (let i = 0; i < fromIndex; i += 1) {
      if (isEntryNavigable(entries[i])) {
        return entries[i].entryId;
      }
    }
    return null;
  }

  function getActiveWorkoutExercises() {
    if (!hasSessionPlan()) {
      return [...exercises];
    }
    return state.sessionPlan.entries
      .filter((entry) => entry.status !== "skipped")
      .map((entry) => entry.exercise);
  }

  let state =
    window.JYMLog.storage.load(
      createDefaultState()
    );

  const REST_TIMER_SCHEMA_VERSION =
  1;

  let restTimerId = null;
  let elapsedTimerId = null;
  let restTimerEndsAt = 0;
  let lastFinishedRestEndsAt = 0;

  function getRestTimerStorageKey() {
    const baseKey =
      window.JYMLog.config
        ?.storageKey ||
      "jym-log";

    const userId =
      window.JYMLog.storage
        ?.activeUserId ||
      "anonymous";

    return [
      baseKey,
      "rest-timer",
      userId
    ].join(":");
  }

  function readRestTimerSnapshot() {
    try {
      const savedValue =
        window.localStorage
          .getItem(
            getRestTimerStorageKey()
          );

      if (!savedValue) {
        return null;
      }

      const snapshot =
        JSON.parse(savedValue);

      if (
        snapshot?.schemaVersion !==
          REST_TIMER_SCHEMA_VERSION
      ) {
        return null;
      }

      return snapshot;
    } catch (error) {
      console.warn(
        "[JYM Log] 휴식 타이머를 불러오지 못했습니다.",
        error
      );

      return null;
    }
  }

  function writeRestTimerSnapshot(
    endsAt
  ) {
    const safeEndsAt =
      Number(endsAt) || 0;

    const workoutStartedAt =
      Number(state.startedAt) || 0;

    if (
      !state.started ||
      state.completed ||
      !workoutStartedAt ||
      safeEndsAt <= Date.now()
    ) {
      clearRestTimerSnapshot();
      return false;
    }

    try {
      window.localStorage
        .setItem(
          getRestTimerStorageKey(),
          JSON.stringify({
            schemaVersion:
              REST_TIMER_SCHEMA_VERSION,

            endsAt:
              safeEndsAt,

            workoutStartedAt,

            updatedAt:
              Date.now()
          })
        );

      return true;
    } catch (error) {
      console.warn(
        "[JYM Log] 휴식 타이머를 저장하지 못했습니다.",
        error
      );

      return false;
    }
  }

  function clearRestTimerSnapshot() {
    try {
      window.localStorage
        .removeItem(
          getRestTimerStorageKey()
        );
    } catch (error) {
      console.warn(
        "[JYM Log] 휴식 타이머 저장값을 삭제하지 못했습니다.",
        error
      );
    }
  }

  function isRestTimerSnapshotValid(
    snapshot
  ) {
    if (
      !snapshot ||
      !state.started ||
      state.completed
    ) {
      return false;
    }

    const snapshotStartedAt =
      Number(
        snapshot.workoutStartedAt
      ) || 0;

    const currentStartedAt =
      Number(state.startedAt) || 0;

    const snapshotEndsAt =
      Number(snapshot.endsAt) || 0;

    return (
      snapshotStartedAt > 0 &&
      snapshotStartedAt ===
        currentStartedAt &&
      snapshotEndsAt >
        Date.now()
    );
  }

  function clearRestTimerInterval() {
    if (restTimerId === null) {
      return;
    }

    window.clearInterval(
      restTimerId
    );

    restTimerId = null;
  }

  function getRestTimerRemaining() {
    if (!restTimerEndsAt) {
      return 0;
    }

    return Math.max(
      0,
      Math.ceil(
        (
          restTimerEndsAt -
          Date.now()
        ) / 1000
      )
    );
  }

  function hasActiveRestTimer() {
    return (
      getRestTimerRemaining() >
      0
    );
  }

  function saveState(options = {}) {
    const touchUpdatedAt =
      options.touchUpdatedAt !== false;

    if (touchUpdatedAt) {
      state.updatedAt = Date.now();
    }

    return window.JYMLog.storage.save(
      state
    );
  }

  function normalizeExercise(
    exercise,
    index
  ) {
    return progressionPolicy
      .normalizeRoutineExercise(
        exercise,
        {
          routineId:
            exercise?.routineId ||
            state?.routineId ||
            "main",
          index
        }
      );
  }

  function replaceExercises(
    nextExercises,
    persist = true
  ) {
    if (
      !Array.isArray(nextExercises) ||
      nextExercises.length === 0
    ) {
      throw new Error(
        "루틴에 하나 이상의 운동이 필요합니다."
      );
    }

    const normalizedExercises =
      nextExercises.map(
        normalizeExercise
      );

    exercises.splice(
      0,
      exercises.length,
      ...normalizedExercises
    );

    if (
      state.activeExercise >=
      exercises.length
    ) {
      state.activeExercise = 0;
    }

    if (!state.started) {
      state.routineId =
        normalizedExercises[0]
          ?.routineId ||
        state.routineId ||
        "main";
    }

    if (persist) {
      saveState();
    }

    return exercises;
  }

  function replaceState(
    nextState,
    persist = true,
    touchUpdatedAt = false
  ) {
    const normalizedState = {
      ...createDefaultState(),
      ...(nextState || {}),
      routineId:
        String(
          nextState?.routineId ||
          exercises[0]?.routineId ||
          "main"
        ),
      sets: {
        ...(nextState?.sets || {})
      },
      updatedAt:
        Number(
          nextState?.updatedAt
        ) || 0
    };

    Object.keys(state).forEach(
      (key) => {
        delete state[key];
      }
    );

    Object.assign(
      state,
      normalizedState
    );

    if (persist) {
      saveState({ touchUpdatedAt });
    }

    return state;
  }

  function activateUser(userId) {
      clearRestTimerInterval();
      stopElapsedTimer();

      restTimerEndsAt = 0;

    const userState =
      window.JYMLog.storage
        .activateUser(
          userId,
          createDefaultState()
        );

    replaceState(
      userState,
      false
    );

    return state;
  }

  function deactivateUser() {
    clearRestTimerInterval();
    stopElapsedTimer();

    restTimerEndsAt = 0;

    window.JYMLog.storage
      .deactivateUser();
  }

  function formatTime(seconds) {
    const safeSeconds =
      Math.max(
        0,
        Number(seconds) || 0
      );

    const minutes =
      Math.floor(
        safeSeconds / 60
      )
        .toString()
        .padStart(2, "0");

    const remainingSeconds =
      Math.floor(
        safeSeconds % 60
      )
        .toString()
        .padStart(2, "0");

    return `${minutes}:${remainingSeconds}`;
  }

  function getDefaultSetReps(
    exercise,
    setIndex
  ) {
    return Number(
      exercise?.setTargets?.[
        setIndex
      ] ??
      exercise?.min ??
      1
    ) || 1;
  }

  function createDefaultSet(
    exercise,
    setIndex
  ) {
    return {
      weight:
        exercise?.weight || 0,
      reps:
        getDefaultSetReps(
          exercise,
          setIndex
        ),
      kind: "work",
      rir: null,
      done: false
    };
  }

  function readSet(
    exerciseIndex,
    setIndex
  ) {
    if (hasSessionPlan()) {
      const entry = state.sessionPlan.entries[exerciseIndex];
      const planSet = entry?.sets?.[setIndex];
      if (planSet) {
        return planSet;
      }
      return createDefaultSet(
        entry?.exercise,
        setIndex
      );
    }

    const key =
      `${exerciseIndex}-${setIndex}`;

    if (state.sets?.[key]) {
      return state.sets[key];
    }

    return createDefaultSet(
      exercises[exerciseIndex],
      setIndex
    );
  }

  function getSet(
    exerciseIndex,
    setIndex
  ) {
    if (hasSessionPlan()) {
      const entry = state.sessionPlan.entries[exerciseIndex];
      if (entry) {
        if (!entry.sets[setIndex]) {
          entry.sets[setIndex] = buildSessionSet(
            entry.exercise,
            setIndex
          );
          syncLegacyStateFromSessionPlan();
          saveState();
        }
        return entry.sets[setIndex];
      }
    }

    const key =
      `${exerciseIndex}-${setIndex}`;

    if (!state.sets[key]) {
      state.sets[key] =
        createDefaultSet(
          exercises[exerciseIndex],
          setIndex
        );

      saveState();
    }

    return state.sets[key];
  }

  function normalizeSetFieldValue(
    field,
    value
  ) {
    const numericValue =
      Number(value);

    if (
      !Number.isFinite(
        numericValue
      )
    ) {
      throw new Error(
        "올바른 숫자를 입력해 주세요."
      );
    }

    if (field === "weight") {
      if (
        numericValue < 0 ||
        numericValue > 1000
      ) {
        throw new Error(
          "중량은 0~1000kg 사이로 입력해 주세요."
        );
      }

      return Math.round(
        numericValue * 100
      ) / 100;
    }

    if (field === "reps") {
      if (
        !Number.isInteger(
          numericValue
        ) ||
        numericValue < 0 ||
        numericValue > 100
      ) {
        throw new Error(
          "반복 수는 0~100 사이의 정수로 입력해 주세요."
        );
      }

      return numericValue;
    }

    throw new Error(
      "수정할 세트 항목을 확인할 수 없습니다."
    );
  }

  function validateSet(set) {
    const weight =
      Number(set?.weight);

    const reps =
      Number(set?.reps);

    if (
      !Number.isFinite(weight) ||
      weight < 0 ||
      weight > 1000
    ) {
      return {
        valid: false,
        message:
          "중량은 0kg 이상으로 입력해 주세요."
      };
    }

    if (
      !Number.isInteger(reps) ||
      reps < 1 ||
      reps > 100
    ) {
      return {
        valid: false,
        message:
          "세트 완료 전 반복 수를 1회 이상 입력해 주세요."
      };
    }

    return {
      valid: true,
      message: ""
    };
  }

  function recalculateActualLinkedSets(entry, sourcePlanSetId, actualWeight) {
    if (!entry || !sourcePlanSetId || !Array.isArray(entry.sets)) {
      return [];
    }
    const updatedSetIndices = [];
    entry.sets.forEach((candidate, idx) => {
      if (
        !candidate?.link ||
        candidate.link.sourceSetId !== sourcePlanSetId ||
        candidate.link.basis !== "actual" ||
        candidate.done ||
        candidate.manualWeightOverride
      ) {
        return;
      }
      const nextWeight = progressionPolicy.computeLinkedWeight(
        actualWeight,
        candidate.link,
        entry.exercise || {}
      );
      if (candidate.weight !== nextWeight) {
        candidate.weight = nextWeight;
        updatedSetIndices.push(idx);
      }
    });
    return updatedSetIndices;
  }

  function updateSet(
    exerciseIndex,
    setIndex,
    field,
    value
  ) {
    const set = getSet(
      exerciseIndex,
      setIndex
    );

    const normalized = normalizeSetFieldValue(field,value);
    const changed = normalized !== set[field];
    if (changed) delete set.maxEffort;
    set[field] = normalized;

    if (field === "weight" && hasSessionPlan()) {
      const entry = state.sessionPlan.entries[exerciseIndex];
      if (changed && set.link) {
        set.manualWeightOverride = true;
      }
      if (entry && set.planSetId) {
        recalculateActualLinkedSets(entry, set.planSetId, normalized);
      }
    }

    /*
    * 완료된 세트의 값을 무효한 값으로 바꾸면
    * 완료 상태를 자동 해제합니다.
    */
    if (
      set.done &&
      !validateSet(set).valid
    ) {
      set.done = false;
    }

    syncLegacyStateFromSessionPlan();
    saveState();

    return set;
  }

  function updateSetDetail(exerciseIndex, setIndex, field, value) {
    const targetExercise = hasSessionPlan()
      ? state.sessionPlan.entries[exerciseIndex]?.exercise
      : exercises[exerciseIndex];
    const targetSetCount = hasSessionPlan()
      ? (state.sessionPlan.entries[exerciseIndex]?.sets?.length || 0)
      : (targetExercise?.sets || 0);
    if (!Number.isInteger(setIndex) || setIndex < 0 || !targetExercise ||
        setIndex >= targetSetCount || state.completed) {
      throw new Error("수정할 수 없는 세트입니다.");
    }
    const validKind = field === "kind" && typeof value === "string" && Object.hasOwn(progressionPolicy.setKinds, value);
    const validRir = field === "rir" && (value === null || progressionPolicy.isRir(value));
    const set = getSet(exerciseIndex, setIndex);
    const validAssessment = field === "maxEffort" && typeof value === "boolean" &&
      setIndex === targetSetCount - 1 && set.kind === "work" && set.rir === 0 &&
      targetExercise.progressionPolicy?.recommendationMode === "adaptive";
    if (validKind || validRir || validAssessment) {
      set[field] = value;
      if (set.kind !== "work" || set.rir !== 0 || !set.maxEffort) delete set.maxEffort;
      syncLegacyStateFromSessionPlan();
      saveState();
      return set;
    }
    throw new Error("세트 유형 또는 RIR을 확인해 주세요.");
  }

  function toggleSetDone(
    exerciseIndex,
    setIndex
  ) {
    const set = getSet(
      exerciseIndex,
      setIndex
    );

    /*
    * 이미 완료된 세트는 검증 없이
    * 완료 취소할 수 있어야 합니다.
    */
    if (set.done) {
      set.done = false;
      syncLegacyStateFromSessionPlan();
      saveState();

      return false;
    }

    const validation =
      validateSet(set);

    if (!validation.valid) {
      throw new Error(
        validation.message
      );
    }

    set.done = true;
    syncLegacyStateFromSessionPlan();
    saveState();

    return true;
  }

  function setActiveEntryById(entryId) {
    if (!hasSessionPlan()) {
      return false;
    }
    const index = state.sessionPlan.entries.findIndex(
      (entry) => entry.entryId === entryId && isEntryNavigable(entry)
    );
    if (index < 0) {
      return false;
    }
    state.activeEntryId = entryId;
    state.activeExercise = index;
    saveState();
    return true;
  }

  function setActiveExercise(
    exerciseIndex
  ) {
    if (hasSessionPlan()) {
      const entry = state.sessionPlan.entries[exerciseIndex];
      if (isEntryNavigable(entry)) {
        state.activeEntryId = entry.entryId;
        state.activeExercise = exerciseIndex;
        saveState();
        return;
      }
    }
    state.activeExercise =
      exerciseIndex;
    saveState();
  }

  function assertEditableWorkout() {
    if (!state.started || state.completed) {
      throw new Error("진행 중인 운동에서만 구성을 변경할 수 있습니다.");
    }
    ensureSessionPlan();
  }

  function moveSessionEntry(entryId, direction) {
    assertEditableWorkout();
    const entries = state.sessionPlan.entries;
    const index = entries.findIndex((entry) => entry.entryId === entryId);
    const step = direction < 0 ? -1 : 1;
    const targetIndex = index + step;
    if (index < 0 || targetIndex < 0 || targetIndex >= entries.length) {
      return false;
    }

    const [moved] = entries.splice(index, 1);
    entries.splice(targetIndex, 0, moved);
    state.sessionPlan.modified = true;
    syncLegacyStateFromSessionPlan();
    saveState();
    return true;
  }

  function reorderSessionEntry(entryId, targetIndex) {
    assertEditableWorkout();
    const entries = state.sessionPlan.entries;
    const sourceIndex = entries.findIndex((entry) => entry.entryId === entryId);
    if (sourceIndex < 0) {
      return false;
    }
    const numericTarget = Math.floor(Number(targetIndex));
    if (!Number.isFinite(numericTarget)) {
      return false;
    }
    const clampedTarget = Math.max(0, Math.min(entries.length - 1, numericTarget));
    if (clampedTarget === sourceIndex) {
      return false;
    }
    const [moved] = entries.splice(sourceIndex, 1);
    entries.splice(clampedTarget, 0, moved);
    state.sessionPlan.modified = true;
    syncLegacyStateFromSessionPlan();
    saveState();
    return true;
  }

  function toggleSkipSessionEntry(entryId, options = {}) {
    assertEditableWorkout();
    const entries = state.sessionPlan.entries;
    const index = entries.findIndex((entry) => entry.entryId === entryId);
    if (index < 0) {
      throw new Error("대상 운동을 찾을 수 없습니다.");
    }

    const entry = entries[index];
    if (entry.status === "partial-replaced") {
      throw new Error("완료 세트가 보존된 부분 교체 항목은 건너뛸 수 없습니다.");
    }

    if (entry.status === "skipped") {
      entry.status = "active";
      if (!state.activeEntryId) {
        state.activeEntryId = entry.entryId;
      }
      state.sessionPlan.modified = true;
      syncLegacyStateFromSessionPlan();
      saveState();
      return { changed: true, status: "active", activeEntryId: state.activeEntryId };
    }

    const completedCount = (entry.sets || []).filter((s) => Boolean(s?.done)).length;
    if (completedCount > 0 && !options.force) {
      return {
        changed: false,
        needsConfirm: true,
        completedCount
      };
    }

    entry.status = "skipped";
    if (state.activeEntryId === entry.entryId) {
      state.activeEntryId = findNextActiveEntryId(index);
    }
    state.sessionPlan.modified = true;
    syncLegacyStateFromSessionPlan();
    saveState();
    return {
      changed: true,
      status: "skipped",
      activeEntryId: state.activeEntryId
    };
  }

  function addSessionEntry(exerciseInput, options = {}) {
    assertEditableWorkout();
    const entries = state.sessionPlan.entries;
    const insertAfterIndex = options.insertAfterEntryId
      ? entries.findIndex((item) => item.entryId === options.insertAfterEntryId)
      : entries.length - 1;
    const insertIndex =
      insertAfterIndex >= 0 ? insertAfterIndex + 1 : entries.length;

    const newEntry = buildSessionEntry(exerciseInput, insertIndex, {
      origin: "added",
      status: "active",
      originExerciseId: null,
      replacedFromEntryId: null
    });

    entries.splice(insertIndex, 0, newEntry);
    state.activeEntryId = newEntry.entryId;
    state.sessionPlan.modified = true;
    syncLegacyStateFromSessionPlan();
    saveState();
    return newEntry;
  }

  function removeSessionEntry(entryId, options = {}) {
    assertEditableWorkout();
    const entries = state.sessionPlan.entries;
    const index = entries.findIndex((item) => item.entryId === entryId);
    if (index < 0) {
      throw new Error("삭제할 운동을 찾을 수 없습니다.");
    }

    const entry = entries[index];
    if (entry.origin !== "added") {
      throw new Error("예정된 운동은 삭제 대신 건너뛰기를 사용해 주세요.");
    }

    const completedCount = (entry.sets || []).filter((s) => Boolean(s?.done)).length;
    if (completedCount > 0 && !options.force) {
      return {
        changed: false,
        needsConfirm: true,
        completedCount
      };
    }

    entries.splice(index, 1);
    if (state.activeEntryId === entry.entryId) {
      state.activeEntryId = findNextActiveEntryId(Math.max(-1, index - 1));
    }
    state.sessionPlan.modified = true;
    syncLegacyStateFromSessionPlan();
    saveState();
    return {
      changed: true,
      activeEntryId: state.activeEntryId
    };
  }

  function replaceSessionEntry(entryId, replacementInput) {
    assertEditableWorkout();
    const entries = state.sessionPlan.entries;
    const index = entries.findIndex((item) => item.entryId === entryId);
    if (index < 0) {
      throw new Error("교체할 운동을 찾을 수 없습니다.");
    }

    const entry = entries[index];
    if (entry.status === "partial-replaced") {
      throw new Error("이미 부분 교체로 보존된 항목입니다.");
    }

    const completedSets = (entry.sets || []).filter((s) => Boolean(s?.done));
    const originalPlannedSets = Math.max(
      1,
      Number(entry.plannedTotalSets || entry.exercise?.sets || entry.sets?.length) || 1
    );

    if (completedSets.length === 0) {
      const replacedEntry = buildSessionEntry(replacementInput, index, {
        entryId: entry.entryId,
        origin: "replaced",
        status: "active",
        originExerciseId: entry.originExerciseId || entry.exercise?.id || null,
        replacedFromEntryId: entry.replacedFromEntryId || null,
        plannedTotalSets: Math.max(
          1,
          Number(replacementInput?.sets ?? originalPlannedSets) || 1
        )
      });
      entries[index] = replacedEntry;
      state.activeEntryId = replacedEntry.entryId;
      state.sessionPlan.modified = true;
      syncLegacyStateFromSessionPlan();
      saveState();
      return { mode: "replaced", entry: replacedEntry, preservedEntry: null };
    }

    // 부분 교체: 완료 세트는 기존 항목에 그대로 보존하고 남은 세트로 대체 항목을 생성한다.
    const remainingSetCount = Math.max(
      1,
      Number(
        replacementInput?.sets ??
        Math.max(1, originalPlannedSets - completedSets.length)
      ) || 1
    );
    entry.status = "partial-replaced";
    entry.sets = completedSets.map((set, sIdx) => ({
      ...set,
      order: sIdx
    }));

    const replacementEntry = buildSessionEntry(replacementInput, index + 1, {
      origin: "replaced",
      status: "active",
      originExerciseId: entry.originExerciseId || entry.exercise?.id || null,
      replacedFromEntryId: entry.entryId,
      plannedTotalSets: originalPlannedSets,
      setCount: remainingSetCount
    });

    entries.splice(index + 1, 0, replacementEntry);
    state.activeEntryId = replacementEntry.entryId;
    state.sessionPlan.modified = true;
    syncLegacyStateFromSessionPlan();
    saveState();
    return {
      mode: "partial-replaced",
      entry: replacementEntry,
      preservedEntry: entry
    };
  }

  function addSessionSet(entryId, options = {}) {
    assertEditableWorkout();
    const entries = state.sessionPlan.entries;
    const entry = entries.find((item) => item.entryId === entryId);
    if (!entry) {
      throw new Error("세트를 추가할 운동을 찾을 수 없습니다.");
    }
    if (entry.status !== "active") {
      throw new Error("활성 상태의 운동에만 세트를 추가할 수 있습니다.");
    }
    if (!Array.isArray(entry.sets)) {
      entry.sets = [];
    }
    if (entry.sets.length >= 20) {
      throw new Error("세트는 운동당 최대 20개까지 추가할 수 있습니다.");
    }
    const lastSet = entry.sets[entry.sets.length - 1] || null;
    const nextIndex = entry.sets.length;
    const newSet = buildSessionSet(entry.exercise, nextIndex, {
      weight: options.weight ?? lastSet?.weight ?? entry.exercise?.weight ?? 0,
      reps: options.reps ?? lastSet?.reps ?? entry.exercise?.min ?? 1,
      kind: options.kind ?? lastSet?.kind ?? "work",
      rir: null,
      done: false
    });
    entry.sets.push(newSet);
    if (entry.exercise) {
      entry.exercise.sets = entry.sets.length;
    }
    state.sessionPlan.modified = true;
    syncLegacyStateFromSessionPlan();
    saveState();
    return newSet;
  }

  function addOptionalBackoffSet(entryId) {
    assertEditableWorkout();
    const entries = state.sessionPlan.entries;
    const entry = entries.find((item) => item.entryId === entryId);
    if (!entry || entry.status !== "active") {
      throw new Error("백오프 세트를 추가할 활성 운동을 찾을 수 없습니다.");
    }
    const autoregApi = window.JYMLog.autoregProgression;
    const mainWeight = Number(entry.exercise?.weight) || 0;
    const spec = autoregApi?.buildOptionalBackoffSet
      ? autoregApi.buildOptionalBackoffSet(mainWeight, entry.exercise, 0.75)
      : {
          kind: "backoff",
          targetWeight: progressionPolicy.snapWeightToEquipment(mainWeight * 0.75, entry.exercise),
          minReps: 8,
          maxReps: 10,
          reps: 8,
          targetRir: 2
        };
    if (!Array.isArray(entry.sets)) {
      entry.sets = [];
    }
    if (entry.sets.length >= 20) {
      throw new Error("세트는 운동당 최대 20개까지 추가할 수 있습니다.");
    }
    const newSet = buildSessionSet(entry.exercise, entry.sets.length, {
      weight: spec.targetWeight,
      reps: spec.minReps,
      kind: "backoff",
      rir: null,
      done: false,
      target: {
        weight: spec.targetWeight,
        minReps: spec.minReps,
        maxReps: spec.maxReps,
        rir: spec.targetRir ?? 2
      }
    });
    newSet.optional = true;
    entry.sets.push(newSet);
    if (entry.exercise) {
      entry.exercise.sets = entry.sets.length;
    }
    state.sessionPlan.modified = true;
    syncLegacyStateFromSessionPlan();
    saveState();
    return newSet;
  }

  function insertWarmupSets(entryId, warmupSets, options = {}) {
    assertEditableWorkout();
    const entries = state.sessionPlan.entries;
    const entry = entries.find((item) => item.entryId === entryId);
    if (!entry) {
      throw new Error("워밍업 세트를 추가할 운동을 찾을 수 없습니다.");
    }
    if (entry.status !== "active") {
      throw new Error("활성 상태의 운동에만 워밍업 세트를 추가할 수 있습니다.");
    }
    if (!Array.isArray(warmupSets) || warmupSets.length === 0) {
      throw new Error("추가할 워밍업 세트가 없습니다.");
    }
    if (!Array.isArray(entry.sets)) {
      entry.sets = [];
    }
    const mode = options.mode === "prepend" ? "prepend" : "replace";
    const existingWarmups = entry.sets.filter((item) => item?.kind === "warmup");
    const remainingSets = mode === "replace"
      ? entry.sets.filter((item) => item?.kind !== "warmup")
      : [...entry.sets];
    if (remainingSets.length + warmupSets.length > 20) {
      throw new Error("세트는 운동당 최대 20개까지 추가할 수 있습니다.");
    }
    const isPerSet = entry.exercise?.setMode === "per-set";
    const createdSets = warmupSets.map((item, idx) => {
      const weight = Math.max(0, Math.min(1000, Math.round((Number(item?.weight) || 0) * 100) / 100));
      const reps = Math.max(1, Math.min(100, Math.floor(Number(item?.reps) || 1)));
      const set = {
        setId: createPlanId("set"),
        order: idx,
        weight,
        reps,
        kind: "warmup",
        rir: null,
        done: false,
        target: {
          weight,
          minReps: reps,
          maxReps: reps,
          rir: null
        },
        progression: null
      };
      if (isPerSet) {
        set.planSetId = null;
        set.targetWeight = weight;
        set.minReps = reps;
        set.maxReps = reps;
        set.targetRir = null;
        set.progressionRole = "excluded";
        set.link = null;
        set.manualWeightOverride = false;
      }
      return set;
    });
    entry.sets = [...createdSets, ...remainingSets];
    if (entry.exercise) {
      entry.exercise.sets = entry.sets.length;
    }
    state.sessionPlan.modified = true;
    syncLegacyStateFromSessionPlan();
    saveState();
    return {
      insertedCount: createdSets.length,
      replacedCount: mode === "replace" ? existingWarmups.length : 0,
      totalSets: entry.sets.length,
      sets: cloneData(createdSets)
    };
  }

  function removeSessionSet(entryId, setId, options = {}) {
    assertEditableWorkout();
    const entries = state.sessionPlan.entries;
    const entry = entries.find((item) => item.entryId === entryId);
    if (!entry) {
      throw new Error("세트를 삭제할 운동을 찾을 수 없습니다.");
    }
    if (entry.status !== "active") {
      throw new Error("보존되거나 건너뛴 종목의 세트는 삭제할 수 없습니다.");
    }
    if (!Array.isArray(entry.sets) || entry.sets.length <= 1) {
      throw new Error("최소 1세트는 남겨 두어야 합니다.");
    }
    const setIndex = entry.sets.findIndex((item) => item.setId === setId);
    if (setIndex < 0) {
      throw new Error("삭제할 세트를 찾을 수 없습니다.");
    }
    const targetSet = entry.sets[setIndex];
    if (targetSet.done && !options.force) {
      return {
        changed: false,
        needsConfirm: true,
        set: cloneData(targetSet),
        setNumber: setIndex + 1
      };
    }
    entry.sets.splice(setIndex, 1);
    if (entry.exercise) {
      entry.exercise.sets = entry.sets.length;
    }
    state.sessionPlan.modified = true;
    syncLegacyStateFromSessionPlan();
    saveState();
    return {
      changed: true,
      removedSetId: setId,
      remainingCount: entry.sets.length
    };
  }

  function moveSessionSet(entryId, setId, direction) {
    assertEditableWorkout();
    const entries = state.sessionPlan.entries;
    const entry = entries.find((item) => item.entryId === entryId);
    if (!entry || entry.status !== "active" || !Array.isArray(entry.sets)) {
      return false;
    }
    const index = entry.sets.findIndex((item) => item.setId === setId);
    const step = direction < 0 ? -1 : 1;
    const targetIndex = index + step;
    if (index < 0 || targetIndex < 0 || targetIndex >= entry.sets.length) {
      return false;
    }
    const [moved] = entry.sets.splice(index, 1);
    entry.sets.splice(targetIndex, 0, moved);
    state.sessionPlan.modified = true;
    syncLegacyStateFromSessionPlan();
    saveState();
    return true;
  }

  function reorderSessionSet(entryId, setId, targetIndex) {
    assertEditableWorkout();
    const entries = state.sessionPlan.entries;
    const entry = entries.find((item) => item.entryId === entryId);
    if (!entry || entry.status !== "active" || !Array.isArray(entry.sets)) {
      return false;
    }
    const sourceIndex = entry.sets.findIndex((item) => item.setId === setId);
    if (sourceIndex < 0) {
      return false;
    }
    const numericTarget = Math.floor(Number(targetIndex));
    if (!Number.isFinite(numericTarget)) {
      return false;
    }
    const clampedTarget = Math.max(
      0,
      Math.min(entry.sets.length - 1, numericTarget)
    );
    if (clampedTarget === sourceIndex) {
      return false;
    }
    const [moved] = entry.sets.splice(sourceIndex, 1);
    entry.sets.splice(clampedTarget, 0, moved);
    state.sessionPlan.modified = true;
    syncLegacyStateFromSessionPlan();
    saveState();
    return true;
  }

  function sanitizeExerciseForRoutinePlan(exercise, targetSets, orderIndex, entrySets = null) {
    const clean = cloneData(exercise || {});
    const safeSets = Math.max(1, Math.floor(Number(targetSets) || 1));
    clean.sets = safeSets;
    clean.order = orderIndex;
    delete clean.done;

    if (clean.setMode === "per-set") {
      let rawPlans = [];
      if (Array.isArray(entrySets) && entrySets.length > 0 && entrySets.length === safeSets) {
        rawPlans = entrySets.map((s, idx) => ({
          planSetId: s.planSetId || `pset-${idx + 1}`,
          kind: s.kind || "work",
          progressionRole: s.progressionRole || (s.kind === "warmup" ? "excluded" : s.link ? "follow" : "independent"),
          targetWeight: Number(s.targetWeight ?? s.weight ?? clean.weight) || 0,
          minReps: Number(s.minReps ?? clean.min ?? 1) || 1,
          maxReps: Number(s.maxReps ?? clean.max ?? s.minReps ?? clean.min ?? 1) || 1,
          targetRir: progressionPolicy.isRir(s.targetRir) ? s.targetRir : null,
          link: s.link ? cloneData(s.link) : null
        }));
      } else if (Array.isArray(clean.setPlans) && clean.setPlans.length > 0) {
        const base = clean.setPlans;
        const pad = base[base.length - 1];
        rawPlans = Array.from({ length: safeSets }, (_, idx) => {
          const item = base[idx] || { ...pad, planSetId: `pset-${idx + 1}` };
          return cloneData(item);
        });
      }
      if (rawPlans.length > 0) {
        clean.setPlans = progressionPolicy.normalizeSetPlans(rawPlans, clean);
      }
    }

    const resizeTargets = (arr, fallback) => {
      const base = Array.isArray(arr) && arr.length > 0 ? arr : [fallback];
      const pad = Number(base[base.length - 1]) || fallback;
      return Array.from({ length: safeSets }, (_, idx) => Number(base[idx] ?? pad) || fallback);
    };
    const fallbackReps = Number(clean.min || clean.max || 1) || 1;
    if (Array.isArray(clean.setTargets)) {
      clean.setTargets = resizeTargets(clean.setTargets, fallbackReps);
    }
    if (clean.progressionPolicy && Array.isArray(clean.progressionPolicy.stages)) {
      clean.progressionPolicy.stages = clean.progressionPolicy.stages.map((stage) => ({
        ...stage,
        setTargets: resizeTargets(stage?.setTargets, fallbackReps)
      }));
    }
    if (Array.isArray(clean.plannedReps)) {
      clean.plannedReps = resizeTargets(clean.plannedReps, fallbackReps);
    }

    return normalizeExercise(clean, orderIndex);
  }

  function buildRoutineUpdatePreview(originalRoutine = null) {
    const plan = getSessionPlan();
    const fallbackExercises = Array.isArray(originalRoutine?.exercises)
      ? originalRoutine.exercises
      : exercises;

    if (!plan) {
      return {
        hasChanges: false,
        changes: [],
        nextExercises: fallbackExercises.map((ex, idx) =>
          sanitizeExerciseForRoutinePlan(ex, ex.sets, idx)
        )
      };
    }

    const entries = plan.entries || [];
    const partialParentIds = new Set(
      entries
        .filter(
          (entry) =>
            entry.status === "partial-replaced"
        )
        .map((entry) => entry.entryId)
    );
    const parentById = new Map(entries.map((entry) => [entry.entryId, entry]));
    const originalById = new Map(
      fallbackExercises.map((ex) => [String(ex?.id || ""), ex])
    );

    const nextExercises = [];
    const changes = [];

    entries.forEach((entry) => {
      // 부분 교체 부모 항목은 자식 대체 항목과 1종목으로 합쳐 중복 저장을 방지한다.
      if (
        entry.status === "partial-replaced" &&
        entries.some((child) => child.replacedFromEntryId === entry.entryId)
      ) {
        return;
      }

      const isPartialChild =
        entry.replacedFromEntryId &&
        partialParentIds.has(entry.replacedFromEntryId);

      const targetSetCount = isPartialChild
        ? Math.max(
            1,
            Number(
              entry.plannedTotalSets ||
              parentById.get(entry.replacedFromEntryId)?.plannedTotalSets ||
              entry.exercise?.sets
            ) || 1
          )
        : entry.status === "skipped"
          ? Math.max(
              1,
              Number(entry.plannedTotalSets || entry.exercise?.sets) || 1
            )
          : Math.max(
              1,
              Number(entry.exercise?.sets || entry.sets?.length) || 1
            );

      const plannedExercise = sanitizeExerciseForRoutinePlan(
        entry.exercise,
        targetSetCount,
        nextExercises.length,
        isPartialChild || entry.status === "skipped" ? null : entry.sets
      );
      nextExercises.push(plannedExercise);

      if (isPartialChild) {
        const parent = parentById.get(entry.replacedFromEntryId);
        changes.push({
          type: "partial-replace",
          entryId: entry.entryId,
          before: `${parent?.exercise?.name || "이전 종목"} · ${targetSetCount}세트`,
          after: `${plannedExercise.name} · ${targetSetCount}세트 (부분 교체 → 1종목으로 정리)`
        });
      } else if (entry.origin === "replaced") {
        const originEx = entry.originExerciseId
          ? originalById.get(String(entry.originExerciseId))
          : null;
        changes.push({
          type: "replace",
          entryId: entry.entryId,
          before: originEx ? `${originEx.name} · ${originEx.sets}세트` : "기존 종목",
          after: `${plannedExercise.name} · ${plannedExercise.sets}세트`
        });
      } else if (entry.origin === "added") {
        changes.push({
          type: "add",
          entryId: entry.entryId,
          before: null,
          after: `${plannedExercise.name} · ${plannedExercise.sets}세트 추가`
        });
      } else if (entry.status === "skipped") {
        changes.push({
          type: "skipped-kept",
          entryId: entry.entryId,
          before: `${plannedExercise.name}`,
          after: "유지 (오늘 건너뜀)"
        });
      } else if (entry.origin === "planned" && entry.status === "active") {
        const originEx = entry.originExerciseId
          ? originalById.get(String(entry.originExerciseId))
          : null;
        if (originEx && Number(originEx.sets) !== Number(plannedExercise.sets)) {
          changes.push({
            type: "sets-changed",
            entryId: entry.entryId,
            before: `${plannedExercise.name} · ${originEx.sets}세트`,
            after: `${plannedExercise.name} · ${plannedExercise.sets}세트`
          });
        }
      }
    });

    const originalOrderIds = fallbackExercises.map((ex) => String(ex?.id || ""));
    const nextOrderIds = nextExercises
      .map((ex) => String(ex?.id || ""))
      .filter((id) => originalOrderIds.includes(id));
    const filteredOriginalOrder = originalOrderIds.filter((id) =>
      nextOrderIds.includes(id)
    );
    if (
      nextOrderIds.length === filteredOriginalOrder.length &&
      nextOrderIds.some((id, idx) => id !== filteredOriginalOrder[idx])
    ) {
      changes.push({
        type: "reorder",
        entryId: null,
        before: "기존 순서",
        after: nextExercises.map((ex) => ex.name).join(" → ")
      });
    }

    return {
      hasChanges: Boolean(plan.modified || changes.length > 0),
      changes,
      nextExercises
    };
  }

  function beginWorkout(
    context = {}
  ) {
    /*
    * 이미 운동 중이면 시작 시점의
    * 루틴·일정 스냅샷을 덮어쓰지 않습니다.
    */
    if (
      state.started &&
      !state.completed
    ) {
      ensureSessionPlan();
      return state;
    }

    stopRestTimer();
    stopElapsedTimer();

    if (state.completed) {
      replaceState(
        createDefaultState(),
        false
      );
    }

    const activeRoutine =
      window.JYMLog.routines
        ?.activeRoutine;

    const routineId =
      String(
        context.routineId ||
        activeRoutine?.id ||
        exercises[0]?.routineId ||
        state.routineId ||
        "main"
      );

    state.routineId =
      routineId;

    state.routineName =
      String(
        context.routineName ||
        activeRoutine?.name ||
        "운동 루틴"
      );

    state.routineCode =
      String(
        context.routineCode ||
        activeRoutine?.code ||
        routineId
      );

    state.scheduledDate =
      context.scheduledDate ||
      null;

    state.scheduleSource =
      String(
        context.scheduleSource ||
        "manual"
      );

    state.scheduledType =
      String(
        context.scheduledType ||
        "manual"
      );

    state.scheduledRoutineId =
      context.scheduledRoutineId ||
      null;

    state.scheduledRoutineName =
      context.scheduledRoutineName ||
      null;

    state.overrideRoutineId =
      context.overrideRoutineId ||
      null;

    state.overrideRoutineName =
      context.overrideRoutineName ||
      null;

    state.started = true;
    state.completed = false;
    state.completedAt = null;

    if (!state.startedAt) {
      state.startedAt =
        Date.now();
    }

    const sourceRoutine =
      window.JYMLog.routines?.routines?.find(
        (item) => item.id === routineId
      ) || activeRoutine;
    const resolvedProgramContext =
      context.programContext !== undefined
        ? context.programContext
        : (window.JYMLog.routines?.getProgramContextForRoutine?.(routineId) || null);
    state.sessionPlan = createSessionPlanFromExercises(
      exercises,
      sourceRoutine,
      null,
      resolvedProgramContext
    );
    state.activeEntryId =
      state.sessionPlan.entries[0]?.entryId || null;
    syncLegacyStateFromSessionPlan();

    saveState();

    return state;
  }

  function finishWorkout(reason = null) {
    const validation =
      validateWorkoutCompletion(
        state
      );

    if (!validation.valid) {
      throw new Error(
        validation.message
      );
    }

    /*
    * 이미 완료된 운동은 완료 시각을
    * 다시 덮어쓰지 않습니다.
    */
    if (state.completed) {
      return state;
    }

    state.stopReason = ["pain","fatigue","time","other"].includes(reason) ? reason : null;
    state.completed = true;

    if (!state.completedAt) {
      state.completedAt =
        Date.now();
    }

    stopRestTimer();
    stopElapsedTimer();

    saveState();

    return state;
  }

  function setFatigue(value) {
    state.fatigue = Number(value);
    saveState();
  }

  function getTotalPlannedSetCount() {
    if (hasSessionPlan()) {
      return state.sessionPlan.entries
        .filter((entry) => entry.status !== "skipped")
        .reduce(
          (total, entry) => total + (entry.sets?.length || 0),
          0
        );
    }

    return exercises.reduce(
      (total, exercise) =>
        total +
        Math.max(
          0,
          Math.floor(
            Number(exercise?.sets) || 0
          )
        ),
      0
    );
  }

  function getActiveSetEntries(
    targetState = state
  ) {
    if (
      targetState?.sessionPlan &&
      Array.isArray(targetState.sessionPlan.entries) &&
      targetState.sessionPlan.entries.length > 0
    ) {
      const activeEntries = [];
      targetState.sessionPlan.entries.forEach((entry) => {
        if (entry?.status === "skipped") {
          return;
        }
        (entry?.sets || []).forEach((set) => {
          if (set) {
            activeEntries.push(set);
          }
        });
      });
      return activeEntries;
    }

    const setsMap =
      targetState?.sets || {};

    if (
      !Array.isArray(exercises) ||
      exercises.length === 0
    ) {
      return Object.values(setsMap);
    }

    const activeEntries = [];

    exercises.forEach(
      (exercise, exerciseIndex) => {
        const setCount = Math.max(
          0,
          Math.floor(
            Number(exercise?.sets) || 0
          )
        );

        for (
          let setIndex = 0;
          setIndex < setCount;
          setIndex += 1
        ) {
          const entry =
            setsMap[
              `${exerciseIndex}-${setIndex}`
            ];

          if (entry) {
            activeEntries.push(entry);
          }
        }
      }
    );

    return activeEntries;
  }

  function getCompletedSetCount(
    targetState = state
  ) {
    return getActiveSetEntries(
      targetState
    ).filter(
      (set) => Boolean(set?.done)
    ).length;
  }

  function getTotalVolume(
    targetState = state
  ) {
    return Math.round(
      getActiveSetEntries(targetState)
        .filter((set) =>
          Boolean(set?.done)
        )
        .reduce(
          (total, set) => {
            const weight =
              Number(set.weight) || 0;
            const reps =
              Number(set.reps) || 0;

            return total +
              weight * reps;
          },
          0
        )
    );
  }

  function validateWorkoutCompletion(
    targetState = state
  ) {
    const startedAt =
      Number(
        targetState?.startedAt
      );

    if (
      !targetState?.started ||
      !Number.isFinite(startedAt) ||
      startedAt <= 0
    ) {
      return {
        valid: false,
        message:
          "먼저 운동을 시작해 주세요.",
        completedSetCount: 0
      };
    }

    const completedSets =
      getActiveSetEntries(
        targetState
      ).filter(
        (set) =>
          Boolean(set?.done)
      );

    if (
      completedSets.length === 0
    ) {
      return {
        valid: false,
        message:
          "완료한 세트가 없습니다. 한 세트 이상 완료해 주세요.",
        completedSetCount: 0
      };
    }

    const invalidCompletedSet =
      completedSets.find(
        (set) =>
          !validateSet(set).valid
      );

    if (invalidCompletedSet) {
      return {
        valid: false,
        message:
          "완료한 세트의 중량과 반복 수를 확인해 주세요.",
        completedSetCount:
          completedSets.length
      };
    }

    return {
      valid: true,
      message: "",
      completedSetCount:
        completedSets.length
    };
  }

  function isBenchPressSuccess() {
    const benchPress =
      exercises[0];

    if (!benchPress) {
      return false;
    }

    const target =
      progressionPolicy
        .getCurrentTarget(
          benchPress,
          benchPress
            .progressionPolicy,
          benchPress
            .progressionState
        );

    const sets = [];

    for (
      let setIndex = 0;
      setIndex < target.setCount;
      setIndex += 1
    ) {
      sets.push(
        state.sets?.[
          `0-${setIndex}`
        ] || null
      );
    }

    return progressionPolicy
      .evaluateSets(
        sets,
        target,
        benchPress.weight
      ).success;
  }

  function runRestTimer(
    onTick,
    onFinish
  ) {
    clearRestTimerInterval();

    let previousRemaining =
      null;

    const tick = () => {
      const remaining =
        getRestTimerRemaining();

      /*
      * interval은 250ms마다 확인하지만,
      * 표시되는 초가 바뀔 때만 UI를 갱신합니다.
      */
      if (
        remaining !==
          previousRemaining
      ) {
        previousRemaining =
          remaining;

        if (
          typeof onTick ===
            "function"
        ) {
          onTick(remaining);
        }
      }

      if (remaining > 0) {
        return;
      }

      const expiredEndsAt =
        restTimerEndsAt;
      const hadActiveTimer =
        expiredEndsAt > 0;

      clearRestTimerInterval();

      restTimerEndsAt = 0;

      clearRestTimerSnapshot();

      if (
        hadActiveTimer &&
        expiredEndsAt !== lastFinishedRestEndsAt &&
        typeof onFinish ===
          "function"
      ) {
        lastFinishedRestEndsAt =
          expiredEndsAt;
        onFinish();
      }
    };

    tick();

    if (
      getRestTimerRemaining() >
        0
    ) {
      restTimerId =
        window.setInterval(
          tick,
          250
        );
    }
  }

  function startRestTimer(
    seconds,
    onTick,
    onFinish
  ) {
    const safeSeconds =
      Math.max(
        0,
        Math.floor(
          Number(seconds) || 0
        )
      );

    clearRestTimerInterval();

    if (
      !state.started ||
      state.completed ||
      safeSeconds <= 0
    ) {
      restTimerEndsAt = 0;

      clearRestTimerSnapshot();

      if (
        typeof onTick ===
          "function"
      ) {
        onTick(0);
      }

      return false;
    }

    restTimerEndsAt =
      Date.now() +
      safeSeconds * 1000;
    lastFinishedRestEndsAt = 0;

    writeRestTimerSnapshot(
      restTimerEndsAt
    );

    runRestTimer(
      onTick,
      onFinish
    );

    return true;
  }

  function resumeRestTimer(
    onTick,
    onFinish
  ) {
    clearRestTimerInterval();

    const snapshot =
      readRestTimerSnapshot();

    const snapshotStartedAt =
      Number(snapshot?.workoutStartedAt) || 0;
    const currentStartedAt =
      Number(state.startedAt) || 0;
    const snapshotEndsAt =
      Number(snapshot?.endsAt) || 0;

    if (
      snapshot &&
      state.started &&
      !state.completed &&
      snapshotStartedAt > 0 &&
      snapshotStartedAt === currentStartedAt &&
      snapshotEndsAt > 0 &&
      snapshotEndsAt <= Date.now()
    ) {
      restTimerEndsAt = 0;
      clearRestTimerSnapshot();
      if (typeof onTick === "function") {
        onTick(0);
      }
      if (
        snapshotEndsAt !== lastFinishedRestEndsAt &&
        typeof onFinish === "function"
      ) {
        lastFinishedRestEndsAt = snapshotEndsAt;
        onFinish();
      }
      return false;
    }

    if (
      !isRestTimerSnapshotValid(
        snapshot
      )
    ) {
      restTimerEndsAt = 0;

      clearRestTimerSnapshot();

      if (
        typeof onTick ===
          "function"
      ) {
        onTick(0);
      }

      return false;
    }

    restTimerEndsAt =
      snapshotEndsAt;

    runRestTimer(
      onTick,
      onFinish
    );

    return true;
  }

  function addRestTime(
    seconds,
    onTick
  ) {
    const addedSeconds =
      Math.max(
        0,
        Math.floor(
          Number(seconds) || 0
        )
      );

    if (
      addedSeconds <= 0 ||
      !hasActiveRestTimer()
    ) {
      return 0;
    }

    restTimerEndsAt +=
      addedSeconds * 1000;

    writeRestTimerSnapshot(
      restTimerEndsAt
    );

    const remaining =
      getRestTimerRemaining();

    if (
      typeof onTick ===
        "function"
    ) {
      onTick(remaining);
    }

    return remaining;
  }

  function adjustRestTime(
    deltaSeconds,
    onTick,
    onFinish
  ) {
    const delta =
      Math.trunc(Number(deltaSeconds) || 0);

    if (
      delta === 0 ||
      !hasActiveRestTimer()
    ) {
      return 0;
    }

    const nextEndsAt =
      restTimerEndsAt + delta * 1000;

    if (nextEndsAt <= Date.now()) {
      stopRestTimer();
      if (typeof onTick === "function") {
        onTick(0);
      }
      if (typeof onFinish === "function") {
        onFinish();
      }
      return 0;
    }

    restTimerEndsAt = nextEndsAt;

    writeRestTimerSnapshot(
      restTimerEndsAt
    );

    const remaining =
      getRestTimerRemaining();

    if (
      typeof onTick ===
        "function"
    ) {
      onTick(remaining);
    }

    return remaining;
  }

  function stopRestTimer() {
    const hadActiveTimer =
      Boolean(
        restTimerId !== null ||
        restTimerEndsAt > 0
      );

    clearRestTimerInterval();

    restTimerEndsAt = 0;
    lastFinishedRestEndsAt = 0;

    clearRestTimerSnapshot();

    return hadActiveTimer;
  }

  function getElapsedSeconds() {
    if (!state.startedAt) {
      return 0;
    }

    const endAt =
      state.completedAt ||
      Date.now();

    return Math.max(
      0,
      Math.floor(
        (
          endAt -
          state.startedAt
        ) / 1000
      )
    );
  }

  function startElapsedTimer(
    onTick
  ) {
    stopElapsedTimer();

    const tick = () => {
      if (
        typeof onTick ===
          "function"
      ) {
        onTick(
          getElapsedSeconds()
        );
      }
    };

    /*
    * 화면 진입 직후에도 1초를 기다리지 않고
    * 현재 운동 시간을 바로 표시합니다.
    */
    tick();

    if (
      !state.started ||
      state.completed
    ) {
      return;
    }

    elapsedTimerId =
      window.setInterval(
        tick,
        1000
      );
  }

  function stopElapsedTimer() {
    if (
      elapsedTimerId === null
    ) {
      return;
    }

    window.clearInterval(
      elapsedTimerId
    );

    elapsedTimerId = null;
  }

  function estimateWorkoutDurationMinutes(list = exercises) {
    if (!Array.isArray(list) || list.length === 0) {
      return 0;
    }

    let activeExerciseCount = 0;
    let totalSets = 0;
    let totalSeconds = 0;

    list.forEach((exercise) => {
      if (!exercise || typeof exercise !== "object") {
        return;
      }

      const setCount =
        exercise.setMode === "per-set" &&
        Array.isArray(exercise.setPlans) &&
        exercise.setPlans.length > 0
          ? exercise.setPlans.length
          : Math.max(0, Number(exercise.sets) || 0);

      if (setCount <= 0) {
        return;
      }

      const restSeconds = Math.max(0, Number(exercise.rest) || 90);
      activeExerciseCount += 1;
      totalSets += setCount;
      totalSeconds += setCount * 45 + Math.max(0, setCount - 1) * restSeconds;
    });

    if (activeExerciseCount === 0 || totalSets === 0) {
      return 0;
    }

    totalSeconds += Math.max(0, activeExerciseCount - 1) * 90;
    return Math.max(5, Math.round(totalSeconds / 60 / 5) * 5);
  }

  function formatEstimatedDuration(minutes) {
    const num = Number(minutes) || 0;
    return num > 0 ? `약 ${Math.round(num)}분` : "-";
  }

  function resetWorkout(options = {}) {
    stopRestTimer();
    stopElapsedTimer();

    const nextRoutineId = String(
      options?.routineId ||
      window.JYMLog.routines
        ?.activeRoutine?.id ||
      exercises[0]?.routineId ||
      "main"
    );

    window.JYMLog.storage.clear();

    const nextState =
      createDefaultState();
    nextState.routineId =
      nextRoutineId;

    replaceState(
      nextState,
      false
    );
  }

  function updateSessionEntryMemo(entryId, memoText) {
    const memo = typeof progressionPolicy.normalizeExerciseMemo === "function"
      ? progressionPolicy.normalizeExerciseMemo(memoText)
      : String(memoText ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 300);
    let updated = false;
    if (hasSessionPlan()) {
      const entries = state.sessionPlan.entries;
      const entryIndex = entries.findIndex((item) => item.entryId === entryId);
      if (entryIndex >= 0 && entries[entryIndex]?.exercise) {
        if (memo) {
          entries[entryIndex].exercise.memo = memo;
        } else {
          delete entries[entryIndex].exercise.memo;
        }
        updated = true;
        if (exercises[entryIndex] && exercises[entryIndex].id === entries[entryIndex].exercise.id) {
          if (memo) {
            exercises[entryIndex].memo = memo;
          } else {
            delete exercises[entryIndex].memo;
          }
        }
      }
    } else if (typeof entryId === "number" && exercises[entryId]) {
      if (memo) {
        exercises[entryId].memo = memo;
      } else {
        delete exercises[entryId].memo;
      }
      updated = true;
    }
    if (updated) {
      saveState();
    }
    return { entryId, memo, updated };
  }

  return {
    exercises,
    get state() {
      return state;
    },
    saveState,
    replaceExercises,
    replaceState,
    activateUser,
    deactivateUser,
    formatTime,
    readSet,
    getSet,
    updateSet,
    updateSetDetail,
    validateSet,
    validateWorkoutCompletion,
    toggleSetDone,
    setActiveExercise,
    setActiveEntryById,
    ensureSessionPlan,
    getSessionPlan,
    getSessionEntries,
    getActiveEntry,
    getActiveWorkoutExercises,
    moveSessionEntry,
    reorderSessionEntry,
    toggleSkipSessionEntry,
    addSessionEntry,
    removeSessionEntry,
    replaceSessionEntry,
    addSessionSet,
    addOptionalBackoffSet,
    updateSessionEntryMemo,
    insertWarmupSets,
    removeSessionSet,
    moveSessionSet,
    reorderSessionSet,
    buildRoutineUpdatePreview,
    computeRoutineFingerprint,
    getRoutineUpdatedAtMillis,
    beginWorkout,
    finishWorkout,
    setFatigue,
    estimateWorkoutDurationMinutes,
    formatEstimatedDuration,
    getTotalPlannedSetCount,
    getCompletedSetCount,
    getTotalVolume,
    isBenchPressSuccess,
    startRestTimer,
    resumeRestTimer,
    addRestTime,
    adjustRestTime,
    stopRestTimer,
    getRestTimerRemaining,
    hasActiveRestTimer,
    startElapsedTimer,
    stopElapsedTimer,
    resetWorkout
  };
})();

