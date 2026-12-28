import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

import {
  db
} from "./firebase-client.js";

window.JYMLog =
  window.JYMLog || {};

const workout =
  window.JYMLog.workout;

const progressionPolicy =
  window.JYMLog.progressionPolicy;

if (!progressionPolicy) {
  throw new Error(
    "진행 정책 모듈을 불러오지 못했습니다."
  );
}

const ROUTINE_SCHEMA_VERSION = 1;

const DEFAULT_ROUTINE_ID = "main";

const ROUTINE_PREFERENCE_DOC_ID =
  "routinePreferences";

const ACTIVE_ROUTINE_STORAGE_PREFIX =
  "jym-log:active-routine";

const PROGRAM_STATE_STORAGE_PREFIX =
  "jym-log:program-state";

const MAX_ROUTINE_COUNT = 30;

let activeRoutine = null;

let availableRoutines = [];

let programs = [];

let activeProgramId = null;

// The workout, schedule and recommendations always use activeRoutine.
let editorSelection = null;

function inWorkout() {
  return workout.state.started && !workout.state.completed;
}

function editingRoutine() {
  if (inWorkout() && editorSelection && editorSelection.session === workout.state.startedAt &&
      editorSelection.userId === activeRoutine?.userId) {
    return availableRoutines.find(item => item.id === editorSelection.id) || activeRoutine;
  }
  return activeRoutine;
}

function editorLocked() {
  return inWorkout() && (!workout.state.routineId ||
    editingRoutine()?.id === workout.state.routineId ||
    editingRoutine()?.id === activeRoutine?.id);
}

function selectForEditing(id) {
  if (!inWorkout()) return switchActiveRoutine(id);
  const target = availableRoutines.find(item => item.id === id);
  if (!target) throw new Error("선택한 루틴을 찾을 수 없습니다.");
  editorSelection = {id, session: workout.state.startedAt, userId: activeRoutine.userId};
  window.JYMLog.routineUI?.refresh();
  return target;
}

function publishEdit(updated) {
  if (updated.userId !== activeRoutine?.userId) return;
  replaceRoutineInCache(updated);
  if (updated.id !== activeRoutine.id || inWorkout()) {
    window.JYMLog.routineUI?.refresh();
    return;
  }
  activeRoutine = updated;
  applyActiveRoutineToWorkout();
}


function cloneData(value) {
  return JSON.parse(
    JSON.stringify(value)
  );
}

function normalizeText(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ");
}

function validateRoutineName(value) {
  const name = normalizeText(value);
  const length =
    Array.from(name).length;

  if (length < 2) {
    throw new Error(
      "루틴 이름은 2자 이상 입력해 주세요."
    );
  }

  if (length > 30) {
    throw new Error(
      "루틴 이름은 30자 이하로 입력해 주세요."
    );
  }

  return name;
}

function getRoutineNameKey(
  value
) {
  return normalizeText(value)
    .toLocaleLowerCase("ko-KR");
}

function assertUniqueRoutineName(
  name,
  ignoredRoutineId = null
) {
  const targetNameKey =
    getRoutineNameKey(name);

  const duplicateRoutine =
    availableRoutines.find(
      (routine) =>
        routine.id !==
          ignoredRoutineId &&
        getRoutineNameKey(
          routine.name
        ) === targetNameKey
    );

  if (duplicateRoutine) {
    throw new Error(
      `"${name}" 이름의 루틴이 이미 있습니다. 다른 이름을 입력해 주세요.`
    );
  }
}

function normalizeDescription(value) {
  const description =
    normalizeText(value);

  const length =
    Array.from(description).length;

  if (length > 60) {
    throw new Error(
      "루틴 설명은 60자 이하로 입력해 주세요."
    );
  }

  return description ||
    "사용자 설정 루틴";
}

function normalizeRoutineExercise(
  routineId,
  exercise,
  exerciseIndex
) {
  return progressionPolicy
    .normalizeRoutineExercise(
      exercise,
      {
        routineId,
        index: exerciseIndex
      }
    );
}

function getStrategyTypeLabel(strategy) {
  if (strategy === "stage") {
    return "반복 단계형";
  }

  if (strategy === "manual") {
    return "수동 관리형";
  }

  return strategy === "load"
    ? "고정 반복형"
    : "반복 범위형";
}

function buildRepeatedTargets(setCount, reps) {
  return Array.from(
    { length: setCount },
    () => reps
  );
}

function normalizeProgressionStages(inputStages) {
  if (!Array.isArray(inputStages) || inputStages.length === 0) {
    throw new Error(
      "반복 단계형에는 최소 1개의 단계가 필요합니다."
    );
  }

  if (inputStages.length > 12) {
    throw new Error(
      "반복 단계는 최대 12개까지 설정할 수 있습니다."
    );
  }

  let expectedSetCount = null;

  return inputStages.map(
    (stage, stageIndex) => {
      const rawTargets =
        Array.isArray(stage?.setTargets)
          ? stage.setTargets
          : [];

      if (
        rawTargets.length < 1 ||
        rawTargets.length > 20
      ) {
        throw new Error(
          `${stageIndex + 1}단계는 1~20개의 세트 목표가 필요합니다.`
        );
      }

      const setTargets =
        rawTargets.map(
          (target) => Number(target)
        );

      if (
        setTargets.some(
          (target) =>
            !Number.isInteger(target) ||
            target < 1 ||
            target > 100
        )
      ) {
        throw new Error(
          `${stageIndex + 1}단계 반복 수는 1~100 사이의 정수로 입력해 주세요.`
        );
      }

      if (expectedSetCount === null) {
        expectedSetCount =
          setTargets.length;
      } else if (
        setTargets.length !==
        expectedSetCount
      ) {
        throw new Error(
          "모든 반복 단계는 같은 세트 수를 사용해야 합니다."
        );
      }

      return {
        id: String(
          stage?.id ||
          `stage-${stageIndex + 1}`
        ),
        label: String(
          stage?.label ||
          `${stageIndex + 1}단계`
        ),
        setTargets
      };
    }
  );
}

function buildProgressionSignature(
  exercise,
  policy
) {
  return JSON.stringify({
    weight: Number(exercise.weight),
    strategy: policy.strategy,
    recommendationMode: policy.recommendationMode,
    autoregRule: exercise.autoregRule || null,
    min: Number(exercise.min),
    enabled: policy.enabled,
    requiredSuccesses:
      policy.requiredSuccesses,
    stages: policy.stages.map(
      (stage) => ({
        setTargets:
          [...stage.setTargets]
      })
    ),
    resetStageIndex:
      policy.resetStageIndex
  });
}

function validateExerciseInput(
  currentExercise,
  input,
  exerciseIndex
) {
  const name =
    normalizeText(input.name);

  const nameLength =
    Array.from(name).length;

  if (nameLength < 2) {
    throw new Error(
      "운동 이름은 2자 이상 입력해 주세요."
    );
  }

  if (nameLength > 30) {
    throw new Error(
      "운동 이름은 30자 이하로 입력해 주세요."
    );
  }

    const catalog =
    window.JYMLog
      .exerciseCatalog;

  if (!catalog) {
    throw new Error(
      "운동 종목 카탈로그를 불러오지 못했습니다."
    );
  }

  const requestedTemplateId =
    normalizeText(
      input.templateId ??
      currentExercise
        ?.templateId
    );

  const templateId =
    catalog
      .normalizeTemplateId(
        requestedTemplateId
      );

  if (
    requestedTemplateId &&
    !templateId
  ) {
    throw new Error(
      "선택한 운동 종목을 카탈로그에서 찾을 수 없습니다."
    );
  }

  const template =
    templateId
      ? catalog
          .getTemplateById(
            templateId
          )
      : null;

  const equipment =
    catalog
      .normalizeEquipment(
        input.equipment ??
        currentExercise
          ?.equipment
      );

  const primaryBodyPart =
    catalog
      .normalizeBodyPart(
        input.primaryBodyPart ??
        currentExercise
          ?.primaryBodyPart ??
        template
          ?.primaryBodyPart
      );

  const requestedSource =
    normalizeText(
      input.source ??
      currentExercise
        ?.source
    );

  const source =
    templateId
      ? "builtin"
      : requestedSource ===
          "legacy"
        ? "legacy"
        : "custom";

  const allowedStrategies =
    new Set([
      "load",
      "rep-range",
      "stage",
      "manual"
    ]);

  const legacyStrategy =
    input.type === "고정 반복형"
      ? "load"
      : "rep-range";

  const strategy =
    allowedStrategies.has(
      input.progressionStrategy
    )
      ? input.progressionStrategy
      : legacyStrategy;

  const type =
    getStrategyTypeLabel(strategy);

  const weight = Number(input.weight);

  if (
    !Number.isFinite(weight) ||
    weight < 0 ||
    weight > 1000
  ) {
    throw new Error(
      "중량은 0~1000kg 사이로 입력해 주세요."
    );
  }

  let sets = Number(input.sets);
  let minReps = Number(input.min);
  let maxReps = Number(input.max);
  let stages;

  if (strategy === "stage") {
    stages = normalizeProgressionStages(
      input.progressionStages
    );

    const allTargets =
      stages.flatMap(
        (stage) => stage.setTargets
      );

    sets = stages[0].setTargets.length;
    minReps = Math.min(...allTargets);
    maxReps = Math.max(...allTargets);
  } else {
    if (
      !Number.isInteger(sets) ||
      sets < 1 ||
      sets > 20
    ) {
      throw new Error(
        "세트 수는 1~20 사이의 정수로 입력해 주세요."
      );
    }

    if (
      !Number.isInteger(minReps) ||
      minReps < 1 ||
      minReps > 100
    ) {
      throw new Error(
        "최소 반복 수는 1~100 사이로 입력해 주세요."
      );
    }

    maxReps =
      strategy === "load"
        ? minReps
        : maxReps;

    if (
      !Number.isInteger(maxReps) ||
      maxReps < minReps ||
      maxReps > 100
    ) {
      throw new Error(
        "최대 반복 수는 최소 반복 수 이상, 100회 이하로 입력해 주세요."
      );
    }

    const successReps =
      strategy === "rep-range" ||
      strategy === "manual"
        ? maxReps
        : minReps;

    stages = [{
      id: "stage-1",
      label: "1단계",
      setTargets:
        buildRepeatedTargets(
          sets,
          successReps
        )
    }];
  }

  if (input.recommendationMode === "adaptive" && ["load", "rep-range"].includes(strategy)) {
    if (weight <= 0 || Math.round(weight * 100) / 100 !== weight)
      throw new Error("자동 추천은 0kg보다 큰 중량을 소수 두 자리까지 지원합니다.");
    if (strategy === "rep-range" && minReps === maxReps)
      throw new Error("반복 범위형은 최대 반복을 최소 반복보다 크게 설정해 주세요.");
    if (strategy === "load" && minReps === 100)
      throw new Error("초과 반복을 기록할 수 있도록 목표를 99회 이하로 설정해 주세요.");
  }
  const rest = Number(input.rest);

  if (
    !Number.isInteger(rest) ||
    rest < 0 ||
    rest > 1800
  ) {
    throw new Error(
      "휴식 시간은 0~1800초 사이로 입력해 주세요."
    );
  }

  const incrementKind = input.incrementKind ?? "direct";
  const options = incrementKind === "list" ? progressionPolicy.weightOptions(input.availableWeights, weight) : null;
  if (options?.error) throw new Error(options.error);
  const increment = options ? options.step : input.incrementKind == null
    ? Number(input.increment)
    : progressionPolicy.equipmentStep(incrementKind, Number(input.incrementUnit));

  if (
    !Number.isFinite(increment) ||
    (!options && (increment <= 0 || increment > 100))
  ) {
    throw new Error(
      "증량 단위는 0보다 크고 100kg 이하여야 합니다."
    );
  }

  const requiredSuccesses =
    strategy === "manual"
      ? 1
      : Number(
          input.requiredSuccesses
        );

  if (
    !Number.isInteger(
      requiredSuccesses
    ) ||
    requiredSuccesses < 1 ||
    requiredSuccesses > 10
  ) {
    throw new Error(
      "필요 성공 횟수는 1~10회 사이로 입력해 주세요."
    );
  }

  const routineId =
    editingRoutine()?.id ||
    currentExercise?.routineId ||
    DEFAULT_ROUTINE_ID;

  const baseExercise = {
    ...currentExercise,
    id:
      currentExercise.id ||
      `exercise-${exerciseIndex + 1}`,
    order: exerciseIndex,
    templateId,
    equipment,
    primaryBodyPart,
    source,
    name,
    icon:
      currentExercise.icon ||
      name.charAt(0),
    type,
    weight,
    sets,
    min: minReps,
    max: maxReps,
    rest,
    increment,
    incrementKind,
    availableWeights: options?.values ?? null,
    goal: progressionPolicy.normalizeGoal(input.goal ?? currentExercise.goal),
    progressionPolicy: {
      schemaVersion: 1,
      strategy,
      recommendationMode: input.recommendationMode ?? currentExercise.progressionPolicy?.recommendationMode,
      enabled:
        strategy !== "manual",
      requiredSuccesses,
      stages,
      resetStageIndex: 0
    }
  };

  const normalizedMemo = progressionPolicy.normalizeExerciseMemo(
    input.memo !== undefined ? input.memo : currentExercise?.memo
  );
  if (normalizedMemo) {
    baseExercise.memo = normalizedMemo;
  } else {
    delete baseExercise.memo;
  }

  const normalizedAutoregRule = progressionPolicy.normalizeAutoregRule
    ? progressionPolicy.normalizeAutoregRule(
        input.autoregRule !== undefined ? input.autoregRule : currentExercise?.autoregRule
      )
    : null;
  if (normalizedAutoregRule) {
    baseExercise.autoregRule = normalizedAutoregRule;
  } else {
    delete baseExercise.autoregRule;
    delete baseExercise.autoregState;
  }
  const incomingTargetRir = input.targetRir !== undefined ? input.targetRir : currentExercise?.targetRir;
  if (progressionPolicy.isRir(incomingTargetRir)) {
    baseExercise.targetRir = incomingTargetRir;
  } else {
    delete baseExercise.targetRir;
  }

  if (
    input.setMode === "per-set" &&
    Array.isArray(input.setPlans) &&
    input.setPlans.length > 0
  ) {
    if (input.setPlans.length > 20) {
      throw new Error("세트별 목표는 최대 20세트까지 설정할 수 있습니다.");
    }
    const normalizedPlans = progressionPolicy.normalizeSetPlans(
      input.setPlans,
      baseExercise
    );
    const rep = progressionPolicy.getRepresentativeSetPlan(normalizedPlans);
    baseExercise.setMode = "per-set";
    baseExercise.setPlans = normalizedPlans;
    if (rep) {
      baseExercise.weight = rep.targetWeight;
      baseExercise.sets = normalizedPlans.length;
      baseExercise.min = rep.minReps;
      baseExercise.max = rep.maxReps;
    }
  } else {
    baseExercise.setMode = "uniform";
    delete baseExercise.setPlans;
  }

  const currentNormalized =
    normalizeRoutineExercise(
      routineId,
      currentExercise,
      exerciseIndex
    );

  const proposedPolicy =
    progressionPolicy.normalizePolicy(
      baseExercise,
      baseExercise.progressionPolicy
    );

  const keepState =
    buildProgressionSignature(
      currentNormalized,
      currentNormalized.progressionPolicy
    ) ===
    buildProgressionSignature(
      baseExercise,
      proposedPolicy
    );

  return normalizeRoutineExercise(
    routineId,
    {
      ...baseExercise,
      plannedReps: keepState && proposedPolicy.recommendationMode === "adaptive"
        ? currentExercise.plannedReps ?? null : null,
      progressionPolicy:
        proposedPolicy,
      progressionState:
        keepState
          ? currentNormalized
              .progressionState
          : {
              currentStageIndex: 0,
              successStreak: 0,
              failureStreak: 0
            },
      ...(normalizedAutoregRule
        ? {
            autoregRule: normalizedAutoregRule,
            autoregState:
              currentNormalized.autoregRule === normalizedAutoregRule && currentNormalized.autoregState
                ? currentNormalized.autoregState
                : (window.JYMLog.autoregProgression?.normalizeAutoregState
                    ? window.JYMLog.autoregProgression.normalizeAutoregState(normalizedAutoregRule, null, baseExercise)
                    : { stageIndex: 0, stallCount: 0, highRpeStreak: 0 })
          }
        : {})
    },
    exerciseIndex
  );
}

function emitRoutineReady() {
  window.dispatchEvent(
    new CustomEvent(
      "jym-log:routine-ready",
      {
        detail: {
          routine: activeRoutine,

          routines:
            cloneData(
              availableRoutines
            ),

          activeRoutineId:
            activeRoutine?.id ||
            null
        }
      }
    )
  );
}

function createDefaultRoutine(userId) {
  const exercises =
    workout.exercises.map(
      (exercise, index) =>
        normalizeRoutineExercise(
          DEFAULT_ROUTINE_ID,
          {
            ...cloneData(exercise),
            id:
              exercise.id ||
              `exercise-${index + 1}`,
            order: index
          },
          index
        )
    );

  return {
    id: DEFAULT_ROUTINE_ID,
    userId,
    schemaVersion:
      ROUTINE_SCHEMA_VERSION,
    name: "가슴 · 팔 A",
    code: "upper-a",
    description:
      "벤치프레스 중심",
    isActive: true,
    exercises
  };
}

function normalizeRoutine(
  routineId,
  data,
  userId
) {
  const fallbackRoutine =
    createDefaultRoutine(userId);

  const sourceExercises =
    Array.isArray(data?.exercises) &&
    data.exercises.length > 0
      ? data.exercises
      : fallbackRoutine.exercises;

  const exercises =
    [...sourceExercises]
      .sort(
        (first, second) =>
          (Number(first.order) || 0) -
          (Number(second.order) || 0)
      )
      .map(
        (exercise, index) =>
          normalizeRoutineExercise(
            routineId,
            exercise,
            index
          )
      );

  return {
    id: routineId,
    userId,
    schemaVersion:
      ROUTINE_SCHEMA_VERSION,
    name:
      normalizeText(data?.name) ||
      fallbackRoutine.name,
    code:
      normalizeText(data?.code) ||
      fallbackRoutine.code,
    description:
      normalizeText(
        data?.description
      ) ||
      fallbackRoutine.description,
    isActive:
      data?.isActive !== false,
    programContext:
      data?.programContext
        ? (window.JYMLog.programPeriodization?.normalizeProgramContext?.(data.programContext) ?? null)
        : null,
    exercises
  };
}

function getRoutineDocument(
  userId,
  routineId
) {
  return doc(
    db,
    "users",
    userId,
    "routines",
    routineId
  );
}

function getRoutinePreferenceDocument(
  userId
) {
  return doc(
    db,
    "users",
    userId,
    "appData",
    ROUTINE_PREFERENCE_DOC_ID
  );
}

function getActiveRoutineStorageKey(
  userId
) {
  return [
    ACTIVE_ROUTINE_STORAGE_PREFIX,
    userId
  ].join(":");
}

function getProgramStateStorageKey(userId) {
  return [
    PROGRAM_STATE_STORAGE_PREFIX,
    userId
  ].join(":");
}

function getProgramApi() {
  return window.JYMLog.programPeriodization || null;
}

function getActiveProgram() {
  if (!activeProgramId) return null;
  return programs.find((item) => item.id === activeProgramId) || null;
}

function emitProgramChanged() {
  window.dispatchEvent(
    new CustomEvent(
      "jym-log:program-changed",
      {
        detail: {
          activeProgramId,
          activeProgram: getActiveProgram() ? cloneData(getActiveProgram()) : null,
          programs: cloneData(programs)
        }
      }
    )
  );
}

function writeLocalProgramState(userId) {
  if (!userId) return;
  try {
    localStorage.setItem(
      getProgramStateStorageKey(userId),
      JSON.stringify({
        schemaVersion: ROUTINE_SCHEMA_VERSION,
        activeProgramId: activeProgramId || null,
        programs
      })
    );
  } catch (error) {
    console.warn("[JYM Log] 프로그램 로컬 상태 저장 실패", error);
  }
}

function readLocalProgramState(userId) {
  if (!userId) return { activeProgramId: null, programs: [] };
  try {
    const raw = localStorage.getItem(getProgramStateStorageKey(userId));
    if (!raw) return { activeProgramId: null, programs: [] };
    const parsed = JSON.parse(raw);
    const programApi = getProgramApi();
    const list = programApi
      ? programApi.normalizeProgramList(parsed?.programs)
      : (Array.isArray(parsed?.programs) ? parsed.programs : []);
    const candidateId = parsed?.activeProgramId ? String(parsed.activeProgramId) : null;
    const validId = candidateId && list.some((p) => p.id === candidateId) ? candidateId : null;
    return {
      activeProgramId: validId,
      programs: list
    };
  } catch (error) {
    console.warn("[JYM Log] 프로그램 로컬 상태 읽기 실패", error);
    return { activeProgramId: null, programs: [] };
  }
}

async function saveProgramPreferences(userId) {
  writeLocalProgramState(userId);
  try {
    await setDoc(
      getRoutinePreferenceDocument(userId),
      {
        userId,
        schemaVersion: ROUTINE_SCHEMA_VERSION,
        activeProgramId: activeProgramId || null,
        programs,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  } catch (error) {
    console.warn("[JYM Log] 프로그램 클라우드 설정 저장 실패", error);
  }
}

function hydrateProgramsFromPreferences(userId, prefData) {
  const programApi = getProgramApi();
  if (prefData && Array.isArray(prefData.programs)) {
    const normalized = programApi
      ? programApi.normalizeProgramList(prefData.programs)
      : prefData.programs;
    const candidateId = prefData.activeProgramId ? String(prefData.activeProgramId) : null;
    programs = normalized;
    activeProgramId = candidateId && normalized.some((p) => p.id === candidateId)
      ? candidateId
      : null;
    writeLocalProgramState(userId);
    return;
  }
  const localState = readLocalProgramState(userId);
  programs = localState.programs;
  activeProgramId = localState.activeProgramId;
}

function getProgramContextForRoutine(routineId) {
  const programApi = getProgramApi();
  const program = getActiveProgram();
  if (!programApi || !program || !routineId) return null;
  return programApi.buildProgramContextForRoutine(program, routineId);
}

function createUniqueRoutineName(baseName, reservedKeys = new Set()) {
  const trimmedBase = normalizeText(baseName).slice(0, 26) || "프로그램 루틴";
  const existingKeys = new Set([
    ...availableRoutines.map((r) => getRoutineNameKey(r.name)),
    ...reservedKeys
  ]);
  if (!existingKeys.has(getRoutineNameKey(trimmedBase))) {
    reservedKeys.add(getRoutineNameKey(trimmedBase));
    return trimmedBase;
  }
  for (let i = 2; i <= 99; i += 1) {
    const suffix = ` ${i}`;
    const candidate = `${trimmedBase.slice(0, 30 - suffix.length)}${suffix}`;
    const key = getRoutineNameKey(candidate);
    if (!existingKeys.has(key)) {
      reservedKeys.add(key);
      return candidate;
    }
  }
  const fallback = `${trimmedBase.slice(0, 22)} ${Date.now().toString().slice(-6)}`;
  reservedKeys.add(getRoutineNameKey(fallback));
  return fallback;
}

function createProgramId() {
  if (
    window.crypto &&
    typeof window.crypto.randomUUID === "function"
  ) {
    return `program-${window.crypto.randomUUID()}`;
  }
  return [
    "program",
    Date.now(),
    Math.random().toString(36).slice(2, 8)
  ].join("-");
}

function createRoutineId() {
  if (
    window.crypto &&
    typeof window.crypto.randomUUID ===
      "function"
  ) {
    return (
      "routine-" +
      window.crypto.randomUUID()
    );
  }

  return [
    "routine",
    Date.now(),
    Math.random()
      .toString(36)
      .slice(2, 10)
  ].join("-");
}

function sortRoutineList(
  routines
) {
  return [...routines].sort(
    (first, second) => {
      if (
        first.id ===
        DEFAULT_ROUTINE_ID
      ) {
        return -1;
      }

      if (
        second.id ===
        DEFAULT_ROUTINE_ID
      ) {
        return 1;
      }

      return String(first.name)
        .localeCompare(
          String(second.name),
          "ko"
        );
    }
  );
}

function replaceRoutineInCache(
  routine
) {
  if (!routine?.id) {
    return;
  }

  const existingIndex =
    availableRoutines.findIndex(
      (item) =>
        item.id === routine.id
    );

  if (existingIndex >= 0) {
    availableRoutines[
      existingIndex
    ] = routine;
  } else {
    availableRoutines.push(
      routine
    );
  }

  availableRoutines =
    sortRoutineList(
      availableRoutines
    );
}

async function loadAvailableRoutines(
  userId
) {
  const routineCollection =
    collection(
      db,
      "users",
      userId,
      "routines"
    );

  const routineSnapshots =
    await getDocs(
      routineCollection
    );

  availableRoutines =
    sortRoutineList(
      routineSnapshots.docs.map(
        (snapshot) =>
          normalizeRoutine(
            snapshot.id,
            snapshot.data(),
            userId
          )
      )
    );

  return availableRoutines;
}

async function loadPreferredRoutineId(
  userId
) {
  const storageKey =
    getActiveRoutineStorageKey(
      userId
    );

  const localRoutineId =
    localStorage.getItem(
      storageKey
    );

  try {
    const preferenceSnapshot =
      await getDoc(
        getRoutinePreferenceDocument(
          userId
        )
      );

    const prefData = preferenceSnapshot.exists()
      ? (preferenceSnapshot.data() || null)
      : null;

    hydrateProgramsFromPreferences(userId, prefData);

    const cloudRoutineId =
      prefData?.activeRoutineId
        ? String(prefData.activeRoutineId)
        : "";

    if (cloudRoutineId) {
      localStorage.setItem(
        storageKey,
        cloudRoutineId
      );

      return cloudRoutineId;
    }
  } catch (error) {
    console.warn(
      "[JYM Log] 활성 루틴 클라우드 설정을 불러오지 못했습니다.",
      error
    );
    const localProgramState = readLocalProgramState(userId);
    programs = localProgramState.programs;
    activeProgramId = localProgramState.activeProgramId;
  }

  return (
    localRoutineId ||
    DEFAULT_ROUTINE_ID
  );
}

async function savePreferredRoutineId(
  userId,
  routineId
) {
  localStorage.setItem(
    getActiveRoutineStorageKey(
      userId
    ),
    routineId
  );

  try {
    await setDoc(
      getRoutinePreferenceDocument(
        userId
      ),
      {
        userId,
        schemaVersion:
          ROUTINE_SCHEMA_VERSION,
        activeRoutineId:
          routineId,
        updatedAt:
          serverTimestamp()
      },
      {
        merge: true
      }
    );
  } catch (error) {
    /*
     * 환경에 따라 appData 쓰기 권한이
     * 제한돼도 현재 기기의 루틴 선택은
     * LocalStorage에 보존합니다.
     */
    console.warn(
      "[JYM Log] 활성 루틴 클라우드 설정 저장 실패",
      error
    );
  }
}

function applyActiveRoutineToWorkout(
  shouldResetWorkout = true
) {
  workout.replaceExercises(
    activeRoutine.exercises,
    false
  );

  if (shouldResetWorkout) {
    workout.resetWorkout();
    workout.saveState();
  }

  emitRoutineReady();
}

function createStarterExercise(
  routineId
) {
  return normalizeRoutineExercise(
    routineId,
    {
      id: createExerciseId(),
      routineId,
      routineExerciseId: "",
      templateId: "",
      equipment: "other",
      primaryBodyPart: "other",
      source: "legacy",
      order: 0,
      name: "새 운동",
      icon: "🏋️",
      type: "반복 범위형",
      weight: 0,
      sets: 3,
      min: 8,
      max: 12,
      rest: 90,
      increment: 2.5,
      previous:
        "이전 기록 없음",
      progressionState: {
        currentStageIndex: 0,
        successStreak: 0,
        failureStreak: 0
      }
    },
    0
  );
}

async function ensureActiveRoutine(
  userId
) {
  if (!userId) {
    throw new Error(
      "루틴을 불러올 사용자 UID가 없습니다."
    );
  }

  const defaultRoutineDocument =
    getRoutineDocument(
      userId,
      DEFAULT_ROUTINE_ID
    );

  const defaultRoutineSnapshot =
    await getDoc(
      defaultRoutineDocument
    );

  if (
    !defaultRoutineSnapshot.exists()
  ) {
    const defaultRoutine =
      createDefaultRoutine(
        userId
      );

    await setDoc(
      defaultRoutineDocument,
      {
        ...defaultRoutine,
        createdAt:
          serverTimestamp(),
        updatedAt:
          serverTimestamp()
      }
    );
  }

  await loadAvailableRoutines(
    userId
  );

  const preferredRoutineId =
    await loadPreferredRoutineId(
      userId
    );

  activeRoutine =
    availableRoutines.find(
      (routine) =>
        routine.id ===
        preferredRoutineId
    ) ||
    availableRoutines.find(
      (routine) =>
        routine.id ===
        DEFAULT_ROUTINE_ID
    ) ||
    availableRoutines[0];

  if (!activeRoutine) {
    throw new Error(
      "사용할 수 있는 운동 루틴을 찾지 못했습니다."
    );
  }

  await savePreferredRoutineId(
    userId,
    activeRoutine.id
  );

  /*
   * 로그인 직후에는 저장되어 있던
   * 현재 운동 상태를 임의로 초기화하지 않습니다.
   */
  applyActiveRoutineToWorkout(
    false
  );
  emitProgramChanged();

  return activeRoutine;
}

async function alignRoutineWithWorkoutState(
  userId
) {
  const workoutState =
    workout.state;

  const routineId =
    String(
      workoutState?.routineId ||
      ""
    ).trim();

  /*
   * 아직 시작하지 않은 운동은
   * 사용자가 선택한 활성 루틴을 그대로 사용합니다.
   */
  if (
    !workoutState?.started ||
    !routineId
  ) {
    return activeRoutine;
  }

  let targetRoutine =
    availableRoutines.find(
      (routine) =>
        routine.id ===
        routineId
    );

  /*
   * 현재 캐시에 없다면 Firestore에서
   * 진행 중 운동의 루틴을 직접 불러옵니다.
   */
  if (!targetRoutine) {
    const resolvedUserId =
      String(
        userId ||
        activeRoutine?.userId ||
        ""
      ).trim();

    if (!resolvedUserId) {
      throw new Error(
        "진행 중 운동의 사용자 정보를 찾을 수 없습니다."
      );
    }

    const routineSnapshot =
      await getDoc(
        getRoutineDocument(
          resolvedUserId,
          routineId
        )
      );

    if (!routineSnapshot.exists()) {
      throw new Error(
        "진행 중 운동에 사용된 루틴을 찾을 수 없습니다."
      );
    }

    targetRoutine =
      normalizeRoutine(
        routineSnapshot.id,
        routineSnapshot.data(),
        resolvedUserId
      );

    replaceRoutineInCache(
      targetRoutine
    );
  }

  /*
   * 선호 루틴 설정은 덮어쓰지 않고,
   * 현재 진행 중 운동 화면에서 사용할
   * 운동 목록만 상태의 routineId와 맞춥니다.
   */
  activeRoutine =
    targetRoutine;

  workout.replaceExercises(
    targetRoutine.exercises,
    false
  );

  emitRoutineReady();

  return targetRoutine;
}

async function switchActiveRoutine(
  routineId
) {
  assertRoutineCanChange();

  const normalizedRoutineId =
    String(routineId || "")
      .trim();

  if (!normalizedRoutineId) {
    throw new Error(
      "전환할 루틴을 선택해 주세요."
    );
  }

  if (
    activeRoutine.id ===
    normalizedRoutineId
  ) {
    return activeRoutine;
  }

  let targetRoutine =
    availableRoutines.find(
      (routine) =>
        routine.id ===
        normalizedRoutineId
    );

  if (!targetRoutine) {
    const routineSnapshot =
      await getDoc(
        getRoutineDocument(
          activeRoutine.userId,
          normalizedRoutineId
        )
      );

    if (!routineSnapshot.exists()) {
      throw new Error(
        "선택한 루틴을 찾을 수 없습니다."
      );
    }

    targetRoutine =
      normalizeRoutine(
        routineSnapshot.id,
        routineSnapshot.data(),
        activeRoutine.userId
      );

    replaceRoutineInCache(
      targetRoutine
    );
  }

  activeRoutine =
    targetRoutine;

  await savePreferredRoutineId(
    activeRoutine.userId,
    activeRoutine.id
  );

  applyActiveRoutineToWorkout(
    true
  );

  return activeRoutine;
}

async function selectCreatedRoutine(routine, session) {
  if (routine.userId !== activeRoutine?.userId) return routine;
  replaceRoutineInCache(
    routine
  );

  if (session || inWorkout()) {
    if (session === workout.state.startedAt && inWorkout()) selectForEditing(routine.id);
    else window.JYMLog.routineUI?.refresh();
    return routine;
  }

  activeRoutine =
    routine;

  await savePreferredRoutineId(
    routine.userId,
    routine.id
  );

  applyActiveRoutineToWorkout(
    true
  );

  return routine;
}

async function createRoutine(
  nameValue,
  descriptionValue = ""
) {
  const source = editingRoutine();
  const session = inWorkout() ? workout.state.startedAt : null;
  if (!source?.userId) throw new Error("사용자 루틴을 찾을 수 없습니다.");

  if (
    availableRoutines.length >=
    MAX_ROUTINE_COUNT
  ) {
    throw new Error(
      `루틴은 최대 ${MAX_ROUTINE_COUNT}개까지 만들 수 있습니다.`
    );
  }

  const name =
    validateRoutineName(
      nameValue
    );

    assertUniqueRoutineName(
      name
    );

  const description =
    normalizeDescription(
      descriptionValue
    );

  const routineId =
    createRoutineId();

  const routine = {
    id: routineId,
    userId:
      source.userId,
    schemaVersion:
      ROUTINE_SCHEMA_VERSION,
    name,
    code: routineId,
    description,
    isActive: true,
    exercises: [
      createStarterExercise(
        routineId
      )
    ]
  };

  await setDoc(
    getRoutineDocument(
      routine.userId,
      routine.id
    ),
    {
      ...routine,
      createdAt:
        serverTimestamp(),
      updatedAt:
        serverTimestamp()
    }
  );

  return selectCreatedRoutine(routine, session);
}

async function duplicateActiveRoutine(
  nameValue
) {
  const source = editingRoutine();
  const session = inWorkout() ? workout.state.startedAt : null;
  if (!source?.userId) throw new Error("사용자 루틴을 찾을 수 없습니다.");

  if (
    availableRoutines.length >=
    MAX_ROUTINE_COUNT
  ) {
    throw new Error(
      `루틴은 최대 ${MAX_ROUTINE_COUNT}개까지 만들 수 있습니다.`
    );
  }

  const name =
    validateRoutineName(
      nameValue
    );

    assertUniqueRoutineName(
      name
    );

  const routineId =
    createRoutineId();

  const copiedExercises =
    source.exercises.map(
      (exercise, index) =>
        normalizeRoutineExercise(
          routineId,
          {
            ...cloneData(exercise),

            /*
             * 새 루틴에 귀속되도록
             * 루틴 식별자를 새로 만듭니다.
             */
            routineId,
            routineExerciseId: "",
            order: index,

            /*
             * 진행 정책은 복사하지만,
             * 현재 성공·실패·단계 상태는
             * 새 루틴에서 처음부터 시작합니다.
             */
            progressionState: {
              currentStageIndex: 0,
              successStreak: 0,
              failureStreak: 0
            }
          },
          index
        )
    );

  const routine = {
    id: routineId,
    userId:
      source.userId,
    schemaVersion:
      ROUTINE_SCHEMA_VERSION,
    name,
    code: routineId,
    description:
      source.description,
    isActive: true,
    exercises:
      copiedExercises
  };

  await setDoc(
    getRoutineDocument(
      routine.userId,
      routine.id
    ),
    {
      ...routine,
      createdAt:
        serverTimestamp(),
      updatedAt:
        serverTimestamp()
    }
  );

  return selectCreatedRoutine(routine, session);
}

async function deleteActiveRoutine() {
  assertRoutineCanChange();

  if (
    availableRoutines.length <= 1
  ) {
    throw new Error(
      "마지막 남은 루틴은 삭제할 수 없습니다."
    );
  }

  if (
    activeRoutine.id ===
    DEFAULT_ROUTINE_ID
  ) {
    throw new Error(
      "기본 루틴은 삭제할 수 없습니다. 다른 루틴을 선택한 뒤 삭제해 주세요."
    );
  }

  const deletedRoutine =
    activeRoutine;

  const nextRoutine =
    availableRoutines.find(
      (routine) =>
        routine.id ===
        DEFAULT_ROUTINE_ID
    ) ||
    availableRoutines.find(
      (routine) =>
        routine.id !==
        deletedRoutine.id
    );

  if (!nextRoutine) {
    throw new Error(
      "삭제 후 사용할 루틴을 찾을 수 없습니다."
    );
  }

  await deleteDoc(
    getRoutineDocument(
      deletedRoutine.userId,
      deletedRoutine.id
    )
  );

  availableRoutines =
    sortRoutineList(
      availableRoutines.filter(
        (routine) =>
          routine.id !==
          deletedRoutine.id
      )
    );

  activeRoutine =
    nextRoutine;

  await savePreferredRoutineId(
    activeRoutine.userId,
    activeRoutine.id
  );

  applyActiveRoutineToWorkout(
    true
  );

  try {
    await window.JYMLog
      .routineSchedule
      ?.removeRoutineReferences?.(
        deletedRoutine.id
      );
  } catch (error) {
    console.warn(
      "[JYM Log] 삭제한 루틴의 주간 일정 정리에 실패했습니다.",
      error
    );
  }

  if (programs.length > 0) {
    let changed = false;
    const nextPrograms = programs
      .map((program) => {
        const remainingDays = (program.days || []).filter(
          (day) => day.routineId !== deletedRoutine.id
        );
        if (remainingDays.length === (program.days || []).length) {
          return program;
        }
        changed = true;
        if (remainingDays.length === 0) {
          return null;
        }
        return getProgramApi()?.normalizeProgram({
          ...program,
          days: remainingDays,
          currentDayIndex: Math.min(program.currentDayIndex, remainingDays.length - 1)
        }) || null;
      })
      .filter(Boolean);
    if (changed) {
      programs = nextPrograms;
      if (activeProgramId && !programs.some((p) => p.id === activeProgramId)) {
        activeProgramId = null;
      }
      await saveProgramPreferences(activeRoutine.userId);
      emitProgramChanged();
    }
  }

  return {
    deletedRoutine,
    activeRoutine
  };
}

async function updateActiveRoutineMetadata(
  nameValue,
  descriptionValue
) {
  const target = assertEditorWritable();
  if (!target?.userId) {
    throw new Error(
      "수정할 사용자 루틴을 찾을 수 없습니다."
    );
  }

  const name =
    validateRoutineName(nameValue);

    assertUniqueRoutineName(
      name,
      target.id
    );

  const description =
    normalizeDescription(
      descriptionValue
    );

  const routineDocument =
    doc(
      db,
      "users",
      target.userId,
      "routines",
      target.id
    );

  await setDoc(
    routineDocument,
    {
      userId:
        target.userId,
      schemaVersion:
        ROUTINE_SCHEMA_VERSION,
      name,
      description,
      updatedAt:
        serverTimestamp()
    },
    {
      merge: true
    }
  );

  const updated = { ...target, name, description };
  if (target.userId !== activeRoutine?.userId) return updated;
  replaceRoutineInCache(updated);
  if (target.id === activeRoutine.id) {
    activeRoutine = updated;
    emitRoutineReady();
  } else {
    window.JYMLog.routineUI?.refresh();
  }
  return updated;
}

function assertEditorWritable() {
  if (editorLocked()) throw new Error("진행 중인 루틴을 복제하거나 다른 루틴을 선택해 주세요.");
  const target = editingRoutine();
  if (!target?.userId) throw new Error("수정할 루틴을 찾을 수 없습니다.");
  return target;
}

function assertRoutineCanChange() {
  if (!activeRoutine?.userId) {
    throw new Error(
      "수정할 사용자 루틴을 찾을 수 없습니다."
    );
  }

  if (
    workout.state.started &&
    !workout.state.completed
  ) {
    throw new Error(
      "운동 진행 중에는 루틴을 수정할 수 없습니다."
    );
  }
}

function createExerciseId() {
  if (
    window.crypto &&
    typeof window.crypto.randomUUID ===
      "function"
  ) {
    return `exercise-${window.crypto.randomUUID()}`;
  }

  return [
    "exercise",
    Date.now(),
    Math.random()
      .toString(36)
      .slice(2, 8)
  ].join("-");
}

function getRoutineDocUpdatedAtMillis(data) {
  if (!data) return 0;
  if (typeof data.updatedAt?.toMillis === "function") {
    return data.updatedAt.toMillis();
  }
  const direct = Number(data.updatedAtMillis ?? data.updatedAt);
  return Number.isFinite(direct) && direct > 0 ? direct : 0;
}

function getRoutineFingerprint(exercisesList) {
  if (typeof workout.computeRoutineFingerprint === "function") {
    return workout.computeRoutineFingerprint(exercisesList);
  }
  return JSON.stringify(
    (Array.isArray(exercisesList) ? exercisesList : []).map((ex, idx) => ({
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
    }))
  );
}

async function applySessionPlanToRoutine({
  routineId,
  baseUpdatedAtMillis = 0,
  baseFingerprint = null,
  nextExercises = []
} = {}) {
  const userId = activeRoutine?.userId;
  if (!userId) {
    throw new Error("로그인 사용자를 확인할 수 없습니다.");
  }

  const targetId = String(routineId || activeRoutine?.id || "").trim();
  if (!targetId) {
    throw new Error("반영할 루틴을 확인할 수 없습니다.");
  }

  if (!Array.isArray(nextExercises) || nextExercises.length === 0) {
    throw new Error("루틴에 최소 1개 이상의 운동이 필요합니다.");
  }

  const routineDocument = getRoutineDocument(userId, targetId);
  const snapshot = await getDoc(routineDocument);

  if (!snapshot.exists()) {
    const missingError = new Error("원본 루틴이 삭제되었거나 찾을 수 없습니다.");
    missingError.code = "routine/not-found";
    throw missingError;
  }

  const latestData = snapshot.data() || {};
  const latestUpdatedAt = getRoutineDocUpdatedAtMillis(latestData);
  const latestExercises = Array.isArray(latestData.exercises)
    ? latestData.exercises
    : [];
  const latestFingerprint = getRoutineFingerprint(latestExercises);

  const fingerprintChanged =
    baseFingerprint && latestFingerprint !== baseFingerprint;
  const updatedAtChanged =
    Number(baseUpdatedAtMillis) > 0 &&
    latestUpdatedAt > 0 &&
    latestUpdatedAt !== Number(baseUpdatedAtMillis) &&
    latestFingerprint !== baseFingerprint;

  if (fingerprintChanged || updatedAtChanged) {
    const conflictError = new Error(
      "다른 기기에서 원본 루틴이 변경되어 자동으로 덮어쓰지 않았습니다."
    );
    conflictError.code = "routine/conflict";
    throw conflictError;
  }

  const orderedExercises = nextExercises.map((exercise, index) =>
    normalizeRoutineExercise(
      targetId,
      {
        ...exercise,
        order: index
      },
      index
    )
  );

  await setDoc(
    routineDocument,
    {
      userId,
      schemaVersion: ROUTINE_SCHEMA_VERSION,
      exercises: orderedExercises,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );

  const updatedRoutine = normalizeRoutine(
    targetId,
    {
      ...latestData,
      exercises: orderedExercises,
      updatedAt: Date.now()
    },
    userId
  );

  replaceRoutineInCache(updatedRoutine);
  if (activeRoutine?.id === targetId) {
    activeRoutine = updatedRoutine;
    if (!inWorkout()) {
      workout.replaceExercises(updatedRoutine.exercises, false);
    }
  }
  emitRoutineReady();
  return updatedRoutine;
}

async function saveActiveRoutineExercises(
  nextExercises,
  target
) {
  const orderedExercises =
    nextExercises.map(
      (exercise, index) =>
        normalizeRoutineExercise(
          target.id,
          {
            ...exercise,
            order: index
          },
          index
        )
    );

  const routineDocument =
    doc(
      db,
      "users",
      target.userId,
      "routines",
      target.id
    );

  await setDoc(
    routineDocument,
    {
      userId:
        target.userId,
      schemaVersion:
        ROUTINE_SCHEMA_VERSION,
      exercises:
        orderedExercises,
      updatedAt:
        serverTimestamp()
    },
    {
      merge: true
    }
  );

  publishEdit({ ...target, exercises: orderedExercises });
  return orderedExercises;
}

async function updateActiveRoutineExercise(
  exerciseIndex,
  exerciseInput
) {
  const targetRoutine = assertEditorWritable();

  const currentExercise =
    targetRoutine.exercises[
      exerciseIndex
    ];

  if (!currentExercise) {
    throw new Error(
      "수정할 운동을 찾을 수 없습니다."
    );
  }

  const updatedExercise =
    validateExerciseInput(
      currentExercise,
      exerciseInput,
      exerciseIndex
    );

  const nextExercises =
    targetRoutine.exercises.map(
      (exercise, index) =>
        index === exerciseIndex
          ? updatedExercise
          : exercise
    );

  await saveActiveRoutineExercises(nextExercises, targetRoutine);

  return updatedExercise;
}

async function updateExerciseMemo(routineId, exerciseId, memoText) {
  const normalizedId = String(exerciseId || "").trim();
  if (!normalizedId) {
    return { updated: false, reason: "invalid-id" };
  }
  const targetRoutine =
    availableRoutines.find((item) => item.id === routineId) ||
    activeRoutine;
  if (!targetRoutine || !Array.isArray(targetRoutine.exercises)) {
    return { updated: false, reason: "routine-not-found" };
  }
  const exerciseIndex = targetRoutine.exercises.findIndex(
    (item) => item.id === normalizedId || item.routineExerciseId === normalizedId
  );
  if (exerciseIndex < 0) {
    return { updated: false, reason: "not-found" };
  }
  const memo = progressionPolicy.normalizeExerciseMemo(memoText);
  const nextExercises = targetRoutine.exercises.map((exercise, index) => {
    if (index !== exerciseIndex) return exercise;
    const copy = { ...exercise };
    if (memo) {
      copy.memo = memo;
    } else {
      delete copy.memo;
    }
    return copy;
  });
  await saveActiveRoutineExercises(nextExercises, targetRoutine);
  if (targetRoutine.id === activeRoutine?.id) {
    activeRoutine = {
      ...activeRoutine,
      exercises: activeRoutine.exercises.map((exercise, index) => {
        if (index !== exerciseIndex) return exercise;
        const copy = { ...exercise };
        if (memo) {
          copy.memo = memo;
        } else {
          delete copy.memo;
        }
        return copy;
      })
    };
  }
  return { updated: true, memo };
}

async function applyActiveRoutineProgressionTransition(
  exerciseIndex,
  transitionInput = {}
) {
  assertRoutineCanChange();
  const targetRoutine = activeRoutine;

  const currentExercise =
    targetRoutine.exercises[
      exerciseIndex
    ];

  if (!currentExercise) {
    throw new Error(
      "진행할 운동을 찾을 수 없습니다."
    );
  }

  if (
    transitionInput.routineExerciseId &&
    transitionInput.routineExerciseId !==
      currentExercise.routineExerciseId
  ) {
    throw new Error(
      "추천 대상 운동이 현재 루틴과 일치하지 않습니다."
    );
  }

  const policy =
    currentExercise.progressionPolicy;
  const state =
    currentExercise.progressionState;
  const target =
    progressionPolicy.getCurrentTarget(
      currentExercise,
      policy,
      state
    );

  const expectedWeight =
    Number(
      transitionInput.currentWeight
    );

  if (
    Number.isFinite(expectedWeight) &&
    Math.abs(
      expectedWeight -
      Number(currentExercise.weight)
    ) > 0.0001
  ) {
    throw new Error(
      "추천 계산 후 목표 중량이 변경되었습니다."
    );
  }

  const expectedStageIndex =
    Number(
      transitionInput.currentStageIndex
    );

  if (
    Number.isInteger(expectedStageIndex) &&
    expectedStageIndex !==
      target.stageIndex
  ) {
    throw new Error(
      "추천 계산 후 반복 단계가 변경되었습니다."
    );
  }

  const isPerSet =
    currentExercise.setMode === "per-set" &&
    Array.isArray(currentExercise.setPlans) &&
    currentExercise.setPlans.length > 0;
  const isAutoreg = Boolean(
    currentExercise.autoregRule &&
    (transitionInput.isAutoreg || transitionInput.autoregRule)
  );
  if (isAutoreg) {
    if (
      transitionInput.sessionId &&
      currentExercise.lastRecommendationSession === transitionInput.sessionId &&
      transitionInput.action !== "maintain"
    ) {
      throw new Error("이미 반영한 자동 조절 판정입니다. 현재 목표를 확인해 주세요.");
    }
    const nextAutoregState = window.JYMLog.autoregProgression?.normalizeAutoregState
      ? window.JYMLog.autoregProgression.normalizeAutoregState(
          currentExercise.autoregRule,
          transitionInput.nextAutoregState ?? currentExercise.autoregState,
          currentExercise
        )
      : (transitionInput.nextAutoregState ?? currentExercise.autoregState ?? null);
    const nextExerciseDraft = {
      ...currentExercise,
      weight: Number.isFinite(Number(transitionInput.nextWeight))
        ? Math.max(0, Math.round(Number(transitionInput.nextWeight) * 100) / 100)
        : currentExercise.weight,
      autoregRule: currentExercise.autoregRule,
      autoregState: nextAutoregState,
      lastRecommendationSession: transitionInput.sessionId || currentExercise.lastRecommendationSession || null
    };
    if (isPerSet && Array.isArray(transitionInput.nextSetPlans) && transitionInput.nextSetPlans.length > 0) {
      const normalizedPlans = progressionPolicy.normalizeSetPlans(
        transitionInput.nextSetPlans,
        currentExercise
      );
      const nextRep = progressionPolicy.getRepresentativeSetPlan(normalizedPlans) || normalizedPlans[0];
      nextExerciseDraft.setMode = "per-set";
      nextExerciseDraft.setPlans = normalizedPlans;
      nextExerciseDraft.sets = normalizedPlans.length;
      if (nextRep) {
        nextExerciseDraft.weight = nextRep.targetWeight;
        nextExerciseDraft.min = nextRep.minReps;
        nextExerciseDraft.max = nextRep.maxReps;
      }
      if (nextExerciseDraft.autoregState?.groupProgression) {
        const topP = normalizedPlans.find((p) => p.kind === "top");
        const backP = normalizedPlans.find((p) => p.kind === "backoff");
        if (topP) nextExerciseDraft.autoregState.groupProgression.top.targetWeight = topP.targetWeight;
        if (backP) nextExerciseDraft.autoregState.groupProgression.backoff.targetWeight = backP.targetWeight;
      }
    } else if (window.JYMLog.autoregProgression?.getRuleTarget) {
      const ruleTarget = window.JYMLog.autoregProgression.getRuleTarget(nextExerciseDraft, nextAutoregState);
      if (ruleTarget) {
        nextExerciseDraft.sets = ruleTarget.setCount;
        nextExerciseDraft.min = ruleTarget.minReps;
        nextExerciseDraft.max = ruleTarget.maxReps;
        nextExerciseDraft.progressionState = {
          currentStageIndex: ruleTarget.stageIndex,
          successStreak: 0,
          failureStreak: nextAutoregState?.stallCount ?? 0
        };
      }
    }
    const updatedAutoregExercise = normalizeRoutineExercise(
      targetRoutine.id,
      nextExerciseDraft,
      exerciseIndex
    );
    const nextExercises = targetRoutine.exercises.map((ex, idx) =>
      idx === exerciseIndex ? updatedAutoregExercise : ex
    );
    await saveActiveRoutineExercises(nextExercises, targetRoutine);
    return updatedAutoregExercise;
  }
  const adaptive = policy.recommendationMode === "adaptive";
  if (
    adaptive &&
    !isPerSet &&
    (transitionInput.recommendationKey !== progressionPolicy.recommendationKey(currentExercise) ||
      !transitionInput.sessionId ||
      currentExercise.lastRecommendationSession === transitionInput.sessionId)
  ) {
    throw new Error("이미 반영했거나 설정이 바뀐 추천입니다. 현재 목표를 확인해 주세요.");
  }
  if (isPerSet) {
    if (
      transitionInput.recommendationKey &&
      transitionInput.recommendationKey !== progressionPolicy.recommendationKey(currentExercise)
    ) {
      throw new Error("추천 계산 후 세트별 목표가 변경되었습니다. 현재 목표를 확인해 주세요.");
    }
    if (
      transitionInput.sessionId &&
      currentExercise.lastRecommendationSession === transitionInput.sessionId
    ) {
      throw new Error("이미 반영한 추천입니다. 현재 목표를 확인해 주세요.");
    }
    if (
      transitionInput.action !== "increase" ||
      !Array.isArray(transitionInput.nextSetPlans) ||
      transitionInput.nextSetPlans.length === 0
    ) {
      throw new Error("적용할 수 없는 세트별 진행 추천입니다.");
    }
    const nextSetPlans = progressionPolicy.normalizeSetPlans(
      transitionInput.nextSetPlans,
      currentExercise
    );
    const nextRep = progressionPolicy.getRepresentativeSetPlan(nextSetPlans) || nextSetPlans[0];
    const nextPerSetExercise = normalizeRoutineExercise(
      targetRoutine.id,
      {
        ...currentExercise,
        setMode: "per-set",
        setPlans: nextSetPlans,
        weight: nextRep.targetWeight,
        sets: nextSetPlans.length,
        min: nextRep.minReps,
        max: nextRep.maxReps,
        lastRecommendationSession: transitionInput.sessionId || null,
        progressionState: {
          currentStageIndex: policy.resetStageIndex,
          successStreak: 0,
          failureStreak: 0
        }
      },
      exerciseIndex
    );
    const nextExercises = targetRoutine.exercises.map((ex, idx) =>
      idx === exerciseIndex ? nextPerSetExercise : ex
    );
    await saveActiveRoutineExercises(nextExercises, targetRoutine);
    return nextPerSetExercise;
  }
  let plannedReps = null;
  let nextWeight =
    Number(currentExercise.weight);
  let nextState;

  if (transitionInput.action === "add-rep") {
    const reps = transitionInput.nextSetTargets;
    if (!adaptive || policy.strategy !== "rep-range" || !Array.isArray(reps) ||
        reps.length !== target.setCount ||
        !reps.every((n,i) => Number.isInteger(n) && n >= target.inputSetTargets[i] && n <= target.maxReps) ||
        !reps.some((n,i) => n > target.inputSetTargets[i])) {
      throw new Error("현재 반복 범위와 추천 횟수가 일치하지 않습니다.");
    }
    plannedReps = [...reps];
    nextState = {...state, successStreak: 0, failureStreak: 0};
  } else if (
    transitionInput.action ===
    "advance-stage"
  ) {
    if (
      policy.strategy !== "stage" ||
      target.stageIndex >=
        policy.stages.length - 1
    ) {
      throw new Error(
        "현재 운동은 다음 반복 단계로 이동할 수 없습니다."
      );
    }

    nextState = {
      currentStageIndex:
        target.stageIndex + 1,
      successStreak: 0,
      failureStreak: 0
    };
  } else if (
    transitionInput.action ===
    "increase"
  ) {
    if (
      policy.strategy === "manual" ||
      (
        policy.strategy === "stage" &&
        target.stageIndex <
          policy.stages.length - 1
      )
    ) {
      throw new Error(
        "현재 반복 단계에서는 중량을 증가할 수 없습니다."
      );
    }

    if (currentExercise.incrementKind === "list" &&
        !progressionPolicy.weightOptions(currentExercise.availableWeights, currentExercise.weight).next) {
      throw new Error("등록된 다음 중량이 없습니다. 중량 목록을 확인해 주세요.");
    }
    nextWeight = Math.round(
      (
        Number(currentExercise.weight) +
        Number(currentExercise.increment)
      ) * 100
    ) / 100;

    if (adaptive && (nextWeight > 1000 ||
        Math.round(currentExercise.increment * 100) * 10 > Math.round(currentExercise.weight * 100))) {
      throw new Error("자동 증량 범위를 벗어났습니다.");
    }
    nextState = {
      currentStageIndex:
        policy.resetStageIndex,
      successStreak: 0,
      failureStreak: 0
    };
  } else {
    throw new Error(
      "적용할 수 없는 진행 추천입니다."
    );
  }

  if (
    Number.isFinite(
      Number(transitionInput.nextWeight)
    ) &&
    Math.abs(
      Number(transitionInput.nextWeight) -
      nextWeight
    ) > 0.0001
  ) {
    throw new Error(
      "추천 중량과 현재 루틴 규칙이 일치하지 않습니다."
    );
  }

  if (
    Number.isInteger(
      Number(
        transitionInput.nextStageIndex
      )
    ) &&
    Number(
      transitionInput.nextStageIndex
    ) !== nextState.currentStageIndex
  ) {
    throw new Error(
      "추천 단계와 현재 루틴 규칙이 일치하지 않습니다."
    );
  }

  const updatedExercise =
    normalizeRoutineExercise(
      targetRoutine.id,
      {
        ...currentExercise,
        weight: nextWeight,
        plannedReps,
        lastRecommendationSession: adaptive ? transitionInput.sessionId : null,
        progressionState:
          nextState
      },
      exerciseIndex
    );

  const nextExercises =
    targetRoutine.exercises.map(
      (exercise, index) =>
        index === exerciseIndex
          ? updatedExercise
          : exercise
    );

  await saveActiveRoutineExercises(nextExercises, targetRoutine);

  return updatedExercise;
}

async function addActiveRoutineExercise(
  exerciseInput
) {
  const targetRoutine = assertEditorWritable();

  if (
    targetRoutine.exercises.length >= 30
  ) {
    throw new Error(
      "하나의 루틴에는 운동을 최대 30개까지 추가할 수 있습니다."
    );
  }

  const exerciseIndex =
    targetRoutine.exercises.length;

  const exerciseDraft = {
    id: createExerciseId(),
    templateId: "",
    equipment: "other",
    primaryBodyPart: "other",
    source: "custom",
    order: exerciseIndex,
    name: "새 운동",
    icon: "",
    type: "반복 범위형",
    weight: 0,
    sets: 3,
    min: 8,
    max: 12,
    rest: 90,
    increment: 2.5,
    previous:
      "이전 기록 없음"
  };

  const newExercise =
    validateExerciseInput(
      exerciseDraft,
      exerciseInput,
      exerciseIndex
    );

  const nextExercises = [
    ...targetRoutine.exercises,
    newExercise
  ];

  await saveActiveRoutineExercises(nextExercises, targetRoutine);

  return newExercise;
}

async function deleteActiveRoutineExercise(
  exerciseIndex
) {
  const targetRoutine = assertEditorWritable();

  if (
    targetRoutine.exercises.length <= 1
  ) {
    throw new Error(
      "루틴에는 최소 1개의 운동이 필요합니다."
    );
  }

  const deletedExercise =
    targetRoutine.exercises[
      exerciseIndex
    ];

  if (!deletedExercise) {
    throw new Error(
      "삭제할 운동을 찾을 수 없습니다."
    );
  }

  const nextExercises =
    targetRoutine.exercises.filter(
      (_, index) =>
        index !== exerciseIndex
    );

  await saveActiveRoutineExercises(nextExercises, targetRoutine);

  return deletedExercise;
}

async function reorderActiveRoutineExercises(
  sourceIndex,
  targetIndex
) {
  const targetRoutine = assertEditorWritable();

  const exerciseCount =
    targetRoutine.exercises.length;

  if (
    !Number.isInteger(sourceIndex) ||
    !Number.isInteger(targetIndex) ||
    sourceIndex < 0 ||
    targetIndex < 0 ||
    sourceIndex >= exerciseCount ||
    targetIndex >= exerciseCount
  ) {
    throw new Error(
      "변경할 운동 순서를 확인할 수 없습니다."
    );
  }

  if (sourceIndex === targetIndex) {
    return targetRoutine.exercises;
  }

  const nextExercises = [
    ...targetRoutine.exercises
  ];

  const [movedExercise] =
    nextExercises.splice(
      sourceIndex,
      1
    );

  nextExercises.splice(
    targetIndex,
    0,
    movedExercise
  );

  await saveActiveRoutineExercises(nextExercises, targetRoutine);

  return nextExercises;
}

async function moveActiveRoutineExercise(
  exerciseIndex,
  direction
) {
  const targetRoutine = assertEditorWritable();

  const movement =
    direction === "up"
      ? -1
      : direction === "down"
        ? 1
        : 0;

  if (movement === 0) {
    throw new Error(
      "운동 이동 방향이 올바르지 않습니다."
    );
  }

  const targetIndex =
    exerciseIndex + movement;

  if (
    targetIndex < 0 ||
    targetIndex >=
      targetRoutine.exercises.length
  ) {
    return targetRoutine.exercises;
  }

  return reorderActiveRoutineExercises(
    exerciseIndex,
    targetIndex
  );
}

async function createProgramFromTemplate(templateId) {
  const userId = activeRoutine?.userId;
  if (!userId) {
    throw new Error("로그인 사용자를 확인할 수 없습니다.");
  }
  const programApi = getProgramApi();
  if (!programApi) {
    throw new Error("프로그램 모듈을 불러오지 못했습니다.");
  }
  const specs = programApi.buildTemplateRoutineSpecs(templateId);
  if (availableRoutines.length + specs.days.length > MAX_ROUTINE_COUNT) {
    throw new Error(
      `루틴은 최대 ${MAX_ROUTINE_COUNT}개까지 만들 수 있습니다. 불필요한 루틴을 정리한 뒤 다시 시도해 주세요.`
    );
  }

  const programId = createProgramId();
  const reservedNames = new Set();
  const createdRoutines = [];
  const programDays = [];

  for (const daySpec of specs.days) {
    const routineId = createRoutineId();
    const routineName = createUniqueRoutineName(daySpec.routineName, reservedNames);
    const normalizedExercises = daySpec.exercises.map((exercise, exIdx) =>
      normalizeRoutineExercise(
        routineId,
        {
          ...cloneData(exercise),
          id: createExerciseId(),
          routineId,
          order: exIdx,
          progressionState: {
            currentStageIndex: 0,
            successStreak: 0,
            failureStreak: 0
          }
        },
        exIdx
      )
    );
    const routineDoc = {
      id: routineId,
      userId,
      schemaVersion: ROUTINE_SCHEMA_VERSION,
      name: routineName,
      code: routineId,
      description: normalizeDescription(daySpec.description),
      isActive: true,
      programContext: {
        programId,
        programName: specs.template.name,
        templateId: specs.template.id,
        blockType: specs.template.blockType,
        baseBlockType: specs.template.blockType,
        weekIndex: 1,
        totalWeeks: specs.template.totalWeeks,
        dayIndex: daySpec.dayIndex,
        dayLabel: daySpec.label,
        totalDays: specs.days.length,
        isDeload: false,
        deloadSource: null,
        deloadConfig: null
      },
      exercises: normalizedExercises
    };
    await setDoc(
      getRoutineDocument(userId, routineId),
      {
        ...routineDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    );
    replaceRoutineInCache(routineDoc);
    createdRoutines.push(routineDoc);
    programDays.push({
      dayIndex: daySpec.dayIndex,
      label: daySpec.label,
      routineId,
      routineName
    });
  }

  const program = programApi.normalizeProgram({
    schemaVersion: ROUTINE_SCHEMA_VERSION,
    id: programId,
    name: specs.template.name,
    templateId: specs.template.id,
    blockType: specs.template.blockType,
    totalWeeks: specs.template.totalWeeks,
    currentWeek: 1,
    currentDayIndex: 0,
    cycleCount: 1,
    deloadWeeks: specs.template.deloadWeeks,
    manualDeload: false,
    deloadConfig: specs.template.deloadConfig,
    days: programDays,
    completedSlots: [],
    createdAtMillis: Date.now(),
    updatedAtMillis: Date.now()
  });

  programs = [...programs, program];
  activeProgramId = program.id;
  await saveProgramPreferences(userId);

  if (!inWorkout() && createdRoutines[0]) {
    activeRoutine = createdRoutines[0];
    await savePreferredRoutineId(userId, activeRoutine.id);
    applyActiveRoutineToWorkout(true);
  } else {
    emitRoutineReady();
  }
  emitProgramChanged();

  return {
    program: cloneData(program),
    routines: cloneData(createdRoutines)
  };
}

async function applyProgramPreset(presetSpec, options = {}) {
  const userId = activeRoutine?.userId;
  if (!userId) {
    throw new Error("로그인 사용자를 확인할 수 없습니다.");
  }
  const programApi = getProgramApi();
  if (!programApi) {
    throw new Error("프로그램 모듈을 불러오지 못했습니다.");
  }
  const preset = presetSpec && typeof presetSpec === "object" ? presetSpec : null;
  if (!preset || !Array.isArray(preset.routines) || preset.routines.length === 0) {
    throw new Error("적용할 프리셋 정보를 확인할 수 없습니다.");
  }
  const existingProgram = programs.find((p) => p.templateId === preset.id);
  if (existingProgram && !options.force) {
    return {
      alreadyExists: true,
      program: cloneData(existingProgram),
      routines: []
    };
  }
  if (availableRoutines.length + preset.routines.length > MAX_ROUTINE_COUNT) {
    throw new Error(
      `루틴은 최대 ${MAX_ROUTINE_COUNT}개까지 만들 수 있습니다. 현재 ${availableRoutines.length}개이며 프리셋 적용 시 ${preset.routines.length}개가 추가됩니다.`
    );
  }

  const programId = createProgramId();
  const reservedNames = new Set();
  const createdRoutines = [];
  const programDays = [];
  const scheduleMap = {};
  let dayIdxCounter = 0;

  for (const routineSpec of preset.routines) {
    const routineId = createRoutineId();
    const routineName = createUniqueRoutineName(routineSpec.name, reservedNames);
    const isProgramDay = Boolean(routineSpec.programDayLabel);
    const assignedDayIndex = isProgramDay ? dayIdxCounter++ : null;
    const normalizedExercises = (routineSpec.exercises || []).map((exercise, exIdx) =>
      normalizeRoutineExercise(
        routineId,
        {
          ...cloneData(exercise),
          id: createExerciseId(),
          routineId,
          order: exIdx,
          progressionState: {
            currentStageIndex: 0,
            successStreak: 0,
            failureStreak: 0
          }
        },
        exIdx
      )
    );
    const routineDoc = {
      id: routineId,
      userId,
      schemaVersion: ROUTINE_SCHEMA_VERSION,
      name: routineName,
      code: routineId,
      description: normalizeDescription(routineSpec.description),
      isActive: true,
      programContext: isProgramDay
        ? {
            programId,
            programName: preset.name,
            templateId: preset.id,
            blockType: preset.blockType || "powerbuilding",
            baseBlockType: preset.blockType || "powerbuilding",
            weekIndex: 1,
            totalWeeks: preset.totalWeeks || 12,
            dayIndex: assignedDayIndex,
            dayLabel: routineSpec.programDayLabel,
            totalDays: preset.routines.filter((r) => Boolean(r.programDayLabel)).length,
            isDeload: false,
            deloadSource: null,
            deloadConfig: null
          }
        : null,
      exercises: normalizedExercises
    };
    await setDoc(
      getRoutineDocument(userId, routineId),
      {
        ...routineDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    );
    replaceRoutineInCache(routineDoc);
    createdRoutines.push(routineDoc);
    if (isProgramDay) {
      programDays.push({
        dayIndex: assignedDayIndex,
        label: routineSpec.programDayLabel,
        routineId,
        routineName
      });
    }
    if (routineSpec.scheduleDay) {
      scheduleMap[routineSpec.scheduleDay] = {
        type: "routine",
        routineId
      };
    }
  }

  const program = programApi.normalizeProgram({
    schemaVersion: ROUTINE_SCHEMA_VERSION,
    id: programId,
    name: preset.name,
    templateId: preset.id,
    blockType: preset.blockType || "powerbuilding",
    totalWeeks: preset.totalWeeks || 12,
    currentWeek: 1,
    currentDayIndex: 0,
    cycleCount: 1,
    deloadWeeks: Array.isArray(preset.deloadWeeks) ? preset.deloadWeeks : [7],
    manualDeload: false,
    deloadConfig: preset.deloadConfig || { mode: "volume", intensityReductionPct: 0, volumeReductionSets: 2 },
    weekNotes: preset.weekNotes || {},
    days: programDays,
    completedSlots: [],
    createdAtMillis: Date.now(),
    updatedAtMillis: Date.now()
  });

  programs = [...programs, program];
  activeProgramId = program.id;
  await saveProgramPreferences(userId);

  if (Object.keys(scheduleMap).length > 0 && window.JYMLog.routineSchedule?.applyPresetSchedule) {
    try {
      await window.JYMLog.routineSchedule.applyPresetSchedule(scheduleMap);
    } catch (error) {
      console.warn("[JYM Log] 프리셋 주간 일정 자동 배정 실패", error);
    }
  }

  if (!inWorkout() && createdRoutines[0]) {
    activeRoutine = createdRoutines[0];
    await savePreferredRoutineId(userId, activeRoutine.id);
    applyActiveRoutineToWorkout(true);
  } else {
    emitRoutineReady();
  }
  emitProgramChanged();

  return {
    alreadyExists: false,
    program: cloneData(program),
    routines: cloneData(createdRoutines),
    scheduleMap
  };
}

async function applyFullDeloadWeek(programId = activeProgramId, deloadConfig = null) {
  const userId = activeRoutine?.userId;
  if (!userId) {
    throw new Error("로그인 사용자를 확인할 수 없습니다.");
  }
  const target = programs.find((p) => p.id === programId);
  if (!target) {
    throw new Error("활성 프로그램을 찾을 수 없습니다.");
  }
  const programApi = getProgramApi();
  const nextConfig = programApi?.normalizeDeloadConfig
    ? programApi.normalizeDeloadConfig(deloadConfig || { mode: "volume", intensityReductionPct: 0, volumeReductionSets: 2 })
    : { mode: "volume", intensityReductionPct: 0, volumeReductionSets: 2 };
  const updated = {
    ...target,
    manualDeload: true,
    deloadConfig: nextConfig,
    updatedAtMillis: Date.now()
  };
  programs = programs.map((p) => (p.id === programId ? updated : p));
  await saveProgramPreferences(userId);
  emitProgramChanged();
  return cloneData(updated);
}

async function setActiveProgram(programId) {
  const userId = activeRoutine?.userId;
  if (!userId) {
    throw new Error("로그인 사용자를 확인할 수 없습니다.");
  }
  if (!programId) {
    activeProgramId = null;
    await saveProgramPreferences(userId);
    emitProgramChanged();
    return null;
  }
  const target = programs.find((p) => p.id === programId);
  if (!target) {
    throw new Error("선택한 프로그램을 찾을 수 없습니다.");
  }
  activeProgramId = target.id;
  await saveProgramPreferences(userId);

  const dayRoutineId = target.days[target.currentDayIndex]?.routineId || target.days[0]?.routineId;
  const dayRoutine = dayRoutineId
    ? availableRoutines.find((r) => r.id === dayRoutineId)
    : null;
  if (!inWorkout() && dayRoutine && activeRoutine?.id !== dayRoutine.id) {
    activeRoutine = dayRoutine;
    await savePreferredRoutineId(userId, activeRoutine.id);
    applyActiveRoutineToWorkout(true);
  }
  emitProgramChanged();
  return cloneData(target);
}

async function deleteProgram(programId, { deleteRoutines = false } = {}) {
  const userId = activeRoutine?.userId;
  if (!userId) {
    throw new Error("로그인 사용자를 확인할 수 없습니다.");
  }
  const target = programs.find((p) => p.id === programId);
  if (!target) {
    throw new Error("삭제할 프로그램을 찾을 수 없습니다.");
  }

  const routineIdsToRemove = new Set(
    deleteRoutines
      ? target.days.map((d) => d.routineId).filter((id) => id && id !== DEFAULT_ROUTINE_ID)
      : []
  );

  if (deleteRoutines && inWorkout() && routineIdsToRemove.has(workout.state.routineId)) {
    throw new Error("현재 운동 중인 루틴은 삭제할 수 없습니다.");
  }

  programs = programs.filter((p) => p.id !== programId);
  if (activeProgramId === programId) {
    activeProgramId = null;
  }
  await saveProgramPreferences(userId);

  if (deleteRoutines && routineIdsToRemove.size > 0) {
    for (const rid of routineIdsToRemove) {
      if (availableRoutines.length <= 1) break;
      try {
        await deleteDoc(getRoutineDocument(userId, rid));
        availableRoutines = sortRoutineList(
          availableRoutines.filter((r) => r.id !== rid)
        );
      } catch (error) {
        console.warn("[JYM Log] 프로그램 루틴 삭제 실패:", rid, error);
      }
    }
    if (!availableRoutines.some((r) => r.id === activeRoutine?.id)) {
      activeRoutine =
        availableRoutines.find((r) => r.id === DEFAULT_ROUTINE_ID) ||
        availableRoutines[0] ||
        null;
      if (activeRoutine) {
        await savePreferredRoutineId(userId, activeRoutine.id);
        applyActiveRoutineToWorkout(!inWorkout());
      }
    }
  }

  emitProgramChanged();
  return { deletedProgramId: programId };
}

async function toggleProgramManualDeload(programId, enabled = null) {
  const userId = activeRoutine?.userId;
  if (!userId) {
    throw new Error("로그인 사용자를 확인할 수 없습니다.");
  }
  const index = programs.findIndex((p) => p.id === (programId || activeProgramId));
  if (index < 0) {
    throw new Error("대상 프로그램을 찾을 수 없습니다.");
  }
  const current = programs[index];
  const nextManualDeload = enabled === null ? !current.manualDeload : Boolean(enabled);
  const updated = {
    ...current,
    manualDeload: nextManualDeload,
    updatedAtMillis: Date.now()
  };
  programs = programs.map((p, i) => (i === index ? updated : p));
  await saveProgramPreferences(userId);
  emitProgramChanged();
  return cloneData(updated);
}

async function updateProgramPosition(programId, weekIndex, dayIndex) {
  const userId = activeRoutine?.userId;
  if (!userId) {
    throw new Error("로그인 사용자를 확인할 수 없습니다.");
  }
  const index = programs.findIndex((p) => p.id === (programId || activeProgramId));
  if (index < 0) {
    throw new Error("대상 프로그램을 찾을 수 없습니다.");
  }
  const current = programs[index];
  const nextWeek = Math.min(current.totalWeeks, Math.max(1, Math.round(Number(weekIndex) || 1)));
  const nextDayIndex = Math.min(Math.max(0, current.days.length - 1), Math.max(0, Math.round(Number(dayIndex) || 0)));
  const updated = {
    ...current,
    currentWeek: nextWeek,
    currentDayIndex: nextDayIndex,
    updatedAtMillis: Date.now()
  };
  programs = programs.map((p, i) => (i === index ? updated : p));
  await saveProgramPreferences(userId);

  const dayRoutineId = updated.days[nextDayIndex]?.routineId;
  const dayRoutine = dayRoutineId
    ? availableRoutines.find((r) => r.id === dayRoutineId)
    : null;
  if (!inWorkout() && dayRoutine && activeRoutine?.id !== dayRoutine.id) {
    activeRoutine = dayRoutine;
    await savePreferredRoutineId(userId, activeRoutine.id);
    applyActiveRoutineToWorkout(true);
  }
  emitProgramChanged();
  return cloneData(updated);
}

async function recordProgramSessionCompletion(programContext, sessionId = null, completedAtMillis = null) {
  const userId = activeRoutine?.userId;
  const programApi = getProgramApi();
  if (!userId || !programApi || !programContext?.programId) {
    return null;
  }
  const index = programs.findIndex((p) => p.id === programContext.programId);
  if (index < 0) return null;

  const updated = programApi.advanceProgramAfterSession(
    programs[index],
    programContext,
    sessionId,
    completedAtMillis
  );
  programs = programs.map((p, i) => (i === index ? updated : p));
  await saveProgramPreferences(userId);

  const nextDayRoutineId = updated.days[updated.currentDayIndex]?.routineId;
  if (!inWorkout() && nextDayRoutineId && activeProgramId === updated.id) {
    const nextRoutine = availableRoutines.find((r) => r.id === nextDayRoutineId);
    if (nextRoutine && activeRoutine?.id !== nextRoutine.id) {
      activeRoutine = nextRoutine;
      await savePreferredRoutineId(userId, activeRoutine.id);
      workout.replaceExercises(activeRoutine.exercises, false);
      emitRoutineReady();
    }
  }
  emitProgramChanged();
  return cloneData(updated);
}

window.JYMLog.routines =
  Object.freeze({
    ensureActiveRoutine,
    alignRoutineWithWorkoutState,

    switchActiveRoutine,
    createRoutine,
    duplicateActiveRoutine,
    deleteActiveRoutine,

    updateActiveRoutineMetadata,
    updateActiveRoutineExercise,
    updateExerciseMemo,
    applyActiveRoutineProgressionTransition,
    applySessionPlanToRoutine,
    addActiveRoutineExercise,
    deleteActiveRoutineExercise,
    reorderActiveRoutineExercises,
    moveActiveRoutineExercise,

    createProgramFromTemplate,
    applyProgramPreset,
    applyFullDeloadWeek,
    setActiveProgram,
    deleteProgram,
    toggleProgramManualDeload,
    updateProgramPosition,
    recordProgramSessionCompletion,
    getProgramContextForRoutine,

    selectForEditing,
    get editingRoutine() { return editingRoutine(); },
    get editorLocked() { return editorLocked(); },
    get activeRoutine() {
      return activeRoutine;
    },

    get activeRoutineId() {
      return (
        activeRoutine?.id ||
        null
      );
    },

    get routines() {
      return cloneData(
        availableRoutines
      );
    },

    get programs() {
      return cloneData(programs);
    },

    get activeProgram() {
      const current = getActiveProgram();
      return current ? cloneData(current) : null;
    },

    get activeProgramId() {
      return activeProgramId;
    },

    get canDeleteActiveRoutine() {
      return Boolean(
        !inWorkout() && activeRoutine &&
        activeRoutine.id !==
          DEFAULT_ROUTINE_ID &&
        availableRoutines.length > 1
      );
    }
  });

export {
  ensureActiveRoutine,
  alignRoutineWithWorkoutState,

  switchActiveRoutine,
  createRoutine,
  duplicateActiveRoutine,
  deleteActiveRoutine,

  updateActiveRoutineMetadata,
  updateActiveRoutineExercise,
  updateExerciseMemo,
  applyActiveRoutineProgressionTransition,
  applySessionPlanToRoutine,
  addActiveRoutineExercise,
  deleteActiveRoutineExercise,
  reorderActiveRoutineExercises,
  moveActiveRoutineExercise,
  createProgramFromTemplate,
  applyProgramPreset,
  applyFullDeloadWeek,
  setActiveProgram,
  deleteProgram,
  toggleProgramManualDeload,
  updateProgramPosition,
  recordProgramSessionCompletion,
  getProgramContextForRoutine
};
