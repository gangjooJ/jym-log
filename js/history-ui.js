(() => {
  window.JYMLog =
    window.JYMLog || {};

  const SESSIONS_PAGE_SIZE = 10;

  let initialized = false;
  let navigate = null;
  let sessionsCache = [];
  let weekOffset = 0;
  let visibleSessionCount = SESSIONS_PAGE_SIZE;
  let selectedDateKey = null;

  const historyDateFilterBar =
    document.getElementById(
      "historyDateFilterBar"
    );

  const historyDateFilterLabel =
    document.getElementById(
      "historyDateFilterLabel"
    );

  const clearHistoryDateFilterBtn =
    document.getElementById(
      "clearHistoryDateFilterBtn"
    );

  const monthLabel =
    document.getElementById(
      "historyMonthLabel"
    );

  const calendar =
    document.getElementById(
      "historyCalendar"
    );

  const sessionCount =
    document.getElementById(
      "historySessionCount"
    );

  const sessionList =
    document.getElementById(
      "historySessionList"
    );

  const progressionHistorySummary =
    document.getElementById(
      "progressionHistorySummary"
    );

  const progressionHistoryList =
    document.getElementById(
      "progressionHistoryList"
    );

  const progressionHistoryMessage =
    document.getElementById(
      "progressionHistoryMessage"
    );

  const weekRange =
    document.getElementById(
      "historyWeekRange"
    );

  const prevWeekBtn =
    document.getElementById(
      "historyPrevWeekBtn"
    );

  const todayBtn =
    document.getElementById(
      "historyTodayBtn"
    );

  const nextWeekBtn =
    document.getElementById(
      "historyNextWeekBtn"
    );

  const detailTitle =
    document.getElementById(
      "sessionDetailTitle"
    );

  const detailDate =
    document.getElementById(
      "sessionDetailDate"
    );

  const detailDuration =
    document.getElementById(
      "sessionDetailDuration"
    );

  const detailSets =
    document.getElementById(
      "sessionDetailSets"
    );

  const detailVolume =
    document.getElementById(
      "sessionDetailVolume"
    );

  const detailFatigue =
    document.getElementById(
      "sessionDetailFatigue"
    );

  const detailExerciseCount =
    document.getElementById(
      "sessionDetailExerciseCount"
    );

  const detailExerciseList =
    document.getElementById(
      "sessionDetailExerciseList"
    );

  const detailBackBtn =
    document.getElementById(
      "sessionDetailBackBtn"
    );

  const detailScheduleCard =
    document.getElementById(
      "sessionScheduleCard"
    );

  const detailScheduleTitle =
    document.getElementById(
      "sessionScheduleTitle"
    );

  const detailScheduleBadge =
    document.getElementById(
      "sessionScheduleBadge"
    );

  const detailScheduleDescription =
    document.getElementById(
      "sessionScheduleDescription"
    );

  const detailActualRoutine =
    document.getElementById(
      "sessionActualRoutine"
    );

  const detailScheduledRoutine =
    document.getElementById(
      "sessionScheduledRoutine"
    );

  const detailOverrideRoutineRow =
    document.getElementById(
      "sessionOverrideRoutineRow"
    );

  const detailOverrideRoutine =
    document.getElementById(
      "sessionOverrideRoutine"
    );

  const detailProgramBanner =
    document.getElementById(
      "sessionProgramBanner"
    );

  function formatProgramContextMeta(programContext) {
    if (!programContext || typeof programContext !== "object" || !programContext.programId) {
      return null;
    }
    const blockTypes = window.JYMLog.programPeriodization?.BLOCK_TYPES || {
      powerbuilding: "파워빌딩",
      strength: "스트렝스",
      hypertrophy: "근비대",
      deload: "디로딩"
    };
    const isDeload = programContext.isDeload === true || programContext.blockType === "deload";
    const blockKey = isDeload ? "deload" : (programContext.blockType || "powerbuilding");
    const blockLabel = blockTypes[blockKey] || blockKey;
    const weekLabel = programContext.weekIndex
      ? `W${programContext.weekIndex}${programContext.totalWeeks ? `/${programContext.totalWeeks}` : ""}`
      : "";
    const dayLabel = programContext.dayLabel ||
      (Number.isInteger(programContext.dayIndex) ? `Day ${programContext.dayIndex + 1}` : "");
    const name = String(programContext.programName || "프로그램").trim();
    const deloadLabel = isDeload
      ? (programContext.deloadSource === "manual" ? "디로딩(수동)" : "디로딩(계획)")
      : "";
    return {
      isDeload,
      blockKey,
      blockLabel,
      name,
      weekLabel,
      dayLabel,
      deloadLabel,
      summary: [name, weekLabel, dayLabel].filter(Boolean).join(" · ")
    };
  }

  function formatSetTargetComparison(set) {
    const hasTargetWeight = Number.isFinite(Number(set?.targetWeight)) && Number(set.targetWeight) >= 0;
    const hasMinReps = Number.isFinite(Number(set?.minReps)) && Number(set.minReps) > 0;
    if (!hasTargetWeight && !hasMinReps) return "";
    const minR = Number(set.minReps) || 0;
    const maxR = Number(set.maxReps) || minR;
    const repsText = minR > 0
      ? (maxR > minR ? `${minR}–${maxR}회` : `${minR}회`)
      : "";
    const weightText = hasTargetWeight ? `${Number(set.targetWeight)}kg` : "";
    const rirText = window.JYMLog.progressionPolicy?.isRir?.(set?.targetRir)
      ? `RIR ${set.targetRir === 4 ? "4+" : set.targetRir}`
      : "";
    const parts = [
      weightText && repsText ? `${weightText} × ${repsText}` : (weightText || repsText),
      rirText
    ].filter(Boolean);
    return parts.length > 0 ? `목표 ${parts.join(" · ")}` : "";
  }

  function renderSetRoleBadge(kind) {
    const kinds = window.JYMLog.progressionPolicy?.setKinds || {};
    if (!kind || !Object.hasOwn(kinds, kind)) return "";
    return `<span class="set-role-badge is-${escapeHtml(kind)}">${escapeHtml(kinds[kind])}</span>`;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function formatHistoryDate(
    timestampMillis
  ) {
    if (!timestampMillis) {
      return "날짜 정보 없음";
    }

    return new Intl.DateTimeFormat(
      window.JYMLog.config.locale,
      {
        timeZone:
          window.JYMLog.config
            .timezone,
        month: "long",
        day: "numeric",
        weekday: "long"
      }
    ).format(
      new Date(timestampMillis)
    );
  }

  function formatSessionDuration(
    durationSeconds
  ) {
    const minutes =
      Math.max(
        1,
        Math.round(
          Number(durationSeconds) /
            60
        )
      );

    return `${minutes}분`;
  }

  function getDateKey(dateValue) {
    const date =
      new Date(dateValue);

    const year =
      date.getFullYear();

    const month =
      String(
        date.getMonth() + 1
      ).padStart(2, "0");

    const day =
      String(
        date.getDate()
      ).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function renderCalendar(
    sessions = sessionsCache
  ) {
    if (
      !calendar ||
      !monthLabel
    ) {
      return;
    }

    const today =
      new Date();

    const referenceDate =
      new Date(today);

    referenceDate.setDate(
      today.getDate() +
        weekOffset * 7
    );

    const currentDay =
      referenceDate.getDay();

    const mondayOffset =
      currentDay === 0
        ? -6
        : 1 - currentDay;

    const monday =
      new Date(referenceDate);

    monday.setHours(
      0,
      0,
      0,
      0
    );

    monday.setDate(
      referenceDate.getDate() +
        mondayOffset
    );

    const sunday =
      new Date(monday);

    sunday.setDate(
      monday.getDate() + 6
    );

    const sessionDateKeys =
      new Set(
        sessions
          .filter(
            (session) =>
              session.completedAtMillis
          )
          .map(
            (session) =>
              getDateKey(
                session
                  .completedAtMillis
              )
          )
      );

    const weekdayLabels = [
      "월",
      "화",
      "수",
      "목",
      "금",
      "토",
      "일"
    ];

    const todayKey =
      getDateKey(today);

    calendar.innerHTML =
      weekdayLabels
        .map(
          (weekday, index) => {
            const date =
              new Date(monday);

            date.setDate(
              monday.getDate() +
                index
            );

            const dateKey =
              getDateKey(date);

            const classes = [
              "day"
            ];

            if (
              dateKey === todayKey
            ) {
              classes.push("today");
            }

            const hasSession =
              sessionDateKeys.has(
                dateKey
              );

            const isSelected =
              selectedDateKey ===
              dateKey;

            if (hasSession) {
              classes.push(
                "has-session"
              );
            }

            if (isSelected) {
              classes.push(
                "is-selected"
              );
            }

            return `
              <button
                type="button"
                class="${classes.join(" ")}"
                data-date-key="${dateKey}"
                aria-pressed="${String(isSelected)}"
                aria-label="${date.getMonth() + 1}월 ${date.getDate()}일 ${weekday}요일${hasSession ? " (운동 기록 있음)" : ""}"
                ${hasSession ? "" : "disabled"}
              >
                <small>${weekday}</small>
                <strong>${date.getDate()}</strong>
              </button>
            `;
          }
        )
        .join("");

    const monthFormatter =
      new Intl.DateTimeFormat(
        window.JYMLog.config.locale,
        {
          timeZone:
            window.JYMLog.config
              .timezone,
          year: "numeric",
          month: "long"
        }
      );

    const mondayMonth =
      monthFormatter.format(monday);

    const sundayMonth =
      monthFormatter.format(sunday);

    monthLabel.textContent =
      mondayMonth === sundayMonth
        ? mondayMonth
        : `${mondayMonth} – ${sundayMonth}`;

    if (weekRange) {
      const rangeFormatter =
        new Intl.DateTimeFormat(
          window.JYMLog.config.locale,
          {
            timeZone:
              window.JYMLog.config
                .timezone,
            month: "numeric",
            day: "numeric"
          }
        );

      weekRange.textContent =
        `${rangeFormatter.format(monday)} – ` +
        `${rangeFormatter.format(sunday)}`;
    }

    if (nextWeekBtn) {
      nextWeekBtn.disabled =
        weekOffset >= 0;
    }

    if (todayBtn) {
      todayBtn.disabled =
        weekOffset === 0;
    }
  }

  function formatFilterDateLabel(dateKey) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ""));
    if (!match) return String(dateKey || "");
    const [, year, month, day] = match;
    return `${year}년 ${Number(month)}월 ${Number(day)}일`;
  }

  function renderSessions(
    sessions
  ) {
    if (
      !sessionList ||
      !sessionCount
    ) {
      return;
    }

    const filteredSessions =
      selectedDateKey
        ? sessions.filter(
            (session) =>
              session.completedAtMillis &&
              getDateKey(session.completedAtMillis) === selectedDateKey
          )
        : sessions;

    const displayedSessions =
      filteredSessions.slice(0, visibleSessionCount);

    const remainingCount =
      Math.max(0, filteredSessions.length - displayedSessions.length);

    if (historyDateFilterBar) {
      historyDateFilterBar.hidden = !selectedDateKey;
      if (selectedDateKey && historyDateFilterLabel) {
        historyDateFilterLabel.textContent =
          `${formatFilterDateLabel(selectedDateKey)} · ${filteredSessions.length}건`;
      }
    }

    sessionList.setAttribute(
      "aria-busy",
      "false"
    );

    sessionCount.textContent =
      selectedDateKey
        ? `${filteredSessions.length}회 (필터)`
        : `${sessions.length}회`;

    if (
      filteredSessions.length === 0
    ) {
      sessionList.innerHTML = selectedDateKey
        ? `
          <div class="card history-state">
            선택한 날짜에 완료된 운동 기록이 없습니다.
          </div>
        `
        : `
          <div class="card history-state">
            아직 완료한 운동 기록이 없습니다.<br>
            운동을 완료하면 이곳에 표시됩니다.
          </div>
        `;

      return;
    }

    const cardsHtml =
      displayedSessions
        .map(
          (session) => {
            const scheduleContext =
              getSessionScheduleContext(
                session
              );
            const programMeta =
              formatProgramContextMeta(
                session.programContext
              );
            const programRowHtml = programMeta
              ? `
                <div class="history-program-row">
                  <span class="program-block-badge is-${escapeHtml(programMeta.blockKey)}">${escapeHtml(programMeta.blockLabel)}</span>
                  <span class="history-program-text">${escapeHtml(programMeta.summary)}</span>
                </div>
              `
              : "";

            return `
              <button
                class="card history-card history-card-button"
                type="button"
                data-session-id="${escapeHtml(
                  session.id
                )}"
                aria-label="${escapeHtml(
                  session.routineName
                )} 운동 기록 상세 보기"
              >
                <div class="history-head">
                  <div>
                    <h3>
                      ${escapeHtml(
                        session.routineName
                      )}
                    </h3>

                    <p class="history-date">
                      ${formatHistoryDate(
                        session
                          .completedAtMillis
                      )}
                    </p>
                  </div>

                  <span class="tag ${programMeta?.isDeload ? "is-deload" : ""}">
                    ${programMeta?.isDeload ? "디로딩" : "완료"}
                  </span>
                </div>

                ${programRowHtml}

                <div
                  class="history-schedule-line"
                  data-status="${escapeHtml(
                    scheduleContext
                      .status
                  )}"
                >
                  <span class="history-schedule-badge">
                    ${escapeHtml(
                      scheduleContext
                        .label
                    )}
                  </span>

                  <p>
                    ${escapeHtml(
                      scheduleContext
                        .summary
                    )}
                  </p>
                </div>

                <div class="history-meta">
                  <span>
                    ⏱ ${formatSessionDuration(
                      session
                        .durationSeconds
                    )}
                  </span>

                  <span>
                    ▦ ${Number(
                      session.completedSets
                    ).toLocaleString()}세트
                  </span>

                  <span>
                    ◈ ${Number(
                      session.totalVolume
                    ).toLocaleString()}kg
                  </span>
                </div>

                <div class="history-card-action">
                  상세 보기 ›
                </div>
              </button>
            `;
          }
        )
        .join("");

    const loadMoreHtml =
      remainingCount > 0
        ? `
          <button
            type="button"
            class="secondary-btn full history-load-more-btn"
            id="historyLoadMoreBtn"
          >
            이전 기록 더 보기 (${remainingCount}건 남음)
          </button>
        `
        : "";

    sessionList.innerHTML = cardsHtml + loadMoreHtml;
  }

  function normalizeRoutineValue(
    value
  ) {
    return String(value || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLocaleLowerCase(
        "ko-KR"
      );
  }

  function routinesMatch(
    actualId,
    actualName,
    targetId,
    targetName
  ) {
    const normalizedActualId =
      normalizeRoutineValue(
        actualId
      );

    const normalizedTargetId =
      normalizeRoutineValue(
        targetId
      );

    /*
    * 양쪽에 ID가 있으면
    * 이름보다 ID를 우선 비교합니다.
    */
    if (
      normalizedActualId &&
      normalizedTargetId
    ) {
      return (
        normalizedActualId ===
        normalizedTargetId
      );
    }

    const normalizedActualName =
      normalizeRoutineValue(
        actualName
      );

    const normalizedTargetName =
      normalizeRoutineValue(
        targetName
      );

    return Boolean(
      normalizedActualName &&
      normalizedTargetName &&
      normalizedActualName ===
        normalizedTargetName
    );
  }

  function hasScheduleSnapshot(
    session
  ) {
    return [
      "scheduledDate",
      "scheduleSource",
      "scheduledType",
      "scheduledRoutineId",
      "scheduledRoutineName",
      "overrideRoutineId",
      "overrideRoutineName"
    ].some(
      (key) =>
        Object.prototype
          .hasOwnProperty.call(
            session || {},
            key
          )
    );
  }

  function getOriginalScheduleLabel(
    session
  ) {
    const scheduledType =
      String(
        session?.scheduledType ||
        ""
      );

    if (
      scheduledType ===
        "routine" ||
      session?.scheduledRoutineId ||
      session?.scheduledRoutineName
    ) {
      return (
        session
          ?.scheduledRoutineName ||
        "지정 루틴"
      );
    }

    if (
      scheduledType === "rest" ||
      session?.scheduleSource ===
        "rest"
    ) {
      return "휴식";
    }

    return "직접 선택";
  }

  function getSessionScheduleContext(
    session
  ) {
    const actualRoutineName =
      String(
        session?.routineName ||
        "운동 루틴"
      );

    const originalScheduleLabel =
      getOriginalScheduleLabel(
        session
      );

    const overrideRoutineName =
      String(
        session
          ?.overrideRoutineName ||
        ""
      ).trim();

    /*
    * dev-44 이전 기록은
    * 일정 관련 필드가 존재하지 않습니다.
    */
    if (
      !hasScheduleSnapshot(
        session
      )
    ) {
      return {
        status: "legacy",
        label: "기존 기록",
        title: "일정 정보 없음",

        summary:
          "일정 비교 기능 적용 전에 저장된 운동입니다.",

        description:
          "실제 수행 기록은 정상적으로 확인할 수 있지만 당시의 주간 일정은 저장되어 있지 않습니다.",

        actualRoutineName,

        originalScheduleLabel:
          "정보 없음",

        overrideRoutineName: "",

        showOverride: false
      };
    }

    const source =
      String(
        session?.scheduleSource ||
        "manual"
      );

    const matchesScheduled =
      routinesMatch(
        session?.routineId,
        actualRoutineName,
        session
          ?.scheduledRoutineId,
        session
          ?.scheduledRoutineName
      );

    const matchesOverride =
      routinesMatch(
        session?.routineId,
        actualRoutineName,
        session
          ?.overrideRoutineId,
        session
          ?.overrideRoutineName
      );

    /*
    * 오늘만 변경
    */
    if (source === "override") {
      /*
      * 오늘 변경한 루틴과 실제 수행 루틴이
      * 다시 다른 예외 상황입니다.
      */
      if (
        (
          session
            ?.overrideRoutineId ||
          overrideRoutineName
        ) &&
        !matchesOverride
      ) {
        return {
          status: "different",
          label:
            "변경과 다르게 수행",

          title:
            "오늘 변경한 루틴과 다른 루틴을 수행했습니다.",

          summary:
            `변경 ${
              overrideRoutineName ||
              "지정 루틴"
            } · 실제 ${actualRoutineName}`,

          description:
            `원래 일정은 ${originalScheduleLabel}이었고, 오늘만 변경한 루틴과 실제 수행 루틴도 서로 달랐습니다.`,

          actualRoutineName,
          originalScheduleLabel,

          overrideRoutineName:
            overrideRoutineName ||
            "지정 루틴",

          showOverride: true
        };
      }

      return {
        status: "override",
        label: "오늘만 변경",

        title:
          "오늘만 다른 루틴으로 변경해 수행했습니다.",

        summary:
          `원래 ${originalScheduleLabel} → 실제 ${actualRoutineName}`,

        description:
          `주간 일정은 유지하고 오늘 날짜에만 ${actualRoutineName} 루틴을 적용했습니다.`,

        actualRoutineName,
        originalScheduleLabel,

        overrideRoutineName:
          overrideRoutineName ||
          actualRoutineName,

        showOverride: true
      };
    }

    /*
    * 주간 일정
    */
    if (source === "weekly") {
      if (matchesScheduled) {
        return {
          status: "planned",
          label: "예정대로 수행",

          title:
            "주간 일정과 동일한 루틴을 수행했습니다.",

          summary:
            `${originalScheduleLabel} · 예정대로 완료`,

          description:
            `주간 일정에 지정된 ${originalScheduleLabel} 루틴을 계획대로 수행했습니다.`,

          actualRoutineName,
          originalScheduleLabel,
          overrideRoutineName: "",
          showOverride: false
        };
      }

      return {
        status: "different",
        label: "다른 루틴 수행",

        title:
          "예정된 루틴과 다른 루틴을 수행했습니다.",

        summary:
          `예정 ${originalScheduleLabel} · 실제 ${actualRoutineName}`,

        description:
          `주간 일정에는 ${originalScheduleLabel}이 지정되어 있었지만 실제로는 ${actualRoutineName} 루틴을 수행했습니다.`,

        actualRoutineName,
        originalScheduleLabel,
        overrideRoutineName: "",
        showOverride: false
      };
    }

    /*
    * 휴식일
    */
    if (
      source === "rest" ||
      session?.scheduledType ===
        "rest"
    ) {
      return {
        status: "rest",
        label: "휴식일 운동",

        title:
          "휴식일에 운동을 수행했습니다.",

        summary:
          `휴식 예정 · 실제 ${actualRoutineName}`,

        description:
          `주간 일정은 휴식이었지만 ${actualRoutineName} 루틴을 수행했습니다.`,

        actualRoutineName,

        originalScheduleLabel:
          "휴식",

        overrideRoutineName: "",
        showOverride: false
      };
    }

    /*
    * 직접 선택
    */
    return {
      status: "manual",
      label: "직접 선택",

      title:
        "일정 자동 선택 없이 직접 수행했습니다.",

      summary:
        `${actualRoutineName} · 직접 선택`,

      description:
        "주간 일정에서 루틴을 지정하지 않고 현재 선택한 루틴으로 운동했습니다.",

      actualRoutineName,

      originalScheduleLabel:
        "직접 선택",

      overrideRoutineName: "",
      showOverride: false
    };
  }

  function resetScheduleDetail() {
    detailScheduleCard
      ?.classList.add(
        "hidden"
      );

    if (detailScheduleCard) {
      detailScheduleCard
        .dataset.status =
          "legacy";
    }

    if (detailScheduleTitle) {
      detailScheduleTitle
        .textContent =
          "일정 정보를 불러오고 있습니다.";
    }

    if (detailScheduleBadge) {
      detailScheduleBadge
        .textContent =
          "확인 중";
    }

    if (
      detailScheduleDescription
    ) {
      detailScheduleDescription
        .textContent = "";
    }

    if (detailActualRoutine) {
      detailActualRoutine
        .textContent = "—";
    }

    if (
      detailScheduledRoutine
    ) {
      detailScheduledRoutine
        .textContent = "—";
    }

    detailOverrideRoutineRow
      ?.classList.add(
        "hidden"
      );

    if (detailOverrideRoutine) {
      detailOverrideRoutine
        .textContent = "—";
    }
  }

  function renderScheduleDetail(
    session
  ) {
    if (
      !detailScheduleCard ||
      !detailScheduleTitle ||
      !detailScheduleBadge ||
      !detailScheduleDescription ||
      !detailActualRoutine ||
      !detailScheduledRoutine
    ) {
      return;
    }

    const context =
      getSessionScheduleContext(
        session
      );

    detailScheduleCard
      .dataset.status =
        context.status;

    detailScheduleCard
      .classList.remove(
        "hidden"
      );

    detailScheduleTitle
      .textContent =
        context.title;

    detailScheduleBadge
      .textContent =
        context.label;

    detailScheduleDescription
      .textContent =
        context.description;

    detailActualRoutine
      .textContent =
        context.actualRoutineName;

    detailScheduledRoutine
      .textContent =
        context.originalScheduleLabel;

    detailOverrideRoutineRow
      ?.classList.toggle(
        "hidden",
        !context.showOverride
      );

    if (detailOverrideRoutine) {
      detailOverrideRoutine
        .textContent =
          context
            .overrideRoutineName ||
          "—";
    }
  }

  function formatProgressionChangeDate(
    timestampMillis
  ) {
    if (!timestampMillis) {
      return "현재 루틴";
    }

    return new Intl.DateTimeFormat(
      window.JYMLog.config.locale,
      {
        timeZone:
          window.JYMLog.config
            .timezone,
        month: "numeric",
        day: "numeric"
      }
    ).format(
      new Date(timestampMillis)
    );
  }

  function formatProgressionWeight(
    value
  ) {
    const number = Number(value) || 0;

    return Number.isInteger(number)
      ? String(number)
      : String(
          Math.round(number * 100) /
          100
        );
  }

  function getProgressionChangeLabel(
    change
  ) {
    return change?.kind ===
      "recommended-increase"
      ? "증량 추천 반영"
      : "목표 변경";
  }

  function renderProgressionChange(
    change
  ) {
    return `
      <div class="progression-history-change-row">
        <span>
          ${escapeHtml(
            formatProgressionChangeDate(
              change.completedAtMillis
            )
          )} · ${escapeHtml(
            getProgressionChangeLabel(
              change
            )
          )}
        </span>

        <strong>
          ${
            change.onlyWeightChanged
              ? `${formatProgressionWeight(
                  change.fromWeight
                )}kg → ${formatProgressionWeight(
                  change.toWeight
                )}kg`
              : `${escapeHtml(
                  change.fromTargetText ||
                  `${formatProgressionWeight(
                    change.fromWeight
                  )}kg`
                )} → ${escapeHtml(
                  change.toTargetText ||
                  `${formatProgressionWeight(
                    change.toWeight
                  )}kg`
                )}`
          }
        </strong>
      </div>
    `;
  }

  function renderProgressionHistoryCard(
    history,
    historyIndex
  ) {
    const requiredSuccesses =
      Math.max(
        1,
        Number(
          history.requiredSuccesses
        ) || 2
      );

    const visibleStreak =
      Math.min(
        requiredSuccesses,
        Math.max(
          0,
          Number(
            history.currentStreak
          ) || 0
        )
      );

    const dots =
      Array.from(
        {
          length:
            requiredSuccesses
        },
        (_, index) => `
          <span
            class="progression-history-dot ${
              index < visibleStreak
                ? "active"
                : ""
            }"
            aria-hidden="true"
          ></span>
        `
      ).join("");

    const changes =
      Array.isArray(
        history.changes
      )
        ? history.changes
        : [];

    const changeMarkup =
      changes.length > 0
        ? `
          <div class="progression-history-changes">
            <div class="progression-history-change-title">
              최근 목표 변경
            </div>

            <div class="progression-history-change-list">
              ${changes
                .map(
                  renderProgressionChange
                )
                .join("")}
            </div>
          </div>
        `
        : "";

    return `
      <article
        class="card progression-history-card"
        data-state="${escapeHtml(
          history.state
        )}"
      >
        <div class="progression-history-head">
          <div class="progression-history-title">
            <span class="progression-history-order">
              ${String(
                historyIndex + 1
              ).padStart(2, "0")}
            </span>

            <strong>
              ${escapeHtml(
                history.exerciseName
              )}
            </strong>
          </div>

          <span class="progression-history-badge">
            ${escapeHtml(
              history.badge
            )}
          </span>
        </div>

        <div class="progression-history-goal">
          <span>현재 루틴 목표</span>
          <strong>
            ${escapeHtml(
              history.routineTargetText
            )}
          </strong>
        </div>

        <div class="progression-history-streak">
          <div class="progression-history-streak-head">
            <span>최근 동일 목표 연속 성공</span>
            <strong>
              ${Number(
                history.currentStreak
              ) || 0} / ${requiredSuccesses}
            </strong>
          </div>

          <div class="progression-history-dots">
            ${dots}
          </div>
        </div>

        <div class="progression-history-metrics">
          <div class="progression-history-metric">
            <span>누적 성공</span>
            <strong>
              ${Number(
                history.totalSuccesses
              ) || 0}회
            </strong>
          </div>

          <div class="progression-history-metric">
            <span>기록 세션</span>
            <strong>
              ${Number(
                history.recordCount
              ) || 0}회
            </strong>
          </div>
        </div>

        <p class="progression-history-status">
          ${escapeHtml(
            history.statusMessage
          )}
        </p>

        ${changeMarkup}
      </article>
    `;
  }

  function setProgressionHistoryMessage(
    message,
    isError = false
  ) {
    if (!progressionHistoryMessage) {
      return;
    }

    progressionHistoryMessage.textContent =
      message;

    progressionHistoryMessage.classList.toggle(
      "error",
      isError
    );
  }

  function setProgressionHistoryLoading() {
    if (progressionHistorySummary) {
      progressionHistorySummary.textContent =
        "불러오는 중";
    }

    if (progressionHistoryList) {
      progressionHistoryList.setAttribute(
        "aria-busy",
        "true"
      );

      progressionHistoryList.innerHTML = `
        <div class="card progression-history-state">
          증량 진행 이력을 분석하고 있습니다.
        </div>
      `;
    }

    setProgressionHistoryMessage("");
  }

  function renderProgressionHistory(
    sessions = sessionsCache
  ) {
    if (
      !progressionHistorySummary ||
      !progressionHistoryList
    ) {
      return;
    }

    const historyEngine =
      window.JYMLog
        .progressionHistory;

    const exercises =
      window.JYMLog.workout
        ?.exercises || [];

    progressionHistoryList.setAttribute(
      "aria-busy",
      "false"
    );

    if (
      !historyEngine
        ?.buildOverview
    ) {
      progressionHistorySummary.textContent =
        "오류";

      progressionHistoryList.innerHTML = `
        <div class="card progression-history-state error">
          증량 이력 모듈을 불러오지 못했습니다.
        </div>
      `;

      setProgressionHistoryMessage(
        "화면을 새로고침한 뒤 다시 확인해 주세요.",
        true
      );
      return;
    }

    const overview =
      historyEngine.buildOverview({
        exercises,
        sessions,
        maxChanges: 3
      });

    progressionHistorySummary.textContent =
      `적용 ${overview.appliedCount} · ` +
      `준비 ${overview.readyCount} · ` +
      `진행 ${overview.progressCount} · ` +
      `재도전 ${overview.retryCount}`;

    if (
      overview.exerciseHistories
        .length === 0
    ) {
      progressionHistoryList.innerHTML = `
        <div class="card progression-history-state">
          현재 루틴에 등록된 운동이 없습니다.
        </div>
      `;

      setProgressionHistoryMessage(
        "루틴에 운동을 추가하면 운동별 진행 이력이 표시됩니다."
      );
      return;
    }

    progressionHistoryList.innerHTML =
      overview.exerciseHistories
        .map(
          renderProgressionHistoryCard
        )
        .join("");

    setProgressionHistoryMessage(
      overview.totalChanges > 0
        ? "완료 세션의 목표 변화와 현재 루틴을 비교했습니다. 추천 조건이 확인된 변경만 ‘증량 추천 반영’으로 표시합니다."
        : "완료 세션을 기준으로 운동별 연속 성공 횟수를 계산했습니다."
    );
  }

  async function load(
    options ={}
  ) {
    if (
      !sessionList ||
      !sessionCount
    ) {
      return;
    }

    const preserveContent =
      options.preserveContent ===
        true &&
      sessionsCache.length > 0;

    if (preserveContent) {
      /*
      * 상세 화면에서 돌아온 경우에는
      * 기존 목록을 그대로 보여주면서
      * 백그라운드에서 데이터를 갱신합니다.
      */
      sessionList.setAttribute(
        "aria-busy",
        "true"
      );

      progressionHistoryList
        ?.setAttribute(
          "aria-busy",
          "true"
        );
    } else {
      /*
      * 최초 진입이나 캐시가 없는 경우에는
      * 기존 로딩 화면을 표시합니다.
      */
      setProgressionHistoryLoading();

      sessionCount.textContent =
        "불러오는 중";

      sessionList.setAttribute(
        "aria-busy",
        "true"
      );

      sessionList.innerHTML = `
        <div class="card history-state">
          운동 기록을 불러오고 있습니다.
        </div>
      `;
    }

    try {
      const historyApi =
        window.JYMLog.history;

      if (!historyApi) {
        throw new Error(
          "운동 기록 모듈을 찾을 수 없습니다."
        );
      }

      const sessions =
        await historyApi
          .loadRecentWorkoutSessions(
            200
          );

      const integritySummary =
        historyApi
          .summarizeWorkoutSessionIntegrity(
            sessions
          );

      sessionsCache =
        historyApi
          .filterValidWorkoutSessions(
            sessions
          );

      if (
        integritySummary.invalidCount >
        0
      ) {
        console.warn(
          "[JYM Log] 기록 화면에서 비정상 완료 세션을 제외했습니다.",
          integritySummary
        );
      }

      renderCalendar(
        sessionsCache
      );

      renderSessions(
        sessionsCache
      );

      renderProgressionHistory(
        sessionsCache
      );
    } catch (error) {
      console.error(
        "[JYM Log] 운동 기록 불러오기 실패",
        error
      );

      sessionCount.textContent =
        "오류";

      sessionList.setAttribute(
        "aria-busy",
        "false"
      );

      sessionList.innerHTML = `
        <div class="card history-state error">
          운동 기록을 불러오지 못했습니다.<br>
          네트워크 연결을 확인한 뒤 다시 열어 주세요.
        </div>
      `;


      if (progressionHistorySummary) {
        progressionHistorySummary.textContent =
          "오류";
      }

      if (progressionHistoryList) {
        progressionHistoryList.setAttribute(
          "aria-busy",
          "false"
        );

        progressionHistoryList.innerHTML = `
          <div class="card progression-history-state error">
            증량 진행 이력을 불러오지 못했습니다.
          </div>
        `;
      }

      setProgressionHistoryMessage(
        "운동 기록을 불러온 뒤 다시 분석할 수 있습니다.",
        true
      );
    }
  }

  function formatSessionDateTime(
    timestampMillis
  ) {
    if (!timestampMillis) {
      return "날짜 정보 없음";
    }

    return new Intl.DateTimeFormat(
      window.JYMLog.config.locale,
      {
        timeZone:
          window.JYMLog.config
            .timezone,
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "long",
        hour: "2-digit",
        minute: "2-digit"
      }
    ).format(
      new Date(timestampMillis)
    );
  }

  function renderSessionDetail(
    session
  ) {
    if (
      !session ||
      !detailTitle ||
      !detailDate ||
      !detailDuration ||
      !detailSets ||
      !detailVolume ||
      !detailFatigue ||
      !detailExerciseCount ||
      !detailExerciseList
    ) {
      return;
    }

    detailTitle.textContent =
      session.routineName;

    detailDate.textContent =
      formatSessionDateTime(
        session.completedAtMillis
      );

    detailDuration.textContent =
      formatSessionDuration(
        session.durationSeconds
      );

    detailSets.textContent =
      `${Number(
        session.completedSets
      ).toLocaleString()}세트`;

    detailVolume.textContent =
      `${Number(
        session.totalVolume
      ).toLocaleString()}kg`;

    detailFatigue.textContent =
      session.fatigue > 0
        ? `${session.fatigue} / 5`
        : "미입력";

    renderScheduleDetail(
      session
    );

    if (detailProgramBanner) {
      const programMeta = formatProgramContextMeta(session.programContext);
      if (programMeta) {
        detailProgramBanner.hidden = false;
        detailProgramBanner.className = `session-program-banner${programMeta.isDeload ? " is-deload" : ""}`;
        detailProgramBanner.innerHTML = `
          <span class="program-block-badge is-${escapeHtml(programMeta.blockKey)}">${escapeHtml(programMeta.blockLabel)}</span>
          <div class="session-program-copy">
            <strong>${escapeHtml(programMeta.summary)}</strong>
            ${programMeta.isDeload ? `<small>${escapeHtml(programMeta.deloadLabel)} · 증량 판정 및 PR 집계에서 제외됨</small>` : ""}
          </div>
        `;
      } else {
        detailProgramBanner.hidden = true;
        detailProgramBanner.innerHTML = "";
      }
    }

    const recordedExercises =
      Array.isArray(
        session.exercises
      )
        ? session.exercises.filter(
            (exercise) =>
              exercise?.status === "skipped" ||
              (
                Array.isArray(
                  exercise.sets
                ) &&
                exercise.sets.some(
                  (set) => set.done
                )
              )
          )
        : [];

    detailExerciseCount.textContent =
      `${recordedExercises.length}개 운동`;

    detailExerciseList.setAttribute(
      "aria-busy",
      "false"
    );

    if (
      recordedExercises.length === 0
    ) {
      detailExerciseList.innerHTML = `
        <div class="card history-state">
          완료 처리된 운동 세트가 없습니다.
        </div>
      `;

      return;
    }

    detailExerciseList.innerHTML =
      recordedExercises
        .map(
          (exercise) => {
            const sets =
              Array.isArray(
                exercise.sets
              )
                ? exercise.sets
                : [];

            const completedCount =
              sets.filter(
                (set) => set.done
              ).length;

            const statusBadges = [];
            if (exercise.status === "skipped") {
              statusBadges.push(`<span class="session-badge is-skipped">건너뜀</span>`);
            } else if (exercise.status === "partial-replaced") {
              statusBadges.push(`<span class="session-badge is-replaced">부분 교체</span>`);
            }
            if (exercise.origin === "replaced") {
              statusBadges.push(`<span class="session-badge is-replaced">대체</span>`);
            } else if (exercise.origin === "added") {
              statusBadges.push(`<span class="session-badge is-added">추가</span>`);
            }

            return `
              <div class="card session-exercise-card">
                <div class="session-exercise-head">
                  <div>
                    <h3>
                      ${escapeHtml(
                        exercise.name ||
                        "운동"
                      )}
                    </h3>

                    ${statusBadges.length > 0 ? `<div class="session-plan-badges" style="margin:4px 0">${statusBadges.join("")}</div>` : ""}

                    <p>
                      ${escapeHtml(
                        [exercise.type || "운동 기록",
                          exercise.goal && exercise.goal !== "unspecified"
                            ? window.JYMLog.progressionPolicy.goals[exercise.goal] : ""
                        ].filter(Boolean).join(" · ")
                      )}
                    </p>
                  </div>

                  <div class="session-exercise-head-actions">
                    <span class="session-exercise-count">
                      ${exercise.status === "skipped" ? "건너뜀" : `${completedCount} / ${sets.length}세트`}
                    </span>
                    ${
                      exercise.name && exercise.status !== "skipped"
                        ? `<button
                            type="button"
                            class="session-trend-btn"
                            data-trend-exercise="${escapeHtml(exercise.name)}"
                            aria-label="${escapeHtml(exercise.name)} 추이 분석 보기"
                          >추이 ↗</button>`
                        : ""
                    }
                  </div>
                </div>

                <div class="session-set-list">
                  ${sets
                    .map(
                      (set) => {
                        const roleBadge = renderSetRoleBadge(set.kind);
                        const targetText = formatSetTargetComparison(set);
                        const metaParts = [
                          set.maxEffort === true && set.rir === 0 && set.kind === "work" ? "최대 반복 평가" : "",
                          window.JYMLog.progressionPolicy.isRir(set.rir) ? "RIR " + (set.rir === 4 ? "4+" : set.rir) : "",
                          targetText
                        ].filter(Boolean);
                        return `
                        <div
                          class="session-set-row ${
                            set.done
                              ? ""
                              : "not-done"
                          }"
                        >
                          <span class="session-set-index">
                            ${Number(
                              set.setNumber
                            ) || 0}세트
                            ${roleBadge}
                          </span>

                          <strong>
                            ${Number(
                              set.weight
                            ) || 0}kg × ${
                              Number(
                                set.reps
                              ) || 0
                            }회
                            ${metaParts.length > 0 ? `<small class="history-set-detail">${escapeHtml(metaParts.join(" · "))}</small>` : ""}
                          </strong>

                          <em class="session-set-status">
                            ${
                              set.done
                                ? "완료"
                                : "미완료"
                            }
                          </em>
                        </div>
                      `;
                      }
                    )
                    .join("")}
                </div>
              </div>
            `;
          }
        )
        .join("");
  }

  async function loadSessionDetail(
    sessionId
  ) {
    if (!sessionId) {
      return;
    }

    navigate?.("session-detail");

    if (
      !detailTitle ||
      !detailDate ||
      !detailDuration ||
      !detailSets ||
      !detailVolume ||
      !detailFatigue ||
      !detailExerciseCount ||
      !detailExerciseList
    ) {
      return;
    }

    detailTitle.textContent =
      "운동 기록";

    detailDate.textContent =
      "기록을 불러오고 있습니다.";

    detailDuration.textContent =
      "—";

    detailSets.textContent =
      "—";

    detailVolume.textContent =
      "—";

    detailFatigue.textContent =
      "—";

    resetScheduleDetail();
    if (detailProgramBanner) {
      detailProgramBanner.hidden = true;
      detailProgramBanner.innerHTML = "";
    }

    detailExerciseCount.textContent =
      "불러오는 중";

    detailExerciseList.setAttribute(
      "aria-busy",
      "true"
    );

    detailExerciseList.innerHTML = `
      <div class="card history-state">
        운동 기록을 불러오고 있습니다.
      </div>
    `;

    try {
      const historyApi =
        window.JYMLog.history;

      if (!historyApi) {
        throw new Error(
          "운동 기록 모듈을 찾을 수 없습니다."
        );
      }

      const session =
        await historyApi
          .loadWorkoutSessionById(
            sessionId
          );

      if (!session) {
        throw new Error(
          "운동 기록을 찾을 수 없습니다."
        );
      }

      renderSessionDetail(
        session
      );
    } catch (error) {
      console.error(
        "[JYM Log] 운동 상세 기록 불러오기 실패",
        error
      );

      detailDate.textContent =
        "기록을 불러오지 못했습니다.";

      detailExerciseCount.textContent =
        "오류";

      detailExerciseList.setAttribute(
        "aria-busy",
        "false"
      );

      detailExerciseList.innerHTML = `
        <div class="card history-state error">
          운동 상세 기록을 불러오지 못했습니다.<br>
          네트워크 연결을 확인한 뒤 다시 시도해 주세요.
        </div>
      `;
    }
  }

  function reset() {
    weekOffset = 0;
    visibleSessionCount = SESSIONS_PAGE_SIZE;
    selectedDateKey = null;
    sessionsCache = [];

    if (historyDateFilterBar) {
      historyDateFilterBar.hidden = true;
    }

    renderCalendar(
      sessionsCache
    );

    setProgressionHistoryLoading();
  }

  function attachEvents() {
    prevWeekBtn?.addEventListener(
      "click",
      () => {
        weekOffset -= 1;

        renderCalendar(
          sessionsCache
        );
      }
    );

    nextWeekBtn?.addEventListener(
      "click",
      () => {
        if (weekOffset >= 0) {
          return;
        }

        weekOffset += 1;

        renderCalendar(
          sessionsCache
        );
      }
    );

    todayBtn?.addEventListener(
      "click",
      () => {
        weekOffset = 0;

        renderCalendar(
          sessionsCache
        );
      }
    );

    detailBackBtn?.addEventListener(
      "click",
      () => {
        navigate?.("history");
      }
    );

    calendar?.addEventListener(
      "click",
      (event) => {
        const dayBtn = event.target.closest("[data-date-key]");
        if (!dayBtn || dayBtn.disabled || !calendar.contains(dayBtn)) {
          return;
        }
        const dateKey = dayBtn.dataset.dateKey;
        if (!dateKey) {
          return;
        }
        selectedDateKey = selectedDateKey === dateKey ? null : dateKey;
        visibleSessionCount = SESSIONS_PAGE_SIZE;
        renderCalendar(sessionsCache);
        renderSessions(sessionsCache);
      }
    );

    clearHistoryDateFilterBtn?.addEventListener(
      "click",
      () => {
        if (!selectedDateKey) {
          return;
        }
        selectedDateKey = null;
        visibleSessionCount = SESSIONS_PAGE_SIZE;
        renderCalendar(sessionsCache);
        renderSessions(sessionsCache);
      }
    );

    detailExerciseList?.addEventListener(
      "click",
      (event) => {
        const trendBtn = event.target.closest("[data-trend-exercise]");
        if (!trendBtn || !detailExerciseList.contains(trendBtn)) {
          return;
        }
        const exerciseName = trendBtn.dataset.trendExercise;
        if (!exerciseName) {
          return;
        }
        window.JYMLog.analysisUI?.selectExercise?.(exerciseName);
        navigate?.("analysis", { direction: "forward", scrollMode: "top" });
      }
    );

    sessionList?.addEventListener(
      "click",
      (event) => {
        const loadMoreBtn = event.target.closest("#historyLoadMoreBtn");
        if (loadMoreBtn && sessionList.contains(loadMoreBtn)) {
          visibleSessionCount += SESSIONS_PAGE_SIZE;
          renderSessions(sessionsCache);
          return;
        }

        const sessionCard =
          event.target.closest(
            "[data-session-id]"
          );

        if (
          !sessionCard ||
          !sessionList.contains(
            sessionCard
          )
        ) {
          return;
        }

        void loadSessionDetail(
          sessionCard.dataset
            .sessionId
        );
      }
    );


    window.addEventListener(
      "jym-log:routine-ready",
      () => {
        if (sessionsCache.length > 0) {
          renderProgressionHistory(
            sessionsCache
          );
        }
      }
    );
  }

  function initialize(options = {}) {
    if (initialized) {
      return;
    }

    navigate =
      typeof options.navigate ===
        "function"
        ? options.navigate
        : null;

    attachEvents();
    reset();
    initialized = true;
  }

  window.JYMLog.historyUI =
    Object.freeze({
      initialize,
      load,
      reset,
      loadSessionDetail
    });
})();

