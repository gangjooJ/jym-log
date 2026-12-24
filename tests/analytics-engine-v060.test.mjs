import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { calculateEstimatedOneRm } from "../js/performance.js";
import {
  collectPaginatedSessions,
  computePeriodSummary,
  computeWeeklyReport,
  computeBodyPartVolume,
  computeExerciseTrend,
  computeProgramBlockSummary
} from "../js/analytics-engine.js";

const ROOT = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function loadCatalog() {
  const windowObj = { JYMLog: {} };
  windowObj.window = windowObj;
  const ctx = vm.createContext({
    window: windowObj,
    Object,
    Array,
    Map,
    Set,
    String,
    Number,
    Boolean,
    RegExp
  });
  vm.runInContext(read("js/exercise-catalog.js"), ctx, {
    filename: "js/exercise-catalog.js"
  });
  return windowObj.JYMLog.exerciseCatalog;
}

function localTime(year, month, day, hour = 12, minute = 0) {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

function assertNoNaNOrInfinity(value, pathLabel = "root") {
  if (typeof value === "number") {
    assert.ok(Number.isFinite(value), `Non-finite number at ${pathLabel}: ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertNoNaNOrInfinity(item, `${pathLabel}[${idx}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      assertNoNaNOrInfinity(child, `${pathLabel}.${key}`);
    }
  }
}

test("빈 기록에서 모든 집계 함수가 0/null을 안전하게 반환하고 NaN/Infinity가 없다", () => {
  const ref = new Date(2026, 11, 24, 15, 0, 0, 0); // 2026-12-24 (목)
  const catalog = loadCatalog();

  const periodSummary = computePeriodSummary([], { period: "week", referenceDate: ref });
  assert.equal(periodSummary.current.sessionCount, 0);
  assert.equal(periodSummary.current.workingSets, 0);
  assert.equal(periodSummary.current.workingVolume, 0);
  assert.equal(periodSummary.current.totalVolumeWithWarmup, 0);
  assert.equal(periodSummary.current.averageDurationSeconds, null);
  assert.equal(periodSummary.comparison.workingVolume.ratePct, null);
  assert.equal(periodSummary.comparison.sessionCount.ratePct, null);
  assert.equal(periodSummary.comparison.averageDurationSeconds.delta, null);
  assertNoNaNOrInfinity(periodSummary, "periodSummary");

  const weekly = computeWeeklyReport([], { referenceDate: ref, catalog });
  assert.equal(weekly.activeDays, 0);
  assert.deepEqual(weekly.bodyParts.items, []);
  assertNoNaNOrInfinity(weekly, "weekly");

  const body = computeBodyPartVolume([], { catalog });
  assert.equal(body.totalDirectSets, 0);
  assert.equal(body.totalWorkingVolume, 0);
  assert.deepEqual(body.items, []);
  assertNoNaNOrInfinity(body, "body");

  const trend = computeExerciseTrend([], "벤치프레스", { range: "all", referenceDate: ref });
  assert.equal(trend.pointCount, 0);
  assert.equal(trend.latest, null);
  assert.equal(trend.bestOneRm, null);
  assert.equal(trend.change.estimatedOneRm.delta, null);
  assert.equal(trend.change.estimatedOneRm.ratePct, null);
  assert.deepEqual(trend.prHistory, []);
  assertNoNaNOrInfinity(trend, "trend");

  const program = computeProgramBlockSummary([], { programId: "prog-empty" });
  assert.equal(program.sessionCount, 0);
  assert.equal(program.workingSets, 0);
  assert.equal(program.workingVolume, 0);
  assert.equal(program.attendanceRate, null);
  assert.equal(program.attendanceUnavailableReason, "no_program_sessions");
  assert.deepEqual(program.topExercises, []);
  assertNoNaNOrInfinity(program, "program");
});

test("레거시(v0.4.x) 미분류 세트, 워밍업·미완료·스킵 제외 정책이 정확히 적용된다", () => {
  const ref = new Date(2026, 11, 24, 15, 0, 0, 0);
  const sessions = [
    {
      id: "s-mix",
      routineName: "상체 A",
      completedAtMillis: localTime(2026, 12, 23, 19, 0),
      durationSeconds: 3600,
      exercises: [
        {
          name: "벤치프레스",
          primaryBodyPart: "chest",
          sets: [
            // 워밍업 -> 작업 제외, totalVolumeWithWarmup에만 합산 (+400)
            { weight: 40, reps: 10, kind: "warmup", done: true },
            // setType: warmup 호환
            { weight: 60, reps: 5, setType: "warmup", done: true },
            // 미완료 -> 모든 집계 제외
            { weight: 100, reps: 5, kind: "top", done: false },
            // 탑세트 (+400)
            { weight: 80, reps: 5, kind: "top", rir: 1, done: true },
            // 백오프 (+560)
            { weight: 70, reps: 8, kind: "backoff", rir: 2, done: true },
            // 본세트 (+500)
            { weight: 62.5, reps: 8, kind: "work", done: true },
            // 레거시 미분류 (kind/setType 누락) (+600)
            { weight: 60, reps: 10, done: true },
            // 레거시 미분류 (kind: null) (+500)
            { weight: 50, reps: 10, kind: null, done: true }
          ]
        },
        {
          name: "건너뛴 종목",
          status: "skipped",
          primaryBodyPart: "back",
          sets: [{ weight: 100, reps: 10, kind: "work", done: true }]
        }
      ]
    },
    {
      // 워밍업만 완료된 세션 -> 추세 포인트에서 제외되어야 함
      id: "s-warmup-only",
      routineName: "워밍업만",
      completedAtMillis: localTime(2026, 12, 22, 18, 0),
      durationSeconds: 600,
      exercises: [
        {
          name: "벤치프레스",
          primaryBodyPart: "chest",
          sets: [{ weight: 40, reps: 10, kind: "warmup", done: true }]
        }
      ]
    }
  ];

  const weekly = computeWeeklyReport(sessions, { referenceDate: ref });
  // 작업 세트: top(1) + backoff(1) + work(1) + legacy(2) = 5
  assert.equal(weekly.current.workingSets, 5);
  assert.equal(weekly.current.warmupSets, 3); // 2 + 1
  assert.equal(weekly.current.legacySetCount, 2);
  assert.equal(weekly.meta.legacySetCount, 2);
  // 작업 볼륨: 400 + 560 + 500 + 600 + 500 = 2560
  assert.equal(weekly.current.workingVolume, 2560);
  // 워밍업 볼륨: 400 + 300 + 400 = 1100 -> 총합 3660
  assert.equal(weekly.current.totalVolumeWithWarmup, 3660);

  const trend = computeExerciseTrend(sessions, "벤치프레스", {
    range: "all",
    referenceDate: ref
  });
  // 워밍업만 완료한 세션은 포인트에서 제외
  assert.equal(trend.pointCount, 1);
  assert.equal(trend.points[0].sessionId, "s-mix");
  assert.equal(trend.points[0].workingSetCount, 5);
  assert.equal(trend.points[0].warmupSetCount, 2);
  assert.equal(trend.points[0].legacySetCount, 2);
  assert.equal(trend.points[0].workingVolume, 2560);
  assert.equal(trend.points[0].totalVolumeWithWarmup, 3260);
  assert.equal(trend.points[0].topWeight, 80);
  // topSet은 kind === "top" 세트 우선
  assert.deepEqual(trend.points[0].topSet, {
    weight: 80,
    reps: 5,
    rir: 1,
    kind: "top",
    estimatedOneRm: calculateEstimatedOneRm(80, 5)
  });
  // 80x5=93.3 vs 70x8=88.7 -> 93.3 (performance.js 공식 100% 일치)
  assert.equal(trend.points[0].estimatedOneRm, calculateEstimatedOneRm(80, 5));
});

test("디로딩 세션은 기록·시계열에 표시하되 작업 집계에서 분리하고 기본 비교·PR에서 제외한다", () => {
  // 기준 주: 2026-12-21(월) ~ 2026-12-27(일)
  // 직전 주: 2026-12-14(월) ~ 2026-12-20(일)
  const ref = new Date(2026, 11, 24, 15, 0, 0, 0);
  const sessions = [
    {
      id: "w-prev",
      completedAtMillis: localTime(2026, 12, 16, 18, 0),
      durationSeconds: 3000,
      exercises: [
        {
          name: "스쿼트",
          primaryBodyPart: "legs",
          sets: [
            { weight: 100, reps: 5, kind: "work", done: true },
            { weight: 100, reps: 5, kind: "work", done: true }
          ]
        }
      ]
    },
    {
      id: "w-curr-reg",
      completedAtMillis: localTime(2026, 12, 21, 18, 0),
      durationSeconds: 3600,
      exercises: [
        {
          name: "스쿼트",
          primaryBodyPart: "legs",
          sets: [
            { weight: 110, reps: 5, kind: "work", done: true },
            { weight: 110, reps: 5, kind: "work", done: true }
          ]
        }
      ]
    },
    {
      id: "w-curr-deload",
      completedAtMillis: localTime(2026, 12, 23, 18, 0),
      durationSeconds: 2400,
      programContext: {
        programId: "p1",
        blockType: "deload",
        isDeload: true
      },
      exercises: [
        {
          name: "스쿼트",
          primaryBodyPart: "legs",
          sets: [
            // 의도적으로 더 높은 e1RM이라도 디로딩이므로 PR/비교에서 제외되어야 함
            { weight: 150, reps: 5, kind: "work", done: true }
          ]
        }
      ]
    }
  ];

  // 기본: 디로딩 비교 제외
  const summary = computePeriodSummary(sessions, { period: "week", referenceDate: ref });
  assert.equal(summary.current.sessionCount, 2);
  assert.equal(summary.current.regularSessionCount, 1);
  assert.equal(summary.current.deloadSessionCount, 1);
  assert.equal(summary.current.hasDeload, true);
  assert.equal(summary.current.workingSets, 2);
  assert.equal(summary.current.deloadWorkingSets, 1);
  assert.equal(summary.current.totalWorkingSets, 3);
  assert.equal(summary.current.workingVolume, 1100);
  assert.equal(summary.current.deloadWorkingVolume, 750);
  assert.equal(summary.current.totalWorkingVolume, 1850);
  // 직전 대비 비교는 일반 세션만: 1100 vs 1000 = +100 (+10%)
  assert.equal(summary.comparison.workingVolume.current, 1100);
  assert.equal(summary.comparison.workingVolume.previous, 1000);
  assert.equal(summary.comparison.workingVolume.delta, 100);
  assert.equal(summary.comparison.workingVolume.ratePct, 10);
  assert.equal(summary.deload.excludedFromComparison, true);
  assert.equal(summary.deload.currentDeloadSessions, 1);

  // 옵션으로 디로딩 포함 비교 가능
  const included = computePeriodSummary(sessions, {
    period: "week",
    referenceDate: ref,
    excludeDeloadFromComparison: false
  });
  assert.equal(included.comparison.workingVolume.current, 1850);
  assert.equal(included.comparison.workingVolume.delta, 850);

  // 추세: 디로딩 포인트는 시계열에 표시(isDeload: true), 비교 및 PR 타임라인에서 제외
  const trend = computeExerciseTrend(sessions, "스쿼트", {
    range: "all",
    referenceDate: ref
  });
  assert.equal(trend.pointCount, 3);
  assert.equal(trend.deloadPointCount, 1);
  assert.equal(trend.points[2].isDeload, true);
  assert.equal(trend.points[2].isPr, false);
  // PR은 100x5 -> 110x5 두 건만 기록 (150x5 디로딩 제외)
  assert.equal(trend.prHistory.length, 2);
  assert.equal(trend.bestOneRm, calculateEstimatedOneRm(110, 5));
  assert.equal(trend.change.topWeight.start, 100);
  assert.equal(trend.change.topWeight.latest, 110);
  assert.equal(trend.change.topWeight.delta, 10);
});

test("월간 경계(로컬 1일~말일) 및 주간(월~일) 경계와 분모 0 null 처리를 검증한다", () => {
  // 2026-12-20은 일요일, 2026-12-21은 월요일
  const refWeek = new Date(2026, 11, 24, 10, 0, 0, 0);
  const sessions = [
    {
      id: "sun-end",
      completedAtMillis: localTime(2026, 12, 20, 23, 59),
      exercises: [{ name: "풀업", sets: [{ weight: 10, reps: 10, done: true }] }]
    },
    {
      id: "mon-start",
      completedAtMillis: localTime(2026, 12, 21, 0, 0),
      exercises: [{ name: "풀업", sets: [{ weight: 10, reps: 10, done: true }] }]
    }
  ];
  const weekSummary = computePeriodSummary(sessions, { period: "week", referenceDate: refWeek });
  assert.equal(weekSummary.previous.sessionCount, 1);
  assert.equal(weekSummary.current.sessionCount, 1);

  // 월간: 11월 기록 없음 -> 분모 0이므로 ratePct: null
  const monthSummary = computePeriodSummary(sessions, { period: "month", referenceDate: refWeek });
  assert.equal(monthSummary.current.sessionCount, 2);
  assert.equal(monthSummary.previous.sessionCount, 0);
  assert.equal(monthSummary.comparison.sessionCount.ratePct, null);
  assert.equal(monthSummary.comparison.workingVolume.ratePct, null);
  assert.equal(monthSummary.current.averageDurationSeconds, null);
  assertNoNaNOrInfinity(monthSummary, "monthSummary");
});

test("computeBodyPartVolume: 카탈로그 정규화 매핑, 미매칭 폴백, indirectSets: null, 볼륨 구간을 검증한다", () => {
  const catalog = loadCatalog();
  const makeSets = (count, weight, reps) =>
    Array.from({ length: count }, () => ({ weight, reps, kind: "work", done: true }));

  const sessions = [
    {
      id: "s-bp",
      completedAtMillis: localTime(2026, 12, 23, 19, 0),
      exercises: [
        // 명시적 primaryBodyPart
        { name: "벤치프레스", primaryBodyPart: "chest", sets: makeSets(12, 80, 5) }, // optimal (12)
        // 레거시: primaryBodyPart/templateId 없이 별칭/띄어쓰기 변형 이름만으로 매칭
        { name: "바 벨   벤 치 프 레 스", sets: makeSets(10, 60, 8) }, // chest total 22 -> high
        // 레거시: 영문 별칭 매칭
        { name: "OHP", sets: makeSets(5, 40, 8) }, // shoulders -> low (5)
        // 미매칭 커스텀 종목 -> other 폴백
        { name: "내 맘대로 특훈", sets: makeSets(3, 20, 10) } // other -> low (3)
      ]
    }
  ];

  const result = computeBodyPartVolume(sessions, { catalog, period: "all", weeksCount: 1 });
  assert.equal(result.totalDirectSets, 30);
  assert.equal(result.unmatchedExerciseCount, 1);

  assert.equal(result.byBodyPart.chest.directSets, 22);
  assert.equal(result.byBodyPart.chest.indirectSets, null);
  assert.equal(result.byBodyPart.chest.volumeStatus, "high");
  assert.equal(result.byBodyPart.chest.sharePct, 73.3);

  assert.equal(result.byBodyPart.shoulders.directSets, 5);
  assert.equal(result.byBodyPart.shoulders.indirectSets, null);
  assert.equal(result.byBodyPart.shoulders.volumeStatus, "low");

  assert.equal(result.byBodyPart.other.directSets, 3);
  assert.equal(result.byBodyPart.other.indirectSets, null);
  assert.equal(result.byBodyPart.other.volumeStatus, "low");

  // optimal 구간 확인 (10~20)
  const optimalResult = computeBodyPartVolume(
    [
      {
        id: "s-opt",
        completedAtMillis: localTime(2026, 12, 23, 19, 0),
        exercises: [{ name: "랫풀다운", sets: makeSets(10, 50, 10) }]
      }
    ],
    { catalog, weeksCount: 1 }
  );
  assert.equal(optimalResult.byBodyPart.back.directSets, 10);
  assert.equal(optimalResult.byBodyPart.back.volumeStatus, "optimal");
  assert.equal(optimalResult.byBodyPart.back.indirectSets, null);
});

test("computeExerciseTrend: 4w(28일)·12w(84일)·all 경계와 PR 타임라인 순증가를 검증한다", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const refMs = localTime(2026, 12, 24, 12, 0);

  const sessions = [
    // 100일 전 (all에만 포함, 첫 PR)
    {
      id: "s-100d",
      completedAtMillis: refMs - 100 * DAY,
      exercises: [{ name: "벤치프레스", sets: [{ weight: 70, reps: 5, kind: "work", done: true }] }]
    },
    // 85일 전 (12w 제외)
    {
      id: "s-85d",
      completedAtMillis: refMs - 85 * DAY,
      exercises: [{ name: "벤치프레스", sets: [{ weight: 75, reps: 5, kind: "work", done: true }] }]
    },
    // 정확히 84일 전 (12w 포함, 동일 중량 -> PR 아님)
    {
      id: "s-84d",
      completedAtMillis: refMs - 84 * DAY,
      exercises: [{ name: "벤치프레스", sets: [{ weight: 75, reps: 5, kind: "work", done: true }] }]
    },
    // 29일 전 (4w 제외, 12w 포함, PR)
    {
      id: "s-29d",
      completedAtMillis: refMs - 29 * DAY,
      exercises: [{ name: "벤치프레스", sets: [{ weight: 80, reps: 5, kind: "work", done: true }] }]
    },
    // 정확히 28일 전 (4w 포함, PR 아님 — 더 낮음)
    {
      id: "s-28d",
      completedAtMillis: refMs - 28 * DAY,
      exercises: [{ name: "벤치프레스", sets: [{ weight: 77.5, reps: 5, kind: "work", done: true }] }]
    },
    // 오늘 (4w/12w/all 모두 포함, PR)
    {
      id: "s-0d",
      completedAtMillis: refMs,
      exercises: [{ name: "벤치프레스", sets: [{ weight: 85, reps: 5, kind: "work", done: true }] }]
    }
  ];

  const t4w = computeExerciseTrend(sessions, "벤치프레스", { range: "4w", referenceDate: refMs });
  assert.deepEqual(t4w.points.map((p) => p.sessionId), ["s-28d", "s-0d"]);
  assert.equal(t4w.change.topWeight.start, 77.5);
  assert.equal(t4w.change.topWeight.latest, 85);
  assert.equal(t4w.change.topWeight.delta, 7.5);

  const t12w = computeExerciseTrend(sessions, "벤치프레스", { range: "12w", referenceDate: refMs });
  assert.deepEqual(t12w.points.map((p) => p.sessionId), ["s-84d", "s-29d", "s-28d", "s-0d"]);

  const tAll = computeExerciseTrend(sessions, "벤치프레스", { range: "all", referenceDate: refMs });
  assert.equal(tAll.pointCount, 6);

  // PR 타임라인은 전체 기간 기준 순증가만: 70 -> 75 -> 80 -> 85
  assert.deepEqual(t4w.prHistory.map((p) => p.sessionId), ["s-100d", "s-85d", "s-29d", "s-0d"]);
  for (let i = 1; i < tAll.prHistory.length; i += 1) {
    assert.ok(tAll.prHistory[i].estimatedOneRm > tAll.prHistory[i - 1].estimatedOneRm);
    assert.ok(tAll.prHistory[i].gain > 0);
  }
});

test("collectPaginatedSessions: 200건 초과 페이지네이션 병합·중복 제거·정렬·커서 정체 방어를 검증한다", async () => {
  const total = 450;
  const all = Array.from({ length: total }, (_, idx) => ({
    id: `session-${String(idx + 1).padStart(4, "0")}`,
    completedAtMillis: 1700000000000 + (idx + 1) * 1000
  }));
  // 역순(최신순)으로 저장
  const desc = [...all].reverse();

  let calls = 0;
  const merged = await collectPaginatedSessions(
    async (cursor, pageSize) => {
      calls += 1;
      const startIdx = cursor ? desc.findIndex((item) => item.id === cursor.id) : 0;
      // 경계 중복(1건 겹침) 의도적 주입
      const effectiveStart = startIdx > 0 ? startIdx : 0;
      const slice = desc.slice(effectiveStart, effectiveStart + pageSize);
      const nextIndex = effectiveStart + pageSize - (effectiveStart + pageSize < desc.length ? 1 : 0);
      return {
        items: slice,
        nextCursor: slice.length > 0 && nextIndex < desc.length ? desc[nextIndex] : null,
        hasMore: effectiveStart + pageSize < desc.length
      };
    },
    { pageSize: 200 }
  );

  assert.equal(calls, 3);
  assert.equal(merged.length, total);
  assert.equal(merged[0].id, "session-0450");
  assert.equal(merged.at(-1).id, "session-0001");
  for (let i = 1; i < merged.length; i += 1) {
    assert.ok(merged[i - 1].completedAtMillis >= merged[i].completedAtMillis);
  }

  // 커서가 제자리에 멈추면 무한 루프 없이 안전 종료
  let stallCalls = 0;
  const stalled = await collectPaginatedSessions(
    async () => {
      stallCalls += 1;
      return {
        items: [{ id: "same", completedAtMillis: 100 }],
        nextCursor: { id: "same" },
        hasMore: true
      };
    },
    { pageSize: 1, maxPages: 10 }
  );
  assert.equal(stallCalls, 2);
  assert.equal(stalled.length, 1);
});

test("computeProgramBlockSummary: 상위 3종목 변화량 및 출석률 null/검증값 처리를 확인한다", () => {
  const program = {
    id: "prog-pb",
    name: "4일 파워빌딩",
    blockType: "powerbuilding",
    cycleCount: 1,
    totalWeeks: 4,
    days: [
      { dayIndex: 0, routineId: "r1", label: "Day 1" },
      { dayIndex: 1, routineId: "r2", label: "Day 2" }
    ],
    completedSlots: [{ weekIndex: 1, dayIndex: 0 }, { weekIndex: 1, dayIndex: 1 }]
  };

  const makeProgSession = (id, ms, isDeload, exList) => ({
    id,
    completedAtMillis: ms,
    programContext: { programId: "prog-pb", programName: "4일 파워빌딩", isDeload },
    exercises: exList
  });

  const sessions = [
    makeProgSession("p1", localTime(2026, 12, 1), false, [
      { name: "벤치프레스", sets: [{ weight: 80, reps: 5, kind: "top", done: true }, { weight: 70, reps: 8, kind: "backoff", done: true }] },
      { name: "스쿼트", sets: [{ weight: 100, reps: 5, kind: "work", done: true }] },
      { name: "로우", sets: [{ weight: 60, reps: 8, kind: "work", done: true }] },
      { name: "컬", sets: [{ weight: 20, reps: 10, kind: "work", done: true }] }
    ]),
    makeProgSession("p2", localTime(2026, 12, 8), false, [
      { name: "벤치프레스", sets: [{ weight: 85, reps: 5, kind: "top", done: true }, { weight: 72.5, reps: 8, kind: "backoff", done: true }] },
      { name: "스쿼트", sets: [{ weight: 105, reps: 5, kind: "work", done: true }] },
      { name: "로우", sets: [{ weight: 65, reps: 8, kind: "work", done: true }] }
    ]),
    makeProgSession("p3", localTime(2026, 12, 15), true, [
      { name: "벤치프레스", sets: [{ weight: 70, reps: 5, kind: "work", done: true }] }
    ])
  ];

  // 과거 예정 횟수 미지정 -> 출석률 임의 추정 금지 (null + 사유 반환)
  const summary = computeProgramBlockSummary(sessions, program);
  assert.equal(summary.programId, "prog-pb");
  assert.equal(summary.sessionCount, 3);
  assert.equal(summary.regularSessionCount, 2);
  assert.equal(summary.deloadSessionCount, 1);
  // p1(벤치2+스쿼트1+로우1+컬1=5) + p2(벤치2+스쿼트1+로우1=4) = 9
  assert.equal(summary.workingSets, 9);
  assert.equal(summary.deloadWorkingSets, 1);
  assert.equal(summary.attendanceRate, null);
  assert.equal(summary.attendanceUnavailableReason, "unverifiable_planned_sessions");
  assert.ok(summary.attendanceUnavailableMessage);
  assert.equal(summary.cycleProgress.completedSlots, 2);
  assert.equal(summary.cycleProgress.totalSlots, 8);
  assert.equal(summary.cycleProgress.progressPct, 25);

  // 대표 상위 3종목: 벤치프레스, 스쿼트, 로우 (컬 제외)
  assert.equal(summary.topExercises.length, 3);
  assert.deepEqual(
    summary.topExercises.map((e) => e.exerciseName),
    ["벤치프레스", "스쿼트", "로우"]
  );
  assert.equal(summary.topExercises[0].topWeight.start, 80);
  assert.equal(summary.topExercises[0].topWeight.latest, 85);
  assert.equal(summary.topExercises[0].topWeight.delta, 5);
  assert.equal(summary.topExercises[0].estimatedOneRm.start, calculateEstimatedOneRm(80, 5));
  assert.equal(summary.topExercises[0].estimatedOneRm.latest, calculateEstimatedOneRm(85, 5));

  // 명시적 예정 횟수가 주어지면 출석률 계산
  const withPlanned = computeProgramBlockSummary(sessions, program, { plannedSessions: 6 });
  assert.equal(withPlanned.attendanceRate, 50);
  assert.equal(withPlanned.attendanceUnavailableReason, null);
});

test("v0.6.0 묶음 1 에셋 등록·하위 호환·버전/규칙 유지·로드맵 정합성 검증", () => {
  const html = read("index.html");
  const sw = read("sw.js");
  const config = read("js/config.js");
  const rules = read("firestore.rules");
  const history = read("js/history.js");
  const analysis = read("js/analysis.js");
  const roadmap = read("docs/product-roadmap.md");
  const localStore = read("tools/sandbox/local-store.js");

  assert.match(html, /src="\.\/js\/analytics-engine\.js"/);
  assert.match(sw, /"\.\/js\/analytics-engine\.js"/);
  assert.match(config, /version:\s*"v0\.5\.3"/);
  assert.match(sw, /const CACHE_NAME = "jym-log-v0\.5\.3";/);

  const schemaChecks = rules.match(/request\.resource\.data\.schemaVersion\s*==\s*\d+/g) || [];
  assert.ok(schemaChecks.length >= 10);
  for (const check of schemaChecks) {
    assert.match(check, /==\s*1$/);
  }

  assert.match(history, /async function loadAllWorkoutSessions\(/);
  assert.match(history, /startAfter/);
  assert.match(analysis, /loadAllWorkoutSessionsForAnalysis/);
  assert.match(localStore, /export const startAfter=/);

  for (const version of ["v0.5.3", "v0.6.0", "v0.7.0", "v0.8.0", "v0.9.0", "v1.0.0", "v1.1.0+"]) {
    assert.ok(roadmap.includes(version), `Roadmap missing ${version}`);
  }
});
