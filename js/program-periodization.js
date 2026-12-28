(() => {
  window.JYMLog = window.JYMLog || {};

  const policyApi = window.JYMLog.progressionPolicy;

  const PROGRAM_SCHEMA_VERSION = 1;

  const BLOCK_TYPES = Object.freeze({
    powerbuilding: "파워빌딩",
    strength: "스트렝스",
    hypertrophy: "근비대",
    deload: "디로딩"
  });

  const VALID_BLOCK_TYPES = new Set(Object.keys(BLOCK_TYPES));

  const DELOAD_MODES = Object.freeze({
    intensity: "강도 완화",
    volume: "볼륨 축소",
    both: "강도·볼륨 완화"
  });

  const VALID_DELOAD_MODES = new Set(Object.keys(DELOAD_MODES));

  const DEFAULT_DELOAD_CONFIG = Object.freeze({
    mode: "both",
    intensityReductionPct: 12,
    volumeReductionSets: 1
  });

  function clampInteger(value, min, max, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function toFiniteNumber(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function roundWeight(value) {
    if (policyApi?.roundWeight) return policyApi.roundWeight(value);
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.round(Math.min(1000, Math.max(0, n)) * 100) / 100;
  }

  function snapWeight(rawWeight, exercise = {}) {
    if (policyApi?.snapWeightToEquipment) {
      return policyApi.snapWeightToEquipment(rawWeight, exercise);
    }
    const step = Number(exercise?.increment);
    const safeStep = Number.isFinite(step) && step > 0 ? step : 2.5;
    return roundWeight(Math.round(Math.max(0, toFiniteNumber(rawWeight, 0)) / safeStep) * safeStep);
  }

  function cloneData(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeBlockType(value, fallback = "powerbuilding") {
    const key = String(value || "").trim();
    return VALID_BLOCK_TYPES.has(key) ? key : fallback;
  }

  function normalizeDeloadConfig(rawConfig) {
    const src = rawConfig && typeof rawConfig === "object" ? rawConfig : {};
    const mode = VALID_DELOAD_MODES.has(src.mode)
      ? src.mode
      : DEFAULT_DELOAD_CONFIG.mode;
    const intensityReductionPct = clampInteger(
      src.intensityReductionPct ?? DEFAULT_DELOAD_CONFIG.intensityReductionPct,
      0,
      50,
      DEFAULT_DELOAD_CONFIG.intensityReductionPct
    );
    const volumeReductionSets = clampInteger(
      src.volumeReductionSets ?? DEFAULT_DELOAD_CONFIG.volumeReductionSets,
      0,
      5,
      DEFAULT_DELOAD_CONFIG.volumeReductionSets
    );
    return {
      mode,
      intensityReductionPct,
      volumeReductionSets
    };
  }

  function normalizeDeloadWeeks(rawWeeks, totalWeeks) {
    if (!Array.isArray(rawWeeks)) return [];
    const seen = new Set();
    const out = [];
    for (const w of rawWeeks) {
      const n = Number(w);
      if (!Number.isInteger(n) || n < 1 || n > totalWeeks || seen.has(n)) continue;
      seen.add(n);
      out.push(n);
    }
    return out.sort((a, b) => a - b);
  }

  function makeSlotKey(weekIndex, dayIndex) {
    return `w${weekIndex}-d${dayIndex}`;
  }

  function normalizeProgramDays(rawDays) {
    if (!Array.isArray(rawDays)) return [];
    return rawDays
      .map((day, index) => {
        const routineId = String(day?.routineId || "").trim();
        if (!routineId) return null;
        return {
          dayIndex: index,
          label: String(day?.label || `Day ${index + 1}`).trim() || `Day ${index + 1}`,
          routineId,
          routineName: String(day?.routineName || "").trim()
        };
      })
      .filter(Boolean)
      .map((day, index) => ({ ...day, dayIndex: index }));
  }

  function normalizeCompletedSlots(rawSlots, totalWeeks, totalDays) {
    if (!Array.isArray(rawSlots)) return [];
    const seen = new Set();
    const out = [];
    for (const slot of rawSlots) {
      if (!slot || typeof slot !== "object") continue;
      const weekIndex = Number(slot.weekIndex);
      const dayIndex = Number(slot.dayIndex);
      if (
        !Number.isInteger(weekIndex) ||
        weekIndex < 1 ||
        weekIndex > totalWeeks ||
        !Number.isInteger(dayIndex) ||
        dayIndex < 0 ||
        dayIndex >= totalDays
      ) {
        continue;
      }
      const key = makeSlotKey(weekIndex, dayIndex);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        weekIndex,
        dayIndex,
        sessionId: slot.sessionId ? String(slot.sessionId) : null,
        completedAtMillis: Number(slot.completedAtMillis) > 0 ? Number(slot.completedAtMillis) : null
      });
    }
    return out;
  }

  function isProgramDeloadActive(program, weekIndex = null) {
    if (!program || typeof program !== "object") {
      return { isDeload: false, source: null };
    }
    if (program.manualDeload === true) {
      return { isDeload: true, source: "manual" };
    }
    const targetWeek = Number.isInteger(Number(weekIndex)) && Number(weekIndex) >= 1
      ? Number(weekIndex)
      : Number(program.currentWeek) || 1;
    const deloadWeeks = Array.isArray(program.deloadWeeks) ? program.deloadWeeks : [];
    if (deloadWeeks.includes(targetWeek) || program.blockType === "deload") {
      return { isDeload: true, source: "scheduled" };
    }
    return { isDeload: false, source: null };
  }

  function normalizeProgram(raw) {
    if (!raw || typeof raw !== "object") return null;
    const id = String(raw.id || "").trim();
    const name = String(raw.name || "").trim();
    if (!id || !name) return null;

    const totalWeeks = clampInteger(raw.totalWeeks ?? 4, 1, 16, 4);
    const days = normalizeProgramDays(raw.days);
    if (days.length === 0) return null;

    const blockType = normalizeBlockType(raw.blockType, "powerbuilding");
    const deloadWeeks = normalizeDeloadWeeks(raw.deloadWeeks, totalWeeks);
    const deloadConfig = normalizeDeloadConfig(raw.deloadConfig);
    const currentWeek = clampInteger(raw.currentWeek ?? 1, 1, totalWeeks, 1);
    const currentDayIndex = clampInteger(raw.currentDayIndex ?? 0, 0, Math.max(0, days.length - 1), 0);
    const cycleCount = clampInteger(raw.cycleCount ?? 1, 1, 999, 1);
    const completedSlots = normalizeCompletedSlots(raw.completedSlots, totalWeeks, days.length);
    const weekNotes = {};
    if (raw.weekNotes && typeof raw.weekNotes === "object") {
      Object.entries(raw.weekNotes).forEach(([k, v]) => {
        const w = Number(k);
        const text = String(v || "").trim();
        if (Number.isInteger(w) && w >= 1 && w <= totalWeeks && text) {
          weekNotes[String(w)] = text;
        }
      });
    }

    return {
      schemaVersion: PROGRAM_SCHEMA_VERSION,
      id,
      name,
      templateId: raw.templateId ? String(raw.templateId) : null,
      blockType,
      totalWeeks,
      currentWeek,
      currentDayIndex,
      cycleCount,
      deloadWeeks,
      manualDeload: raw.manualDeload === true,
      deloadConfig,
      ...(Object.keys(weekNotes).length > 0 ? { weekNotes } : {}),
      days,
      completedSlots,
      createdAtMillis: Number(raw.createdAtMillis) > 0 ? Number(raw.createdAtMillis) : Date.now(),
      updatedAtMillis: Number(raw.updatedAtMillis) > 0 ? Number(raw.updatedAtMillis) : Date.now()
    };
  }

  function normalizeProgramList(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
      const normalized = normalizeProgram(item);
      if (!normalized || seen.has(normalized.id)) continue;
      seen.add(normalized.id);
      out.push(normalized);
    }
    return out;
  }

  function normalizeProgramContext(raw) {
    if (!raw || typeof raw !== "object") return null;
    const programId = String(raw.programId || "").trim();
    if (!programId) return null;
    const totalWeeks = clampInteger(raw.totalWeeks ?? 4, 1, 16, 4);
    const totalDays = clampInteger(raw.totalDays ?? 1, 1, 14, 1);
    const weekIndex = clampInteger(raw.weekIndex ?? 1, 1, totalWeeks, 1);
    const dayIndex = clampInteger(raw.dayIndex ?? 0, 0, Math.max(0, totalDays - 1), 0);
    const baseBlockType = normalizeBlockType(raw.baseBlockType ?? raw.blockType, "powerbuilding");
    const isDeload = raw.isDeload === true || raw.blockType === "deload";
    const blockType = isDeload ? "deload" : normalizeBlockType(raw.blockType, baseBlockType);
    const deloadSource = isDeload
      ? (raw.deloadSource === "manual" ? "manual" : "scheduled")
      : null;

    return {
      programId,
      programName: String(raw.programName || "").trim(),
      templateId: raw.templateId ? String(raw.templateId) : null,
      blockType,
      baseBlockType,
      weekIndex,
      totalWeeks,
      dayIndex,
      dayLabel: String(raw.dayLabel || `Day ${dayIndex + 1}`).trim(),
      totalDays,
      isDeload,
      deloadSource,
      deloadConfig: isDeload ? normalizeDeloadConfig(raw.deloadConfig) : null
    };
  }

  function getProgramProgress(program) {
    const normalized = normalizeProgram(program);
    if (!normalized) return null;
    const totalDays = normalized.days.length;
    const totalSlots = normalized.totalWeeks * totalDays;
    const completedCount = normalized.completedSlots.length;
    const percent = totalSlots > 0
      ? Math.min(100, Math.round((completedCount / totalSlots) * 100))
      : 0;
    const deloadInfo = isProgramDeloadActive(normalized, normalized.currentWeek);
    const nextDay = normalized.days[normalized.currentDayIndex] || normalized.days[0] || null;
    return {
      completedCount,
      totalSlots,
      percent,
      currentWeek: normalized.currentWeek,
      totalWeeks: normalized.totalWeeks,
      currentDayIndex: normalized.currentDayIndex,
      totalDays,
      cycleCount: normalized.cycleCount,
      isDeload: deloadInfo.isDeload,
      deloadSource: deloadInfo.source,
      nextDay
    };
  }

  function buildProgramContextForRoutine(program, routineId) {
    const normalized = normalizeProgram(program);
    if (!normalized || !routineId) return null;
    const targetId = String(routineId).trim();
    const matchedDay = normalized.days.find((d) => d.routineId === targetId);
    if (!matchedDay) return null;

    const deloadInfo = isProgramDeloadActive(normalized, normalized.currentWeek);
    return {
      programId: normalized.id,
      programName: normalized.name,
      templateId: normalized.templateId,
      blockType: deloadInfo.isDeload ? "deload" : normalized.blockType,
      baseBlockType: normalized.blockType,
      weekIndex: normalized.currentWeek,
      totalWeeks: normalized.totalWeeks,
      dayIndex: matchedDay.dayIndex,
      dayLabel: matchedDay.label,
      totalDays: normalized.days.length,
      isDeload: deloadInfo.isDeload,
      deloadSource: deloadInfo.source,
      deloadConfig: deloadInfo.isDeload ? cloneData(normalized.deloadConfig) : null
    };
  }

  function advanceProgramAfterSession(program, completedContext, sessionId = null, completedAtMillis = null) {
    const normalized = normalizeProgram(program);
    if (!normalized || !completedContext) return normalized;
    if (completedContext.programId !== normalized.id) return normalized;

    const totalDays = normalized.days.length;
    const weekIndex = clampInteger(completedContext.weekIndex ?? normalized.currentWeek, 1, normalized.totalWeeks, normalized.currentWeek);
    const dayIndex = clampInteger(completedContext.dayIndex ?? normalized.currentDayIndex, 0, Math.max(0, totalDays - 1), normalized.currentDayIndex);
    const slotKey = makeSlotKey(weekIndex, dayIndex);
    const alreadyRecorded = normalized.completedSlots.some(
      (slot) =>
        makeSlotKey(slot.weekIndex, slot.dayIndex) === slotKey ||
        (sessionId && slot.sessionId && slot.sessionId === sessionId)
    );
    if (alreadyRecorded) {
      return normalized;
    }

    const nextCompletedSlots = [
      ...normalized.completedSlots,
      {
        weekIndex,
        dayIndex,
        sessionId: sessionId ? String(sessionId) : null,
        completedAtMillis: Number(completedAtMillis) > 0 ? Number(completedAtMillis) : Date.now()
      }
    ];

    let nextWeek = normalized.currentWeek;
    let nextDayIndex = normalized.currentDayIndex;
    let nextCycleCount = normalized.cycleCount;
    let nextManualDeload = normalized.manualDeload;
    let rolledOver = false;
    let finalSlots = nextCompletedSlots;

    if (dayIndex + 1 < totalDays) {
      nextWeek = weekIndex;
      nextDayIndex = dayIndex + 1;
    } else if (weekIndex < normalized.totalWeeks) {
      nextWeek = weekIndex + 1;
      nextDayIndex = 0;
    } else {
      nextWeek = 1;
      nextDayIndex = 0;
      nextCycleCount = normalized.cycleCount + 1;
      nextManualDeload = false;
      finalSlots = [];
      rolledOver = true;
    }

    return {
      ...normalized,
      currentWeek: nextWeek,
      currentDayIndex: nextDayIndex,
      cycleCount: nextCycleCount,
      manualDeload: nextManualDeload,
      completedSlots: finalSlots,
      rolledOver,
      updatedAtMillis: Date.now()
    };
  }

  function applyDeloadToExercise(exercise, rawDeloadConfig = null) {
    if (!exercise || typeof exercise !== "object") return exercise;
    const config = normalizeDeloadConfig(rawDeloadConfig);
    const reduceIntensity = config.mode === "intensity" || config.mode === "both";
    const reduceVolume = config.mode === "volume" || config.mode === "both";
    const factor = reduceIntensity ? Math.max(0.5, 1 - config.intensityReductionPct / 100) : 1;

    const cloned = cloneData(exercise);

    if (cloned.setMode === "per-set" && Array.isArray(cloned.setPlans) && cloned.setPlans.length > 0) {
      let nextPlans = cloned.setPlans.map((plan) => ({
        ...plan,
        link: plan.link ? { ...plan.link } : null
      }));

      // 1) 볼륨 축소: 워밍업 유지, 작업/백오프 세트에서 우선 축소 (최소 1개 작업/탑세트 보장)
      if (reduceVolume && config.volumeReductionSets > 0) {
        let toRemove = config.volumeReductionSets;
        while (toRemove > 0) {
          const nonWarmup = nextPlans
            .map((p, idx) => ({ p, idx }))
            .filter(({ p }) => p.kind !== "warmup");
          if (nonWarmup.length <= 1) break;

          // 백오프 -> 일반 본세트 -> 탑세트 순으로 뒤에서부터 제거
          const backoffCandidates = nonWarmup.filter(({ p }) => p.kind === "backoff");
          const workCandidates = nonWarmup.filter(({ p }) => p.kind === "work");
          const targetList =
            backoffCandidates.length > 0
              ? backoffCandidates
              : (workCandidates.length > 0 ? workCandidates : nonWarmup);
          const victim = targetList[targetList.length - 1];
          // driver가 삭제되어 링크가 끊기는 일 방지: 비-드라이버 우선
          const nonDriverNonWarmup = nonWarmup.filter(({ p }) => p.progressionRole !== "driver");
          const removeIdx =
            victim.p.progressionRole === "driver" && nonDriverNonWarmup.length > 0
              ? nonDriverNonWarmup[nonDriverNonWarmup.length - 1].idx
              : victim.idx;
          nextPlans.splice(removeIdx, 1);
          toRemove -= 1;
        }
      }

      // 2) 강도 완화: 비연동(driver/independent) 중량 감량 후 장비 스냅 -> linked 재계산
      if (reduceIntensity && config.intensityReductionPct > 0) {
        nextPlans = nextPlans.map((plan) => {
          if (plan.link) {
            return plan;
          }
          const reduced = snapWeight(plan.targetWeight * factor, cloned);
          return {
            ...plan,
            targetWeight: reduced
          };
        });
        if (policyApi?.resolveLinkedSetPlans) {
          nextPlans = policyApi.resolveLinkedSetPlans(nextPlans, cloned);
        }
      }

      const rep = policyApi?.getRepresentativeSetPlan
        ? (policyApi.getRepresentativeSetPlan(nextPlans) || nextPlans[0])
        : nextPlans[0];

      cloned.setPlans = nextPlans;
      cloned.sets = nextPlans.length;
      if (cloned.progressionPolicy && Array.isArray(cloned.progressionPolicy.stages)) {
        cloned.progressionPolicy.stages = cloned.progressionPolicy.stages.map((stage) => ({
          ...stage,
          setTargets: Array.isArray(stage.setTargets)
            ? stage.setTargets.slice(0, nextPlans.length)
            : stage.setTargets
        }));
      }
      if (rep) {
        cloned.weight = rep.targetWeight;
        cloned.min = rep.minReps;
        cloned.max = rep.maxReps;
      }
      return cloned;
    }

    // Uniform 모드
    if (reduceIntensity && config.intensityReductionPct > 0 && Number(cloned.weight) > 0) {
      cloned.weight = snapWeight(Number(cloned.weight) * factor, cloned);
    }

    if (reduceVolume && config.volumeReductionSets > 0) {
      const currentSets = Math.max(1, Math.floor(Number(cloned.sets) || 1));
      const nextSets = Math.max(1, currentSets - config.volumeReductionSets);
      cloned.sets = nextSets;
      if (Array.isArray(cloned.setTargets) && cloned.setTargets.length > nextSets) {
        cloned.setTargets = cloned.setTargets.slice(0, nextSets);
      }
      if (Array.isArray(cloned.plannedReps) && cloned.plannedReps.length > nextSets) {
        cloned.plannedReps = cloned.plannedReps.slice(0, nextSets);
      }
      if (cloned.progressionPolicy && Array.isArray(cloned.progressionPolicy.stages)) {
        cloned.progressionPolicy.stages = cloned.progressionPolicy.stages.map((stage) => ({
          ...stage,
          setTargets: Array.isArray(stage.setTargets)
            ? stage.setTargets.slice(0, nextSets)
            : stage.setTargets
        }));
      }
    }

    return cloned;
  }

  function applyDeloadToExercises(exercises, rawDeloadConfig = null) {
    if (!Array.isArray(exercises)) return [];
    return exercises.map((exercise) => applyDeloadToExercise(exercise, rawDeloadConfig));
  }

  function makePerSetExercise({
    templateId,
    name,
    icon,
    equipment,
    primaryBodyPart,
    goal,
    weight,
    min,
    max,
    rest,
    increment,
    preset,
    totalSets,
    backoffBasis = "planned"
  }) {
    const base = {
      templateId,
      name,
      icon,
      equipment,
      primaryBodyPart,
      source: "builtin",
      goal,
      type: min === max ? "고정 반복형" : "반복 범위형",
      weight,
      sets: totalSets,
      min,
      max,
      rest,
      increment,
      incrementKind: "direct",
      previous: "이전 기록 없음",
      progressionPolicy: {
        schemaVersion: 1,
        strategy: min === max ? "load" : "rep-range",
        enabled: true,
        requiredSuccesses: 2,
        resetStageIndex: 0
      }
    };
    const setPlans = policyApi?.buildSetPlanPreset
      ? policyApi.buildSetPlanPreset(preset, base, { basis: backoffBasis })
      : null;
    if (setPlans && setPlans.length > 0) {
      const rep = policyApi.getRepresentativeSetPlan(setPlans) || setPlans[0];
      return {
        ...base,
        setMode: "per-set",
        setPlans,
        weight: rep.targetWeight,
        sets: setPlans.length,
        min: rep.minReps,
        max: rep.maxReps
      };
    }
    return base;
  }

  function makeUniformExercise({
    templateId,
    name,
    icon,
    equipment,
    primaryBodyPart,
    goal,
    weight,
    sets,
    min,
    max,
    rest,
    increment
  }) {
    const strategy = min === max ? "load" : "rep-range";
    return {
      templateId,
      name,
      icon,
      equipment,
      primaryBodyPart,
      source: "builtin",
      goal,
      type: strategy === "load" ? "고정 반복형" : "반복 범위형",
      weight,
      sets,
      min,
      max,
      rest,
      increment,
      incrementKind: "direct",
      previous: "이전 기록 없음",
      setMode: "uniform",
      progressionPolicy: {
        schemaVersion: 1,
        strategy,
        enabled: true,
        requiredSuccesses: 2,
        resetStageIndex: 0
      }
    };
  }

  const PROGRAM_TEMPLATES = Object.freeze([
    {
      id: "powerbuilding-4day-ul",
      name: "4일 상하체 파워빌딩",
      summary: "탑세트·백오프 스트렝스 + 근비대 볼륨 · 4주(4주차 디로딩)",
      blockType: "powerbuilding",
      totalWeeks: 4,
      deloadWeeks: [4],
      deloadConfig: {
        mode: "both",
        intensityReductionPct: 12,
        volumeReductionSets: 1
      },
      days: [
        {
          label: "Day 1 · 상체 A",
          routineName: "파워빌딩 상체 A",
          description: "벤치프레스 탑세트·백오프 중심 상체",
          exercises: () => [
            makePerSetExercise({
              templateId: "bench-press",
              name: "벤치프레스",
              icon: "B",
              equipment: "barbell",
              primaryBodyPart: "chest",
              goal: "powerbuilding",
              weight: 80,
              min: 5,
              max: 5,
              rest: 180,
              increment: 2.5,
              preset: "warmup-top-backoff-15",
              totalSets: 5
            }),
            makeUniformExercise({
              templateId: "barbell-row",
              name: "바벨 로우",
              icon: "R",
              equipment: "barbell",
              primaryBodyPart: "back",
              goal: "powerbuilding",
              weight: 60,
              sets: 4,
              min: 6,
              max: 8,
              rest: 150,
              increment: 2.5
            }),
            makeUniformExercise({
              templateId: "incline-bench-press",
              name: "인클라인 벤치프레스",
              icon: "I",
              equipment: "dumbbell",
              primaryBodyPart: "chest",
              goal: "hypertrophy",
              weight: 22,
              sets: 3,
              min: 8,
              max: 12,
              rest: 120,
              increment: 2
            }),
            makeUniformExercise({
              templateId: "triceps-pushdown",
              name: "트라이셉스 푸시다운",
              icon: "T",
              equipment: "cable",
              primaryBodyPart: "triceps",
              goal: "hypertrophy",
              weight: 25,
              sets: 3,
              min: 10,
              max: 15,
              rest: 90,
              increment: 2.5
            })
          ]
        },
        {
          label: "Day 2 · 하체 A",
          routineName: "파워빌딩 하체 A",
          description: "스쿼트 탑세트·백오프 중심 하체",
          exercises: () => [
            makePerSetExercise({
              templateId: "back-squat",
              name: "백 스쿼트",
              icon: "S",
              equipment: "barbell",
              primaryBodyPart: "legs",
              goal: "powerbuilding",
              weight: 100,
              min: 5,
              max: 5,
              rest: 210,
              increment: 2.5,
              preset: "warmup-top-backoff-15",
              totalSets: 5
            }),
            makeUniformExercise({
              templateId: "romanian-deadlift",
              name: "루마니안 데드리프트",
              icon: "D",
              equipment: "barbell",
              primaryBodyPart: "legs",
              goal: "powerbuilding",
              weight: 80,
              sets: 3,
              min: 8,
              max: 10,
              rest: 150,
              increment: 2.5
            }),
            makeUniformExercise({
              templateId: "leg-extension",
              name: "레그 익스텐션",
              icon: "L",
              equipment: "machine",
              primaryBodyPart: "legs",
              goal: "hypertrophy",
              weight: 45,
              sets: 3,
              min: 10,
              max: 15,
              rest: 90,
              increment: 5
            }),
            makeUniformExercise({
              templateId: "calf-raise",
              name: "카프 레이즈",
              icon: "C",
              equipment: "machine",
              primaryBodyPart: "legs",
              goal: "hypertrophy",
              weight: 50,
              sets: 3,
              min: 12,
              max: 15,
              rest: 60,
              increment: 5
            })
          ]
        },
        {
          label: "Day 3 · 상체 B",
          routineName: "파워빌딩 상체 B",
          description: "오버헤드 프레스 탑세트·백오프 + 등/어깨/팔",
          exercises: () => [
            makePerSetExercise({
              templateId: "overhead-press",
              name: "오버헤드 프레스",
              icon: "O",
              equipment: "barbell",
              primaryBodyPart: "shoulders",
              goal: "powerbuilding",
              weight: 50,
              min: 5,
              max: 5,
              rest: 180,
              increment: 2.5,
              preset: "top-backoff-10",
              totalSets: 4
            }),
            makeUniformExercise({
              templateId: "lat-pulldown",
              name: "랫 풀다운",
              icon: "P",
              equipment: "cable",
              primaryBodyPart: "back",
              goal: "hypertrophy",
              weight: 50,
              sets: 4,
              min: 8,
              max: 12,
              rest: 120,
              increment: 5
            }),
            makeUniformExercise({
              templateId: "lateral-raise",
              name: "레터럴 레이즈",
              icon: "R",
              equipment: "dumbbell",
              primaryBodyPart: "shoulders",
              goal: "hypertrophy",
              weight: 8,
              sets: 3,
              min: 12,
              max: 15,
              rest: 60,
              increment: 1
            }),
            makeUniformExercise({
              templateId: "biceps-curl",
              name: "바벨 컬",
              icon: "A",
              equipment: "barbell",
              primaryBodyPart: "biceps",
              goal: "hypertrophy",
              weight: 25,
              sets: 3,
              min: 10,
              max: 12,
              rest: 90,
              increment: 2.5
            })
          ]
        },
        {
          label: "Day 4 · 하체 B",
          routineName: "파워빌딩 하체 B",
          description: "데드리프트 탑세트·백오프 + 하체 보조",
          exercises: () => [
            makePerSetExercise({
              templateId: "deadlift",
              name: "데드리프트",
              icon: "D",
              equipment: "barbell",
              primaryBodyPart: "legs",
              goal: "powerbuilding",
              weight: 120,
              min: 5,
              max: 5,
              rest: 240,
              increment: 2.5,
              preset: "warmup-top-backoff-15",
              totalSets: 5
            }),
            makeUniformExercise({
              templateId: "leg-press",
              name: "레그 프레스",
              icon: "L",
              equipment: "plate-loaded",
              primaryBodyPart: "legs",
              goal: "hypertrophy",
              weight: 140,
              sets: 3,
              min: 10,
              max: 12,
              rest: 120,
              increment: 5
            }),
            makeUniformExercise({
              templateId: "leg-curl",
              name: "레그 컬",
              icon: "C",
              equipment: "machine",
              primaryBodyPart: "legs",
              goal: "hypertrophy",
              weight: 35,
              sets: 3,
              min: 10,
              max: 15,
              rest: 90,
              increment: 5
            }),
            makeUniformExercise({
              templateId: "hanging-leg-raise",
              name: "행잉 레그 레이즈",
              icon: "H",
              equipment: "bodyweight",
              primaryBodyPart: "core",
              goal: "hypertrophy",
              weight: 0,
              sets: 3,
              min: 10,
              max: 15,
              rest: 60,
              increment: 2.5
            })
          ]
        }
      ]
    },
    {
      id: "strength-3day-fb",
      name: "3일 전신 스트렝스",
      summary: "3대 운동 탑세트·백오프 집중 · 4주(4주차 강도 -15% 디로딩)",
      blockType: "strength",
      totalWeeks: 4,
      deloadWeeks: [4],
      deloadConfig: {
        mode: "intensity",
        intensityReductionPct: 15,
        volumeReductionSets: 0
      },
      days: [
        {
          label: "Day 1 · 전신 A",
          routineName: "스트렝스 전신 A",
          description: "스쿼트·벤치프레스 탑세트·백오프 + 로우",
          exercises: () => [
            makePerSetExercise({
              templateId: "back-squat",
              name: "백 스쿼트",
              icon: "S",
              equipment: "barbell",
              primaryBodyPart: "legs",
              goal: "strength",
              weight: 100,
              min: 5,
              max: 5,
              rest: 210,
              increment: 2.5,
              preset: "warmup-top-backoff-15",
              totalSets: 5
            }),
            makePerSetExercise({
              templateId: "bench-press",
              name: "벤치프레스",
              icon: "B",
              equipment: "barbell",
              primaryBodyPart: "chest",
              goal: "strength",
              weight: 80,
              min: 5,
              max: 5,
              rest: 180,
              increment: 2.5,
              preset: "top-backoff-10",
              totalSets: 4
            }),
            makeUniformExercise({
              templateId: "barbell-row",
              name: "바벨 로우",
              icon: "R",
              equipment: "barbell",
              primaryBodyPart: "back",
              goal: "strength",
              weight: 60,
              sets: 4,
              min: 5,
              max: 5,
              rest: 150,
              increment: 2.5
            })
          ]
        },
        {
          label: "Day 2 · 전신 B",
          routineName: "스트렝스 전신 B",
          description: "데드리프트 탑세트·백오프 + OHP + 풀다운",
          exercises: () => [
            makePerSetExercise({
              templateId: "deadlift",
              name: "데드리프트",
              icon: "D",
              equipment: "barbell",
              primaryBodyPart: "legs",
              goal: "strength",
              weight: 120,
              min: 5,
              max: 5,
              rest: 240,
              increment: 2.5,
              preset: "warmup-top-backoff-15",
              totalSets: 5
            }),
            makeUniformExercise({
              templateId: "overhead-press",
              name: "오버헤드 프레스",
              icon: "O",
              equipment: "barbell",
              primaryBodyPart: "shoulders",
              goal: "strength",
              weight: 50,
              sets: 4,
              min: 5,
              max: 5,
              rest: 180,
              increment: 2.5
            }),
            makeUniformExercise({
              templateId: "lat-pulldown",
              name: "랫 풀다운",
              icon: "P",
              equipment: "cable",
              primaryBodyPart: "back",
              goal: "strength",
              weight: 55,
              sets: 3,
              min: 6,
              max: 8,
              rest: 120,
              increment: 5
            })
          ]
        },
        {
          label: "Day 3 · 전신 C",
          routineName: "스트렝스 전신 C",
          description: "볼륨 스쿼트 + 인클라인 + 루마니안 데드리프트",
          exercises: () => [
            makeUniformExercise({
              templateId: "back-squat",
              name: "백 스쿼트",
              icon: "S",
              equipment: "barbell",
              primaryBodyPart: "legs",
              goal: "strength",
              weight: 90,
              sets: 3,
              min: 5,
              max: 5,
              rest: 180,
              increment: 2.5
            }),
            makeUniformExercise({
              templateId: "incline-bench-press",
              name: "인클라인 벤치프레스",
              icon: "I",
              equipment: "barbell",
              primaryBodyPart: "chest",
              goal: "strength",
              weight: 60,
              sets: 4,
              min: 6,
              max: 8,
              rest: 150,
              increment: 2.5
            }),
            makeUniformExercise({
              templateId: "romanian-deadlift",
              name: "루마니안 데드리프트",
              icon: "D",
              equipment: "barbell",
              primaryBodyPart: "legs",
              goal: "strength",
              weight: 80,
              sets: 3,
              min: 6,
              max: 8,
              rest: 150,
              increment: 2.5
            })
          ]
        }
      ]
    },
    {
      id: "hypertrophy-4day-ul",
      name: "4일 근비대 4주 블록",
      summary: "반복 범위 이중 점진 상·하체 4분할 · 4주(4주차 -10% 디로딩)",
      blockType: "hypertrophy",
      totalWeeks: 4,
      deloadWeeks: [4],
      deloadConfig: {
        mode: "both",
        intensityReductionPct: 10,
        volumeReductionSets: 1
      },
      days: [
        {
          label: "Day 1 · 상체 A",
          routineName: "근비대 상체 A",
          description: "가슴·등 볼륨 중심 상체",
          exercises: () => [
            makeUniformExercise({
              templateId: "incline-bench-press",
              name: "인클라인 벤치프레스",
              icon: "I",
              equipment: "dumbbell",
              primaryBodyPart: "chest",
              goal: "hypertrophy",
              weight: 22,
              sets: 4,
              min: 8,
              max: 12,
              rest: 120,
              increment: 2
            }),
            makeUniformExercise({
              templateId: "seated-row",
              name: "시티드 로우",
              icon: "R",
              equipment: "cable",
              primaryBodyPart: "back",
              goal: "hypertrophy",
              weight: 50,
              sets: 4,
              min: 8,
              max: 12,
              rest: 120,
              increment: 5
            }),
            makeUniformExercise({
              templateId: "chest-fly",
              name: "체스트 플라이",
              icon: "F",
              equipment: "machine",
              primaryBodyPart: "chest",
              goal: "hypertrophy",
              weight: 35,
              sets: 3,
              min: 10,
              max: 15,
              rest: 90,
              increment: 5
            }),
            makeUniformExercise({
              templateId: "triceps-pushdown",
              name: "트라이셉스 푸시다운",
              icon: "T",
              equipment: "cable",
              primaryBodyPart: "triceps",
              goal: "hypertrophy",
              weight: 25,
              sets: 3,
              min: 10,
              max: 15,
              rest: 90,
              increment: 2.5
            })
          ]
        },
        {
          label: "Day 2 · 하체 A",
          routineName: "근비대 하체 A",
          description: "대퇴사두·종아리 볼륨 중심 하체",
          exercises: () => [
            makeUniformExercise({
              templateId: "leg-press",
              name: "레그 프레스",
              icon: "L",
              equipment: "plate-loaded",
              primaryBodyPart: "legs",
              goal: "hypertrophy",
              weight: 140,
              sets: 4,
              min: 8,
              max: 12,
              rest: 150,
              increment: 5
            }),
            makeUniformExercise({
              templateId: "romanian-deadlift",
              name: "루마니안 데드리프트",
              icon: "D",
              equipment: "barbell",
              primaryBodyPart: "legs",
              goal: "hypertrophy",
              weight: 70,
              sets: 3,
              min: 8,
              max: 12,
              rest: 120,
              increment: 2.5
            }),
            makeUniformExercise({
              templateId: "leg-extension",
              name: "레그 익스텐션",
              icon: "L",
              equipment: "machine",
              primaryBodyPart: "legs",
              goal: "hypertrophy",
              weight: 45,
              sets: 3,
              min: 12,
              max: 15,
              rest: 90,
              increment: 5
            }),
            makeUniformExercise({
              templateId: "calf-raise",
              name: "카프 레이즈",
              icon: "C",
              equipment: "machine",
              primaryBodyPart: "legs",
              goal: "hypertrophy",
              weight: 50,
              sets: 4,
              min: 12,
              max: 15,
              rest: 60,
              increment: 5
            })
          ]
        },
        {
          label: "Day 3 · 상체 B",
          routineName: "근비대 상체 B",
          description: "어깨·등 너비·이두 볼륨 중심 상체",
          exercises: () => [
            makeUniformExercise({
              templateId: "shoulder-press",
              name: "숄더 프레스",
              icon: "O",
              equipment: "dumbbell",
              primaryBodyPart: "shoulders",
              goal: "hypertrophy",
              weight: 16,
              sets: 4,
              min: 8,
              max: 12,
              rest: 120,
              increment: 2
            }),
            makeUniformExercise({
              templateId: "lat-pulldown",
              name: "랫 풀다운",
              icon: "P",
              equipment: "cable",
              primaryBodyPart: "back",
              goal: "hypertrophy",
              weight: 50,
              sets: 4,
              min: 8,
              max: 12,
              rest: 120,
              increment: 5
            }),
            makeUniformExercise({
              templateId: "lateral-raise",
              name: "레터럴 레이즈",
              icon: "R",
              equipment: "dumbbell",
              primaryBodyPart: "shoulders",
              goal: "hypertrophy",
              weight: 8,
              sets: 4,
              min: 12,
              max: 15,
              rest: 60,
              increment: 1
            }),
            makeUniformExercise({
              templateId: "hammer-curl",
              name: "해머 컬",
              icon: "A",
              equipment: "dumbbell",
              primaryBodyPart: "biceps",
              goal: "hypertrophy",
              weight: 10,
              sets: 3,
              min: 10,
              max: 15,
              rest: 90,
              increment: 2
            })
          ]
        },
        {
          label: "Day 4 · 하체 B",
          routineName: "근비대 하체 B",
          description: "후면사슬·복부 볼륨 중심 하체",
          exercises: () => [
            makeUniformExercise({
              templateId: "front-squat",
              name: "프론트 스쿼트",
              icon: "S",
              equipment: "barbell",
              primaryBodyPart: "legs",
              goal: "hypertrophy",
              weight: 70,
              sets: 4,
              min: 8,
              max: 10,
              rest: 150,
              increment: 2.5
            }),
            makeUniformExercise({
              templateId: "hip-thrust",
              name: "힙 쓰러스트",
              icon: "H",
              equipment: "barbell",
              primaryBodyPart: "legs",
              goal: "hypertrophy",
              weight: 80,
              sets: 3,
              min: 10,
              max: 12,
              rest: 120,
              increment: 2.5
            }),
            makeUniformExercise({
              templateId: "leg-curl",
              name: "레그 컬",
              icon: "C",
              equipment: "machine",
              primaryBodyPart: "legs",
              goal: "hypertrophy",
              weight: 35,
              sets: 3,
              min: 10,
              max: 15,
              rest: 90,
              increment: 5
            }),
            makeUniformExercise({
              templateId: "hanging-leg-raise",
              name: "행잉 레그 레이즈",
              icon: "H",
              equipment: "bodyweight",
              primaryBodyPart: "core",
              goal: "hypertrophy",
              weight: 0,
              sets: 3,
              min: 10,
              max: 15,
              rest: 60,
              increment: 2.5
            })
          ]
        }
      ]
    }
  ]);

  function getTemplates() {
    return PROGRAM_TEMPLATES.map((tpl) => ({
      id: tpl.id,
      name: tpl.name,
      summary: tpl.summary,
      blockType: tpl.blockType,
      totalWeeks: tpl.totalWeeks,
      deloadWeeks: [...tpl.deloadWeeks],
      deloadConfig: { ...tpl.deloadConfig },
      dayCount: tpl.days.length,
      dayLabels: tpl.days.map((d) => d.label)
    }));
  }

  function getTemplateById(templateId) {
    return PROGRAM_TEMPLATES.find((tpl) => tpl.id === templateId) || null;
  }

  function buildTemplateRoutineSpecs(templateId) {
    const template = getTemplateById(templateId);
    if (!template) {
      throw new Error("선택한 프로그램 템플릿을 찾을 수 없습니다.");
    }
    return {
      template: {
        id: template.id,
        name: template.name,
        summary: template.summary,
        blockType: template.blockType,
        totalWeeks: template.totalWeeks,
        deloadWeeks: [...template.deloadWeeks],
        deloadConfig: { ...template.deloadConfig }
      },
      days: template.days.map((day, index) => ({
        dayIndex: index,
        label: day.label,
        routineName: day.routineName,
        description: day.description,
        exercises: day.exercises()
      }))
    };
  }

  function getDeloadSummaryText(deloadConfig) {
    const cfg = normalizeDeloadConfig(deloadConfig);
    const parts = [];
    if ((cfg.mode === "intensity" || cfg.mode === "both") && cfg.intensityReductionPct > 0) {
      parts.push(`중량 -${cfg.intensityReductionPct}%`);
    }
    if ((cfg.mode === "volume" || cfg.mode === "both") && cfg.volumeReductionSets > 0) {
      parts.push(`세트 -${cfg.volumeReductionSets}`);
    }
    return parts.length > 0 ? parts.join(" · ") : "강도·볼륨 유지";
  }

  window.JYMLog.programPeriodization = Object.freeze({
    schemaVersion: PROGRAM_SCHEMA_VERSION,
    BLOCK_TYPES,
    DELOAD_MODES,
    DEFAULT_DELOAD_CONFIG,
    normalizeBlockType,
    normalizeDeloadConfig,
    normalizeProgram,
    normalizeProgramList,
    normalizeProgramContext,
    isProgramDeloadActive,
    getProgramProgress,
    buildProgramContextForRoutine,
    advanceProgramAfterSession,
    applyDeloadToExercise,
    applyDeloadToExercises,
    getTemplates,
    getTemplateById,
    buildTemplateRoutineSpecs,
    getDeloadSummaryText
  });
})();
