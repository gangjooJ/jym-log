import { calculateEstimatedOneRm } from "./performance.js";

if (typeof window !== "undefined") {
  window.JYMLog = window.JYMLog || {};
}

const DAY_MS = 24 * 60 * 60 * 1000;

const BODY_PART_LABELS = Object.freeze({
  chest: "가슴",
  back: "등",
  shoulders: "어깨",
  legs: "하체",
  biceps: "이두",
  triceps: "삼두",
  core: "코어",
  "full-body": "전신",
  other: "기타"
});

const BODY_PART_LABEL_TO_ID = Object.freeze(
  Object.fromEntries(
    Object.entries(BODY_PART_LABELS).map(([id, label]) => [
      normalizeKey(label),
      id
    ])
  )
);

const DEFAULT_VOLUME_THRESHOLDS = Object.freeze({
  lowMax: 10,
  optimalMax: 20
});

const DEFAULT_PAGE_SIZE = 200;
const DEFAULT_MAX_PAGES = 50;

function toFiniteNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function round1(value) {
  const num = toFiniteNumber(value, 0);
  return Math.round(num * 10) / 10;
}

function roundInt(value) {
  const num = toFiniteNumber(value, 0);
  return Math.round(num);
}

function normalizeText(value) {
  return String(value || "").trim();
}

function normalizeKey(value) {
  return normalizeText(value)
    .toLocaleLowerCase("ko-KR")
    .replace(/[\s\-_]+/g, "");
}

function formatLocalDateKey(timestampMillis) {
  const date = new Date(timestampMillis);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getLocalMondayStart(dateValue = new Date()) {
  const date = new Date(dateValue);
  const day = date.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + mondayOffset);
  return date;
}

function getLocalSundayEnd(mondayDate) {
  const sunday = new Date(mondayDate);
  sunday.setDate(mondayDate.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return sunday;
}

function getLocalMonthStart(dateValue = new Date()) {
  const date = new Date(dateValue);
  date.setDate(1);
  date.setHours(0, 0, 0, 0);
  return date;
}

function getLocalMonthEnd(monthStartDate) {
  const end = new Date(
    monthStartDate.getFullYear(),
    monthStartDate.getMonth() + 1,
    0
  );
  end.setHours(23, 59, 59, 999);
  return end;
}

function getCompletedAtMillis(session) {
  const direct = Number(session?.completedAtMillis);
  if (Number.isFinite(direct) && direct > 0) {
    return direct;
  }
  const completedAt = session?.completedAt;
  if (completedAt && typeof completedAt.toMillis === "function") {
    const ms = Number(completedAt.toMillis());
    return Number.isFinite(ms) && ms > 0 ? ms : 0;
  }
  return 0;
}

function isDeloadSession(session) {
  return Boolean(
    session?.programContext?.isDeload === true ||
      session?.programContext?.blockType === "deload" ||
      session?.isDeload === true
  );
}

/**
 * 세트 유형 분류:
 * - 실제 코드베이스 필드 `set.kind` 우선, `set.setType` 폴백
 * - "warmup" -> 워밍업 (작업 세트/볼륨/근력 추세 제외, totalVolumeWithWarmup에만 합산)
 * - "work" | "working" | "top" | "backoff" -> 작업 세트 포함
 * - 누락/null/빈값/미분류 -> 레거시 미분류 (작업 세트 포함 + legacySetCount 기록)
 */
function classifySetKind(set) {
  const rawValue =
    set?.kind !== undefined && set?.kind !== null && set?.kind !== ""
      ? set.kind
      : set?.setType !== undefined && set?.setType !== null && set?.setType !== ""
        ? set.setType
        : null;

  if (rawValue === null) {
    return {
      normalizedKind: "legacy",
      isWarmup: false,
      isWorking: true,
      isLegacy: true
    };
  }

  const key = normalizeText(rawValue).toLowerCase();
  if (key === "warmup") {
    return {
      normalizedKind: "warmup",
      isWarmup: true,
      isWorking: false,
      isLegacy: false
    };
  }

  if (key === "work" || key === "working") {
    return {
      normalizedKind: "work",
      isWarmup: false,
      isWorking: true,
      isLegacy: false
    };
  }

  if (key === "top") {
    return {
      normalizedKind: "top",
      isWarmup: false,
      isWorking: true,
      isLegacy: false
    };
  }

  if (key === "backoff") {
    return {
      normalizedKind: "backoff",
      isWarmup: false,
      isWorking: true,
      isLegacy: false
    };
  }

  return {
    normalizedKind: "legacy",
    isWarmup: false,
    isWorking: true,
    isLegacy: true
  };
}

function getSafeSetWeight(set) {
  return Math.max(0, toFiniteNumber(set?.weight, 0));
}

function getSafeSetReps(set) {
  return Math.max(0, toFiniteNumber(set?.reps, 0));
}

function getSessionSetsStats(session) {
  const exercises = Array.isArray(session?.exercises) ? session.exercises : [];
  let completedSets = 0;
  let workingSets = 0;
  let warmupSets = 0;
  let legacySetCount = 0;
  let workingVolume = 0;
  let warmupVolume = 0;

  for (const exercise of exercises) {
    if (exercise?.status === "skipped") {
      continue;
    }
    const sets = Array.isArray(exercise?.sets) ? exercise.sets : [];
    for (const set of sets) {
      if (set?.done !== true) {
        continue;
      }
      const weight = getSafeSetWeight(set);
      const reps = getSafeSetReps(set);
      const volume = weight * reps;
      const cls = classifySetKind(set);

      completedSets += 1;
      if (cls.isWarmup) {
        warmupSets += 1;
        warmupVolume += volume;
      } else {
        workingSets += 1;
        workingVolume += volume;
        if (cls.isLegacy) {
          legacySetCount += 1;
        }
      }
    }
  }

  return {
    completedSets,
    workingSets,
    warmupSets,
    legacySetCount,
    workingVolume,
    warmupVolume,
    totalVolumeWithWarmup: workingVolume + warmupVolume
  };
}

function computeChange(currentValue, previousValue) {
  const hasCurrent =
    currentValue !== null &&
    currentValue !== undefined &&
    Number.isFinite(Number(currentValue));
  const hasPrevious =
    previousValue !== null &&
    previousValue !== undefined &&
    Number.isFinite(Number(previousValue));

  const current = hasCurrent ? round1(Number(currentValue)) : null;
  const previous = hasPrevious ? round1(Number(previousValue)) : null;

  if (current === null || previous === null) {
    return {
      current,
      previous,
      delta: null,
      ratePct: null
    };
  }

  const delta = round1(current - previous);
  const ratePct =
    previous === 0 ? null : round1(((current - previous) / previous) * 100);

  return {
    current,
    previous,
    delta,
    ratePct
  };
}

function computeSeriesDelta(startValue, latestValue) {
  const hasStart =
    startValue !== null &&
    startValue !== undefined &&
    Number.isFinite(Number(startValue));
  const hasLatest =
    latestValue !== null &&
    latestValue !== undefined &&
    Number.isFinite(Number(latestValue));

  const start = hasStart ? round1(Number(startValue)) : null;
  const latest = hasLatest ? round1(Number(latestValue)) : null;

  if (start === null || latest === null) {
    return {
      start,
      latest,
      delta: null,
      ratePct: null
    };
  }

  const delta = round1(latest - start);
  const ratePct =
    start === 0 ? null : round1(((latest - start) / start) * 100);

  return {
    start,
    latest,
    delta,
    ratePct
  };
}

function getDefaultCatalog() {
  if (typeof window !== "undefined" && window.JYMLog?.exerciseCatalog) {
    return window.JYMLog.exerciseCatalog;
  }
  return null;
}

function isValidBodyPartId(value) {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(BODY_PART_LABELS, value)
  );
}

function getBodyPartLabel(bodyPartId, catalog = null) {
  if (catalog && typeof catalog.getBodyPartLabel === "function") {
    const label = catalog.getBodyPartLabel(bodyPartId);
    if (label && (label !== "기타" || bodyPartId === "other")) {
      return label;
    }
  }
  return BODY_PART_LABELS[bodyPartId] || "기타";
}

function resolveExerciseBodyPart(exercise, catalog = null) {
  const resolvedCatalog = catalog || getDefaultCatalog();

  // 1) 종목 객체 자체 primaryBodyPart (명시적 non-other 우선)
  const rawBodyPart = normalizeText(exercise?.primaryBodyPart);
  if (rawBodyPart && rawBodyPart !== "other") {
    if (isValidBodyPartId(rawBodyPart)) {
      return { bodyPartId: rawBodyPart, source: "exercise" };
    }
    const labelMatch = BODY_PART_LABEL_TO_ID[normalizeKey(rawBodyPart)];
    if (labelMatch && labelMatch !== "other") {
      return { bodyPartId: labelMatch, source: "exercise-label" };
    }
  }

  // 2) 카탈로그 templateId 매칭
  if (resolvedCatalog && exercise?.templateId) {
    const byId =
      typeof resolvedCatalog.getTemplateById === "function"
        ? resolvedCatalog.getTemplateById(exercise.templateId)
        : null;
    if (byId && isValidBodyPartId(byId.primaryBodyPart)) {
      return { bodyPartId: byId.primaryBodyPart, source: "catalog-id" };
    }
  }

  // 3) 카탈로그 이름/별칭 정규화 매칭 (레거시 기록 대응)
  const name = normalizeText(exercise?.name);
  if (resolvedCatalog && name) {
    const byName =
      typeof resolvedCatalog.findTemplateByName === "function"
        ? resolvedCatalog.findTemplateByName(name)
        : null;
    if (byName && isValidBodyPartId(byName.primaryBodyPart)) {
      return { bodyPartId: byName.primaryBodyPart, source: "catalog-name" };
    }

    const templates = Array.isArray(resolvedCatalog.templates)
      ? resolvedCatalog.templates
      : [];
    const normalizedQuery = normalizeKey(name);
    if (normalizedQuery && templates.length > 0) {
      const fuzzyMatch = templates.find((tpl) => {
        const candidates = [
          tpl?.name,
          ...(Array.isArray(tpl?.aliases) ? tpl.aliases : [])
        ];
        return candidates.some((c) => normalizeKey(c) === normalizedQuery);
      });
      if (fuzzyMatch && isValidBodyPartId(fuzzyMatch.primaryBodyPart)) {
        return {
          bodyPartId: fuzzyMatch.primaryBodyPart,
          source: "catalog-normalized"
        };
      }
    }
  }

  // 4) 명시적 "other" 또는 미매칭 폴백
  return {
    bodyPartId: "other",
    source: rawBodyPart === "other" ? "exercise-other" : "fallback"
  };
}

function getValidSessions(sessions) {
  if (!Array.isArray(sessions)) {
    return [];
  }
  return sessions.filter((session) => {
    if (!session || typeof session !== "object") {
      return false;
    }
    return getCompletedAtMillis(session) > 0;
  });
}

function getSessionDurationSeconds(session) {
  const duration = Number(session?.durationSeconds);
  return Number.isFinite(duration) && duration > 0 ? duration : 0;
}

/**
 * 200건 조회 상한 해제를 위한 순수 페이지네이션 수집·병합기.
 * - cursor 정체(무한 루프) 방어
 * - sessionId 기준 중복 제거
 * - completedAtMillis 내림차순(동률 시 id 내림차순) 정렬 보장
 */
async function collectPaginatedSessions(fetchPage, options = {}) {
  if (typeof fetchPage !== "function") {
    throw new TypeError("fetchPage 함수가 필요합니다.");
  }

  const rawPageSize = Number(options.pageSize);
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize > 0
      ? Math.max(1, Math.floor(rawPageSize))
      : DEFAULT_PAGE_SIZE;

  const rawMaxPages = Number(options.maxPages);
  const maxPages =
    Number.isFinite(rawMaxPages) && rawMaxPages > 0
      ? Math.max(1, Math.floor(rawMaxPages))
      : DEFAULT_MAX_PAGES;

  const rawMaxSessions = options.maxSessions;
  const maxSessions =
    rawMaxSessions !== null &&
    rawMaxSessions !== undefined &&
    Number.isFinite(Number(rawMaxSessions)) &&
    Number(rawMaxSessions) > 0
      ? Math.floor(Number(rawMaxSessions))
      : null;

  const getSessionId =
    typeof options.getSessionId === "function"
      ? options.getSessionId
      : (item) => normalizeText(item?.id);

  const getTimestamp =
    typeof options.getTimestamp === "function"
      ? options.getTimestamp
      : getCompletedAtMillis;

  const onPage = typeof options.onPage === "function" ? options.onPage : null;

  const getCursorToken = (cursor) => {
    if (cursor === null || cursor === undefined) {
      return "";
    }
    if (typeof cursor === "object") {
      if (typeof cursor.id === "string" && cursor.id) {
        return cursor.id;
      }
      if (typeof cursor.ref?.path === "string" && cursor.ref.path) {
        return cursor.ref.path;
      }
    }
    return String(cursor);
  };

  const mergedById = new Map();
  const anonymousItems = [];
  let cursor = null;
  let pageCount = 0;

  while (pageCount < maxPages) {
    const pageResult = await fetchPage(cursor, pageSize);
    pageCount += 1;

    const items = Array.isArray(pageResult?.items) ? pageResult.items : [];
    const nextCursor = pageResult?.nextCursor ?? null;
    const explicitHasMore = pageResult?.hasMore;

    for (const item of items) {
      if (!item || typeof item !== "object") {
        continue;
      }
      const id = getSessionId(item);
      if (id) {
        if (!mergedById.has(id)) {
          mergedById.set(id, item);
        }
      } else {
        anonymousItems.push(item);
      }
    }

    if (onPage) {
      onPage({
        pageIndex: pageCount - 1,
        pageItemCount: items.length,
        totalUniqueCount: mergedById.size + anonymousItems.length
      });
    }

    if (maxSessions !== null && mergedById.size + anonymousItems.length >= maxSessions) {
      break;
    }

    if (items.length === 0) {
      break;
    }

    if (explicitHasMore === false) {
      break;
    }

    if (explicitHasMore !== true && items.length < pageSize) {
      break;
    }

    if (nextCursor === null || nextCursor === undefined) {
      break;
    }

    const prevToken = getCursorToken(cursor);
    const nextToken = getCursorToken(nextCursor);
    if (nextToken && prevToken && nextToken === prevToken) {
      break;
    }

    cursor = nextCursor;
  }

  const combined = [...mergedById.values(), ...anonymousItems].sort((a, b) => {
    const timeDiff = getTimestamp(b) - getTimestamp(a);
    if (timeDiff !== 0) {
      return timeDiff;
    }
    return String(getSessionId(b)).localeCompare(String(getSessionId(a)));
  });

  return maxSessions !== null ? combined.slice(0, maxSessions) : combined;
}

function resolvePeriodRanges(options = {}) {
  const period =
    options.period === "month"
      ? "month"
      : options.period === "custom"
        ? "custom"
        : "week";
  const referenceDate = options.referenceDate ? new Date(options.referenceDate) : new Date();

  if (period === "custom") {
    const startMillis = toFiniteNumber(options.startMillis, 0);
    const endMillis = toFiniteNumber(options.endMillis, referenceDate.getTime());
    const lengthMs = Math.max(1, endMillis - startMillis + 1);
    const previousEndMillis =
      options.previousEndMillis !== undefined && options.previousEndMillis !== null
        ? toFiniteNumber(options.previousEndMillis, startMillis - 1)
        : startMillis - 1;
    const previousStartMillis =
      options.previousStartMillis !== undefined && options.previousStartMillis !== null
        ? toFiniteNumber(options.previousStartMillis, previousEndMillis - lengthMs + 1)
        : previousEndMillis - lengthMs + 1;
    return {
      period,
      currentStartMillis: startMillis,
      currentEndMillis: endMillis,
      previousStartMillis,
      previousEndMillis
    };
  }

  if (period === "month") {
    const currentStart = getLocalMonthStart(referenceDate);
    const currentEnd = getLocalMonthEnd(currentStart);
    const previousStart = new Date(
      currentStart.getFullYear(),
      currentStart.getMonth() - 1,
      1,
      0,
      0,
      0,
      0
    );
    const previousEnd = getLocalMonthEnd(previousStart);
    return {
      period,
      currentStartMillis: currentStart.getTime(),
      currentEndMillis: currentEnd.getTime(),
      previousStartMillis: previousStart.getTime(),
      previousEndMillis: previousEnd.getTime()
    };
  }

  const monday = getLocalMondayStart(referenceDate);
  const sunday = getLocalSundayEnd(monday);
  const previousMonday = new Date(monday);
  previousMonday.setDate(monday.getDate() - 7);
  previousMonday.setHours(0, 0, 0, 0);
  const previousSunday = getLocalSundayEnd(previousMonday);

  return {
    period: "week",
    currentStartMillis: monday.getTime(),
    currentEndMillis: sunday.getTime(),
    previousStartMillis: previousMonday.getTime(),
    previousEndMillis: previousSunday.getTime()
  };
}

function summarizePeriodBucket(sessions, startMillis, endMillis) {
  let sessionCount = 0;
  let regularSessionCount = 0;
  let deloadSessionCount = 0;
  let workingSets = 0;
  let deloadWorkingSets = 0;
  let warmupSets = 0;
  let deloadWarmupSets = 0;
  let legacySetCount = 0;
  let workingVolume = 0;
  let deloadWorkingVolume = 0;
  let totalVolumeWithWarmup = 0;
  let regularTotalVolumeWithWarmup = 0;
  let durationSum = 0;
  let durationCount = 0;
  let regularDurationSum = 0;
  let regularDurationCount = 0;

  const matchedSessions = [];
  const sessionSummaries = [];

  for (const session of sessions) {
    const completedAtMillis = getCompletedAtMillis(session);
    if (completedAtMillis < startMillis || completedAtMillis > endMillis) {
      continue;
    }

    const stats = getSessionSetsStats(session);
    if (stats.completedSets <= 0) {
      continue;
    }

    const isDeload = isDeloadSession(session);
    const durationSeconds = getSessionDurationSeconds(session);

    matchedSessions.push(session);
    sessionCount += 1;
    totalVolumeWithWarmup += stats.totalVolumeWithWarmup;
    legacySetCount += stats.legacySetCount;

    if (durationSeconds > 0) {
      durationSum += durationSeconds;
      durationCount += 1;
    }

    if (isDeload) {
      deloadSessionCount += 1;
      deloadWorkingSets += stats.workingSets;
      deloadWorkingVolume += stats.workingVolume;
      deloadWarmupSets += stats.warmupSets;
    } else {
      regularSessionCount += 1;
      workingSets += stats.workingSets;
      workingVolume += stats.workingVolume;
      warmupSets += stats.warmupSets;
      regularTotalVolumeWithWarmup += stats.totalVolumeWithWarmup;
      if (durationSeconds > 0) {
        regularDurationSum += durationSeconds;
        regularDurationCount += 1;
      }
    }

    sessionSummaries.push({
      sessionId: normalizeText(session?.id),
      completedAtMillis,
      dateKey: formatLocalDateKey(completedAtMillis),
      routineName: normalizeText(session?.routineName) || "운동 세션",
      isDeload,
      workingSets: stats.workingSets,
      warmupSets: stats.warmupSets,
      legacySetCount: stats.legacySetCount,
      workingVolume: roundInt(stats.workingVolume),
      totalVolumeWithWarmup: roundInt(stats.totalVolumeWithWarmup),
      durationSeconds
    });
  }

  sessionSummaries.sort((a, b) => a.completedAtMillis - b.completedAtMillis);

  const roundedWorkingVolume = roundInt(workingVolume);
  const roundedDeloadWorkingVolume = roundInt(deloadWorkingVolume);

  return {
    startMillis,
    endMillis,
    sessionCount,
    regularSessionCount,
    deloadSessionCount,
    hasDeload: deloadSessionCount > 0,
    workingSets,
    deloadWorkingSets,
    totalWorkingSets: workingSets + deloadWorkingSets,
    warmupSets,
    deloadWarmupSets,
    totalWarmupSets: warmupSets + deloadWarmupSets,
    legacySetCount,
    workingVolume: roundedWorkingVolume,
    deloadWorkingVolume: roundedDeloadWorkingVolume,
    totalWorkingVolume: roundedWorkingVolume + roundedDeloadWorkingVolume,
    totalVolumeWithWarmup: roundInt(totalVolumeWithWarmup),
    regularTotalVolumeWithWarmup: roundInt(regularTotalVolumeWithWarmup),
    averageDurationSeconds:
      durationCount > 0 ? roundInt(durationSum / durationCount) : null,
    regularAverageDurationSeconds:
      regularDurationCount > 0
        ? roundInt(regularDurationSum / regularDurationCount)
        : null,
    sessions: sessionSummaries,
    _rawSessions: matchedSessions
  };
}

function stripInternalBucket(bucket) {
  const { _rawSessions, ...publicBucket } = bucket;
  return publicBucket;
}

/**
 * 주간(월~일)·월간(1일~말일)·커스텀 기간 요약 및 직전 기간 비교
 */
function computePeriodSummary(sessions, options = {}) {
  const validSessions = getValidSessions(sessions);
  const ranges = resolvePeriodRanges(options);
  const excludeDeloadFromComparison =
    options.excludeDeloadFromComparison !== false;

  const currentBucket = summarizePeriodBucket(
    validSessions,
    ranges.currentStartMillis,
    ranges.currentEndMillis
  );
  const previousBucket = summarizePeriodBucket(
    validSessions,
    ranges.previousStartMillis,
    ranges.previousEndMillis
  );

  const comparison = {
    sessionCount: computeChange(
      excludeDeloadFromComparison
        ? currentBucket.regularSessionCount
        : currentBucket.sessionCount,
      excludeDeloadFromComparison
        ? previousBucket.regularSessionCount
        : previousBucket.sessionCount
    ),
    workingSets: computeChange(
      excludeDeloadFromComparison
        ? currentBucket.workingSets
        : currentBucket.totalWorkingSets,
      excludeDeloadFromComparison
        ? previousBucket.workingSets
        : previousBucket.totalWorkingSets
    ),
    workingVolume: computeChange(
      excludeDeloadFromComparison
        ? currentBucket.workingVolume
        : currentBucket.totalWorkingVolume,
      excludeDeloadFromComparison
        ? previousBucket.workingVolume
        : previousBucket.totalWorkingVolume
    ),
    totalVolumeWithWarmup: computeChange(
      excludeDeloadFromComparison
        ? currentBucket.regularTotalVolumeWithWarmup
        : currentBucket.totalVolumeWithWarmup,
      excludeDeloadFromComparison
        ? previousBucket.regularTotalVolumeWithWarmup
        : previousBucket.totalVolumeWithWarmup
    ),
    averageDurationSeconds: computeChange(
      excludeDeloadFromComparison
        ? currentBucket.regularAverageDurationSeconds
        : currentBucket.averageDurationSeconds,
      excludeDeloadFromComparison
        ? previousBucket.regularAverageDurationSeconds
        : previousBucket.averageDurationSeconds
    )
  };

  return {
    period: ranges.period,
    current: stripInternalBucket(currentBucket),
    previous: stripInternalBucket(previousBucket),
    comparison,
    deload: {
      excludedFromComparison: excludeDeloadFromComparison,
      currentDeloadSessions: currentBucket.deloadSessionCount,
      previousDeloadSessions: previousBucket.deloadSessionCount,
      currentDeloadWorkingSets: currentBucket.deloadWorkingSets,
      currentDeloadWorkingVolume: currentBucket.deloadWorkingVolume,
      previousDeloadWorkingSets: previousBucket.deloadWorkingSets,
      previousDeloadWorkingVolume: previousBucket.deloadWorkingVolume
    },
    meta: {
      legacySetCount: currentBucket.legacySetCount,
      previousLegacySetCount: previousBucket.legacySetCount
    }
  };
}

/**
 * 로컬 월~일 기준 주간 운동 리포트
 */
function computeWeeklyReport(sessions, options = {}) {
  const validSessions = getValidSessions(sessions);
  const summary = computePeriodSummary(validSessions, {
    ...options,
    period: "week"
  });

  const activeDaysSet = new Set(
    summary.current.sessions.map((item) => item.dateKey)
  );

  const weekRawSessions = validSessions.filter((session) => {
    const ms = getCompletedAtMillis(session);
    return ms >= summary.current.startMillis && ms <= summary.current.endMillis;
  });

  const bodyParts = computeBodyPartVolume(weekRawSessions, {
    catalog: options.catalog || null,
    period: "all",
    includeDeload: false,
    weeksCount: 1,
    thresholds: options.thresholds
  });

  return {
    ...summary,
    activeDays: activeDaysSet.size,
    bodyParts
  };
}

function resolveVolumeStatus(weeklyDirectSets, thresholds) {
  const lowMax = toFiniteNumber(thresholds?.lowMax, DEFAULT_VOLUME_THRESHOLDS.lowMax);
  const optimalMax = toFiniteNumber(
    thresholds?.optimalMax,
    DEFAULT_VOLUME_THRESHOLDS.optimalMax
  );
  if (weeklyDirectSets < lowMax) {
    return "low";
  }
  if (weeklyDirectSets <= optimalMax) {
    return "optimal";
  }
  return "high";
}

/**
 * 부위별 직접 자극 세트·작업 볼륨·비중·볼륨 구간(low/optimal/high) 집계
 * - 카탈로그 primaryBodyPart 매핑 (레거시 정규화 매칭 + 미매칭 시 other 폴백)
 * - 향후 v0.8.0 간접 자극 환산을 위해 모든 항목에 indirectSets: null 슬롯 포함
 */
function computeBodyPartVolume(sessions, options = {}) {
  const validSessions = getValidSessions(sessions);
  const catalog = options.catalog || getDefaultCatalog();
  const includeDeload = options.includeDeload === true;
  const thresholds = {
    lowMax: toFiniteNumber(options.thresholds?.lowMax, DEFAULT_VOLUME_THRESHOLDS.lowMax),
    optimalMax: toFiniteNumber(
      options.thresholds?.optimalMax,
      DEFAULT_VOLUME_THRESHOLDS.optimalMax
    )
  };

  let startMillis = null;
  let endMillis = null;
  let inferredWeeks = 1;

  if (options.period === "week") {
    const ranges = resolvePeriodRanges({ ...options, period: "week" });
    startMillis = ranges.currentStartMillis;
    endMillis = ranges.currentEndMillis;
    inferredWeeks = 1;
  } else if (options.period === "month") {
    const ranges = resolvePeriodRanges({ ...options, period: "month" });
    startMillis = ranges.currentStartMillis;
    endMillis = ranges.currentEndMillis;
    inferredWeeks = Math.max(
      1,
      (endMillis - startMillis + 1) / (7 * DAY_MS)
    );
  } else if (options.period === "4w") {
    endMillis = new Date(options.referenceDate || Date.now()).getTime();
    startMillis = endMillis - 28 * DAY_MS;
    inferredWeeks = 4;
  } else if (options.period === "12w") {
    endMillis = new Date(options.referenceDate || Date.now()).getTime();
    startMillis = endMillis - 84 * DAY_MS;
    inferredWeeks = 12;
  } else {
    if (options.startMillis !== null && options.startMillis !== undefined) {
      startMillis = toFiniteNumber(options.startMillis, 0);
    }
    if (options.endMillis !== null && options.endMillis !== undefined) {
      endMillis = toFiniteNumber(options.endMillis, Infinity);
    }
  }

  const weeksCount =
    Number.isFinite(Number(options.weeksCount)) && Number(options.weeksCount) > 0
      ? Number(options.weeksCount)
      : inferredWeeks;

  const map = new Map();
  let totalDirectSets = 0;
  let totalDeloadDirectSets = 0;
  let totalWorkingVolume = 0;
  let totalDeloadWorkingVolume = 0;
  let totalVolumeWithWarmup = 0;
  let legacySetCount = 0;
  let unmatchedExerciseCount = 0;
  const unmatchedNamesSeen = new Set();

  function getOrCreateBucket(bodyPartId) {
    if (!map.has(bodyPartId)) {
      map.set(bodyPartId, {
        bodyPartId,
        label: getBodyPartLabel(bodyPartId, catalog),
        directSets: 0,
        indirectSets: null,
        deloadDirectSets: 0,
        workingVolume: 0,
        deloadWorkingVolume: 0,
        totalVolumeWithWarmup: 0,
        legacySetCount: 0,
        exerciseNameSet: new Set()
      });
    }
    return map.get(bodyPartId);
  }

  for (const session of validSessions) {
    const ms = getCompletedAtMillis(session);
    if (startMillis !== null && ms < startMillis) {
      continue;
    }
    if (endMillis !== null && ms > endMillis) {
      continue;
    }

    const isDeload = isDeloadSession(session);
    const exercises = Array.isArray(session?.exercises) ? session.exercises : [];

    for (const exercise of exercises) {
      if (exercise?.status === "skipped") {
        continue;
      }
      const sets = Array.isArray(exercise?.sets) ? exercise.sets : [];
      let exerciseWorkingSets = 0;
      let exerciseWorkingVolume = 0;
      let exerciseWarmupVolume = 0;
      let exerciseLegacySets = 0;

      for (const set of sets) {
        if (set?.done !== true) {
          continue;
        }
        const weight = getSafeSetWeight(set);
        const reps = getSafeSetReps(set);
        const volume = weight * reps;
        const cls = classifySetKind(set);

        if (cls.isWarmup) {
          exerciseWarmupVolume += volume;
        } else {
          exerciseWorkingSets += 1;
          exerciseWorkingVolume += volume;
          if (cls.isLegacy) {
            exerciseLegacySets += 1;
          }
        }
      }

      if (exerciseWorkingSets === 0 && exerciseWarmupVolume === 0) {
        continue;
      }

      const resolved = resolveExerciseBodyPart(exercise, catalog);
      const bucket = getOrCreateBucket(resolved.bodyPartId);
      const exerciseName = normalizeText(exercise?.name);

      if (resolved.source === "fallback" && exerciseName) {
        if (!unmatchedNamesSeen.has(exerciseName)) {
          unmatchedNamesSeen.add(exerciseName);
          unmatchedExerciseCount += 1;
        }
      }

      if (exerciseName && exerciseWorkingSets > 0) {
        bucket.exerciseNameSet.add(exerciseName);
      }

      bucket.totalVolumeWithWarmup += exerciseWorkingVolume + exerciseWarmupVolume;
      totalVolumeWithWarmup += exerciseWorkingVolume + exerciseWarmupVolume;

      if (isDeload && !includeDeload) {
        bucket.deloadDirectSets += exerciseWorkingSets;
        bucket.deloadWorkingVolume += exerciseWorkingVolume;
        totalDeloadDirectSets += exerciseWorkingSets;
        totalDeloadWorkingVolume += exerciseWorkingVolume;
      } else {
        bucket.directSets += exerciseWorkingSets;
        bucket.workingVolume += exerciseWorkingVolume;
        bucket.legacySetCount += exerciseLegacySets;
        totalDirectSets += exerciseWorkingSets;
        totalWorkingVolume += exerciseWorkingVolume;
        legacySetCount += exerciseLegacySets;
      }
    }
  }

  const roundedTotalWorkingVolume = roundInt(totalWorkingVolume);

  const items = [...map.values()]
    .map((bucket) => {
      const workingVolume = roundInt(bucket.workingVolume);
      const deloadWorkingVolume = roundInt(bucket.deloadWorkingVolume);
      const sharePct =
        totalDirectSets > 0
          ? round1((bucket.directSets / totalDirectSets) * 100)
          : null;
      const volumeSharePct =
        roundedTotalWorkingVolume > 0
          ? round1((workingVolume / roundedTotalWorkingVolume) * 100)
          : null;
      const weeklyDirectSets = bucket.directSets / weeksCount;
      return {
        bodyPartId: bucket.bodyPartId,
        label: bucket.label,
        directSets: bucket.directSets,
        indirectSets: null,
        deloadDirectSets: bucket.deloadDirectSets,
        workingVolume,
        deloadWorkingVolume,
        totalVolumeWithWarmup: roundInt(bucket.totalVolumeWithWarmup),
        sharePct,
        volumeSharePct,
        volumeStatus: resolveVolumeStatus(weeklyDirectSets, thresholds),
        exerciseNames: [...bucket.exerciseNameSet].sort((a, b) =>
          a.localeCompare(b, "ko")
        ),
        legacySetCount: bucket.legacySetCount
      };
    })
    .sort((a, b) => {
      if (b.directSets !== a.directSets) return b.directSets - a.directSets;
      if (b.workingVolume !== a.workingVolume) return b.workingVolume - a.workingVolume;
      return a.label.localeCompare(b.label, "ko");
    });

  const byBodyPart = {};
  for (const item of items) {
    byBodyPart[item.bodyPartId] = item;
  }

  return {
    totalDirectSets,
    totalDeloadDirectSets,
    totalWorkingVolume: roundedTotalWorkingVolume,
    totalDeloadWorkingVolume: roundInt(totalDeloadWorkingVolume),
    totalVolumeWithWarmup: roundInt(totalVolumeWithWarmup),
    legacySetCount,
    unmatchedExerciseCount,
    weeksCount: round1(weeksCount),
    thresholds,
    items,
    byBodyPart
  };
}

function matchesExerciseQuery(exercise, query) {
  if (!exercise || exercise?.status === "skipped") {
    return false;
  }
  if (typeof query === "string") {
    const targetName = normalizeText(query);
    if (!targetName) return false;
    return normalizeText(exercise?.name) === targetName;
  }
  if (query && typeof query === "object") {
    if (query.exerciseId && exercise.exerciseId === query.exerciseId) {
      return true;
    }
    if (query.templateId && exercise.templateId === query.templateId) {
      return true;
    }
    const targetName = normalizeText(query.name);
    if (targetName && normalizeText(exercise?.name) === targetName) {
      return true;
    }
  }
  return false;
}

function pickTopSet(workingMetricSets) {
  if (workingMetricSets.length === 0) {
    return null;
  }
  const explicitTopSets = workingMetricSets.filter(
    (set) => set.normalizedKind === "top"
  );
  const candidates = explicitTopSets.length > 0 ? explicitTopSets : workingMetricSets;

  let best = candidates[0];
  for (let i = 1; i < candidates.length; i += 1) {
    const current = candidates[i];
    if (
      current.estimatedOneRm > best.estimatedOneRm ||
      (current.estimatedOneRm === best.estimatedOneRm &&
        current.weight > best.weight) ||
      (current.estimatedOneRm === best.estimatedOneRm &&
        current.weight === best.weight &&
        current.reps > best.reps)
    ) {
      best = current;
    }
  }

  return {
    weight: best.weight,
    reps: best.reps,
    rir: best.rir,
    kind: best.normalizedKind,
    estimatedOneRm: best.estimatedOneRm
  };
}

function buildExerciseTrendPoint(session, matchingExercises) {
  let workingSetCount = 0;
  let warmupSetCount = 0;
  let legacySetCount = 0;
  let workingVolume = 0;
  let warmupVolume = 0;
  const workingMetricSets = [];

  for (const exercise of matchingExercises) {
    const sets = Array.isArray(exercise?.sets) ? exercise.sets : [];
    for (const set of sets) {
      if (set?.done !== true) {
        continue;
      }
      const weight = getSafeSetWeight(set);
      const reps = getSafeSetReps(set);
      const volume = weight * reps;
      const cls = classifySetKind(set);

      if (cls.isWarmup) {
        warmupSetCount += 1;
        warmupVolume += volume;
      } else {
        workingSetCount += 1;
        workingVolume += volume;
        if (cls.isLegacy) {
          legacySetCount += 1;
        }
        if (weight > 0 && reps > 0) {
          workingMetricSets.push({
            weight,
            reps,
            rir:
              set?.rir !== null &&
              set?.rir !== undefined &&
              Number.isFinite(Number(set.rir))
                ? Number(set.rir)
                : null,
            normalizedKind: cls.normalizedKind,
            estimatedOneRm: calculateEstimatedOneRm(weight, reps)
          });
        }
      }
    }
  }

  // 워밍업/미완료만 있거나 유효 중량·반복 작업 세트가 없으면 추세 포인트에서 제외
  if (workingSetCount === 0 || workingMetricSets.length === 0) {
    return null;
  }

  const completedAtMillis = getCompletedAtMillis(session);
  const topWeight = Math.max(...workingMetricSets.map((s) => s.weight));
  const estimatedOneRm = Math.max(...workingMetricSets.map((s) => s.estimatedOneRm));
  const topSet = pickTopSet(workingMetricSets);

  return {
    sessionId: normalizeText(session?.id),
    completedAtMillis,
    dateKey: formatLocalDateKey(completedAtMillis),
    routineName: normalizeText(session?.routineName) || "운동 세션",
    estimatedOneRm,
    topWeight,
    workingVolume: roundInt(workingVolume),
    totalVolumeWithWarmup: roundInt(workingVolume + warmupVolume),
    workingSetCount,
    warmupSetCount,
    legacySetCount,
    isDeload: isDeloadSession(session),
    topSet,
    isPr: false
  };
}

/**
 * 종목별 기간(4w=28일, 12w=84일, all=전체) 근력 추세 및 역대 PR 갱신 타임라인
 */
function computeExerciseTrend(sessions, exerciseQuery, options = {}) {
  const validSessions = getValidSessions(sessions);
  const range =
    options.range === "4w" || options.range === "12w" ? options.range : "all";
  const excludeDeloadFromComparison =
    options.excludeDeloadFromComparison !== false;
  const referenceDate = options.referenceDate
    ? new Date(options.referenceDate)
    : new Date();
  const endMillis = referenceDate.getTime();
  const startMillis =
    range === "4w"
      ? endMillis - 28 * DAY_MS
      : range === "12w"
        ? endMillis - 84 * DAY_MS
        : null;

  const exerciseName =
    typeof exerciseQuery === "string"
      ? normalizeText(exerciseQuery)
      : normalizeText(exerciseQuery?.name);

  const allPoints = [];
  for (const session of validSessions) {
    const exercises = Array.isArray(session?.exercises) ? session.exercises : [];
    const matched = exercises.filter((ex) =>
      matchesExerciseQuery(ex, exerciseQuery)
    );
    if (matched.length === 0) {
      continue;
    }
    const point = buildExerciseTrendPoint(session, matched);
    if (point) {
      allPoints.push(point);
    }
  }

  allPoints.sort((a, b) => {
    if (a.completedAtMillis !== b.completedAtMillis) {
      return a.completedAtMillis - b.completedAtMillis;
    }
    return a.sessionId.localeCompare(b.sessionId);
  });

  // 역대 PR 갱신 타임라인 (전체 기간 기준, 디로딩 제외, 순증가만 기록)
  const prHistory = [];
  const prPointKeys = new Set();
  let runningBestOneRm = 0;

  for (const point of allPoints) {
    if (point.isDeload) {
      continue;
    }
    if (point.estimatedOneRm > 0 && point.estimatedOneRm > runningBestOneRm) {
      const previousBestOneRm = runningBestOneRm;
      const gain = round1(point.estimatedOneRm - previousBestOneRm);
      runningBestOneRm = point.estimatedOneRm;
      const key = `${point.sessionId}|${point.completedAtMillis}`;
      prPointKeys.add(key);
      prHistory.push({
        sessionId: point.sessionId,
        completedAtMillis: point.completedAtMillis,
        dateKey: point.dateKey,
        estimatedOneRm: point.estimatedOneRm,
        previousBestOneRm,
        gain,
        topWeight: point.topWeight,
        topSet: point.topSet
      });
    }
  }

  const annotatedAllPoints = allPoints.map((point) => ({
    ...point,
    isPr: prPointKeys.has(`${point.sessionId}|${point.completedAtMillis}`)
  }));

  const rangedPoints =
    startMillis === null
      ? annotatedAllPoints
      : annotatedAllPoints.filter(
          (point) =>
            point.completedAtMillis >= startMillis &&
            point.completedAtMillis <= endMillis
        );

  const comparisonPoints = excludeDeloadFromComparison
    ? rangedPoints.filter((point) => !point.isDeload)
    : rangedPoints;

  const firstComp = comparisonPoints[0] || null;
  const lastComp = comparisonPoints.at(-1) || null;
  const hasComparisonPair = comparisonPoints.length >= 2;

  const change = {
    estimatedOneRm: hasComparisonPair
      ? computeSeriesDelta(firstComp.estimatedOneRm, lastComp.estimatedOneRm)
      : {
          start: firstComp ? firstComp.estimatedOneRm : null,
          latest: lastComp ? lastComp.estimatedOneRm : null,
          delta: null,
          ratePct: null
        },
    topWeight: hasComparisonPair
      ? computeSeriesDelta(firstComp.topWeight, lastComp.topWeight)
      : {
          start: firstComp ? firstComp.topWeight : null,
          latest: lastComp ? lastComp.topWeight : null,
          delta: null,
          ratePct: null
        },
    workingVolume: hasComparisonPair
      ? computeSeriesDelta(firstComp.workingVolume, lastComp.workingVolume)
      : {
          start: firstComp ? firstComp.workingVolume : null,
          latest: lastComp ? lastComp.workingVolume : null,
          delta: null,
          ratePct: null
        }
  };

  return {
    exerciseName,
    range,
    window: {
      startMillis,
      endMillis: startMillis === null ? null : endMillis
    },
    pointCount: rangedPoints.length,
    totalAllTimePointCount: annotatedAllPoints.length,
    deloadPointCount: rangedPoints.filter((point) => point.isDeload).length,
    legacySetCount: rangedPoints.reduce(
      (sum, point) => sum + point.legacySetCount,
      0
    ),
    excludeDeloadFromComparison,
    points: rangedPoints,
    latest: rangedPoints.at(-1) || null,
    bestOneRm: runningBestOneRm > 0 ? runningBestOneRm : null,
    change,
    prHistory
  };
}

/**
 * 활성/완료 프로그램 사이클 요약
 * - 과거 예정 횟수를 확정 복원할 수 없는 경우 attendanceRate를 임의 추정하지 않고 null + 미확인 사유 메타 반환
 * - 대표 상위 3종목의 시작 vs 최근 중량·추정 1RM 변화량 산출
 */
function computeProgramBlockSummary(
  sessions,
  programOrOptions = {},
  maybeOptions = {}
) {
  const validSessions = getValidSessions(sessions);

  let program = null;
  let options = {};
  if (
    programOrOptions &&
    typeof programOrOptions === "object" &&
    ("days" in programOrOptions || "totalWeeks" in programOrOptions || "cycleCount" in programOrOptions)
  ) {
    program = programOrOptions;
    options = maybeOptions && typeof maybeOptions === "object" ? maybeOptions : {};
  } else {
    options =
      programOrOptions && typeof programOrOptions === "object"
        ? programOrOptions
        : {};
    program = options.program || null;
  }

  const excludeDeloadFromMetrics = options.excludeDeloadFromMetrics !== false;
  const topExerciseLimit =
    Number.isFinite(Number(options.topExerciseLimit)) &&
    Number(options.topExerciseLimit) > 0
      ? Math.floor(Number(options.topExerciseLimit))
      : 3;

  const cycleStartMillis =
    options.cycleStartMillis !== null &&
    options.cycleStartMillis !== undefined &&
    Number.isFinite(Number(options.cycleStartMillis))
      ? Number(options.cycleStartMillis)
      : null;

  const cycleEndMillis =
    options.cycleEndMillis !== null &&
    options.cycleEndMillis !== undefined &&
    Number.isFinite(Number(options.cycleEndMillis))
      ? Number(options.cycleEndMillis)
      : null;

  let targetProgramId = normalizeText(options.programId || program?.id);
  if (!targetProgramId) {
    const latestWithProgram = [...validSessions]
      .sort((a, b) => getCompletedAtMillis(b) - getCompletedAtMillis(a))
      .find((session) => normalizeText(session?.programContext?.programId));
    targetProgramId = normalizeText(
      latestWithProgram?.programContext?.programId
    );
  }

  const matchedSessions = targetProgramId
    ? validSessions
        .filter((session) => {
          if (
            normalizeText(session?.programContext?.programId) !==
            targetProgramId
          ) {
            return false;
          }
          const ms = getCompletedAtMillis(session);
          if (cycleStartMillis !== null && ms < cycleStartMillis) {
            return false;
          }
          if (cycleEndMillis !== null && ms > cycleEndMillis) {
            return false;
          }
          return true;
        })
        .sort((a, b) => getCompletedAtMillis(a) - getCompletedAtMillis(b))
    : [];

  let sessionCount = 0;
  let regularSessionCount = 0;
  let deloadSessionCount = 0;
  let workingSets = 0;
  let deloadWorkingSets = 0;
  let workingVolume = 0;
  let deloadWorkingVolume = 0;
  let totalVolumeWithWarmup = 0;
  let legacySetCount = 0;

  const exerciseMap = new Map();

  for (const session of matchedSessions) {
    const stats = getSessionSetsStats(session);
    if (stats.completedSets <= 0) {
      continue;
    }

    const isDeload = isDeloadSession(session);
    sessionCount += 1;
    totalVolumeWithWarmup += stats.totalVolumeWithWarmup;
    legacySetCount += stats.legacySetCount;

    if (isDeload) {
      deloadSessionCount += 1;
      deloadWorkingSets += stats.workingSets;
      deloadWorkingVolume += stats.workingVolume;
    } else {
      regularSessionCount += 1;
      workingSets += stats.workingSets;
      workingVolume += stats.workingVolume;
    }

    const exercises = Array.isArray(session?.exercises) ? session.exercises : [];
    for (const exercise of exercises) {
      if (exercise?.status === "skipped") {
        continue;
      }
      const name = normalizeText(exercise?.name);
      if (!name) {
        continue;
      }
      const point = buildExerciseTrendPoint(session, [exercise]);
      if (!point) {
        continue;
      }
      if (!exerciseMap.has(name)) {
        exerciseMap.set(name, {
          name,
          regularPoints: [],
          allPoints: [],
          workingSets: 0,
          workingVolume: 0
        });
      }
      const entry = exerciseMap.get(name);
      entry.allPoints.push(point);
      if (!isDeload) {
        entry.regularPoints.push(point);
        entry.workingSets += point.workingSetCount;
        entry.workingVolume += point.workingVolume;
      }
    }
  }

  const topExercises = [...exerciseMap.values()]
    .map((entry) => {
      const basis = excludeDeloadFromMetrics
        ? entry.regularPoints
        : entry.allPoints;
      const startPoint = basis[0] || null;
      const latestPoint = basis.at(-1) || null;
      const hasPair = basis.length >= 2;
      return {
        exerciseName: entry.name,
        sessionCount: basis.length,
        totalSessionCount: entry.allPoints.length,
        workingSets: entry.workingSets,
        workingVolume: roundInt(entry.workingVolume),
        topWeight: hasPair
          ? computeSeriesDelta(startPoint.topWeight, latestPoint.topWeight)
          : {
              start: startPoint ? startPoint.topWeight : null,
              latest: latestPoint ? latestPoint.topWeight : null,
              delta: null,
              ratePct: null
            },
        estimatedOneRm: hasPair
          ? computeSeriesDelta(
              startPoint.estimatedOneRm,
              latestPoint.estimatedOneRm
            )
          : {
              start: startPoint ? startPoint.estimatedOneRm : null,
              latest: latestPoint ? latestPoint.estimatedOneRm : null,
              delta: null,
              ratePct: null
            }
      };
    })
    .filter((item) => item.sessionCount > 0)
    .sort((a, b) => {
      if (b.sessionCount !== a.sessionCount) {
        return b.sessionCount - a.sessionCount;
      }
      if (b.workingSets !== a.workingSets) {
        return b.workingSets - a.workingSets;
      }
      if (b.workingVolume !== a.workingVolume) {
        return b.workingVolume - a.workingVolume;
      }
      return a.exerciseName.localeCompare(b.exerciseName, "ko");
    })
    .slice(0, topExerciseLimit);

  // 출석률: 확정된 예정 횟수가 명시적으로 주어진 경우에만 계산
  const rawPlanned = options.plannedSessions;
  const hasVerifiedPlannedSessions =
    rawPlanned !== null &&
    rawPlanned !== undefined &&
    Number.isInteger(Number(rawPlanned)) &&
    Number(rawPlanned) > 0;

  let attendanceRate = null;
  let plannedSessionCount = null;
  let attendanceUnavailableReason = null;
  let attendanceUnavailableMessage = null;

  if (hasVerifiedPlannedSessions) {
    plannedSessionCount = Number(rawPlanned);
    attendanceRate = round1((sessionCount / plannedSessionCount) * 100);
  } else if (sessionCount === 0) {
    attendanceUnavailableReason = "no_program_sessions";
    attendanceUnavailableMessage = "프로그램 완료 세션 기록이 없습니다.";
  } else {
    attendanceUnavailableReason = "unverifiable_planned_sessions";
    attendanceUnavailableMessage =
      "과거 예정 운동 횟수를 확정 복원할 수 없어 출석률을 표시하지 않습니다.";
  }

  let cycleProgress = null;
  if (
    program &&
    Number.isInteger(Number(program.totalWeeks)) &&
    Number(program.totalWeeks) > 0 &&
    Array.isArray(program.days) &&
    program.days.length > 0
  ) {
    const totalSlots = Number(program.totalWeeks) * program.days.length;
    const completedSlots = Array.isArray(program.completedSlots)
      ? program.completedSlots.length
      : 0;
    cycleProgress = {
      completedSlots,
      totalSlots,
      progressPct:
        totalSlots > 0 ? round1(Math.min(100, (completedSlots / totalSlots) * 100)) : null
    };
  }

  const roundedWorkingVolume = roundInt(workingVolume);
  const roundedDeloadWorkingVolume = roundInt(deloadWorkingVolume);

  return {
    programId: targetProgramId || null,
    programName:
      normalizeText(
        program?.name || matchedSessions.at(-1)?.programContext?.programName
      ) || null,
    cycleCount:
      Number.isInteger(Number(program?.cycleCount)) && Number(program.cycleCount) > 0
        ? Number(program.cycleCount)
        : null,
    blockType:
      normalizeText(
        program?.blockType || matchedSessions.at(-1)?.programContext?.baseBlockType
      ) || null,
    sessionCount,
    regularSessionCount,
    deloadSessionCount,
    workingSets,
    deloadWorkingSets,
    totalWorkingSets: workingSets + deloadWorkingSets,
    workingVolume: roundedWorkingVolume,
    deloadWorkingVolume: roundedDeloadWorkingVolume,
    totalWorkingVolume: roundedWorkingVolume + roundedDeloadWorkingVolume,
    totalVolumeWithWarmup: roundInt(totalVolumeWithWarmup),
    legacySetCount,
    plannedSessionCount,
    attendanceRate,
    attendanceUnavailableReason,
    attendanceUnavailableMessage,
    cycleProgress,
    topExercises,
    excludeDeloadFromMetrics
  };
}

/**
 * 단일 완료 세션에서 직전 일반(비-디로딩) 이력 대비 신규 PR(추정 1RM 또는 최고 중량) 종목 검출
 */
function detectSessionPersonalRecords(currentSession, allSessions, options = {}) {
  if (!currentSession || isDeloadSession(currentSession)) {
    return [];
  }

  const exercises = Array.isArray(currentSession?.exercises)
    ? currentSession.exercises
    : [];
  const currentGroups = new Map();
  for (const ex of exercises) {
    if (ex?.status === "skipped") {
      continue;
    }
    const name = normalizeText(ex?.name);
    const key = normalizeKey(name);
    if (!key) {
      continue;
    }
    if (!currentGroups.has(key)) {
      currentGroups.set(key, { name, items: [] });
    }
    currentGroups.get(key).items.push(ex);
  }

  if (currentGroups.size === 0) {
    return [];
  }

  const currentSessionId = normalizeText(currentSession?.id);
  const currentCompletedAt = getCompletedAtMillis(currentSession);
  const includeFirstRecord = options.includeFirstRecord === true;

  const priorSessions = getValidSessions(allSessions).filter((session) => {
    if (isDeloadSession(session)) {
      return false;
    }
    const sessionId = normalizeText(session?.id);
    if (currentSessionId && sessionId === currentSessionId) {
      return false;
    }
    const completedAt = getCompletedAtMillis(session);
    if (currentCompletedAt > 0 && completedAt > currentCompletedAt) {
      return false;
    }
    return true;
  });

  // 이전 이력에서 종목별 역대 최고 추정 1RM 및 최고 중량 집계 (1회 스캔)
  const priorBestByKey = new Map();
  for (const session of priorSessions) {
    const sessionExercises = Array.isArray(session?.exercises)
      ? session.exercises
      : [];
    const grouped = new Map();
    for (const ex of sessionExercises) {
      if (ex?.status === "skipped") {
        continue;
      }
      const key = normalizeKey(ex?.name);
      if (!key || !currentGroups.has(key)) {
        continue;
      }
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key).push(ex);
    }

    for (const [key, matching] of grouped.entries()) {
      const point = buildExerciseTrendPoint(session, matching);
      if (!point) {
        continue;
      }
      const existing = priorBestByKey.get(key) || {
        bestOneRm: 0,
        bestTopWeight: 0
      };
      if (point.estimatedOneRm > existing.bestOneRm) {
        existing.bestOneRm = point.estimatedOneRm;
      }
      if (point.topWeight > existing.bestTopWeight) {
        existing.bestTopWeight = point.topWeight;
      }
      priorBestByKey.set(key, existing);
    }
  }

  const results = [];
  for (const [key, group] of currentGroups.entries()) {
    const point = buildExerciseTrendPoint(currentSession, group.items);
    if (!point) {
      continue;
    }
    const prior = priorBestByKey.get(key) || { bestOneRm: 0, bestTopWeight: 0 };
    const previousBestOneRm = prior.bestOneRm;
    const previousBestTopWeight = prior.bestTopWeight;
    const hasPriorHistory = previousBestOneRm > 0 || previousBestTopWeight > 0;
    const isOneRmPr =
      point.estimatedOneRm > 0 && point.estimatedOneRm > previousBestOneRm;
    const isTopWeightPr =
      point.topWeight > 0 && point.topWeight > previousBestTopWeight;

    if (!hasPriorHistory && !includeFirstRecord) {
      continue;
    }
    if (hasPriorHistory && !isOneRmPr && !isTopWeightPr) {
      continue;
    }

    results.push({
      exerciseName: group.name,
      isOneRmPr,
      isTopWeightPr,
      isFirstRecord: !hasPriorHistory,
      estimatedOneRm: point.estimatedOneRm,
      previousBestOneRm,
      oneRmGain: round1(point.estimatedOneRm - previousBestOneRm),
      topWeight: point.topWeight,
      previousBestTopWeight,
      topWeightGain: round1(point.topWeight - previousBestTopWeight),
      topSet: point.topSet,
      completedAtMillis: currentCompletedAt
    });
  }

  return results;
}

function getFlowSessionVolume(session) {
  const stats = getSessionSetsStats(session);
  if (stats.workingSets > 0 || stats.warmupSets > 0) {
    return roundInt(stats.workingVolume);
  }
  return roundInt(Math.max(0, toFiniteNumber(session?.totalVolume, 0)));
}

/**
 * 홈 요약 카드 및 주간 리포트 최근 흐름 카드에서 공용으로 사용하는 최근 흐름 집계
 */
function computeRecentFlowSummary(sessions, options = {}) {
  const referenceDate = options.referenceDate
    ? new Date(options.referenceDate)
    : new Date();
  const nowMillis = referenceDate.getTime();
  const WEEK_MS = 7 * DAY_MS;
  const FOUR_WEEK_MS = 28 * DAY_MS;

  const validSessions = getValidSessions(sessions).filter((session) => {
    const completedAt = getCompletedAtMillis(session);
    return completedAt > 0 && completedAt <= nowMillis;
  });

  const sortedDesc = [...validSessions].sort((a, b) => {
    const diff = getCompletedAtMillis(b) - getCompletedAtMillis(a);
    if (diff !== 0) return diff;
    return normalizeText(b?.id).localeCompare(normalizeText(a?.id));
  });

  // 이번 주(월~일) 완료 세션 수 및 연속 운동 주수
  const thisWeekMonday = getLocalMondayStart(referenceDate);
  const thisWeekStart = thisWeekMonday.getTime();
  const thisWeekEnd = getLocalSundayEnd(thisWeekMonday).getTime();

  let thisWeekSessionCount = 0;
  const activeWeekKeys = new Set();
  for (const session of sortedDesc) {
    const completedAt = getCompletedAtMillis(session);
    if (completedAt >= thisWeekStart && completedAt <= thisWeekEnd) {
      thisWeekSessionCount += 1;
    }
    const mondayKey = formatLocalDateKey(
      getLocalMondayStart(new Date(completedAt)).getTime()
    );
    activeWeekKeys.add(mondayKey);
  }

  let consecutiveWeeks = 0;
  const weekCursor = new Date(thisWeekMonday);
  if (!activeWeekKeys.has(formatLocalDateKey(weekCursor.getTime()))) {
    weekCursor.setDate(weekCursor.getDate() - 7);
  }
  while (activeWeekKeys.has(formatLocalDateKey(weekCursor.getTime()))) {
    consecutiveWeeks += 1;
    weekCursor.setDate(weekCursor.getDate() - 7);
  }

  // 지난(가장 최근) 운동 결과
  let lastWorkout = null;
  if (sortedDesc.length > 0) {
    const latest = sortedDesc[0];
    const stats = getSessionSetsStats(latest);
    const totalVol =
      stats.totalVolumeWithWarmup > 0
        ? roundInt(stats.totalVolumeWithWarmup)
        : roundInt(Math.max(0, toFiniteNumber(latest?.totalVolume, 0)));
    lastWorkout = {
      sessionId: normalizeText(latest?.id),
      routineName: normalizeText(latest?.routineName) || "운동 세션",
      completedAtMillis: getCompletedAtMillis(latest),
      completedSets: stats.completedSets,
      workingSets: stats.workingSets,
      totalVolume: totalVol,
      workingVolume: roundInt(stats.workingVolume),
      durationSeconds: getSessionDurationSeconds(latest)
    };
  }

  // 최근 4주(28일) vs 이전 4주 비교 및 7일 버킷 최고 주차
  const currentStart = nowMillis - FOUR_WEEK_MS;
  const previousStart = currentStart - FOUR_WEEK_MS;

  let fourWeekCount = 0;
  let previousFourWeekCount = 0;
  let fourWeekVolume = 0;
  let previousFourWeekVolume = 0;

  const buckets = Array.from({ length: 4 }, (_, index) => {
    const weeksAgo = 3 - index;
    return {
      index,
      label: weeksAgo === 0 ? "이번 7일" : `${weeksAgo}주 전`,
      sessionCount: 0,
      totalVolume: 0
    };
  });

  for (const session of sortedDesc) {
    const completedAt = getCompletedAtMillis(session);
    if (completedAt < previousStart) {
      break;
    }
    const vol = getFlowSessionVolume(session);
    if (completedAt >= currentStart) {
      fourWeekCount += 1;
      fourWeekVolume += vol;
      const rawIdx = Math.floor((completedAt - currentStart) / WEEK_MS);
      const bucketIdx = Math.min(3, Math.max(0, rawIdx));
      buckets[bucketIdx].sessionCount += 1;
      buckets[bucketIdx].totalVolume += vol;
    } else {
      previousFourWeekCount += 1;
      previousFourWeekVolume += vol;
    }
  }

  let bestWeek = null;
  for (const bucket of buckets) {
    if (bucket.sessionCount <= 0 && bucket.totalVolume <= 0) {
      continue;
    }
    if (
      !bestWeek ||
      bucket.totalVolume > bestWeek.totalVolume ||
      (bucket.totalVolume === bestWeek.totalVolume &&
        bucket.sessionCount > bestWeek.sessionCount)
    ) {
      bestWeek = {
        label: bucket.label,
        sessionCount: bucket.sessionCount,
        totalVolume: roundInt(bucket.totalVolume)
      };
    }
  }

  // 전체 기간(디로딩 제외) 기준 최근 달성 PR (갱신 PR 우선, 없으면 최신 첫 PR)
  const sortedAsc = [...sortedDesc].reverse();
  const runningBestByKey = new Map();
  let latestRenewalPr = null;
  let latestFirstPr = null;

  for (const session of sortedAsc) {
    if (isDeloadSession(session)) {
      continue;
    }
    const exercises = Array.isArray(session?.exercises)
      ? session.exercises
      : [];
    const grouped = new Map();
    for (const ex of exercises) {
      if (ex?.status === "skipped") {
        continue;
      }
      const name = normalizeText(ex?.name);
      const key = normalizeKey(name);
      if (!key) {
        continue;
      }
      if (!grouped.has(key)) {
        grouped.set(key, { name, items: [] });
      }
      grouped.get(key).items.push(ex);
    }

    for (const [key, group] of grouped.entries()) {
      const point = buildExerciseTrendPoint(session, group.items);
      if (!point || point.estimatedOneRm <= 0) {
        continue;
      }
      const prevBest = runningBestByKey.get(key) || 0;
      if (point.estimatedOneRm > prevBest) {
        const entry = {
          exerciseName: group.name,
          completedAtMillis: point.completedAtMillis,
          estimatedOneRm: point.estimatedOneRm,
          previousBestOneRm: prevBest,
          gain: round1(point.estimatedOneRm - prevBest),
          topWeight: point.topWeight,
          topSet: point.topSet,
          isFirstRecord: prevBest <= 0
        };
        runningBestByKey.set(key, point.estimatedOneRm);
        if (prevBest > 0) {
          latestRenewalPr = entry;
        } else {
          latestFirstPr = entry;
        }
      }
    }
  }

  return {
    totalValidSessionCount: validSessions.length,
    thisWeekSessionCount,
    consecutiveWeeks,
    lastWorkout,
    fourWeek: {
      sessionCount: fourWeekCount,
      previousSessionCount: previousFourWeekCount,
      sessionDelta: fourWeekCount - previousFourWeekCount,
      totalVolume: roundInt(fourWeekVolume),
      previousTotalVolume: roundInt(previousFourWeekVolume),
      volumeDelta: roundInt(fourWeekVolume - previousFourWeekVolume),
      weeklyAverageSessionCount: round1(fourWeekCount / 4),
      bestWeek
    },
    recentPr: latestRenewalPr || latestFirstPr || null
  };
}

const analyticsEngineApi = Object.freeze({
  BODY_PART_LABELS,
  DEFAULT_VOLUME_THRESHOLDS,
  calculateEstimatedOneRm,
  isDeloadSession,
  classifySetKind,
  resolveExerciseBodyPart,
  collectPaginatedSessions,
  computePeriodSummary,
  computeWeeklyReport,
  computeBodyPartVolume,
  computeExerciseTrend,
  computeProgramBlockSummary,
  detectSessionPersonalRecords,
  computeRecentFlowSummary
});

if (typeof window !== "undefined") {
  window.JYMLog.analyticsEngine = analyticsEngineApi;
}

export {
  BODY_PART_LABELS,
  DEFAULT_VOLUME_THRESHOLDS,
  calculateEstimatedOneRm,
  isDeloadSession,
  classifySetKind,
  resolveExerciseBodyPart,
  collectPaginatedSessions,
  computePeriodSummary,
  computeWeeklyReport,
  computeBodyPartVolume,
  computeExerciseTrend,
  computeProgramBlockSummary,
  detectSessionPersonalRecords,
  computeRecentFlowSummary
};
