(() => {
  "use strict";

  window.JYMLog = window.JYMLog || {};

  const scriptSrc =
    document.currentScript?.src || window.location.href;

  const ANALYSIS_MODULE_URL = new URL(
    "./analysis.js?v=v060",
    scriptSrc
  ).href;

  const ANALYTICS_ENGINE_URL = new URL(
    "./analytics-engine.js",
    scriptSrc
  ).href;

  const EXERCISE_STORAGE_KEY =
    "jym-log:analysis:selected-exercise";

  const BLOCK_TYPE_LABELS = Object.freeze({
    powerbuilding: "파워빌딩",
    strength: "스트렝스",
    hypertrophy: "근비대",
    deload: "디로딩"
  });

  const RANGE_LABELS = Object.freeze({
    "4w": "최근 4주",
    "12w": "최근 12주",
    all: "전체 기간"
  });

  let initialized = false;
  let loadToken = 0;
  let activeTab = "report";
  let reportPeriod = "week";
  let selectedExercise = loadSelectedExercise();
  let selectedMetric = "estimatedOneRm";
  let selectedRange = "all";
  let selectedPointIndex = null;
  let cachedSessions = null;
  let cachedUid = null;
  let lastTrend = null;

  // View tabs & panels
  const tabReportBtn = document.getElementById("analysisTabReport");
  const tabExerciseBtn = document.getElementById("analysisTabExercise");
  const panelReport = document.getElementById("analysisPanelReport");
  const panelExercise = document.getElementById("analysisPanelExercise");

  // Report tab elements
  const reportTitle = document.getElementById("analysisReportTitle");
  const weekRange = document.getElementById("analysisWeekRange");
  const reportPeriodToggle = document.getElementById("analysisReportPeriodToggle");
  const reportDeloadBadge = document.getElementById("analysisReportDeloadBadge");
  const reportSummaryGrid = document.getElementById("analysisReportSummaryGrid");
  const sessionCount = document.getElementById("analysisSessionCount");
  const weeklySets = document.getElementById("analysisWeeklySets");
  const weeklyVolume = document.getElementById("analysisWeeklyVolume");
  const avgDuration = document.getElementById("analysisAvgDuration");
  const bodyPartMeta = document.getElementById("analysisBodyPartMeta");
  const bodyPartEmpty = document.getElementById("analysisBodyPartEmpty");
  const bodyPartEmptyText = document.getElementById("analysisBodyPartEmptyText");
  const bodyPartList = document.getElementById("analysisBodyPartList");
  const bodyPartFootnote = document.getElementById("analysisBodyPartFootnote");
  const programBlockCard = document.getElementById("analysisProgramBlockCard");
  const recentFlowCard = document.getElementById("analysisRecentFlowCard");
  const flowRecentPrRow = document.getElementById("analysisFlowRecentPrRow");
  const flowRecentPrBtn = document.getElementById("analysisFlowRecentPrBtn");
  const reportState = document.getElementById("analysisReportState");

  // Exercise tab elements
  const analysisCard = document.getElementById("analysisBenchCard");
  const exerciseSelector = document.getElementById("analysisExerciseSelector");
  const metricSelector = document.getElementById("analysisMetricSelector");
  const rangeSelector = document.getElementById("analysisRangeSelector");
  const emptyState = document.getElementById("analysisEmptyState");
  const benchBody = document.getElementById("analysisBenchBody");
  const prBadge = document.getElementById("analysisPrBadge");
  const trendDeltaValue = document.getElementById("analysisTrendDeltaValue");
  const trendDeltaMeta = document.getElementById("analysisTrendDeltaMeta");
  const trendPeakValue = document.getElementById("analysisTrendPeakValue");
  const trendPeakMeta = document.getElementById("analysisTrendPeakMeta");
  const pointTooltip = document.getElementById("analysisPointTooltip");
  const pointDate = document.getElementById("analysisPointDate");
  const pointDeloadBadge = document.getElementById("analysisPointDeloadBadge");
  const pointPrBadge = document.getElementById("analysisPointPrBadge");
  const pointValue = document.getElementById("analysisPointValue");
  const pointTopSet = document.getElementById("analysisPointTopSet");
  const trendChart = document.getElementById("analysisTrendChart");
  const trendRangeEmpty = document.getElementById("analysisTrendRangeEmpty");
  const trendRangeEmptyText = document.getElementById("analysisTrendRangeEmptyText");
  const trendLegend = document.getElementById("analysisTrendLegend");
  const stateMessage = document.getElementById("analysisState");
  const prTimelineCard = document.getElementById("analysisPrTimelineCard");
  const prTimelineCount = document.getElementById("analysisPrTimelineCount");
  const prTimelineList = document.getElementById("analysisPrTimelineList");
  const prTimelineEmpty = document.getElementById("analysisPrTimelineEmpty");

  function getChartsApi() {
    return window.JYMLog.analysisCharts || null;
  }

  function loadSelectedExercise() {
    try {
      return String(localStorage.getItem(EXERCISE_STORAGE_KEY) || "");
    } catch (error) {
      console.warn("[JYM Log] 분석 운동 선택값 불러오기 실패", error);
      return "";
    }
  }

  function saveSelectedExercise(value) {
    try {
      localStorage.setItem(EXERCISE_STORAGE_KEY, String(value || ""));
    } catch (error) {
      console.warn("[JYM Log] 분석 운동 선택값 저장 실패", error);
    }
  }

  function hasRequiredElements() {
    return Boolean(
      weekRange &&
      sessionCount &&
      weeklySets &&
      weeklyVolume &&
      analysisCard &&
      exerciseSelector &&
      metricSelector &&
      stateMessage
    );
  }

  function setText(id, value) {
    const element = document.getElementById(id);
    if (element) {
      element.textContent = String(value);
    }
  }

  function setDeltaChip(id, deltaInfo) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = deltaInfo?.text || "비교 기준 없음";
    el.dataset.trend = deltaInfo?.trend || "neutral";
  }

  function getLocaleOptions() {
    const cfg = window.JYMLog.config || {};
    return {
      locale: cfg.locale || "ko-KR",
      timeZone: cfg.timezone || undefined
    };
  }

  function formatShortDate(timestampMillis) {
    const ms = Number(timestampMillis);
    if (!Number.isFinite(ms) || ms <= 0) return "";
    const { locale, timeZone } = getLocaleOptions();
    const opts = { month: "numeric", day: "numeric" };
    if (timeZone) opts.timeZone = timeZone;
    return new Intl.DateTimeFormat(locale, opts).format(new Date(ms));
  }

  function formatFullDate(timestampMillis) {
    const ms = Number(timestampMillis);
    if (!Number.isFinite(ms) || ms <= 0) return "—";
    const { locale, timeZone } = getLocaleOptions();
    const opts = { year: "numeric", month: "numeric", day: "numeric" };
    if (timeZone) opts.timeZone = timeZone;
    return new Intl.DateTimeFormat(locale, opts).format(new Date(ms));
  }

  function formatDateRange(startMillis, endMillis) {
    return `${formatShortDate(startMillis)} – ${formatShortDate(endMillis)}`;
  }

  function formatWeight(value) {
    const number = Number(value) || 0;
    return number > 0 ? `${number}kg` : "기록 없음";
  }

  function formatVolume(value) {
    const number = Math.max(0, Math.round(Number(value) || 0));
    return number > 0 ? `${number.toLocaleString()}kg` : "기록 없음";
  }

  function formatChangeFromPrevious(currentValue, previousValue, unit) {
    const diff = Math.round(((Number(currentValue) || 0) - (Number(previousValue) || 0)) * 10) / 10;
    if (diff > 0) return `직전보다 +${diff}${unit}`;
    if (diff < 0) return `직전보다 ${diff}${unit}`;
    return "직전과 동일";
  }

  function getMetricChangeKey(metricKey) {
    if (metricKey === "topWeight") return "topWeight";
    if (metricKey === "volume" || metricKey === "workingVolume") return "workingVolume";
    return "estimatedOneRm";
  }

  function setBusy(busy) {
    const value = busy ? "true" : "false";
    analysisCard?.setAttribute("aria-busy", value);
    reportSummaryGrid?.setAttribute("aria-busy", value);
  }

  function setReportStatus(message, isError = false) {
    if (!reportState) return;
    if (!message) {
      reportState.hidden = true;
      reportState.textContent = "";
      reportState.classList.remove("error");
      return;
    }
    reportState.hidden = false;
    reportState.textContent = String(message);
    reportState.classList.toggle("error", isError);
  }

  function syncTabUI() {
    const isReport = activeTab === "report";
    if (tabReportBtn) {
      tabReportBtn.classList.toggle("is-active", isReport);
      tabReportBtn.setAttribute("aria-selected", String(isReport));
    }
    if (tabExerciseBtn) {
      tabExerciseBtn.classList.toggle("is-active", !isReport);
      tabExerciseBtn.setAttribute("aria-selected", String(!isReport));
    }
    if (panelReport) panelReport.hidden = !isReport;
    if (panelExercise) panelExercise.hidden = isReport;
  }

  function syncReportPeriodUI() {
    if (!reportPeriodToggle) return;
    reportPeriodToggle
      .querySelectorAll("button[data-report-period]")
      .forEach((btn) => {
        const isActive = btn.dataset.reportPeriod === reportPeriod;
        btn.classList.toggle("is-active", isActive);
        btn.setAttribute("aria-pressed", String(isActive));
      });
  }

  function syncMetricSelector() {
    if (!metricSelector) return;
    metricSelector
      .querySelectorAll("button[data-metric]")
      .forEach((button) => {
        const isActive = button.dataset.metric === selectedMetric;
        button.classList.toggle("is-active", isActive);
        button.setAttribute("aria-selected", String(isActive));
      });
  }

  function syncRangeSelector() {
    if (!rangeSelector) return;
    rangeSelector
      .querySelectorAll("button[data-trend-range]")
      .forEach((button) => {
        const isActive = button.dataset.trendRange === selectedRange;
        button.classList.toggle("is-active", isActive);
        button.setAttribute("aria-pressed", String(isActive));
      });
  }

  function setActiveTab(tab) {
    const nextTab = tab === "exercise" ? "exercise" : "report";
    activeTab = nextTab;
    syncTabUI();
    if (nextTab === "exercise") {
      window.JYMLog.customSelect?.syncAll?.(analysisCard);
    }
    return activeTab;
  }

  function setReportPeriod(period) {
    const nextPeriod = period === "month" ? "month" : "week";
    if (reportPeriod === nextPeriod) return reportPeriod;
    reportPeriod = nextPeriod;
    syncReportPeriodUI();
    if (Array.isArray(cachedSessions)) {
      renderReportTab(cachedSessions);
    }
    return reportPeriod;
  }

  function setTrendRange(range) {
    const nextRange = range === "4w" || range === "12w" ? range : "all";
    if (selectedRange === nextRange) return selectedRange;
    selectedRange = nextRange;
    selectedPointIndex = null;
    syncRangeSelector();
    if (Array.isArray(cachedSessions)) {
      renderExerciseTab(cachedSessions);
    }
    return selectedRange;
  }

  function extractExerciseNames(sessions, engine) {
    const names = new Set();
    const list = Array.isArray(sessions) ? sessions : [];
    for (const session of list) {
      const completedAt = Number(session?.completedAtMillis) || 0;
      if (completedAt <= 0) continue;
      const exercises = Array.isArray(session?.exercises) ? session.exercises : [];
      for (const exercise of exercises) {
        if (exercise?.status === "skipped") continue;
        const name = String(exercise?.name || "").trim();
        if (!name) continue;
        const sets = Array.isArray(exercise?.sets) ? exercise.sets : [];
        const hasValidWorkingSet = sets.some((set) => {
          if (set?.done !== true) return false;
          const weight = Number(set?.weight) || 0;
          const reps = Number(set?.reps) || 0;
          if (weight <= 0 || reps <= 0) return false;
          if (engine && typeof engine.classifySetKind === "function") {
            return !engine.classifySetKind(set).isWarmup;
          }
          const rawKind = String(set?.kind ?? set?.setType ?? "").toLowerCase();
          return rawKind !== "warmup";
        });
        if (hasValidWorkingSet) {
          names.add(name);
        }
      }
    }
    return [...names].sort((a, b) => a.localeCompare(b, "ko"));
  }

  function renderExerciseOptions(exerciseNames, activeExercise) {
    const names = Array.isArray(exerciseNames) ? exerciseNames : [];
    exerciseSelector.replaceChildren();

    if (names.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "완료 운동 기록 없음";
      exerciseSelector.appendChild(option);
      exerciseSelector.disabled = true;
      window.JYMLog.customSelect?.syncAll?.(analysisCard);
      return;
    }

    names.forEach((name) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      exerciseSelector.appendChild(option);
    });

    exerciseSelector.disabled = false;
    exerciseSelector.value = activeExercise;
    window.JYMLog.customSelect?.syncAll?.(analysisCard);
  }

  function resolveProgramTarget(sessions) {
    const routinesApi = window.JYMLog.routines || null;
    const activeProgram = routinesApi?.activeProgram || null;
    const allPrograms = Array.isArray(routinesApi?.programs) ? routinesApi.programs : [];

    if (activeProgram && activeProgram.id) {
      return activeProgram;
    }

    const sortedSessions = [...(Array.isArray(sessions) ? sessions : [])].sort(
      (a, b) => (Number(b?.completedAtMillis) || 0) - (Number(a?.completedAtMillis) || 0)
    );
    const latestWithProgram = sortedSessions.find((session) =>
      Boolean(String(session?.programContext?.programId || "").trim())
    );

    if (latestWithProgram) {
      const progId = String(latestWithProgram.programContext.programId).trim();
      const matched = allPrograms.find((p) => p && p.id === progId);
      if (matched) return matched;
      return { programId: progId };
    }

    const completedOrProgressed = allPrograms.find(
      (p) =>
        p &&
        ((Number(p.cycleCount) || 1) > 1 ||
          (Array.isArray(p.completedSlots) && p.completedSlots.length > 0))
    );
    return completedOrProgressed || null;
  }

  function formatBlockDeltaLabel(change) {
    if (!change || change.delta === null || change.delta === undefined) {
      return "";
    }
    const delta = Math.round(Number(change.delta) * 10) / 10;
    if (delta === 0) return "변화 없음";
    return `${delta > 0 ? "+" : ""}${delta}kg`;
  }

  function renderProgramBlockCard(sessions, engine) {
    if (!programBlockCard || !engine) return;

    const target = resolveProgramTarget(sessions);
    if (!target) {
      programBlockCard.hidden = true;
      programBlockCard.replaceChildren();
      return;
    }

    const summary = engine.computeProgramBlockSummary(sessions, target);
    const charts = getChartsApi();
    const esc = charts ? charts.escapeHtml : (v) => String(v ?? "");

    const hasActiveProgram = Boolean(window.JYMLog.routines?.activeProgram?.id === summary.programId);
    if (!hasActiveProgram && summary.sessionCount === 0 && !summary.cycleProgress) {
      programBlockCard.hidden = true;
      programBlockCard.replaceChildren();
      return;
    }

    const blockLabel = BLOCK_TYPE_LABELS[summary.blockType] || summary.blockType || "프로그램";
    const programTitle = summary.programName || "프로그램 사이클";
    const eyebrow = hasActiveProgram ? "진행 중인 프로그램" : "최근 프로그램 사이클";
    const isDeloadBlock = summary.blockType === "deload";

    const badges = [
      `<span class="analysis-program-pill${isDeloadBlock ? " is-deload" : ""}">${esc(blockLabel)}</span>`
    ];
    if (summary.cycleCount && summary.cycleCount > 0) {
      badges.push(`<span class="analysis-program-pill">${esc(summary.cycleCount)}사이클</span>`);
    }

    let progressMarkup = "";
    if (summary.cycleProgress && summary.cycleProgress.totalSlots > 0) {
      const pct = Math.max(0, Math.min(100, Number(summary.cycleProgress.progressPct) || 0));
      progressMarkup =
        `<div class="analysis-program-progress">` +
        `<div class="analysis-program-progress-head">` +
        `<span>사이클 진행률</span>` +
        `<span>${esc(summary.cycleProgress.completedSlots)} / ${esc(summary.cycleProgress.totalSlots)}회 (${esc(Math.round(pct))}%)</span>` +
        `</div>` +
        `<div class="analysis-program-progress-track">` +
        `<div class="analysis-program-progress-fill" style="width:${pct}%"></div>` +
        `</div>` +
        `</div>`;
    }

    let attendanceMarkup;
    if (summary.attendanceRate !== null && summary.attendanceRate !== undefined) {
      attendanceMarkup =
        `<div class="analysis-attendance-box">` +
        `<span class="analysis-attendance-label">출석률</span>` +
        `<strong class="analysis-attendance-value">${esc(summary.attendanceRate)}% (${esc(summary.sessionCount)}/${esc(summary.plannedSessionCount)}회)</strong>` +
        `</div>`;
    } else {
      attendanceMarkup =
        `<div class="analysis-attendance-box">` +
        `<span class="analysis-attendance-label">출석률</span>` +
        `<strong class="analysis-attendance-value">미확인</strong>` +
        `<p class="analysis-attendance-note">${esc(summary.attendanceUnavailableMessage || "예정 운동 횟수를 확정 복원할 수 없어 출석률을 표시하지 않습니다.")}</p>` +
        `</div>`;
    }

    let exercisesMarkup = "";
    if (Array.isArray(summary.topExercises) && summary.topExercises.length > 0) {
      const rows = summary.topExercises
        .map((item) => {
          const weightText =
            item.topWeight?.start !== null && item.topWeight?.latest !== null
              ? `${item.topWeight.start} → ${item.topWeight.latest}kg`
              : item.topWeight?.latest !== null
                ? `${item.topWeight.latest}kg`
                : "—";
          const weightDelta = formatBlockDeltaLabel(item.topWeight);
          const oneRmText =
            item.estimatedOneRm?.start !== null && item.estimatedOneRm?.latest !== null
              ? `1RM ${item.estimatedOneRm.start} → ${item.estimatedOneRm.latest}kg`
              : item.estimatedOneRm?.latest !== null
                ? `1RM ${item.estimatedOneRm.latest}kg`
                : "—";
          const oneRmDelta = formatBlockDeltaLabel(item.estimatedOneRm);
          const deltaChipTrend =
            item.estimatedOneRm?.delta > 0
              ? "up"
              : item.estimatedOneRm?.delta < 0
                ? "down"
                : "neutral";
          const chipLabel = oneRmDelta || weightDelta || "1회 수행";

          return (
            `<div class="analysis-program-exercise-row">` +
            `<div class="analysis-program-exercise-top">` +
            `<strong>${esc(item.exerciseName)}</strong>` +
            `<span class="analysis-delta-chip" data-trend="${deltaChipTrend}">${esc(chipLabel)}</span>` +
            `</div>` +
            `<div class="analysis-program-exercise-metrics">` +
            `<span>중량 ${esc(weightText)}</span>` +
            `<span>${esc(oneRmText)}</span>` +
            `</div>` +
            `</div>`
          );
        })
        .join("");

      exercisesMarkup =
        `<div class="analysis-program-exercises">` +
        `<div class="analysis-program-exercises-title">대표 상위 종목 (디로딩 제외)</div>` +
        rows +
        `</div>`;
    } else if (summary.sessionCount > 0) {
      exercisesMarkup =
        `<div class="analysis-program-exercises">` +
        `<p class="analysis-attendance-note">비교 가능한 일반 세션 종목 기록이 아직 부족합니다.</p>` +
        `</div>`;
    }

    programBlockCard.innerHTML =
      `<div class="analysis-program-head">` +
      `<div class="analysis-program-title-wrap">` +
      `<span class="analysis-program-eyebrow">${esc(eyebrow)}</span>` +
      `<h3>${esc(programTitle)}</h3>` +
      `</div>` +
      `<div class="analysis-program-badges">${badges.join("")}</div>` +
      `</div>` +
      progressMarkup +
      `<div class="analysis-program-stats">` +
      `<div class="analysis-program-stat"><span>누적 세션</span><strong>${esc(summary.sessionCount)}회</strong></div>` +
      `<div class="analysis-program-stat"><span>작업 세트</span><strong>${esc(summary.workingSets)}세트</strong></div>` +
      `<div class="analysis-program-stat"><span>작업 볼륨</span><strong>${esc(Math.round(summary.workingVolume).toLocaleString())}kg</strong></div>` +
      `</div>` +
      attendanceMarkup +
      exercisesMarkup;

    programBlockCard.hidden = false;
  }

  function renderBodyPartDistribution(bodyParts, isMonth) {
    if (!bodyPartList || !bodyPartEmpty || !bodyPartFootnote) return;
    const charts = getChartsApi();
    const items = Array.isArray(bodyParts?.items)
      ? bodyParts.items.filter((item) => Number(item?.directSets) > 0)
      : [];

    if (bodyPartMeta) {
      bodyPartMeta.textContent = isMonth
        ? "직접 세트 · 주당 평균 기준"
        : "직접 세트 · 주간 기준";
    }

    if (items.length === 0) {
      bodyPartList.replaceChildren();
      bodyPartList.hidden = true;
      bodyPartFootnote.hidden = true;
      bodyPartEmpty.hidden = false;
      if (bodyPartEmptyText) {
        bodyPartEmptyText.textContent =
          Number(bodyParts?.totalDeloadDirectSets) > 0
            ? "선택한 기간은 디로딩 세션만 포함되어 일반 작업 세트 분포를 표시하지 않습니다."
            : "선택한 기간에 완료된 작업 세트 기록이 없습니다.";
      }
      return;
    }

    bodyPartEmpty.hidden = true;
    bodyPartList.hidden = false;
    bodyPartFootnote.hidden = false;

    const maxSets = Math.max(1, ...items.map((item) => Number(item.directSets) || 0));
    bodyPartList.replaceChildren();

    for (const item of items) {
      const setsVal = Number(item.directSets) || 0;
      const shareVal = item.sharePct !== null && item.sharePct !== undefined
        ? `${Math.round(Number(item.sharePct))}%`
        : "—";
      const volVal = Math.round(Number(item.workingVolume) || 0).toLocaleString();
      const widthPct = Math.max(4, Math.min(100, Math.round((setsVal / maxSets) * 100)));
      const statusMeta = charts
        ? charts.getVolumeStatusMeta(item.volumeStatus)
        : { key: item.volumeStatus || "low", label: "부족" };

      const row = document.createElement("div");
      row.className = "analysis-bp-item";

      const head = document.createElement("div");
      head.className = "analysis-bp-head";

      const title = document.createElement("div");
      title.className = "analysis-bp-title";

      const nameEl = document.createElement("span");
      nameEl.className = "analysis-bp-name";
      nameEl.textContent = item.label || item.bodyPartId;

      const statusEl = document.createElement("span");
      statusEl.className = "analysis-bp-status";
      statusEl.dataset.status = statusMeta.key;
      statusEl.textContent = statusMeta.label;

      title.append(nameEl, statusEl);

      const nums = document.createElement("div");
      nums.className = "analysis-bp-numbers";

      const setsEl = document.createElement("strong");
      setsEl.textContent = `${setsVal}세트`;

      const pctEl = document.createElement("span");
      pctEl.textContent = shareVal;

      nums.append(setsEl, pctEl);
      head.append(title, nums);

      const track = document.createElement("div");
      track.className = "analysis-bp-track";

      const fill = document.createElement("div");
      fill.className = "analysis-bp-fill";
      fill.dataset.status = statusMeta.key;
      fill.style.width = `${widthPct}%`;
      track.appendChild(fill);

      const sub = document.createElement("div");
      sub.className = "analysis-bp-sub";
      sub.textContent = `작업 볼륨 ${volVal}kg`;

      row.append(head, track, sub);
      bodyPartList.appendChild(row);
    }
  }

  function formatFlowVolume(value) {
    const vol = Math.max(0, Math.round(Number(value) || 0));
    if (vol >= 10000) {
      return `${new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 }).format(vol / 1000)}톤`;
    }
    return `${vol.toLocaleString()}kg`;
  }

  function renderRecentFlowCard(sessions, engine) {
    if (!recentFlowCard || !engine || typeof engine.computeRecentFlowSummary !== "function") {
      return;
    }

    const flow = engine.computeRecentFlowSummary(sessions);
    setText(
      "analysisFlowUpdatedMeta",
      flow.totalValidSessionCount > 0
        ? `전체 ${flow.totalValidSessionCount}건 기준`
        : "완료 기록 기준"
    );

    if (flow.lastWorkout) {
      setText("analysisFlowLastDate", formatShortDate(flow.lastWorkout.completedAtMillis));
      setText("analysisFlowLastRoutine", flow.lastWorkout.routineName || "운동 세션");
    } else {
      setText("analysisFlowLastDate", "기록 없음");
      setText("analysisFlowLastRoutine", "완료된 운동이 아직 없습니다");
    }

    setText(
      "analysisFlowStreak",
      flow.consecutiveWeeks > 0 ? `${flow.consecutiveWeeks}주 연속` : "0주"
    );
    setText("analysisFlowThisWeek", `이번 주 ${flow.thisWeekSessionCount}회 완료`);

    setText(
      "analysisFlowFourWeek",
      `${flow.fourWeek.sessionCount}회 · 주 ${flow.fourWeek.weeklyAverageSessionCount}회`
    );
    const delta = flow.fourWeek.sessionDelta;
    if (flow.fourWeek.sessionCount === 0 && flow.fourWeek.previousSessionCount === 0) {
      setText("analysisFlowFourWeekDelta", "완료 기록 없음");
    } else if (flow.fourWeek.previousSessionCount === 0) {
      setText("analysisFlowFourWeekDelta", "최근 4주 첫 기록");
    } else if (delta === 0) {
      setText("analysisFlowFourWeekDelta", "이전 4주와 동일");
    } else {
      setText(
        "analysisFlowFourWeekDelta",
        `이전 4주보다 ${delta > 0 ? "+" : ""}${delta}회`
      );
    }

    if (flow.fourWeek.bestWeek) {
      setText("analysisFlowBestWeek", flow.fourWeek.bestWeek.label);
      setText(
        "analysisFlowBestWeekMeta",
        `${flow.fourWeek.bestWeek.sessionCount}회 · ${formatFlowVolume(flow.fourWeek.bestWeek.totalVolume)}`
      );
    } else {
      setText("analysisFlowBestWeek", "기록 없음");
      setText("analysisFlowBestWeekMeta", "최근 4주 완료 기록 없음");
    }

    if (flowRecentPrRow && flowRecentPrBtn) {
      if (flow.recentPr) {
        setText(
          "analysisFlowRecentPrText",
          `${flow.recentPr.exerciseName} · 1RM ${flow.recentPr.estimatedOneRm}kg`
        );
        setText(
          "analysisFlowRecentPrMeta",
          flow.recentPr.isFirstRecord
            ? `${formatFullDate(flow.recentPr.completedAtMillis)} · 첫 PR 기록`
            : `${formatFullDate(flow.recentPr.completedAtMillis)} · 직전 대비 +${flow.recentPr.gain}kg`
        );
        flowRecentPrBtn.dataset.exerciseName = flow.recentPr.exerciseName;
        flowRecentPrRow.hidden = false;
      } else {
        flowRecentPrRow.hidden = true;
        delete flowRecentPrBtn.dataset.exerciseName;
        setText("analysisFlowRecentPrText", "—");
        setText("analysisFlowRecentPrMeta", "");
      }
    }
  }

  function renderReportTab(sessions) {
    const engine = window.JYMLog.analyticsEngine;
    const charts = getChartsApi();
    if (!engine || !charts) return;

    const safeSessions = Array.isArray(sessions) ? sessions : [];
    const catalog = window.JYMLog.exerciseCatalog || null;
    const isMonth = reportPeriod === "month";

    let summary;
    let bodyParts;
    if (isMonth) {
      summary = engine.computePeriodSummary(safeSessions, { period: "month" });
      bodyParts = engine.computeBodyPartVolume(safeSessions, {
        catalog,
        period: "month",
        includeDeload: false
      });
    } else {
      const weekly = engine.computeWeeklyReport(safeSessions, { catalog });
      summary = weekly;
      bodyParts = weekly.bodyParts;
    }

    if (reportTitle) {
      reportTitle.textContent = isMonth ? "이번 달 리포트" : "이번 주 리포트";
    }
    if (weekRange) {
      weekRange.textContent = formatDateRange(
        summary.current.startMillis,
        summary.current.endMillis
      );
    }

    const deloadCount = Number(summary.deload?.currentDeloadSessions) || 0;
    if (reportDeloadBadge) {
      if (deloadCount > 0) {
        reportDeloadBadge.hidden = false;
        reportDeloadBadge.textContent = `디로딩 ${deloadCount}회 포함 · 증감 비교 및 작업 볼륨 집계에서 별도 구분`;
      } else {
        reportDeloadBadge.hidden = true;
        reportDeloadBadge.textContent = "";
      }
    }

    sessionCount.textContent = `${summary.current.sessionCount}회`;
    weeklySets.textContent = `${summary.current.workingSets}세트`;
    weeklyVolume.textContent = `${Math.round(summary.current.workingVolume).toLocaleString()}kg`;
    if (avgDuration) {
      avgDuration.textContent = charts.formatDurationMinutes(
        summary.current.averageDurationSeconds
      );
    }

    setDeltaChip(
      "analysisSessionCountDelta",
      charts.formatPeriodDelta(summary.comparison?.sessionCount, "sessions")
    );
    setDeltaChip(
      "analysisWeeklySetsDelta",
      charts.formatPeriodDelta(summary.comparison?.workingSets, "sets")
    );
    setDeltaChip(
      "analysisWeeklyVolumeDelta",
      charts.formatPeriodDelta(summary.comparison?.workingVolume, "volume")
    );
    setDeltaChip(
      "analysisAvgDurationDelta",
      charts.formatPeriodDelta(summary.comparison?.averageDurationSeconds, "duration")
    );

    renderBodyPartDistribution(bodyParts, isMonth);
    renderProgramBlockCard(safeSessions, engine);
    renderRecentFlowCard(safeSessions, engine);
    setReportStatus("");
  }

  function updatePointTooltip(point) {
    const charts = getChartsApi();
    if (!pointTooltip || !charts) return;
    if (!point) {
      pointTooltip.hidden = true;
      return;
    }
    const info = charts.formatPointTooltip(point, selectedMetric, formatFullDate);
    pointTooltip.hidden = false;
    if (pointDate) pointDate.textContent = info.dateText;
    if (pointDeloadBadge) pointDeloadBadge.hidden = !info.isDeload;
    if (pointPrBadge) pointPrBadge.hidden = !info.isPr;
    if (pointValue) pointValue.textContent = `${info.metricLabel} ${info.valueText}`;
    if (pointTopSet) pointTopSet.textContent = `최고 세트 ${info.topSetText}`;
  }

  function renderTrendSummaryStrip(trend) {
    const charts = getChartsApi();
    if (!charts || !trend) return;
    const changeKey = getMetricChangeKey(selectedMetric);
    const changeInfo = charts.formatTrendChange(trend.change?.[changeKey], changeKey);

    if (trendDeltaValue) {
      trendDeltaValue.textContent = changeInfo.text;
      trendDeltaValue.dataset.trend = changeInfo.trend;
    }
    if (trendDeltaMeta) {
      trendDeltaMeta.textContent =
        trend.deloadPointCount > 0
          ? "시작 대비 (디로딩 제외)"
          : `${RANGE_LABELS[selectedRange] || "선택 기간"} 시작 대비`;
    }

    const points = Array.isArray(trend.points) ? trend.points : [];
    const regularPoints = points.filter((p) => !p.isDeload);
    const peakPool = regularPoints.length > 0 ? regularPoints : points;

    if (peakPool.length === 0) {
      if (trendPeakValue) trendPeakValue.textContent = "—";
      if (trendPeakMeta) trendPeakMeta.textContent = "기간 내 기록 없음";
      return;
    }

    let peakPoint = peakPool[0];
    let peakVal = charts.getMetricValue(peakPoint, selectedMetric);
    for (let i = 1; i < peakPool.length; i += 1) {
      const candidateVal = charts.getMetricValue(peakPool[i], selectedMetric);
      if (candidateVal > peakVal) {
        peakVal = candidateVal;
        peakPoint = peakPool[i];
      }
    }

    if (trendPeakValue) {
      trendPeakValue.textContent = charts.formatMetricValue(peakVal, selectedMetric);
    }
    if (trendPeakMeta) {
      trendPeakMeta.textContent = `${formatShortDate(peakPoint.completedAtMillis)}${peakPoint.isDeload ? " · 디로딩" : ""}`;
    }
  }

  function renderTrendChartAndTooltip(trend) {
    const charts = getChartsApi();
    if (!trendChart || !charts) return;

    const points = Array.isArray(trend?.points) ? trend.points : [];
    if (points.length === 0) {
      trendChart.replaceChildren();
      trendChart.hidden = true;
      if (pointTooltip) pointTooltip.hidden = true;
      if (trendLegend) trendLegend.hidden = true;
      if (trendRangeEmpty) trendRangeEmpty.hidden = false;
      if (trendRangeEmptyText) {
        const rangeLabel = RANGE_LABELS[selectedRange] || "선택한 기간";
        trendRangeEmptyText.textContent =
          `${rangeLabel}에 완료된 기록이 없습니다. 기간을 넓혀 확인해 보세요.`;
      }
      return;
    }

    if (trendRangeEmpty) trendRangeEmpty.hidden = true;
    trendChart.hidden = false;
    if (trendLegend) trendLegend.hidden = false;

    if (
      selectedPointIndex === null ||
      selectedPointIndex < 0 ||
      selectedPointIndex >= points.length
    ) {
      selectedPointIndex = points.length - 1;
    }

    const model = charts.buildTrendChartModel(
      points,
      selectedMetric,
      selectedPointIndex,
      { formatDate: formatShortDate }
    );
    trendChart.innerHTML = charts.renderTrendChartSvg(model);
    updatePointTooltip(points[model.activeIndex]);
  }

  function renderPrTimeline(prHistory) {
    if (!prTimelineCard || !prTimelineList || !prTimelineEmpty || !prTimelineCount) {
      return;
    }
    const list = Array.isArray(prHistory) ? [...prHistory].reverse() : [];
    prTimelineCard.hidden = false;
    prTimelineCount.textContent = `${list.length}회 갱신`;

    if (list.length === 0) {
      prTimelineList.replaceChildren();
      prTimelineList.hidden = true;
      prTimelineEmpty.hidden = false;
      return;
    }

    prTimelineEmpty.hidden = true;
    prTimelineList.hidden = false;
    prTimelineList.replaceChildren();

    list.forEach((entry, index) => {
      const li = document.createElement("li");
      li.className = `analysis-pr-item${index === 0 ? " is-latest" : ""}`;

      const top = document.createElement("div");
      top.className = "analysis-pr-item-top";

      const dateEl = document.createElement("span");
      dateEl.className = "analysis-pr-date";
      dateEl.textContent = formatFullDate(entry.completedAtMillis);

      const gainEl = document.createElement("span");
      gainEl.className = "analysis-pr-gain";
      gainEl.textContent =
        Number(entry.previousBestOneRm) > 0 && Number(entry.gain) > 0
          ? `+${Math.round(Number(entry.gain) * 10) / 10}kg`
          : "첫 PR";

      top.append(dateEl, gainEl);

      const body = document.createElement("div");
      body.className = "analysis-pr-item-body";

      const setEl = document.createElement("span");
      setEl.className = "analysis-pr-set";
      setEl.textContent =
        entry.topSet && entry.topSet.weight > 0 && entry.topSet.reps > 0
          ? `${entry.topSet.weight}kg × ${entry.topSet.reps}회`
          : `최고 ${entry.topWeight}kg`;

      const oneRmEl = document.createElement("span");
      oneRmEl.className = "analysis-pr-onerm";
      oneRmEl.textContent = `추정 1RM ${entry.estimatedOneRm}kg`;

      body.append(setEl, oneRmEl);
      li.append(top, body);
      prTimelineList.appendChild(li);
    });
  }

  function renderExerciseTab(sessions) {
    const engine = window.JYMLog.analyticsEngine;
    if (!engine) return;

    const safeSessions = Array.isArray(sessions) ? sessions : [];
    const exerciseNames = extractExerciseNames(safeSessions, engine);

    const activeExercise = exerciseNames.includes(selectedExercise)
      ? selectedExercise
      : exerciseNames[0] || "";

    if (activeExercise !== selectedExercise) {
      selectedExercise = activeExercise;
      saveSelectedExercise(selectedExercise);
      selectedPointIndex = null;
    }

    renderExerciseOptions(exerciseNames, activeExercise);
    setText("analysisExerciseName", activeExercise || "기록 없음");

    if (!activeExercise) {
      lastTrend = null;
      if (emptyState) emptyState.hidden = false;
      if (benchBody) benchBody.hidden = true;
      if (prTimelineCard) prTimelineCard.hidden = true;

      setText("analysisTopWeight", "기록 없음");
      setText("analysisEstimatedOneRm", "기록 없음");
      setText("analysisExerciseVolume", "기록 없음");
      setText("analysisExerciseSessionCount", "0회");
      setText("analysisExercisePeriod", "기록 없음");
      setText("analysisTopWeightChange", "비교할 기록 없음");
      setText("analysisEstimatedOneRmChange", "비교할 기록 없음");
      setText("analysisExerciseVolumeChange", "비교할 기록 없음");

      if (prBadge) {
        prBadge.dataset.state = "empty";
        prBadge.textContent = "기록 없음";
      }
      stateMessage.textContent = "선택한 운동의 완료 세트 기록이 없습니다.";
      renderTrendChartAndTooltip({ points: [] });
      return;
    }

    const trend = engine.computeExerciseTrend(safeSessions, activeExercise, {
      range: selectedRange
    });
    const allTimeTrend =
      selectedRange === "all"
        ? trend
        : engine.computeExerciseTrend(safeSessions, activeExercise, { range: "all" });

    lastTrend = trend;

    const allPoints = Array.isArray(allTimeTrend.points) ? allTimeTrend.points : [];
    const latest = allPoints.at(-1) || null;
    const prevCandidates = allPoints.slice(0, -1);
    const previousNonDeload = [...prevCandidates].reverse().find((p) => !p.isDeload) || null;
    const previous = latest && !latest.isDeload
      ? (previousNonDeload || prevCandidates.at(-1) || null)
      : (prevCandidates.at(-1) || null);

    if (!latest) {
      if (emptyState) emptyState.hidden = false;
      if (benchBody) benchBody.hidden = true;
      if (prTimelineCard) prTimelineCard.hidden = true;
      if (prBadge) {
        prBadge.dataset.state = "empty";
        prBadge.textContent = "기록 없음";
      }
      stateMessage.textContent = "선택한 운동의 완료 세트 기록이 없습니다.";
      return;
    }

    if (emptyState) emptyState.hidden = true;
    if (benchBody) benchBody.hidden = false;

    setText("analysisTopWeight", formatWeight(latest.topWeight));
    setText("analysisEstimatedOneRm", formatWeight(latest.estimatedOneRm));
    setText("analysisExerciseVolume", formatVolume(latest.workingVolume));
    setText("analysisExerciseSessionCount", `${allTimeTrend.totalAllTimePointCount}회`);
    setText("analysisExercisePeriod", `${RANGE_LABELS[selectedRange]} ${trend.pointCount}회`);

    setText(
      "analysisTopWeightChange",
      previous
        ? formatChangeFromPrevious(latest.topWeight, previous.topWeight, "kg")
        : "첫 완료 기록"
    );
    setText(
      "analysisEstimatedOneRmChange",
      previous
        ? formatChangeFromPrevious(latest.estimatedOneRm, previous.estimatedOneRm, "kg")
        : "첫 완료 기록"
    );
    setText(
      "analysisExerciseVolumeChange",
      previous
        ? formatChangeFromPrevious(latest.workingVolume, previous.workingVolume, "kg")
        : "첫 완료 기록"
    );

    if (prBadge) {
      if (latest.isDeload) {
        prBadge.dataset.state = "deload";
        prBadge.textContent = "디로딩";
      } else if (latest.isPr) {
        prBadge.dataset.state = "pr";
        prBadge.textContent = "새 개인기록";
      } else {
        prBadge.dataset.state = "steady";
        prBadge.textContent = "최근 기록";
      }
    }

    renderTrendSummaryStrip(trend);
    renderTrendChartAndTooltip(trend);
    renderPrTimeline(trend.prHistory);

    const statusNotes = [];
    if (latest.isDeload) {
      statusNotes.push("최신 기록은 디로딩 세션으로 개인기록(PR) 집계에서 제외됩니다.");
    } else if (trend.points.length > 0) {
      statusNotes.push("그래프의 포인트를 누르면 해당 세션 상세 수치를 확인할 수 있습니다.");
    }
    if (trend.deloadPointCount > 0 && !latest.isDeload) {
      statusNotes.push(`디로딩 ${trend.deloadPointCount}회는 점선과 마름모 마커로 구분 표시됩니다.`);
    }
    if (latest.warmupSetCount > 0) {
      statusNotes.push("워밍업 세트는 볼륨·1RM 집계에서 제외됩니다.");
    }
    stateMessage.textContent = statusNotes.join(" ");
  }

  function renderFromSessions(sessions, uid = null) {
    cachedSessions = Array.isArray(sessions) ? sessions : [];
    cachedUid = uid ?? (window.JYMLog.firebase?.auth?.currentUser?.uid || null);
    renderReportTab(cachedSessions);
    renderExerciseTab(cachedSessions);
  }

  function render(legacyAnalysis) {
    if (!hasRequiredElements() || !legacyAnalysis) return;
    if (Array.isArray(legacyAnalysis.sessions)) {
      renderFromSessions(legacyAnalysis.sessions);
      return;
    }
    weekRange.textContent = formatDateRange(
      legacyAnalysis.weekStartMillis,
      legacyAnalysis.weekEndMillis
    );
    sessionCount.textContent = `${legacyAnalysis.weeklySessionCount}회`;
    weeklySets.textContent = `${legacyAnalysis.weeklyCompletedSets}세트`;
    weeklyVolume.textContent = `${Number(legacyAnalysis.weeklyVolume).toLocaleString()}kg`;
    selectedExercise = legacyAnalysis.selectedExercise || "";
    saveSelectedExercise(selectedExercise);
    renderExerciseOptions(legacyAnalysis.exerciseNames, selectedExercise);
  }

  async function ensureAnalysisApi() {
    let analysisApi = window.JYMLog.analysis;
    if (typeof analysisApi?.loadAllWorkoutSessionsForAnalysis === "function") {
      return analysisApi;
    }
    await import(ANALYSIS_MODULE_URL);
    analysisApi = window.JYMLog.analysis;
    if (typeof analysisApi?.loadAllWorkoutSessionsForAnalysis !== "function") {
      throw new Error("운동 분석 모듈을 찾을 수 없습니다.");
    }
    return analysisApi;
  }

  async function ensureAnalyticsEngine() {
    if (window.JYMLog.analyticsEngine?.computeWeeklyReport) {
      return window.JYMLog.analyticsEngine;
    }
    await import(ANALYTICS_ENGINE_URL);
    if (!window.JYMLog.analyticsEngine?.computeWeeklyReport) {
      throw new Error("집계 엔진 모듈을 찾을 수 없습니다.");
    }
    return window.JYMLog.analyticsEngine;
  }

  async function load(exerciseName = selectedExercise, options = {}) {
    if (!hasRequiredElements()) return null;

    let exerciseChanged = false;
    if (typeof exerciseName === "string" && exerciseName.trim()) {
      const trimmed = exerciseName.trim();
      exerciseChanged = trimmed !== selectedExercise;
      selectedExercise = trimmed;
      saveSelectedExercise(selectedExercise);
    }

    const currentUser = window.JYMLog.firebase?.auth?.currentUser;
    if (!currentUser?.uid) {
      setBusy(false);
      stateMessage.classList.remove("error");
      stateMessage.textContent = "로그인 상태를 확인하고 있습니다.";
      setReportStatus("로그인 상태를 확인하고 있습니다.");
      return null;
    }

    // 경량 캐시 가드: 세션 변경/무효화가 없고 같은 계정이면 탭 전환마다 중복 조회하지 않음
    if (
      options?.forceRefresh !== true &&
      Array.isArray(cachedSessions) &&
      cachedUid === currentUser.uid
    ) {
      if (exerciseChanged) {
        renderExerciseTab(cachedSessions);
      }
      setBusy(false);
      return cachedSessions;
    }

    const myToken = ++loadToken;
    setBusy(true);
    stateMessage.classList.remove("error");
    stateMessage.textContent = "운동 기록을 분석하고 있습니다.";
    setReportStatus("");

    try {
      const [analysisApi] = await Promise.all([
        ensureAnalysisApi(),
        ensureAnalyticsEngine()
      ]);

      const sessions = await analysisApi.loadAllWorkoutSessionsForAnalysis({
        forceRefresh: options?.forceRefresh === true
      });
      if (myToken !== loadToken) {
        return null;
      }

      renderFromSessions(sessions, currentUser.uid);
      return sessions;
    } catch (error) {
      if (myToken !== loadToken) {
        return null;
      }

      const isAuthUnavailable =
        error?.message === "로그인 사용자를 확인할 수 없습니다.";
      if (isAuthUnavailable) {
        stateMessage.classList.remove("error");
        stateMessage.textContent = "로그인 상태를 확인하고 있습니다.";
        setReportStatus("로그인 상태를 확인하고 있습니다.");
        return null;
      }

      console.error("[JYM Log] 운동 분석 불러오기 실패", error);
      stateMessage.classList.add("error");
      stateMessage.textContent =
        "분석 데이터를 불러오지 못했습니다. 네트워크 연결을 확인해 주세요.";
      setReportStatus(
        "리포트 데이터를 불러오지 못했습니다. 네트워크 연결을 확인해 주세요.",
        true
      );
      return null;
    } finally {
      if (myToken === loadToken) {
        setBusy(false);
      }
    }
  }

  function reset() {
    if (!hasRequiredElements()) return;
    loadToken += 1;
    cachedSessions = null;
    cachedUid = null;
    lastTrend = null;
    selectedPointIndex = null;

    weekRange.textContent = "불러오는 중";
    sessionCount.textContent = "—";
    weeklySets.textContent = "—";
    weeklyVolume.textContent = "—";
    if (avgDuration) avgDuration.textContent = "—";
    if (reportDeloadBadge) {
      reportDeloadBadge.hidden = true;
      reportDeloadBadge.textContent = "";
    }
    setDeltaChip("analysisSessionCountDelta", { text: "비교 확인 중", trend: "neutral" });
    setDeltaChip("analysisWeeklySetsDelta", { text: "비교 확인 중", trend: "neutral" });
    setDeltaChip("analysisWeeklyVolumeDelta", { text: "비교 확인 중", trend: "neutral" });
    setDeltaChip("analysisAvgDurationDelta", { text: "비교 확인 중", trend: "neutral" });

    bodyPartList?.replaceChildren();
    if (bodyPartEmpty) bodyPartEmpty.hidden = true;
    if (programBlockCard) {
      programBlockCard.hidden = true;
      programBlockCard.replaceChildren();
    }
    setText("analysisFlowUpdatedMeta", "완료 기록 기준");
    setText("analysisFlowLastDate", "—");
    setText("analysisFlowLastRoutine", "기록 확인 중");
    setText("analysisFlowStreak", "—");
    setText("analysisFlowThisWeek", "이번 주 확인 중");
    setText("analysisFlowFourWeek", "—");
    setText("analysisFlowFourWeekDelta", "비교 확인 중");
    setText("analysisFlowBestWeek", "—");
    setText("analysisFlowBestWeekMeta", "기록 확인 중");
    if (flowRecentPrRow) flowRecentPrRow.hidden = true;
    if (flowRecentPrBtn) delete flowRecentPrBtn.dataset.exerciseName;
    setReportStatus("");

    setText("analysisExerciseName", "—");
    setText("analysisTopWeight", "—");
    setText("analysisEstimatedOneRm", "—");
    setText("analysisExerciseVolume", "—");
    setText("analysisExerciseSessionCount", "—");
    setText("analysisExercisePeriod", "최근 기록 기준");
    if (trendDeltaValue) {
      trendDeltaValue.textContent = "—";
      trendDeltaValue.dataset.trend = "neutral";
    }
    if (trendPeakValue) trendPeakValue.textContent = "—";
    if (trendPeakMeta) trendPeakMeta.textContent = "—";

    trendChart?.replaceChildren();
    if (trendRangeEmpty) trendRangeEmpty.hidden = true;
    if (pointTooltip) pointTooltip.hidden = true;
    if (prTimelineCard) prTimelineCard.hidden = true;
    prTimelineList?.replaceChildren();

    stateMessage.classList.remove("error");
    stateMessage.textContent = "운동 기록을 분석하고 있습니다.";

    if (emptyState) emptyState.hidden = true;
    if (benchBody) benchBody.hidden = false;

    syncTabUI();
    syncReportPeriodUI();
    syncMetricSelector();
    syncRangeSelector();
  }

  function handlePointSelect(nextIndex) {
    const points = Array.isArray(lastTrend?.points) ? lastTrend.points : [];
    if (points.length === 0) return;
    const clamped = Math.max(0, Math.min(points.length - 1, nextIndex));
    if (clamped === selectedPointIndex) return;
    selectedPointIndex = clamped;
    renderTrendChartAndTooltip(lastTrend);
    const focused = trendChart?.querySelector(`[data-point-index="${clamped}"]`);
    if (focused && typeof focused.focus === "function") {
      focused.focus({ preventScroll: true });
    }
  }

  function initialize() {
    if (initialized) return;

    tabReportBtn?.addEventListener("click", () => {
      setActiveTab("report");
    });

    tabExerciseBtn?.addEventListener("click", () => {
      setActiveTab("exercise");
    });

    reportPeriodToggle?.addEventListener("click", (event) => {
      const btn = event.target.closest?.("button[data-report-period]");
      if (!btn) return;
      setReportPeriod(btn.dataset.reportPeriod);
    });

    exerciseSelector?.addEventListener("change", () => {
      selectedExercise = exerciseSelector.value;
      selectedPointIndex = null;
      saveSelectedExercise(selectedExercise);
      if (Array.isArray(cachedSessions)) {
        renderExerciseTab(cachedSessions);
      } else {
        void load(selectedExercise);
      }
    });

    metricSelector?.addEventListener("click", (event) => {
      const button = event.target.closest?.("button[data-metric]");
      if (!button) return;
      selectedMetric = button.dataset.metric;
      syncMetricSelector();
      if (lastTrend) {
        renderTrendSummaryStrip(lastTrend);
        renderTrendChartAndTooltip(lastTrend);
      }
    });

    rangeSelector?.addEventListener("click", (event) => {
      const button = event.target.closest?.("button[data-trend-range]");
      if (!button) return;
      setTrendRange(button.dataset.trendRange);
    });

    trendChart?.addEventListener("click", (event) => {
      const pointEl = event.target.closest?.("[data-point-index]");
      if (!pointEl) return;
      const idx = Number(pointEl.dataset.pointIndex);
      if (Number.isInteger(idx)) {
        selectedPointIndex = idx;
        renderTrendChartAndTooltip(lastTrend);
      }
    });

    trendChart?.addEventListener("keydown", (event) => {
      const pointEl = event.target.closest?.("[data-point-index]");
      if (!pointEl) return;
      const idx = Number(pointEl.dataset.pointIndex);
      if (!Number.isInteger(idx)) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectedPointIndex = idx;
        renderTrendChartAndTooltip(lastTrend);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        handlePointSelect(idx - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        handlePointSelect(idx + 1);
      }
    });

    flowRecentPrBtn?.addEventListener("click", () => {
      const exerciseName = flowRecentPrBtn.dataset.exerciseName;
      if (exerciseName) {
        selectExercise(exerciseName);
      }
    });

    window.addEventListener("jym-log:workout-session-saved", () => {
      cachedSessions = null;
      cachedUid = null;
      window.JYMLog.analysis?.invalidateAnalysisSessionsCache?.();
      const analysisScreen = document.getElementById("screen-analysis");
      if (analysisScreen?.classList.contains("active")) {
        void load(selectedExercise, { forceRefresh: true });
      }
    });

    window.addEventListener("jym-log:sessions-invalidated", () => {
      window.JYMLog.analysis?.invalidateAnalysisSessionsCache?.();
      reset();
      const analysisScreen = document.getElementById("screen-analysis");
      if (
        analysisScreen?.classList.contains("active") &&
        window.JYMLog.firebase?.auth?.currentUser?.uid
      ) {
        void load(selectedExercise, { forceRefresh: true });
      }
    });

    window.addEventListener("jym-log:user-signed-out", () => {
      window.JYMLog.analysis?.invalidateAnalysisSessionsCache?.();
      reset();
    });

    window.addEventListener("jym-log:user-state-ready", () => {
      cachedSessions = null;
      cachedUid = null;
      const analysisScreen = document.getElementById("screen-analysis");
      if (analysisScreen?.classList.contains("active")) {
        void load(selectedExercise, { forceRefresh: true });
      }
    });

    reset();
    initialized = true;
  }

  function selectExercise(exerciseName) {
    const nextName = String(exerciseName || "").trim();
    if (!nextName) {
      return false;
    }
    selectedExercise = nextName;
    selectedPointIndex = null;
    saveSelectedExercise(selectedExercise);
    setActiveTab("exercise");
    if (
      exerciseSelector &&
      [...exerciseSelector.options].some((opt) => opt.value === selectedExercise)
    ) {
      exerciseSelector.value = selectedExercise;
      window.JYMLog.customSelect?.syncAll?.(analysisCard);
    }
    if (Array.isArray(cachedSessions)) {
      renderExerciseTab(cachedSessions);
    }
    return true;
  }

  window.JYMLog.analysisUI = Object.freeze({
    initialize,
    load,
    reset,
    render,
    renderFromSessions,
    selectExercise,
    setActiveTab,
    setReportPeriod,
    setTrendRange,

    get activeTab() {
      return activeTab;
    },

    get selectedExercise() {
      return selectedExercise;
    }
  });
})();
