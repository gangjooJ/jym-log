import {
  doc,
  serverTimestamp,
  setDoc,
  Timestamp
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

import {
  auth,
  db
} from "./firebase-client.js";

window.JYMLog = window.JYMLog || {};

const workout = window.JYMLog.workout;
const progressionPolicy =
  window.JYMLog.progressionPolicy;

if (!progressionPolicy) {
  throw new Error(
    "진행 정책 모듈을 불러오지 못했습니다."
  );
}

const SESSION_SCHEMA_VERSION = 1;

const pendingSessionSaves =
  new Map();

function summarizeExerciseResults(
  exerciseResults
) {
  let completedSets = 0;
  let totalVolume = 0;

  (exerciseResults || []).forEach(
    (exercise) => {
      if (exercise?.status === "skipped") {
        return;
      }

      (exercise?.sets || []).forEach(
        (set) => {
          if (!set?.done) {
            return;
          }

          completedSets += 1;
          totalVolume +=
            (Number(set.weight) ||
              0) *
            (Number(set.reps) || 0);
        }
      );
    }
  );

  return {
    completedSets,
    totalVolume:
      Math.round(totalVolume)
  };
}

function dispatchSessionEvent(
  eventName,
  detail
) {
  if (
    typeof window === "undefined" ||
    typeof window.dispatchEvent !==
      "function" ||
    typeof CustomEvent !== "function"
  ) {
    return;
  }

  window.dispatchEvent(
    new CustomEvent(eventName, {
      detail
    })
  );
}

function buildCompletedWorkoutSessionPayload(
  state,
  userId
) {
  const startedAtMillis =
    Number(state.startedAt);

  const completedAtMillis =
    Number(
      state.completedAt || Date.now()
    );

  const durationSeconds =
    Math.max(
      0,
      Math.floor(
        (
          completedAtMillis -
          startedAtMillis
        ) / 1000
      )
    );

  const routineApi =
    window.JYMLog.routines;

  const activeRoutine =
    routineApi?.activeRoutine;

  const routineId =
    String(
      state.routineId ||
      activeRoutine?.id ||
      "main"
    );

  const sessionRoutine =
    routineApi?.routines
      ?.find(
        (routine) =>
          routine.id ===
          routineId
      ) ||
    activeRoutine;

  const routineName =
    String(
      state.routineName ||
      sessionRoutine?.name ||
      "운동 루틴"
    );

  const routineCode =
    String(
      state.routineCode ||
      sessionRoutine?.code ||
      routineId
    );

  const exerciseResults =
    buildExerciseResults(
      state,
      routineId
    );

  const {
    completedSets,
    totalVolume
  } = summarizeExerciseResults(
    exerciseResults
  );

  return {
    userId,
    schemaVersion:
      SESSION_SCHEMA_VERSION,
    routineId,
    routineName,
    routineCode,

    scheduledDate:
      state.scheduledDate ||
      null,

    scheduleSource:
      state.scheduleSource ||
      "manual",

    scheduledType:
      state.scheduledType ||
      "manual",

    scheduledRoutineId:
      state.scheduledRoutineId ||
      null,

    scheduledRoutineName:
      state.scheduledRoutineName ||
      null,

    overrideRoutineId:
      state.overrideRoutineId ||
      null,

    overrideRoutineName:
      state.overrideRoutineName ||
      null,

    startedAtMillis,
    completedAtMillis,
    durationSeconds,
    completedSets,
    totalVolume,
    stopReason: state.stopReason || null,
    fatigue:
      Number(state.fatigue) || 3,
    benchPressSuccess:
      isBenchPressSuccess(
        state,
        routineId
      ),
    programContext:
      state.sessionPlan?.programContext
        ? JSON.parse(JSON.stringify(state.sessionPlan.programContext))
        : null,
    exercises: exerciseResults
  };
}

async function writeSessionPayloadToFirestore(
  userId,
  sessionId,
  payload
) {
  const sessionDocument = doc(
    db,
    "users",
    userId,
    "workoutSessions",
    sessionId
  );

  const startedAtMillis =
    Number(payload?.startedAtMillis);
  const completedAtMillis =
    Number(payload?.completedAtMillis);

  await setDoc(
    sessionDocument,
    {
      ...payload,
      userId,
      startedAt:
        Timestamp.fromMillis(
          startedAtMillis
        ),
      completedAt:
        Timestamp.fromMillis(
          completedAtMillis
        ),
      savedAt:
        serverTimestamp()
    },
    {
      merge: true
    }
  );

  // The write belongs to the original account even if it finished after sign-out.
  if (auth.currentUser?.uid !== userId) {
    const accountError = new Error(
      "로그인 계정이 변경되었습니다."
    );
    accountError.code =
      "session/account-changed";
    throw accountError;
  }

  window.JYMLog.storage
    ?.clearPendingSession?.(
      userId,
      sessionId
    );

  dispatchSessionEvent(
    "jym-log:workout-session-saved",
    {
      sessionId,
      completedAtMillis
    }
  );

  return sessionId;
}

async function persistCompletedWorkoutSession(
  state = workout.state
) {
  const user = auth.currentUser;

  if (!user?.uid) {
    throw new Error(
      "로그인 사용자를 확인할 수 없습니다."
    );
  }

  if (
    !state?.started ||
    !state?.completed ||
    !state?.startedAt
  ) {
    throw new Error(
      "완료된 운동 상태가 아닙니다."
    );
  }

  if (
    typeof workout
      .validateWorkoutCompletion !==
    "function"
  ) {
    throw new Error(
      "운동 완료 검증 기능을 불러오지 못했습니다."
    );
  }

  const completionValidation =
    workout
      .validateWorkoutCompletion(
        state
      );

  if (
    !completionValidation.valid
  ) {
    throw new Error(
      completionValidation.message
    );
  }

  const sessionId =
    getCompletedWorkoutSessionId(
      state
    );

  const payload =
    buildCompletedWorkoutSessionPayload(
      state,
      user.uid
    );

  window.JYMLog.storage
    ?.savePendingSession?.(
      user.uid,
      sessionId,
      payload
    );

  try {
    return await writeSessionPayloadToFirestore(
      user.uid,
      sessionId,
      payload
    );
  } catch (error) {
    if (
      error?.code !==
      "session/account-changed"
    ) {
      dispatchSessionEvent(
        "jym-log:workout-session-save-failed",
        {
          sessionId,
          message:
            error?.message ||
            "완료 운동 기록을 저장하지 못했습니다."
        }
      );
    }

    throw error;
  }
}

function getPendingWorkoutSessions() {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    return [];
  }

  return (
    window.JYMLog.storage
      ?.loadPendingSessions?.(uid) ||
    []
  );
}

async function retryPendingWorkoutSessions() {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    return {
      attempted: 0,
      savedIds: [],
      failedIds: []
    };
  }

  const pendingEntries =
    getPendingWorkoutSessions();
  const savedIds = [];
  const failedIds = [];

  for (const entry of pendingEntries) {
    if (auth.currentUser?.uid !== uid) {
      break;
    }

    const pendingKey = JSON.stringify([
      uid,
      entry.sessionId
    ]);
    let savePromise =
      pendingSessionSaves.get(
        pendingKey
      );

    if (!savePromise) {
      savePromise =
        writeSessionPayloadToFirestore(
          uid,
          entry.sessionId,
          entry.payload
        )
          .catch((error) => {
            if (
              error?.code !==
              "session/account-changed"
            ) {
              dispatchSessionEvent(
                "jym-log:workout-session-save-failed",
                {
                  sessionId:
                    entry.sessionId,
                  message:
                    error?.message ||
                    "완료 운동 기록을 저장하지 못했습니다."
                }
              );
            }
            throw error;
          })
          .finally(() => {
            if (
              pendingSessionSaves.get(
                pendingKey
              ) === savePromise
            ) {
              pendingSessionSaves.delete(
                pendingKey
              );
            }
          });

      pendingSessionSaves.set(
        pendingKey,
        savePromise
      );
    }

    try {
      await savePromise;
      savedIds.push(entry.sessionId);
    } catch {
      failedIds.push(entry.sessionId);
    }
  }

  return {
    attempted: pendingEntries.length,
    savedIds,
    failedIds
  };
}

function getExerciseSets(
  state,
  exercise,
  exerciseIndex,
  target
) {
  const sets = [];

  for (
    let setIndex = 0;
    setIndex < target.setCount;
    setIndex += 1
  ) {
    const savedSet =
      state.sets?.[
        `${exerciseIndex}-${setIndex}`
      ];

    sets.push({
      setNumber: setIndex + 1,
      weight:
        Number(
          savedSet?.weight ??
          exercise.weight
        ) || 0,
      reps:
        Number(
          savedSet?.reps ??
          target.inputSetTargets[
            setIndex
          ] ??
          exercise.min
        ) || 0,
      kind: Object.hasOwn(progressionPolicy.setKinds, savedSet?.kind) ? savedSet.kind : null,
      rir: progressionPolicy.isRir(savedSet?.rir) ? savedSet.rir : null,
      ...(savedSet?.maxEffort === true && savedSet.done && savedSet.kind === "work" &&
          savedSet.rir === 0 && setIndex === target.setCount - 1 ? {maxEffort:true} : {}),
      done: Boolean(savedSet?.done)
    });
  }

  return sets;
}

function buildSetsFromSessionEntry(entry, normalizedExercise, target) {
  const planSets = Array.isArray(entry?.sets) ? entry.sets : [];
  const totalCount = entry?.status === "partial-replaced"
    ? planSets.length
    : Math.max(planSets.length, target.setCount);
  const sets = [];

  for (let setIndex = 0; setIndex < totalCount; setIndex += 1) {
    const savedSet = planSets[setIndex];
    const hasPlanMeta = Boolean(savedSet?.planSetId || normalizedExercise.setMode === "per-set");
    sets.push({
      ...(savedSet?.setId ? { setId: savedSet.setId } : {}),
      ...(hasPlanMeta
        ? {
            planSetId: savedSet?.planSetId || normalizedExercise.setPlans?.[setIndex]?.planSetId || null,
            progressionRole: savedSet?.progressionRole || normalizedExercise.setPlans?.[setIndex]?.progressionRole || null,
            targetWeight: Number(savedSet?.targetWeight ?? normalizedExercise.setPlans?.[setIndex]?.targetWeight ?? normalizedExercise.weight) || 0,
            minReps: Number(savedSet?.minReps ?? normalizedExercise.setPlans?.[setIndex]?.minReps ?? normalizedExercise.min) || 1,
            maxReps: Number(savedSet?.maxReps ?? normalizedExercise.setPlans?.[setIndex]?.maxReps ?? normalizedExercise.max) || 1,
            targetRir: progressionPolicy.isRir(savedSet?.targetRir)
              ? savedSet.targetRir
              : (progressionPolicy.isRir(normalizedExercise.setPlans?.[setIndex]?.targetRir) ? normalizedExercise.setPlans[setIndex].targetRir : null),
            ...(savedSet?.link ? { link: JSON.parse(JSON.stringify(savedSet.link)) } : {})
          }
        : {}),
      setNumber: setIndex + 1,
      weight:
        Number(
          savedSet?.weight ??
          normalizedExercise.weight
        ) || 0,
      reps:
        Number(
          savedSet?.reps ??
          target.inputSetTargets[setIndex] ??
          normalizedExercise.min
        ) || 0,
      kind: Object.hasOwn(progressionPolicy.setKinds, savedSet?.kind) ? savedSet.kind : null,
      rir: progressionPolicy.isRir(savedSet?.rir) ? savedSet.rir : null,
      ...(savedSet?.maxEffort === true && savedSet.done && savedSet.kind === "work" &&
          savedSet.rir === 0 && setIndex === totalCount - 1 ? { maxEffort: true } : {}),
      done: Boolean(savedSet?.done)
    });
  }

  return sets;
}

function buildExerciseResults(
  state,
  routineId
) {
  const planEntries =
    state?.sessionPlan &&
    Array.isArray(state.sessionPlan.entries) &&
    state.sessionPlan.entries.length > 0
      ? state.sessionPlan.entries
      : null;

  if (planEntries) {
    return planEntries.map(
      (entry, exerciseIndex) => {
        const normalizedExercise =
          progressionPolicy.normalizeRoutineExercise(
            entry.exercise || {},
            {
              routineId,
              index: exerciseIndex
            }
          );

        const progressionSnapshot =
          progressionPolicy.createSnapshot(
            normalizedExercise,
            {
              routineId,
              index: exerciseIndex
            }
          );

        const target = progressionSnapshot.target;
        const sets = buildSetsFromSessionEntry(
          entry,
          normalizedExercise,
          target
        );

        return {
          entryId: entry.entryId || null,
          origin: entry.origin || "planned",
          status: entry.status || "active",
          originExerciseId: entry.originExerciseId || null,
          replacedFromEntryId: entry.replacedFromEntryId || null,
          routineExerciseId: normalizedExercise.routineExerciseId,
          exerciseId: normalizedExercise.id,
          goal: normalizedExercise.goal,
          templateId: normalizedExercise.templateId || null,
          equipment: normalizedExercise.equipment || "other",
          primaryBodyPart: normalizedExercise.primaryBodyPart || "other",
          source: normalizedExercise.source || "legacy",
          ...(normalizedExercise.memo ? { memo: normalizedExercise.memo } : {}),
          exerciseIndex,
          order: exerciseIndex,
          name: normalizedExercise.name,
          type: normalizedExercise.type,
          target: {
            weight: target.weight,
            sets: target.setCount,
            minReps: target.minReps,
            maxReps: target.maxReps,
            setTargets: [...target.inputSetTargets],
            successSetTargets: [...target.successSetTargets],
            strategy: target.strategy,
            stageIndex: target.stageIndex,
            stageId: target.stageId
          },
          progressionSnapshot,
          sets
        };
      }
    );
  }

  return workout.exercises.map(
    (exercise, exerciseIndex) => {
      const normalizedExercise =
        progressionPolicy
          .normalizeRoutineExercise(
            exercise,
            {
              routineId,
              index: exerciseIndex
            }
          );

      const progressionSnapshot =
        progressionPolicy.createSnapshot(
          normalizedExercise,
          {
            routineId,
            index: exerciseIndex
          }
        );

      const target =
        progressionSnapshot.target;

      const sets = getExerciseSets(
        state,
        normalizedExercise,
        exerciseIndex,
        target
      );

      return {
        routineExerciseId:
          normalizedExercise
            .routineExerciseId,
        exerciseId: normalizedExercise.id,
        goal: normalizedExercise.goal,

        templateId:
          normalizedExercise
            .templateId ||
          null,

        equipment:
          normalizedExercise
            .equipment ||
          "other",

        primaryBodyPart:
          normalizedExercise
            .primaryBodyPart ||
          "other",

        source:
          normalizedExercise
            .source ||
          "legacy",
        ...(normalizedExercise.memo ? { memo: normalizedExercise.memo } : {}),

        exerciseIndex,
        order: exerciseIndex,
        name:
          normalizedExercise.name,
        type:
          normalizedExercise.type,
        target: {
          weight: target.weight,
          sets: target.setCount,
          minReps: target.minReps,
          maxReps: target.maxReps,
          setTargets:
            [...target.inputSetTargets],
          successSetTargets:
            [...target.successSetTargets],
          strategy:
            target.strategy,
          stageIndex:
            target.stageIndex,
          stageId:
            target.stageId
        },
        progressionSnapshot,
        sets
      };
    }
  );
}

function isBenchPressSuccess(
  state,
  routineId
) {
  const firstExercise =
    workout.exercises[0];

  if (!firstExercise) {
    return false;
  }

  const normalizedExercise =
    progressionPolicy
      .normalizeRoutineExercise(
        firstExercise,
        {
          routineId,
          index: 0
        }
      );

  const target =
    progressionPolicy
      .getCurrentTarget(
        normalizedExercise,
        normalizedExercise
          .progressionPolicy,
        normalizedExercise
          .progressionState
      );

  const sets = getExerciseSets(
    state,
    normalizedExercise,
    0,
    target
  );

  return progressionPolicy
    .evaluateSets(
      sets,
      target,
      target.weight
    ).success;
}

function getCompletedWorkoutSessionId(
  state
) {
  const startedAtMillis =
    Number(
      state?.startedAt
    );

  if (
    !Number.isFinite(
      startedAtMillis
    ) ||
    startedAtMillis <= 0
  ) {
    return "";
  }

  return `session-${Math.floor(
    startedAtMillis
  )}`;
}

function saveCompletedWorkoutSession(
  state = workout.state
) {
  const sessionId =
    getCompletedWorkoutSessionId(
      state
    );

  /*
   * 시작 시각이 잘못된 상태는
   * 실제 저장 함수의 검증에서
   * 명확한 오류를 반환하게 합니다.
   */
  if (!sessionId) {
    return persistCompletedWorkoutSession(
      state
    );
  }

  const uid = auth.currentUser?.uid;
  if (!uid) return persistCompletedWorkoutSession(state);
  const pendingKey = JSON.stringify([uid,sessionId]);
  const existingSave =
    pendingSessionSaves.get(
      pendingKey
    );

  /*
   * 같은 운동 세션을 저장 중이면
   * 새 Firestore 요청을 만들지 않고
   * 진행 중인 Promise를 반환합니다.
   */
  if (existingSave) {
    return existingSave;
  }

  const savePromise =
    persistCompletedWorkoutSession(
      state
    ).finally(
      () => {
        if (
          pendingSessionSaves.get(
            pendingKey
          ) === savePromise
        ) {
          pendingSessionSaves.delete(
            pendingKey
          );
        }
      }
    );

  pendingSessionSaves.set(
    pendingKey,
    savePromise
  );

  return savePromise;
}

if (
  typeof window !== "undefined" &&
  typeof window.addEventListener ===
    "function"
) {
  window.addEventListener(
    "online",
    () => {
      if (
        getPendingWorkoutSessions()
          .length > 0
      ) {
        void retryPendingWorkoutSessions();
      }
    }
  );
}

if (
  typeof document !== "undefined" &&
  typeof document.addEventListener ===
    "function"
) {
  document.addEventListener(
    "visibilitychange",
    () => {
      if (
        document.hidden ||
        (typeof navigator !==
          "undefined" &&
          navigator.onLine === false)
      ) {
        return;
      }

      if (
        getPendingWorkoutSessions()
          .length > 0
      ) {
        void retryPendingWorkoutSessions();
      }
    }
  );
}

window.JYMLog.sessions =
  Object.freeze({
    saveCompletedWorkoutSession,
    retryPendingWorkoutSessions,
    getPendingWorkoutSessions
  });

export {
  saveCompletedWorkoutSession,
  retryPendingWorkoutSessions,
  getPendingWorkoutSessions
};

