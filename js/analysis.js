import { calculateEstimatedOneRm } from "./performance.js";
import {
  loadAllWorkoutSessions,
  loadRecentWorkoutSessions
} from "./history.js";

window.JYMLog =
  window.JYMLog || {};

const MAX_TREND_POINTS =
  8;

function getMondayStart(
  dateValue = new Date()
) {
  const date =
    new Date(dateValue);

  const currentDay =
    date.getDay();

  const mondayOffset =
    currentDay === 0
      ? -6
      : 1 - currentDay;

  date.setHours(
    0,
    0,
    0,
    0
  );

  date.setDate(
    date.getDate() +
    mondayOffset
  );

  return date;
}

function getSundayEnd(
  monday
) {
  const sunday =
    new Date(monday);

  sunday.setDate(
    monday.getDate() + 6
  );

  sunday.setHours(
    23,
    59,
    59,
    999
  );

  return sunday;
}

function normalizeExerciseName(
  value
) {
  return String(
    value || ""
  ).trim();
}

function getCompletedSets(
  exercise
) {
  return (
    Array.isArray(
      exercise?.sets
    )
      ? exercise.sets
      : []
  )
    .filter(
      (set) =>
        Boolean(set?.done)
    )
    .map(
      (set) => ({
        weight:
          Math.max(
            0,
            Number(
              set?.weight
            ) || 0
          ),

        reps:
          Math.max(
            0,
            Number(
              set?.reps
            ) || 0
          ),

        kind:
          typeof set?.kind === "string"
            ? set.kind
            : "work"
      })
    )
    .filter(
      (set) =>
        set.weight > 0 &&
        set.reps > 0
    );
}

function countSessionCompletedSets(
  session
) {
  const storedCount =
    Math.max(
      0,
      Number(
        session?.completedSets
      ) || 0
    );

  const derivedCount =
    (
      Array.isArray(
        session?.exercises
      )
        ? session.exercises
        : []
    )
      .reduce(
        (
          total,
          exercise
        ) =>
          total +
          (
            Array.isArray(
              exercise?.sets
            )
              ? exercise.sets
                  .filter(
                    (set) =>
                      Boolean(
                        set?.done
                      )
                  )
                  .length
              : 0
          ),
        0
      );

  return Math.max(
    storedCount,
    derivedCount
  );
}

function createExerciseSessionPoint(
  session,
  exercise
) {
  const completedSets =
    getCompletedSets(
      exercise
    );

  if (
    completedSets.length ===
    0
  ) {
    return null;
  }

  // 워밍업 세트를 제외한 작업 세트 기준으로 강도·추정 1RM·볼륨 집계
  // (워밍업만 기록된 예외 세션은 기존처럼 전체 세트 폴백)
  const workingSets = completedSets.filter(
    (set) => set.kind !== "warmup"
  );
  const metricSets =
    workingSets.length > 0 ? workingSets : completedSets;
  const warmupSetCount =
    completedSets.length - workingSets.length;
  const isDeload = Boolean(
    session?.programContext?.isDeload === true ||
    session?.isDeload === true
  );

  const topWeight =
    Math.max(
      ...metricSets.map(
        (set) =>
          set.weight
      )
    );

  const estimatedOneRm =
    Math.max(
      ...metricSets.map(
        (set) =>
          calculateEstimatedOneRm(
            set.weight,
            set.reps
          )
      )
    );

  const volume =
    Math.round(
      metricSets.reduce(
        (
          total,
          set
        ) =>
          total +
          set.weight *
          set.reps,
        0
      )
    );

  return {
    sessionId:
      session.id,

    completedAtMillis:
      Number(
        session.completedAtMillis
      ) || 0,

    routineName:
      session.routineName ||
      "운동 세션",

    topWeight,
    estimatedOneRm,
    volume,

    completedSetCount:
      metricSets.length,

    totalCompletedSetCount:
      completedSets.length,

    warmupSetCount,
    isDeload,
    programContext:
      session?.programContext || null
  };
}

function getExerciseNames(
  sessions
) {
  const names =
    new Set();

  sessions.forEach(
    (session) => {
      const exercises =
        Array.isArray(
          session?.exercises
        )
          ? session.exercises
          : [];

      exercises.forEach(
        (exercise) => {
          const name =
            normalizeExerciseName(
              exercise?.name
            );

          if (
            name &&
            getCompletedSets(
              exercise
            ).length > 0
          ) {
            names.add(name);
          }
        }
      );
    }
  );

  return [
    ...names
  ].sort(
    (left, right) =>
      left.localeCompare(
        right,
        "ko"
      )
  );
}

function buildExerciseTrend(
  sessions,
  exerciseName
) {
  const normalizedName =
    normalizeExerciseName(
      exerciseName
    );

  if (!normalizedName) {
    return [];
  }

  return sessions
    .map(
      (session) => {
        const exercises =
          Array.isArray(
            session?.exercises
          )
            ? session.exercises
            : [];

        const exercise =
          exercises.find(
            (item) =>
              normalizeExerciseName(
                item?.name
              ) ===
              normalizedName
          );

        return exercise
          ? createExerciseSessionPoint(
              session,
              exercise
            )
          : null;
      }
    )
    .filter(Boolean)
    .sort(
      (
        left,
        right
      ) =>
        left.completedAtMillis -
        right.completedAtMillis
    );
}

function getChange(
  currentValue,
  previousValue
) {
  const current =
    Number(currentValue) || 0;

  const previous =
    Number(previousValue) || 0;

  return Math.round(
    (
      current -
      previous
    ) *
    10
  ) / 10;
}

function calculateExerciseAnalysis(
  sessions,
  exerciseName
) {
  const trend =
    buildExerciseTrend(
      sessions,
      exerciseName
    );

  const recentTrend =
    trend.slice(
      -MAX_TREND_POINTS
    );

  const latest =
    trend.at(-1) ||
    null;

  const deloadSessionCount =
    trend.filter((item) => item.isDeload).length;

  // 일반 세션은 직전 비-디로딩 세션과 비교해 디로딩 직후 왜곡된 급등/급락을 방지
  const previousCandidates =
    trend.slice(0, -1);
  const previousNonDeload =
    [...previousCandidates].reverse().find((item) => !item.isDeload) || null;
  const previous =
    latest && !latest.isDeload
      ? (previousNonDeload || previousCandidates.at(-1) || null)
      : (previousCandidates.at(-1) || null);

  const previousBestOneRm =
    previousCandidates
      .filter((item) => !item.isDeload)
      .reduce(
        (
          highest,
          item
        ) =>
          Math.max(
            highest,
            Number(
              item.estimatedOneRm
            ) || 0
          ),
        0
      );

  const isPersonalRecord =
    Boolean(
      latest &&
      !latest.isDeload &&
      latest.estimatedOneRm > 0 &&
      latest.estimatedOneRm >
        previousBestOneRm
    );

  return {
    exerciseName:
      normalizeExerciseName(
        exerciseName
      ),

    sessionCount:
      trend.length,

    deloadSessionCount,

    latest,
    previous,

    changes: {
      topWeight:
        getChange(
          latest?.topWeight,
          previous?.topWeight
        ),

      estimatedOneRm:
        getChange(
          latest?.estimatedOneRm,
          previous?.estimatedOneRm
        ),

      volume:
        getChange(
          latest?.volume,
          previous?.volume
        )
    },

    isPersonalRecord,
    previousBestOneRm,
    trend:
      recentTrend
  };
}

function calculateWorkoutAnalysis(
  sessions,
  selectedExerciseName = ""
) {
  const safeSessions =
    Array.isArray(
      sessions
    )
      ? sessions
      : [];

  const monday =
    getMondayStart();

  const sunday =
    getSundayEnd(
      monday
    );

  const weeklySessions =
    safeSessions.filter(
      (session) => {
        const completedAtMillis =
          Number(
            session
              ?.completedAtMillis
          ) || 0;

        const completedSetCount =
          countSessionCompletedSets(
            session
          );

        return (
          completedAtMillis >=
            monday.getTime() &&
          completedAtMillis <=
            sunday.getTime() &&
          completedSetCount > 0
        );
      }
    );

  const weeklyCompletedSets =
    weeklySessions.reduce(
      (
        total,
        session
      ) =>
        total +
        countSessionCompletedSets(
          session
        ),
      0
    );

  const weeklyVolume =
    weeklySessions.reduce(
      (
        total,
        session
      ) =>
        total +
        (
          Number(
            session.totalVolume
          ) || 0
        ),
      0
    );

  const exerciseNames =
    getExerciseNames(
      safeSessions
    );

  const selectedExercise =
    exerciseNames.includes(
      selectedExerciseName
    )
      ? selectedExerciseName
      : exerciseNames[0] || "";

  return {
    weekStartMillis:
      monday.getTime(),

    weekEndMillis:
      sunday.getTime(),

    weeklySessionCount:
      weeklySessions.length,

    weeklyCompletedSets,
    weeklyVolume,

    exerciseNames,

    selectedExercise,

    exercise:
      calculateExerciseAnalysis(
        safeSessions,
        selectedExercise
      )
  };
}

async function loadWorkoutAnalysis(
  maxResults = 200,
  selectedExerciseName = ""
) {
  const sessions =
    maxResults === "all" || maxResults === Infinity
      ? await loadAllWorkoutSessions()
      : await loadRecentWorkoutSessions(
          maxResults
        );

  return calculateWorkoutAnalysis(
    sessions,
    selectedExerciseName
  );
}

const sessionsCache = {
  uid: null,
  sessions: null,
  inFlight: null,
  generation: 0
};

function getAnalysisCurrentUid() {
  if (typeof window === "undefined") {
    return null;
  }
  return window.JYMLog?.firebase?.auth?.currentUser?.uid || null;
}

function invalidateAnalysisSessionsCache() {
  sessionsCache.uid = null;
  sessionsCache.sessions = null;
  sessionsCache.inFlight = null;
  sessionsCache.generation += 1;
}

async function loadAllWorkoutSessionsForAnalysis(
  options = {}
) {
  const forceRefresh = options?.forceRefresh === true;
  const uid = getAnalysisCurrentUid();

  if (!forceRefresh && uid && sessionsCache.uid === uid) {
    if (Array.isArray(sessionsCache.sessions)) {
      return sessionsCache.sessions;
    }
    if (sessionsCache.inFlight) {
      return sessionsCache.inFlight;
    }
  }

  if (uid && (forceRefresh || sessionsCache.uid !== uid)) {
    invalidateAnalysisSessionsCache();
  }

  const reqGen = ++sessionsCache.generation;
  sessionsCache.uid = uid;
  sessionsCache.sessions = null;

  const request = loadAllWorkoutSessions(options)
    .then((result) => {
      if (
        uid &&
        sessionsCache.generation === reqGen &&
        getAnalysisCurrentUid() === uid
      ) {
        sessionsCache.sessions = Array.isArray(result) ? result : [];
      }
      return result;
    })
    .finally(() => {
      if (sessionsCache.generation === reqGen) {
        sessionsCache.inFlight = null;
      }
    });

  if (uid) {
    sessionsCache.inFlight = request;
  }

  return request;
}

if (
  typeof window !== "undefined" &&
  typeof window.addEventListener === "function"
) {
  [
    "jym-log:workout-session-saved",
    "jym-log:user-signed-out",
    "jym-log:user-state-ready",
    "jym-log:sessions-invalidated"
  ].forEach((eventName) => {
    window.addEventListener(eventName, () => {
      invalidateAnalysisSessionsCache();
    });
  });
}

window.JYMLog.analysis =
  Object.freeze({
    loadWorkoutAnalysis,
    loadAllWorkoutSessionsForAnalysis,
    invalidateAnalysisSessionsCache,
    calculateWorkoutAnalysis,
    calculateExerciseAnalysis
  });

export {
  calculateEstimatedOneRm,
  calculateExerciseAnalysis,
  calculateWorkoutAnalysis,
  loadWorkoutAnalysis,
  loadAllWorkoutSessionsForAnalysis,
  invalidateAnalysisSessionsCache
};