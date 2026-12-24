(() => {
  "use strict";

  window.JYMLog = window.JYMLog || {};

  const DAY_MS = 24 * 60 * 60 * 1000;
  const HOME_WINDOW_DAYS = 28;
  const WEEK_DAYS = 7;
  const DEFAULT_ANALYSIS_WEEKS = 4;
  const ANALYSIS_WEEK_OPTIONS = Object.freeze([4, 8, 12]);
  const PERIOD_STORAGE_KEY = "jym-log:home-insights:period-weeks";
  const QUERY_LIMIT = 200;

  const gridElement = document.getElementById("homeInsightsGrid");
  const messageElement = document.getElementById("homeInsightsMessage");
  const lastWorkoutCard = document.getElementById("homeLastWorkoutCard");

  let loading = false;
  let lastSnapshot = null;
  let lastSessions = [];
  let hasLoadedSessions = false;
  let selectedAnalysisWeeks = loadAnalysisWeeks();

  function cloneValue(value) {
    if (!value) return null;
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeAnalysisWeeks(value) {
    const numericValue = Number(value);
    return ANALYSIS_WEEK_OPTIONS.includes(numericValue)
      ? numericValue
      : DEFAULT_ANALYSIS_WEEKS;
  }

  function loadAnalysisWeeks() {
    try {
      return normalizeAnalysisWeeks(localStorage.getItem(PERIOD_STORAGE_KEY));
    } catch {
      return DEFAULT_ANALYSIS_WEEKS;
    }
  }

  function saveAnalysisWeeks(value) {
    try {
      localStorage.setItem(PERIOD_STORAGE_KEY, String(value));
    } catch {
      // ignore storage errors
    }
  }

  function setText(id, value) {
    const element = document.getElementById(id);
    if (element) {
      element.textContent = String(value);
    }
  }

  function setMessage(message) {
    if (messageElement) {
      messageElement.textContent = String(message);
    }
  }

  function setGridState(state) {
    if (!gridElement) return;
    gridElement.dataset.state = String(state);
    gridElement.setAttribute("aria-busy", String(state === "loading"));
  }

  function formatVolume(value) {
    const volume = Math.max(0, Math.round(Number(value) || 0));
    if (volume >= 10000) {
      return `${new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 }).format(volume / 1000)}톤`;
    }
    return `${new Intl.NumberFormat("ko-KR").format(volume)}kg`;
  }

  function formatRecentDate(timestamp) {
    const ms = Number(timestamp) || 0;
    if (ms <= 0) return "기록 없음";
    return new Intl.DateTimeFormat("ko-KR", {
      month: "numeric",
      day: "numeric",
      weekday: "short"
    }).format(new Date(ms));
  }

  function formatDuration(seconds) {
    const totalSeconds = Math.max(0, Math.round(Number(seconds) || 0));
    if (totalSeconds <= 0) return "";
    const mins = Math.max(1, Math.round(totalSeconds / 60));
    if (mins < 60) return `${mins}분`;
    const hours = Math.floor(mins / 60);
    const rest = mins % 60;
    return rest > 0 ? `${hours}시간 ${rest}분` : `${hours}시간`;
  }

  function formatCountComparison(currentValue, previousValue) {
    const current = Number(currentValue) || 0;
    const previous = Number(previousValue) || 0;
    if (current === 0 && previous === 0) return "완료 기록 없음";
    if (current > 0 && previous === 0) return "최근 4주 첫 기록";
    const diff = current - previous;
    if (diff === 0) return "이전 4주와 동일";
    return `이전 4주보다 ${diff > 0 ? "+" : ""}${diff}회`;
  }

  function formatVolumeComparison(currentValue, previousValue) {
    const current = Math.max(0, Number(currentValue) || 0);
    const previous = Math.max(0, Number(previousValue) || 0);
    if (current === 0 && previous === 0) return "완료 기록 없음";
    if (current > 0 && previous === 0) return "최근 4주 첫 누적";
    const diff = current - previous;
    if (diff === 0) return "이전 4주와 동일";
    return `이전 4주보다 ${diff > 0 ? "+" : "-"}${formatVolume(Math.abs(diff))}`;
  }

  function buildFallbackFlow(sessions, now) {
    const valid = (Array.isArray(sessions) ? sessions : []).filter((s) => {
      const ts = Number(s?.completedAtMillis) || 0;
      return ts > 0 && ts <= now;
    });
    const sorted = [...valid].sort(
      (a, b) => (Number(b?.completedAtMillis) || 0) - (Number(a?.completedAtMillis) || 0)
    );
    const currentStart = now - HOME_WINDOW_DAYS * DAY_MS;
    const previousStart = currentStart - HOME_WINDOW_DAYS * DAY_MS;
    const current = sorted.filter((s) => (Number(s.completedAtMillis) || 0) >= currentStart);
    const previous = sorted.filter((s) => {
      const ts = Number(s.completedAtMillis) || 0;
      return ts >= previousStart && ts < currentStart;
    });
    const sumVol = (list) =>
      Math.round(list.reduce((sum, s) => sum + Math.max(0, Number(s?.totalVolume) || 0), 0));

    const latest = sorted[0] || null;
    const lastWorkout = latest
      ? {
          sessionId: String(latest.id || ""),
          routineName: String(latest.routineName || "운동 세션"),
          completedAtMillis: Number(latest.completedAtMillis) || 0,
          completedSets: Math.max(0, Number(latest.completedSets) || 0),
          workingSets: Math.max(0, Number(latest.completedSets) || 0),
          totalVolume: Math.round(Math.max(0, Number(latest.totalVolume) || 0)),
          workingVolume: Math.round(Math.max(0, Number(latest.totalVolume) || 0)),
          durationSeconds: Math.max(0, Number(latest.durationSeconds) || 0)
        }
      : null;

    const currentVol = sumVol(current);
    const previousVol = sumVol(previous);

    return {
      totalValidSessionCount: valid.length,
      thisWeekSessionCount: 0,
      consecutiveWeeks: 0,
      lastWorkout,
      fourWeek: {
        sessionCount: current.length,
        previousSessionCount: previous.length,
        sessionDelta: current.length - previous.length,
        totalVolume: currentVol,
        previousTotalVolume: previousVol,
        volumeDelta: currentVol - previousVol,
        weeklyAverageSessionCount: Math.round((current.length / 4) * 10) / 10,
        bestWeek: null
      },
      recentPr: null
    };
  }

  function createSnapshot(sessions, now = Date.now()) {
    const engine = window.JYMLog.analyticsEngine;
    const flow =
      typeof engine?.computeRecentFlowSummary === "function"
        ? engine.computeRecentFlowSummary(sessions, { referenceDate: now })
        : buildFallbackFlow(sessions, now);

    return {
      status: "ready",
      generatedAt: now,
      windowDays: HOME_WINDOW_DAYS,
      weekDays: WEEK_DAYS,
      comparedSessionCount:
        flow.fourWeek.sessionCount + flow.fourWeek.previousSessionCount,
      recentWorkoutAt: flow.lastWorkout?.completedAtMillis || 0,
      thisWeekSessionCount: flow.thisWeekSessionCount,
      consecutiveWeeks: flow.consecutiveWeeks,
      lastWorkout: flow.lastWorkout,
      recentPr: flow.recentPr,
      current: {
        sessionCount: flow.fourWeek.sessionCount,
        totalVolume: flow.fourWeek.totalVolume
      },
      previous: {
        sessionCount: flow.fourWeek.previousSessionCount,
        totalVolume: flow.fourWeek.previousTotalVolume
      },
      fourWeek: flow.fourWeek
    };
  }

  function renderLoading() {
    setGridState("loading");
    setText("homeThisWeekCount", "—");
    setText("homeStreakMeta", "연속 흐름 확인 중");
    setText("homeRecentWorkoutCount", "—");
    setText("homeRecentWorkoutCountChange", "기록 확인 중");
    setText("homeRecentVolume", "—");
    setText("homeRecentVolumeChange", "기록 확인 중");
    setText("homeRecentPrValue", "—");
    setText("homeRecentPrMeta", "추정 1RM 기준");
    if (lastWorkoutCard) lastWorkoutCard.hidden = true;
    setMessage("최근 완료 기록을 집계하고 있습니다.");
  }

  function renderSnapshot(snapshot) {
    setGridState("ready");

    setText("homeThisWeekCount", `${snapshot.thisWeekSessionCount}회`);
    setText(
      "homeStreakMeta",
      snapshot.consecutiveWeeks > 0
        ? `${snapshot.consecutiveWeeks}주 연속 운동 중`
        : "이번 주 첫 운동 도전"
    );

    setText("homeRecentWorkoutCount", `${snapshot.current.sessionCount}회`);
    setText(
      "homeRecentWorkoutCountChange",
      formatCountComparison(snapshot.current.sessionCount, snapshot.previous.sessionCount)
    );

    setText("homeRecentVolume", formatVolume(snapshot.current.totalVolume));
    setText(
      "homeRecentVolumeChange",
      formatVolumeComparison(snapshot.current.totalVolume, snapshot.previous.totalVolume)
    );

    if (snapshot.recentPr) {
      setText("homeRecentPrValue", `${snapshot.recentPr.estimatedOneRm}kg`);
      setText(
        "homeRecentPrMeta",
        snapshot.recentPr.isFirstRecord
          ? `${snapshot.recentPr.exerciseName} · 첫 PR`
          : `${snapshot.recentPr.exerciseName} · +${snapshot.recentPr.gain}kg`
      );
    } else {
      setText("homeRecentPrValue", "—");
      setText("homeRecentPrMeta", "완료 기록 누적 시 표시");
    }

    if (lastWorkoutCard) {
      if (snapshot.lastWorkout) {
        const lw = snapshot.lastWorkout;
        const metaParts = [formatRecentDate(lw.completedAtMillis)];
        const durationLabel = formatDuration(lw.durationSeconds);
        if (durationLabel) metaParts.push(durationLabel);
        const setCount = lw.workingSets > 0 ? lw.workingSets : lw.completedSets;
        if (setCount > 0) metaParts.push(`${setCount}세트`);
        if (lw.totalVolume > 0) metaParts.push(formatVolume(lw.totalVolume));

        setText("homeLastWorkoutSummary", lw.routineName || "운동 세션");
        setText("homeLastWorkoutMeta", metaParts.join(" · "));
        lastWorkoutCard.hidden = false;
      } else {
        lastWorkoutCard.hidden = true;
        setText("homeLastWorkoutSummary", "—");
        setText("homeLastWorkoutMeta", "");
      }
    }

    if (snapshot.comparedSessionCount === 0 && !snapshot.lastWorkout) {
      setMessage("완료된 운동이 쌓이면 최근 흐름이 자동으로 표시됩니다.");
      return;
    }

    setMessage(
      `최근 4주와 이전 4주 완료 기록 ${snapshot.comparedSessionCount}건을 비교했습니다.`
    );
  }

  function renderError(error) {
    const message = String(error?.message || "최근 흐름을 불러오지 못했습니다.");
    lastSnapshot = {
      status: "error",
      generatedAt: Date.now(),
      message
    };

    setGridState("error");
    if (lastWorkoutCard) lastWorkoutCard.hidden = true;
    setText("homeThisWeekCount", "확인 불가");
    setText("homeStreakMeta", "잠시 후 다시 확인");
    setText("homeRecentWorkoutCount", "확인 불가");
    setText("homeRecentWorkoutCountChange", "기록 화면은 계속 사용 가능");
    setText("homeRecentVolume", "확인 불가");
    setText("homeRecentVolumeChange", "잠시 후 다시 확인");
    setText("homeRecentPrValue", "—");
    setText("homeRecentPrMeta", "잠시 후 다시 확인");
    setMessage("최근 흐름을 불러오지 못했습니다. 다른 운동 기록 기능에는 영향을 주지 않습니다.");
  }

  function reset() {
    lastSnapshot = null;
    lastSessions = [];
    hasLoadedSessions = false;
    loading = false;
    renderLoading();
  }

  async function refresh() {
    if (loading) {
      return cloneValue(lastSnapshot);
    }

    const historyApi = window.JYMLog.history;
    if (typeof historyApi?.loadRecentWorkoutSessions !== "function") {
      renderError(new Error("운동 기록 모듈을 불러오지 못했습니다."));
      return cloneValue(lastSnapshot);
    }

    loading = true;
    renderLoading();

    try {
      const sessions = await historyApi.loadRecentWorkoutSessions(QUERY_LIMIT);
      lastSessions = Array.isArray(sessions) ? sessions : [];
      hasLoadedSessions = true;

      const snapshot = createSnapshot(lastSessions, Date.now());
      lastSnapshot = snapshot;
      renderSnapshot(snapshot);
      return cloneValue(snapshot);
    } catch (error) {
      console.warn("[JYM Log] 홈 최근 흐름 불러오기 실패", error);
      renderError(error);
      return cloneValue(lastSnapshot);
    } finally {
      loading = false;
    }
  }

  async function setPeriodWeeks(value) {
    const nextWeeks = normalizeAnalysisWeeks(value);
    selectedAnalysisWeeks = nextWeeks;
    saveAnalysisWeeks(nextWeeks);

    if (!hasLoadedSessions) {
      return refresh();
    }

    const snapshot = createSnapshot(lastSessions, Date.now());
    lastSnapshot = snapshot;
    renderSnapshot(snapshot);
    return cloneValue(snapshot);
  }

  function initialize() {
    window.addEventListener("jym-log:user-state-ready", () => {
      void refresh();
    });

    window.addEventListener("jym-log:workout-session-saved", () => {
      void refresh();
    });

    window.addEventListener("jym-log:sessions-invalidated", () => {
      if (window.JYMLog.firebase?.auth?.currentUser) {
        void refresh();
      } else {
        reset();
      }
    });

    window.addEventListener("jym-log:user-signed-out", () => {
      reset();
    });

    window.addEventListener("online", () => {
      if (lastSnapshot?.status === "error") {
        void refresh();
      }
    });

    if (window.JYMLog.firebase?.auth?.currentUser) {
      void refresh();
    }
  }

  initialize();

  window.JYMLog.homeInsights = Object.freeze({
    refresh,
    reset,
    setPeriodWeeks,

    getSnapshot() {
      return cloneValue(lastSnapshot);
    },

    get periodWeeks() {
      return selectedAnalysisWeeks;
    }
  });
})();
