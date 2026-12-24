import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

import {
  auth,
  db
} from "./firebase-client.js";

import {
  collectPaginatedSessions
} from "./analytics-engine.js";

window.JYMLog =
  window.JYMLog || {};

function getTimestampMillis(
  timestamp,
  fallbackValue
) {
  if (
    timestamp &&
    typeof timestamp.toMillis === "function"
  ) {
    return timestamp.toMillis();
  }

  const fallbackNumber =
    Number(fallbackValue);

  return Number.isFinite(fallbackNumber)
    ? fallbackNumber
    : 0;
}

function countCompletedExerciseSets(
  exercises
) {
  return (
    Array.isArray(exercises)
      ? exercises
      : []
  ).reduce(
    (
      total,
      exercise
    ) =>
      total +
      (
        Array.isArray(
          exercise?.sets
        )
          ? exercise.sets.filter(
              (set) =>
                Boolean(set?.done)
            ).length
          : 0
      ),
    0
  );
}

function getWorkoutSessionIntegrity(
  session
) {
  const storedCompletedSetCount =
    Math.max(
      0,
      Number(
        session?.completedSets
      ) || 0
    );

  const derivedCompletedSetCount =
    countCompletedExerciseSets(
      session?.exercises
    );

  /*
   * 기존 저장 합계와 실제 세트 배열 중
   * 더 신뢰할 수 있는 큰 값을 사용합니다.
   */
  const completedSetCount =
    Math.max(
      storedCompletedSetCount,
      derivedCompletedSetCount
    );

  const hasCompletedAt =
    Number(
      session?.completedAtMillis
    ) > 0;

  const issues = [];

  if (!hasCompletedAt) {
    issues.push(
      "완료 시각 없음"
    );
  }

  if (
    completedSetCount <= 0
  ) {
    issues.push(
      "완료 세트 없음"
    );
  }

  return {
    valid:
      issues.length === 0,

    issues,

    completedSetCount,

    storedCompletedSetCount,

    derivedCompletedSetCount
  };
}

function filterValidWorkoutSessions(
  sessions
) {
  return (
    Array.isArray(sessions)
      ? sessions
      : []
  ).filter(
    (session) =>
      getWorkoutSessionIntegrity(
        session
      ).valid
  );
}

function summarizeWorkoutSessionIntegrity(
  sessions
) {
  const list =
    Array.isArray(sessions)
      ? sessions
      : [];

  const integrityResults =
    list.map(
      (session) =>
        getWorkoutSessionIntegrity(
          session
        )
    );

  const invalidResults =
    integrityResults.filter(
      (result) =>
        !result.valid
    );

  return {
    totalCount:
      integrityResults.length,

    validCount:
      integrityResults.length -
      invalidResults.length,

    invalidCount:
      invalidResults.length,

    emptySessionCount:
      invalidResults.filter(
        (result) =>
          result.completedSetCount <=
          0
      ).length,

    missingCompletedAtCount:
      invalidResults.filter(
        (result) =>
          result.issues.includes(
            "완료 시각 없음"
          )
      ).length
  };
}

/**
 * Firestore 운동 세션 문서를
 * 화면에서 사용할 공통 형식으로 변환합니다.
 */
function normalizeWorkoutSession(
  documentSnapshot
) {
  const data =
    documentSnapshot.data();

  const exercises =
    Array.isArray(
      data.exercises
    )
      ? data.exercises
      : [];

  const normalizedSession = {
    stopReason:data.stopReason || null,
    id:
      documentSnapshot.id,

    routineId:
      data.routineId ||
      null,

    routineName:
      data.routineName ||
      "운동 세션",

    completedAtMillis:
      getTimestampMillis(
        data.completedAt,
        data.completedAtMillis
      ),

    startedAtMillis:
      getTimestampMillis(
        data.startedAt,
        data.startedAtMillis
      ),

    durationSeconds:
      Number(
        data.durationSeconds
      ) || 0,

    completedSets:
      Number(
        data.completedSets
      ) || 0,

    totalVolume:
      Number(
        data.totalVolume
      ) || 0,

    fatigue:
      Number(
        data.fatigue
      ) || 0,

    benchPressSuccess:
      Boolean(
        data.benchPressSuccess
      ),

    programContext:
      data.programContext &&
      typeof data.programContext === "object"
        ? data.programContext
        : null,

    exercises
  };

  const integrity =
    getWorkoutSessionIntegrity(
      normalizedSession
    );

  return {
    ...normalizedSession,

    /*
     * 저장된 합계가 잘못됐더라도
     * 실제 완료 세트가 있으면 복구합니다.
     */
    completedSets:
      integrity
        .completedSetCount,

    integrity
  };
}

async function recentDocuments(maxResults) {
  const user =
    auth.currentUser;

  if (!user?.uid) {
    throw new Error(
      "로그인 사용자를 확인할 수 없습니다."
    );
  }

  const sessionCollection =
    collection(
      db,
      "users",
      user.uid,
      "workoutSessions"
    );

  const sessionQuery =
    query(
      sessionCollection,
      orderBy(
        "completedAt",
        "desc"
      ),
      limit(maxResults)
    );

  const snapshot =
    await getDocs(sessionQuery);

  if (auth.currentUser?.uid !== user.uid) throw new Error("로그인 계정이 변경되었습니다.");
  return snapshot.docs;
}

async function loadRecentWorkoutSessions(maxResults = 20) {
  return (await recentDocuments(maxResults)).map(normalizeWorkoutSession);
}

/**
 * 전체 기간 분석용 완료 세션 페이지네이션 조회
 * - 기본 200건씩 startAfter 커서로 순차 조회해 중복 제거·완료 시각 내림차순 정렬 보장
 * - 기존 loadRecentWorkoutSessions(maxResults)의 하위 호환을 그대로 유지
 */
async function loadAllWorkoutSessions(options = {}) {
  const user = auth.currentUser;

  if (!user?.uid) {
    throw new Error(
      "로그인 사용자를 확인할 수 없습니다."
    );
  }

  const sessionCollection = collection(
    db,
    "users",
    user.uid,
    "workoutSessions"
  );

  return collectPaginatedSessions(
    async (cursor, pageSize) => {
      if (auth.currentUser?.uid !== user.uid) {
        throw new Error("로그인 계정이 변경되었습니다.");
      }

      const constraints = [
        orderBy("completedAt", "desc"),
        ...(cursor ? [startAfter(cursor)] : []),
        limit(pageSize)
      ];

      const sessionQuery = query(
        sessionCollection,
        ...constraints
      );

      const snapshot = await getDocs(sessionQuery);

      if (auth.currentUser?.uid !== user.uid) {
        throw new Error("로그인 계정이 변경되었습니다.");
      }

      const docs = Array.isArray(snapshot?.docs) ? snapshot.docs : [];
      return {
        items: docs.map(normalizeWorkoutSession),
        nextCursor: docs.length > 0 ? docs.at(-1) : null,
        hasMore: docs.length >= pageSize
      };
    },
    {
      pageSize: options.pageSize || 200,
      maxPages: options.maxPages || 50,
      maxSessions: options.maxSessions ?? null,
      onPage: options.onPage
    }
  );
}

function recommendationSession(doc) {
  const data = doc.data();
  return { ...normalizeWorkoutSession(doc), userId: data.userId, routineId: data.routineId,
    stopReason: data.stopReason };
}

// Load once per summary, even when several exercises use adaptive progression.
async function loadRecommendationHistory(maxResults) {
  const userId = auth.currentUser?.uid;
  const {adaptiveRecommendation} = await import("./progression-comparison.js");
  const docs = await recentDocuments(maxResults);
  if (!userId || auth.currentUser?.uid !== userId) throw new Error("계정 변경");
  const sessions = docs.map(recommendationSession);
  const recommend = (exercise, exerciseIndex, sessionId) => adaptiveRecommendation({
    app: window.JYMLog, userId, sessions, exercise, exerciseIndex, sessionId
  });
  return {sessions, recommend};
}

// Opt-in diagnostic only. Do not write recommendations to routines or sessions.
async function replayReport() {
  const uid = auth.currentUser?.uid;
  if (!uid) throw Error("로그인이 필요합니다.");
  const {replayProgression,reportText} = await import("./progression-replay.js");
  const sessions = (await recentDocuments(50)).map(recommendationSession);
  if (uid !== auth.currentUser?.uid) throw Error("계정 변경");
  return reportText(replayProgression({app:window.JYMLog, userId:uid, sessions}));
}

async function compareProgression(sessionId, exercise) {
  const userId = auth.currentUser?.uid;
  const unavailable = reason => ({ legacy: null, candidate: { action: "skip", reason }, truncated: true });
  if (!userId) return unavailable("missing-identity");
  const { compareSession } = await import("./progression-comparison.js");
  let docs;
  try {
    docs = await recentDocuments(51);
  } catch {
    return unavailable("history-unavailable");
  }
  if (auth.currentUser?.uid !== userId) return unavailable("account-mismatch");
  const sessions = docs.slice(0, 50).map(recommendationSession);
  return compareSession({ userId, sessionId, exercise, sessions,
    app: window.JYMLog, truncated: docs.length > 50 });

}

/**
 * 운동 세션 문서 ID를 이용해
 * 완료 기록 한 건을 불러옵니다.
 */
async function loadWorkoutSessionById(
  sessionId
) {
  const user =
    auth.currentUser;

  if (!user?.uid) {
    throw new Error(
      "로그인 사용자를 확인할 수 없습니다."
    );
  }

  if (!sessionId) {
    throw new Error(
      "운동 세션 ID가 없습니다."
    );
  }

  const sessionDocument =
    doc(
      db,
      "users",
      user.uid,
      "workoutSessions",
      sessionId
    );

  const snapshot =
    await getDoc(sessionDocument);
  if (auth.currentUser?.uid !== user.uid) throw new Error("로그인 계정이 변경되었습니다.");

  if (!snapshot.exists()) {
    return null;
  }

  return normalizeWorkoutSession(
    snapshot
  );
}

window.JYMLog.history =
  Object.freeze({
    compareProgression, replayReport,
    loadRecommendationHistory,
    loadRecentWorkoutSessions,
    loadAllWorkoutSessions,
    loadWorkoutSessionById,
    getWorkoutSessionIntegrity,
    filterValidWorkoutSessions,
    summarizeWorkoutSessionIntegrity
  });

export {
  loadRecentWorkoutSessions,
  loadAllWorkoutSessions,
  loadWorkoutSessionById,
  getWorkoutSessionIntegrity,
  filterValidWorkoutSessions,
  summarizeWorkoutSessionIntegrity
};
