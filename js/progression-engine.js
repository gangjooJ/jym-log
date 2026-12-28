(() => {
  window.JYMLog = window.JYMLog || {};

  const policyApi =
    window.JYMLog.progressionPolicy;

  if (!policyApi) {
    throw new Error(
      "진행 정책 모듈을 불러오지 못했습니다."
    );
  }

  const LEGACY_REQUIRED_SUCCESSES = 2;

  function toFiniteNumber(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function normalizeName(value) {
    return String(value || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
  }

  function formatNumber(value) {
    const number = toFiniteNumber(value);
    return Number.isInteger(number)
      ? String(number)
      : String(Math.round(number * 100) / 100);
  }

  function arraysEqual(first, second) {
    if (
      !Array.isArray(first) ||
      !Array.isArray(second) ||
      first.length !== second.length
    ) {
      return false;
    }

    return first.every(
      (value, index) =>
        Number(value) === Number(second[index])
    );
  }

  function formatTarget(target) {
    const successTargets =
      Array.isArray(target?.successSetTargets)
        ? target.successSetTargets
        : [];

    const uniform =
      successTargets.length > 0 &&
      successTargets.every(
        (value) =>
          Number(value) ===
          Number(successTargets[0])
      );

    if (
      target?.strategy === "rep-range"
    ) {
      return (
        `${formatNumber(target.weight)}kg · ` +
        `${target.setCount} × ` +
        `${target.minReps}–${target.maxReps}`
      );
    }

    if (uniform) {
      return (
        `${formatNumber(target.weight)}kg · ` +
        `${target.setCount} × ${successTargets[0]}`
      );
    }

    return (
      `${formatNumber(target?.weight)}kg · ` +
      successTargets.join(" / ")
    );
  }

  function buildExerciseModel(
    exercise,
    exerciseIndex = 0
  ) {
    const routineId =
      exercise?.routineId ||
      window.JYMLog.routines
        ?.activeRoutine?.id ||
      "main";

    const normalizedExercise =
      policyApi.normalizeRoutineExercise(
        exercise,
        {
          routineId,
          index: exerciseIndex
        }
      );

    return {
      exercise: normalizedExercise,
      exerciseId: normalizedExercise.id,
      routineExerciseId:
        normalizedExercise.routineExerciseId,
      exerciseName:
        normalizedExercise.name,
      normalizedName:
        normalizeName(
          normalizedExercise.name
        ),
      policy:
        normalizedExercise.progressionPolicy,
      progressionState:
        normalizedExercise.progressionState,
      target:
        policyApi.getCurrentTarget(
          normalizedExercise,
          normalizedExercise
            .progressionPolicy,
          normalizedExercise
            .progressionState
        ),
      increment:
        normalizedExercise.increment
    };
  }

  function buildSessionModel(
    exerciseResult,
    fallbackExercise,
    exerciseIndex = 0
  ) {
    const snapshot =
      exerciseResult
        ?.progressionSnapshot;

    if (
      snapshot?.policy &&
      snapshot?.target
    ) {
      const fallbackModel =
        buildExerciseModel(
          fallbackExercise || {},
          exerciseIndex
        );

      const exercise = {
        ...fallbackModel.exercise,
        incrementKind: snapshot.incrementKind || "direct",
        availableWeights: snapshot.availableWeights,
        equipment: exerciseResult?.equipment || fallbackModel.exercise.equipment,
        id:
          snapshot.exerciseId ||
          exerciseResult?.exerciseId ||
          fallbackModel.exercise.id,
        routineId:
          snapshot.routineId ||
          fallbackModel.exercise.routineId,
        routineExerciseId:
          snapshot.routineExerciseId ||
          exerciseResult?.routineExerciseId ||
          fallbackModel.exercise
            .routineExerciseId,
        name:
          exerciseResult?.name ||
          fallbackModel.exercise.name,
        weight:
          toFiniteNumber(
            snapshot.target.weight,
            fallbackModel.exercise.weight
          ),
        increment:
          toFiniteNumber(
            snapshot.increment,
            fallbackModel.increment
          ),
        sets:
          snapshot.target.setCount,
        min:
          snapshot.target.minReps,
        max:
          snapshot.target.maxReps,
        progressionPolicy:
          snapshot.policy,
        progressionState:
          snapshot.state
      };

      return {
        exercise,
        exerciseId:
          String(exercise.id || ""),
        routineExerciseId:
          String(
            exercise.routineExerciseId || ""
          ),
        exerciseName:
          String(exercise.name || "운동"),
        normalizedName:
          normalizeName(exercise.name),
        policy:
          policyApi.normalizePolicy(
            exercise,
            snapshot.policy
          ),
        progressionState:
          policyApi.normalizeState(
            snapshot.policy,
            snapshot.state
          ),
        target: {
          ...snapshot.target,
          inputSetTargets:
            policyApi.normalizeSetTargets(
              snapshot.target
                .inputSetTargets ??
              exerciseResult?.target
                ?.setTargets,
              [snapshot.target.minReps || 1]
            ),
          successSetTargets:
            policyApi.normalizeSetTargets(
              snapshot.target
                .successSetTargets ??
              exerciseResult?.target
                ?.successSetTargets,
              [snapshot.target.maxReps || 1]
            )
        },
        increment:
          toFiniteNumber(
            snapshot.increment,
            fallbackModel.increment
          )
      };
    }

    const target =
      exerciseResult?.target || {};

    const legacyExercise = {
      ...(fallbackExercise || {}),
      id:
        exerciseResult?.exerciseId ||
        fallbackExercise?.id ||
        `exercise-${exerciseIndex + 1}`,
      routineExerciseId:
        exerciseResult?.routineExerciseId ||
        fallbackExercise?.routineExerciseId,
      name:
        exerciseResult?.name ||
        fallbackExercise?.name ||
        "운동",
      type:
        exerciseResult?.type ||
        fallbackExercise?.type ||
        "반복 범위형",
      weight:
        toFiniteNumber(
          target.weight,
          exerciseResult?.sets?.[0]
            ?.weight
        ),
      sets:
        target.sets ||
        exerciseResult?.sets?.length ||
        1,
      min:
        target.minReps || 1,
      max:
        target.maxReps ||
        target.minReps || 1,
      increment:
        fallbackExercise?.increment ||
        2.5
    };

    return buildExerciseModel(
      legacyExercise,
      exerciseIndex
    );
  }

  function isSameTarget(first, second) {
    if (!first || !second) {
      return false;
    }

    if (
      first.routineExerciseId &&
      second.routineExerciseId &&
      first.routineExerciseId !==
        second.routineExerciseId
    ) {
      return false;
    }

    return (
      JSON.stringify(first.exercise.availableWeights) === JSON.stringify(second.exercise.availableWeights) &&
      (!first.exercise.availableWeights || first.exercise.equipment === second.exercise.equipment) &&
      Number(first.target.weight) ===
        Number(second.target.weight) &&
      first.target.strategy ===
        second.target.strategy &&
      Number(first.target.stageIndex) ===
        Number(second.target.stageIndex) &&
      (first.policy.recommendationMode ?? "legacy") === (second.policy.recommendationMode ?? "legacy") &&
      first.policy.requiredSuccesses ===
        second.policy.requiredSuccesses &&
      arraysEqual(
        first.target.successSetTargets,
        second.target.successSetTargets
      )
    );
  }

  function findSessionExercise(
    session,
    exercise,
    exerciseIndex
  ) {
    const results =
      Array.isArray(session?.exercises)
        ? session.exercises
        : [];

    const routineExerciseId =
      String(
        exercise?.routineExerciseId || ""
      );

    if (routineExerciseId) {
      const match = results.find(
        (result) =>
          String(
            result?.routineExerciseId ||
            result?.progressionSnapshot
              ?.routineExerciseId ||
            ""
          ) === routineExerciseId
      );

      if (match) {
        return match;
      }
    }

    const exerciseId =
      String(exercise?.id || "");

    if (exerciseId) {
      const match = results.find(
        (result) =>
          String(result?.exerciseId || "") ===
          exerciseId
      );

      if (match) {
        return match;
      }
    }

    const normalizedName =
      normalizeName(exercise?.name);

    if (normalizedName) {
      const match = results.find(
        (result) =>
          normalizeName(result?.name) ===
          normalizedName
      );

      if (match) {
        return match;
      }
    }

    return results.find(
      (result) =>
        Number(result?.exerciseIndex) ===
        exerciseIndex
    ) || null;
  }

  function getCurrentExerciseSets(
    state,
    exerciseIndex,
    setCount
  ) {
    return Array.from(
      { length: setCount },
      (_, setIndex) =>
        state?.sets?.[
          `${exerciseIndex}-${setIndex}`
        ] || null
    );
  }

  function isDeloadRecord(record) {
    return Boolean(
      record?.programContext?.isDeload === true ||
      record?.sessionPlan?.programContext?.isDeload === true ||
      record?.isDeload === true
    );
  }

  function createDeloadSkipResult({
    exercise,
    exerciseIndex = 0,
    currentSessionSaved = false
  }) {
    const model = buildExerciseModel(exercise, exerciseIndex);
    return {
      ...createBaseResult({
        model,
        exerciseIndex,
        currentSessionSaved,
        successStreak: 0,
        action: "skip",
        success: false,
        nextWeight: model.target.weight,
        nextTarget: model.target,
        nextState: model.progressionState,
        text: "디로딩 · 기존 목표 유지",
        reason: "디로딩 세션은 연속 성공·실패 판정과 기존 목표 중량 기록에서 제외됩니다.",
        incrementReason: "다음 일반 주차에서 원래 목표 중량으로 이어갑니다."
      }),
      reasonCode: "deload",
      isDeload: true
    };
  }

  function countPreviousSuccesses({
    exercise,
    exerciseIndex,
    state,
    sessions,
    currentModel
  }) {
    let successCount = 0;
    const currentStartedAt =
      toFiniteNumber(state?.startedAt);

    const orderedSessions =
      [...(
        Array.isArray(sessions)
          ? sessions
          : []
      )].sort(
        (first, second) =>
          toFiniteNumber(
            second?.completedAtMillis
          ) -
          toFiniteNumber(
            first?.completedAtMillis
          )
      );

    for (const session of orderedSessions) {
      if (
        currentStartedAt > 0 &&
        toFiniteNumber(
          session?.startedAtMillis
        ) === currentStartedAt
      ) {
        continue;
      }

      const result = findSessionExercise(
        session,
        exercise,
        exerciseIndex
      );

      if (!result) {
        continue;
      }

      if (isDeloadRecord(session)) continue;
      if (session.stopReason || result.stopReason) break;
      const sessionModel =
        buildSessionModel(
          result,
          exercise,
          exerciseIndex
        );

      if (!isSameTarget(sessionModel, currentModel)) {
        break;
      }

      const evaluation =
        policyApi.evaluateSets(
          result.sets,
          sessionModel.target,
          sessionModel.target.weight
        );

      if (!evaluation.success) {
        break;
      }

      successCount += 1;
    }

    return successCount;
  }

  function getFailureReason(evaluation) {
    const unfinishedCount =
      evaluation.missingSets +
      evaluation.incompleteSets;

    if (unfinishedCount > 0) {
      return `${unfinishedCount}개 세트가 미완료여서 현재 목표 재도전을 추천합니다.`;
    }

    if (evaluation.belowWeightSets > 0) {
      return `${evaluation.belowWeightSets}개 세트가 목표 중량보다 낮아 현재 목표 재도전을 추천합니다.`;
    }

    if (evaluation.belowRepSets > 0) {
      return `${evaluation.belowRepSets}개 세트가 목표 반복 수에 미달해 현재 목표 재도전을 추천합니다.`;
    }

    return "모든 목표 세트를 달성하지 않아 현재 목표 재도전을 추천합니다.";
  }

  function createBaseResult({
    model,
    exerciseIndex,
    currentSessionSaved,
    successStreak,
    action,
    success,
    nextWeight,
    nextTarget,
    nextState,
    text,
    reason,
    incrementReason
  }) {
    return {
      action,
      success,
      exerciseIndex,
      exerciseId: model.exerciseId,
      routineExerciseId:
        model.routineExerciseId,
      exerciseName:
        model.exerciseName,
      strategy:
        model.policy.strategy,
      currentSessionSaved:
        Boolean(currentSessionSaved),
      successStreak,
      requiredSuccesses:
        model.policy.requiredSuccesses,
      currentWeight:
        model.target.weight,
      nextWeight,
      increment: model.increment,
      currentStageIndex:
        model.target.stageIndex,
      nextStageIndex:
        nextTarget.stageIndex,
      currentSetTargets:
        [...model.target.successSetTargets],
      nextSetTargets:
        [...nextTarget.successSetTargets],
      nextProgressionState:
        nextState,
      text,
      reason,
      incrementReason
    };
  }

  function getNextWeightStep(currentWeight, exercise) {
    const current = Number(currentWeight) || 0;
    if (
      exercise?.incrementKind === "list" &&
      Array.isArray(exercise?.availableWeights) &&
      exercise.availableWeights.length >= 2
    ) {
      const sorted = [...new Set(
        exercise.availableWeights
          .map(Number)
          .filter((v) => Number.isFinite(v) && v > 0 && v <= 1000)
      )].sort((a, b) => a - b);
      const nextVal = sorted.find((v) => v > current + 0.0001);
      if (nextVal == null) {
        return { atLimit: true, nextWeight: current, step: 0 };
      }
      return {
        atLimit: false,
        nextWeight: Math.round(nextVal * 100) / 100,
        step: Math.round((nextVal - current) * 100) / 100
      };
    }
    const rawStep = Number(exercise?.increment);
    const step = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : 2.5;
    const nextWeight = Math.min(1000, Math.round((current + step) * 100) / 100);
    return {
      atLimit: nextWeight <= current,
      nextWeight,
      step: Math.round((nextWeight - current) * 100) / 100
    };
  }

  function matchPerformedSetForPlan(performedSets, plan, planIndex) {
    const list = Array.isArray(performedSets) ? performedSets : [];
    if (plan?.planSetId) {
      const byId = list.find((s) => s?.planSetId === plan.planSetId);
      if (byId) return byId;
    }
    return list[planIndex] || null;
  }

  function evaluatePerSetSingle(performedSet, plan) {
    if (!performedSet) {
      return { missing: true, done: false, weightOk: false, repsOk: false, minRepsOk: false, rirOk: false, rirZero: false, passed: false };
    }
    const done = Boolean(performedSet.done);
    const weight = toFiniteNumber(performedSet.weight, 0);
    const reps = toFiniteNumber(performedSet.reps, 0);
    const weightOk = weight + 0.0001 >= toFiniteNumber(plan.targetWeight, 0);
    const minRepsOk = reps >= toFiniteNumber(plan.minReps, 1);
    const repsOk = reps >= toFiniteNumber(plan.maxReps, plan.minReps || 1);
    const rir = performedSet.rir;
    const rirZero = rir === 0;
    const rirOk = plan.targetRir == null || rir == null || rir >= plan.targetRir;
    return {
      missing: false,
      done,
      weightOk,
      repsOk,
      minRepsOk,
      rirOk,
      rirZero,
      passed: done && weightOk && repsOk && rirOk
    };
  }

  function formatPerSetTransitionSummary(currentPlans, nextPlans) {
    const labels = { warmup: "워밍업", top: "탑", backoff: "백오프", work: "세트" };
    const changes = [];
    for (let i = 0; i < currentPlans.length; i += 1) {
      const cur = currentPlans[i];
      const nxt = nextPlans[i];
      if (!cur || !nxt) continue;
      if (Math.abs(Number(cur.targetWeight) - Number(nxt.targetWeight)) > 0.0001) {
        changes.push({
          kind: cur.kind,
          label: labels[cur.kind] || "세트",
          from: formatNumber(cur.targetWeight),
          to: formatNumber(nxt.targetWeight)
        });
      }
    }
    // 같은 유형/변경폭은 대표 1건으로 간결히 요약
    const dedup = [];
    const seen = new Set();
    for (const c of changes) {
      const key = `${c.kind}:${c.from}:${c.to}`;
      if (seen.has(key)) continue;
      seen.add(key);
      dedup.push(`${c.label} ${c.from}→${c.to}kg`);
    }
    return dedup.join(" · ");
  }

  function buildPerSetRecommendation({
    exercise,
    exerciseIndex = 0,
    state,
    sessions = [],
    historyAvailable = true,
    currentExerciseResult = null,
    currentSessionSaved = false,
    currentSessionId = null
  }) {
    if (isDeloadRecord(state)) {
      return createDeloadSkipResult({
        exercise,
        exerciseIndex,
        currentSessionSaved
      });
    }
    const autoregApi = window.JYMLog.autoregProgression;
    if (exercise?.autoregRule && autoregApi?.evaluateExercise) {
      return autoregApi.evaluateExercise({
        exercise,
        exerciseIndex,
        state,
        sessions,
        currentExerciseResult,
        currentSessionSaved
      });
    }
    const model = currentExerciseResult
      ? buildSessionModel(currentExerciseResult, exercise, exerciseIndex)
      : buildExerciseModel(exercise, exerciseIndex);
    const snapshotPlans = currentExerciseResult?.progressionSnapshot?.setPlans;
    const setPlans = policyApi.normalizeSetPlans(
      Array.isArray(snapshotPlans) && snapshotPlans.length > 0
        ? snapshotPlans
        : model.exercise.setPlans,
      model.exercise
    );
    const currentSets = currentExerciseResult
      ? currentExerciseResult.sets
      : getCurrentExerciseSets(state, exerciseIndex, setPlans.length);
    const recommendationKey = policyApi.recommendationKey({
      ...model.exercise,
      setMode: "per-set",
      setPlans
    });
    const requiredSuccesses = Math.max(1, Number(model.policy.requiredSuccesses) || 2);
    const repPlan = policyApi.getRepresentativeSetPlan(setPlans) || setPlans[0];
    const currentWeight = repPlan ? repPlan.targetWeight : model.target.weight;

    if (!model.policy.enabled || model.policy.strategy === "manual") {
      return {
        ...createBaseResult({
          model,
          exerciseIndex,
          currentSessionSaved,
          successStreak: 0,
          action: "manual",
          success: false,
          nextWeight: currentWeight,
          nextTarget: model.target,
          nextState: model.progressionState,
          text: "세트별 수동 관리",
          reason: "이 운동은 자동 진행 추천을 사용하지 않습니다.",
          incrementReason: "완료 기록과 세트별 설정은 그대로 보존됩니다."
        }),
        setMode: "per-set",
        currentSetPlans: setPlans,
        nextSetPlans: setPlans,
        recommendationKey
      };
    }

    const drivers = setPlans
      .map((plan, idx) => ({ plan, idx }))
      .filter(({ plan }) => plan.kind !== "warmup" && plan.progressionRole === "driver");
    const followers = setPlans
      .map((plan, idx) => ({ plan, idx }))
      .filter(({ plan }) => plan.kind !== "warmup" && plan.progressionRole === "follow");
    const independents = setPlans
      .map((plan, idx) => ({ plan, idx }))
      .filter(({ plan }) => plan.kind !== "warmup" && plan.progressionRole === "independent");

    const currentStartedAt = toFiniteNumber(state?.startedAt);
    const orderedSessions = [...(Array.isArray(sessions) ? sessions : [])]
      .sort((a, b) => toFiniteNumber(b?.completedAtMillis) - toFiniteNumber(a?.completedAtMillis));

    const matchKeyOfSession = (result) => {
      const snap = result?.progressionSnapshot;
      if (!snap || snap.setMode !== "per-set" || !Array.isArray(snap.setPlans)) return null;
      return policyApi.recommendationKey({
        ...model.exercise,
        id: snap.exerciseId || result?.exerciseId || model.exercise.id,
        routineId: snap.routineId || model.exercise.routineId,
        routineExerciseId: snap.routineExerciseId || result?.routineExerciseId || model.exercise.routineExerciseId,
        goal: snap.goal || model.exercise.goal,
        equipment: result?.equipment || model.exercise.equipment,
        incrementKind: snap.incrementKind || model.exercise.incrementKind,
        increment: snap.increment ?? model.exercise.increment,
        availableWeights: snap.availableWeights,
        progressionPolicy: snap.policy || model.policy,
        setMode: "per-set",
        setPlans: snap.setPlans
      });
    };

    // Case A: 탑세트(driver) + 백오프(follow) 모드
    if (drivers.length > 0) {
      const driverEvals = drivers.map(({ plan, idx }) => ({
        plan,
        idx,
        ev: evaluatePerSetSingle(matchPerformedSetForPlan(currentSets, plan, idx), plan)
      }));
      const driverMetRepsWeight = driverEvals.every(({ ev }) => ev.done && ev.weightOk && ev.repsOk && ev.rirOk);
      const driverHasRirZero = driverEvals.some(({ ev }) => ev.rirZero);
      const driverPassed = driverMetRepsWeight && !driverHasRirZero;

      const backoffMissedCount = followers.reduce((acc, { plan, idx }) => {
        const ev = evaluatePerSetSingle(matchPerformedSetForPlan(currentSets, plan, idx), plan);
        return acc + (ev.done && ev.weightOk && ev.minRepsOk ? 0 : 1);
      }, 0);
      // 정책 A안: 탑세트 성공 + 백오프 일부 미달 시 증량은 추천하되 참고 안내 병기
      const backoffNotice =
        backoffMissedCount > 0
          ? `참고: 백오프 ${backoffMissedCount}세트가 목표에 미달했습니다.`
          : "";

      let priorStreak = 0;
      if (driverPassed && historyAvailable) {
        for (const session of orderedSessions) {
          if (currentStartedAt > 0 && toFiniteNumber(session?.startedAtMillis) === currentStartedAt) {
            continue;
          }
          const result = findSessionExercise(session, model.exercise, exerciseIndex);
          if (!result) continue;
          if (isDeloadRecord(session)) continue;
          if (session.stopReason || result.stopReason) break;
          if (matchKeyOfSession(result) !== recommendationKey) break;
          const ok = drivers.every(({ plan, idx }) => {
            const ev = evaluatePerSetSingle(matchPerformedSetForPlan(result.sets, plan, idx), plan);
            return ev.passed && !ev.rirZero;
          });
          if (!ok) break;
          priorStreak += 1;
        }
      }
      const successStreak = driverPassed ? priorStreak + 1 : 0;

      if (driverMetRepsWeight && driverHasRirZero) {
        return {
          ...createBaseResult({
            model,
            exerciseIndex,
            currentSessionSaved,
            successStreak: 0,
            action: "maintain",
            success: false,
            nextWeight: currentWeight,
            nextTarget: model.target,
            nextState: model.progressionState,
            text: `${formatNumber(currentWeight)}kg 유지`,
            reason: "탑세트 RIR 0으로 기록되어 현재 목표 유지를 추천합니다.",
            incrementReason: backoffNotice || "여유 반복이 확인되면 증량을 추천합니다."
          }),
          setMode: "per-set",
          currentSetPlans: setPlans,
          nextSetPlans: setPlans,
          backoffMissedCount,
          backoffNotice: backoffNotice || null,
          recommendationKey
        };
      }

      if (!driverPassed) {
        return {
          ...createBaseResult({
            model,
            exerciseIndex,
            currentSessionSaved,
            successStreak: 0,
            action: "maintain",
            success: false,
            nextWeight: currentWeight,
            nextTarget: model.target,
            nextState: model.progressionState,
            text: `${formatNumber(currentWeight)}kg 유지`,
            reason: "탑세트 목표를 아직 달성하지 못해 현재 목표 유지를 추천합니다.",
            incrementReason: backoffNotice || "워밍업 세트는 판정에서 제외됩니다."
          }),
          setMode: "per-set",
          currentSetPlans: setPlans,
          nextSetPlans: setPlans,
          backoffMissedCount,
          backoffNotice: backoffNotice || null,
          recommendationKey
        };
      }

      if (successStreak < requiredSuccesses) {
        return {
          ...createBaseResult({
            model,
            exerciseIndex,
            currentSessionSaved,
            successStreak,
            action: "repeat",
            success: true,
            nextWeight: currentWeight,
            nextTarget: model.target,
            nextState: { ...model.progressionState, successStreak, failureStreak: 0 },
            text: `${formatNumber(currentWeight)}kg 한 번 더`,
            reason:
              historyAvailable
                ? `탑세트 목표를 ${successStreak}회 달성했습니다. ${requiredSuccesses}회 연속 성공 시 증량합니다.` + (backoffNotice ? ` (${backoffNotice})` : "")
                : "이전 기록을 불러오지 못해 현재 목표 1회 추가 수행을 추천합니다.",
            incrementReason: backoffNotice || "탑세트 증량 시 연동된 워밍업·백오프도 함께 조정됩니다."
          }),
          setMode: "per-set",
          currentSetPlans: setPlans,
          nextSetPlans: setPlans,
          backoffMissedCount,
          backoffNotice: backoffNotice || null,
          recommendationKey
        };
      }

      // 증량 조건 충족: driver 증량 후 resolveLinkedSetPlans로 백오프 + 워밍업 동시 재계산
      let anyIncreased = false;
      let largeJump = false;
      const updatedRaw = setPlans.map((plan) => {
        if (plan.kind === "warmup" || plan.progressionRole !== "driver") {
          return { ...plan, link: plan.link ? { ...plan.link } : null };
        }
        const stepInfo = getNextWeightStep(plan.targetWeight, model.exercise);
        if (stepInfo.atLimit) {
          return { ...plan, link: plan.link ? { ...plan.link } : null };
        }
        anyIncreased = true;
        if (plan.targetWeight > 0 && stepInfo.step > plan.targetWeight * 0.1 + 0.0001) {
          largeJump = true;
        }
        return {
          ...plan,
          targetWeight: stepInfo.nextWeight,
          link: null
        };
      });

      if (!anyIncreased) {
        return {
          ...createBaseResult({
            model,
            exerciseIndex,
            currentSessionSaved,
            successStreak,
            action: "maintain",
            success: true,
            nextWeight: currentWeight,
            nextTarget: model.target,
            nextState: model.progressionState,
            text: `${formatNumber(currentWeight)}kg 유지`,
            reason: "등록된 다음 중량이 없습니다.",
            incrementReason: backoffNotice || "장비의 중량 목록을 확인해 주세요."
          }),
          setMode: "per-set",
          currentSetPlans: setPlans,
          nextSetPlans: setPlans,
          backoffMissedCount,
          backoffNotice: backoffNotice || null,
          recommendationKey
        };
      }

      const nextSetPlans = policyApi.resolveLinkedSetPlans(updatedRaw, model.exercise);
      const nextRep = policyApi.getRepresentativeSetPlan(nextSetPlans) || nextSetPlans[0];
      const transitionSummary = formatPerSetTransitionSummary(setPlans, nextSetPlans);
      const incrementNotes = [];
      if (transitionSummary) incrementNotes.push(transitionSummary);
      if (largeJump) incrementNotes.push("증량폭이 현재 중량의 10%를 초과하므로 확인 후 적용해 주세요.");
      if (backoffNotice) incrementNotes.push(backoffNotice);

      return {
        ...createBaseResult({
          model,
          exerciseIndex,
          currentSessionSaved,
          successStreak,
          action: "increase",
          success: true,
          nextWeight: nextRep.targetWeight,
          nextTarget: {
            ...model.target,
            weight: nextRep.targetWeight,
            inputSetTargets: nextSetPlans.map((p) => p.minReps),
            successSetTargets: nextSetPlans.map((p) => p.maxReps)
          },
          nextState: { ...model.progressionState, successStreak: 0, failureStreak: 0 },
          text: `${transitionSummary || `${formatNumber(nextRep.targetWeight)}kg`} 증량 추천`,
          reason: `탑세트 목표를 ${successStreak}회 연속 달성했습니다. 연동된 워밍업·백오프 중량이 자동 재계산되었습니다.`,
          incrementReason: incrementNotes.join(" · ")
        }),
        setMode: "per-set",
        sessionId: currentSessionId || null,
        currentSetPlans: setPlans,
        nextSetPlans,
        largeJump,
        backoffMissedCount,
        backoffNotice: backoffNotice || null,
        transitionSummary,
        recommendationKey
      };
    }

    // Case B: 독립 세트형 (driver 없이 independent 세트별 개별 판정)
    const activeEntries = independents.length > 0 ? independents : [];
    const perSetOutcomes = activeEntries.map(({ plan, idx }) => {
      const ev = evaluatePerSetSingle(matchPerformedSetForPlan(currentSets, plan, idx), plan);
      const passed = ev.passed && !ev.rirZero;
      let streak = passed ? 1 : 0;
      if (passed && historyAvailable) {
        for (const session of orderedSessions) {
          if (currentStartedAt > 0 && toFiniteNumber(session?.startedAtMillis) === currentStartedAt) {
            continue;
          }
          const result = findSessionExercise(session, model.exercise, exerciseIndex);
          if (!result) continue;
          if (isDeloadRecord(session)) continue;
          if (session.stopReason || result.stopReason) break;
          if (matchKeyOfSession(result) !== recommendationKey) break;
          const prevEv = evaluatePerSetSingle(matchPerformedSetForPlan(result.sets, plan, idx), plan);
          if (!(prevEv.passed && !prevEv.rirZero)) break;
          streak += 1;
        }
      }
      return { plan, idx, ev, passed, streak };
    });

    let increasedCount = 0;
    let largeJump = false;
    const updatedRaw = setPlans.map((plan, idx) => {
      const outcome = perSetOutcomes.find((o) => o.idx === idx);
      if (!outcome || !outcome.passed || outcome.streak < requiredSuccesses) {
        return { ...plan, link: plan.link ? { ...plan.link } : null };
      }
      const stepInfo = getNextWeightStep(plan.targetWeight, model.exercise);
      if (stepInfo.atLimit) {
        return { ...plan, link: plan.link ? { ...plan.link } : null };
      }
      increasedCount += 1;
      if (plan.targetWeight > 0 && stepInfo.step > plan.targetWeight * 0.1 + 0.0001) {
        largeJump = true;
      }
      return {
        ...plan,
        targetWeight: stepInfo.nextWeight
      };
    });

    if (increasedCount > 0) {
      const nextSetPlans = policyApi.resolveLinkedSetPlans(updatedRaw, model.exercise);
      const nextRep = policyApi.getRepresentativeSetPlan(nextSetPlans) || nextSetPlans[0];
      const transitionSummary = formatPerSetTransitionSummary(setPlans, nextSetPlans);
      return {
        ...createBaseResult({
          model,
          exerciseIndex,
          currentSessionSaved,
          successStreak: Math.max(...perSetOutcomes.map((o) => o.streak), 0),
          action: "increase",
          success: true,
          nextWeight: nextRep.targetWeight,
          nextTarget: {
            ...model.target,
            weight: nextRep.targetWeight,
            inputSetTargets: nextSetPlans.map((p) => p.minReps),
            successSetTargets: nextSetPlans.map((p) => p.maxReps)
          },
          nextState: { ...model.progressionState, successStreak: 0, failureStreak: 0 },
          text: `${increasedCount}개 세트 증량 추천`,
          reason: `달성 기준을 충족한 ${increasedCount}개 작업 세트를 개별 증량했습니다. 워밍업 세트는 판정에서 제외됩니다.`,
          incrementReason: [
            transitionSummary,
            largeJump ? "증량폭이 현재 중량의 10%를 초과하는 세트가 있습니다." : ""
          ].filter(Boolean).join(" · ")
        }),
        setMode: "per-set",
        currentSetPlans: setPlans,
        nextSetPlans,
        largeJump,
        transitionSummary,
        recommendationKey
      };
    }

    const allPassed = perSetOutcomes.length > 0 && perSetOutcomes.every((o) => o.passed);
    if (allPassed) {
      const minStreak = Math.min(...perSetOutcomes.map((o) => o.streak));
      return {
        ...createBaseResult({
          model,
          exerciseIndex,
          currentSessionSaved,
          successStreak: minStreak,
          action: "repeat",
          success: true,
          nextWeight: currentWeight,
          nextTarget: model.target,
          nextState: { ...model.progressionState, successStreak: minStreak, failureStreak: 0 },
          text: "세트별 목표 한 번 더",
          reason: `작업 세트를 달성했습니다. ${requiredSuccesses}회 연속 성공한 세트부터 개별 증량합니다.`,
          incrementReason: "워밍업 세트는 판정에서 제외됩니다."
        }),
        setMode: "per-set",
        currentSetPlans: setPlans,
        nextSetPlans: setPlans,
        recommendationKey
      };
    }

    return {
      ...createBaseResult({
        model,
        exerciseIndex,
        currentSessionSaved,
        successStreak: 0,
        action: "maintain",
        success: false,
        nextWeight: currentWeight,
        nextTarget: model.target,
        nextState: model.progressionState,
        text: "세트별 현재 목표 유지",
        reason: "목표에 미달하거나 RIR 0인 작업 세트가 있어 현재 목표 유지를 추천합니다.",
        incrementReason: "워밍업 세트는 판정에서 제외됩니다."
      }),
      setMode: "per-set",
      currentSetPlans: setPlans,
      nextSetPlans: setPlans,
      recommendationKey
    };
  }

  function buildRecommendation({
    exercise,
    exerciseIndex = 0,
    state,
    sessions = [],
    historyAvailable = true,
    currentExerciseResult = null,
    currentSessionSaved = false
  }) {
    if (isDeloadRecord(state)) {
      return createDeloadSkipResult({
        exercise,
        exerciseIndex,
        currentSessionSaved
      });
    }
    const autoregApi = window.JYMLog.autoregProgression;
    if (exercise?.autoregRule && autoregApi?.evaluateExercise) {
      return autoregApi.evaluateExercise({
        exercise,
        exerciseIndex,
        state,
        sessions,
        currentExerciseResult,
        currentSessionSaved
      });
    }
    if (
      exercise?.setMode === "per-set" &&
      Array.isArray(exercise?.setPlans) &&
      exercise.setPlans.length > 0
    ) {
      return buildPerSetRecommendation({
        exercise,
        exerciseIndex,
        state,
        sessions,
        historyAvailable,
        currentExerciseResult,
        currentSessionSaved
      });
    }

    const model = currentExerciseResult
      ? buildSessionModel(
          currentExerciseResult,
          exercise,
          exerciseIndex
        )
      : buildExerciseModel(
          exercise,
          exerciseIndex
        );

    const currentSets = currentExerciseResult
      ? currentExerciseResult.sets
      : getCurrentExerciseSets(
          state,
          exerciseIndex,
          model.target.setCount
        );

    const evaluation =
      policyApi.evaluateSets(
        currentSets,
        model.target,
        model.target.weight
      );

    const previousSuccesses =
      evaluation.success && historyAvailable
        ? countPreviousSuccesses({
            exercise: model.exercise,
            exerciseIndex,
            state,
            sessions,
            currentModel: model
          })
        : 0;

    const successStreak =
      evaluation.success
        ? previousSuccesses + 1
        : 0;

    const transition =
      policyApi.getTransition({
        exercise: model.exercise,
        policy: model.policy,
        state: {
          ...model.progressionState,
          successStreak:
            previousSuccesses
        },
        success: evaluation.success
      });

    const currentTargetText =
      formatTarget(model.target);
    const nextTargetText =
      formatTarget(transition.nextTarget);
    const incrementText =
      `${formatNumber(model.increment)}kg`;

    if (evaluation.mixedKinds && transition.action !== "manual") {
      return createBaseResult({
        model, exerciseIndex, currentSessionSaved, successStreak: 0,
        action: "maintain", success: false, nextWeight: model.target.weight,
        nextTarget: model.target, nextState: model.progressionState,
        text: currentTargetText + " 유지",
        reason: "워밍업·탑세트·백오프가 포함되어 일괄 증량 판정을 건너뛰었습니다.",
        incrementReason: "세트별 기록은 그대로 저장됩니다."
      });
    }

    if (transition.action === "at-limit") {
      return createBaseResult({
        model, exerciseIndex, currentSessionSaved, successStreak,
        action:"maintain", success:true, nextWeight:model.target.weight,
        nextTarget:model.target, nextState:model.progressionState,
        text:currentTargetText + " 유지", reason:"등록된 다음 중량이 없습니다.",
        incrementReason:"장비의 중량 목록을 확인해 주세요."
      });
    }

    if (transition.action === "increase") {
      return createBaseResult({
        model,
        exerciseIndex,
        currentSessionSaved,
        successStreak,
        action: "increase",
        success: true,
        nextWeight:
          transition.nextWeight,
        nextTarget:
          transition.nextTarget,
        nextState:
          transition.nextState,
        text:
          `${nextTargetText} 증량 추천`,
        reason:
          `${currentTargetText} 목표를 ${successStreak}회 연속 달성했습니다.`,
        incrementReason:
          `설정된 증량 단위 ${incrementText}을 반영했습니다.`
      });
    }

    if (transition.action === "advance-stage") {
      return createBaseResult({
        model,
        exerciseIndex,
        currentSessionSaved,
        successStreak,
        action: "advance-stage",
        success: true,
        nextWeight:
          transition.nextWeight,
        nextTarget:
          transition.nextTarget,
        nextState:
          transition.nextState,
        text:
          `${nextTargetText} 다음 단계`,
        reason:
          `${currentTargetText} 목표를 달성해 다음 반복 단계로 이동할 수 있습니다.`,
        incrementReason:
          "최종 단계를 완료하면 설정된 중량만큼 증량합니다."
      });
    }

    if (transition.action === "manual") {
      return createBaseResult({
        model,
        exerciseIndex,
        currentSessionSaved,
        successStreak,
        action: "manual",
        success: evaluation.success,
        nextWeight:
          model.target.weight,
        nextTarget:
          model.target,
        nextState:
          transition.nextState,
        text:
          `${currentTargetText} 수동 관리`,
        reason:
          "이 운동은 자동 진행 추천을 사용하지 않습니다.",
        incrementReason:
          "완료 기록은 진행 이력에 계속 보존됩니다."
      });
    }

    if (transition.action === "repeat") {
      return createBaseResult({
        model,
        exerciseIndex,
        currentSessionSaved,
        successStreak,
        action: "repeat",
        success: true,
        nextWeight:
          model.target.weight,
        nextTarget:
          model.target,
        nextState:
          transition.nextState,
        text:
          `${currentTargetText} 한 번 더`,
        reason:
          historyAvailable
            ? `${currentTargetText} 목표를 ${successStreak}회 달성했습니다. ${model.policy.requiredSuccesses}회 연속 성공 시 다음 단계로 진행합니다.`
            : "이번 목표 달성은 확인했지만 이전 기록을 불러오지 못해 현재 목표 1회 추가 수행을 추천합니다.",
        incrementReason:
          !model.increment ? "등록된 다음 중량이 없습니다." : `다음 증량 단위는 ${incrementText}입니다.`
      });
    }

    return createBaseResult({
      model,
      exerciseIndex,
      currentSessionSaved,
      successStreak: 0,
      action: "maintain",
      success: false,
      nextWeight:
        model.target.weight,
      nextTarget:
        model.target,
      nextState:
        transition.nextState,
      text:
        `${currentTargetText} 유지`,
      reason:
        getFailureReason(evaluation),
      incrementReason:
        !model.increment ? "등록된 다음 중량이 없습니다." : `다음 증량 단위는 ${incrementText}입니다.`
    });
  }

  function findCurrentSession(sessions, state) {
    const currentStartedAt =
      toFiniteNumber(state?.startedAt);

    if (currentStartedAt <= 0) {
      return null;
    }

    return (
      Array.isArray(sessions)
        ? sessions
        : []
    ).find(
      (session) =>
        toFiniteNumber(
          session?.startedAtMillis
        ) === currentStartedAt
    ) || null;
  }

  // Only simultaneous declines in distinct exercises count. Duplicate
  // instances of the same movement do not constitute a routine-wide signal.
  function recoveryReview(recommendations) {
    if (recommendations.some(r=>r.reasonCode==="stopped")) return null;
    const groups = new Map();
    for (const rec of recommendations) {
      const p = rec.performance;
      if (!p?.plateau || !p.highFatigue || !p.window || !rec.exerciseId ||
          !rec.currentSessionSaved || !["review","hold"].includes(rec.action)) continue;
      if (!groups.has(p.window)) groups.set(p.window,new Map());
      groups.get(p.window).set(rec.templateId || rec.exerciseId,rec);
    }
    const count = Math.max(0,...[...groups.values()].map(group => group.size));
    if (count < 2) return null;
    const items = [...[...groups.values()].find(g=>g.size===count).values()];
    return {count,names:items.map(r=>r.exerciseName),fatigue:items[0].performance.fatigue};
  }

  function buildRecommendations({
    exercises = [],
    state,
    sessions = [],
    historyAvailable = true,
    currentSession = null,
    recommend = null
  }) {
    return (
      Array.isArray(exercises)
        ? exercises
        : []
    ).map(
      (exercise, exerciseIndex) => {
        if (isDeloadRecord(state) || isDeloadRecord(currentSession)) {
          return createDeloadSkipResult({
            exercise,
            exerciseIndex,
            currentSessionSaved: false
          });
        }
        if (state?.stopReason || currentSession?.stopReason) {
          return {action:"skip",reasonCode:"stopped",exerciseIndex,exerciseName:exercise.name,
            currentSessionSaved:false,text:"현재 목표 유지",reason:"운동 중단 사유가 기록되어 추천을 보류합니다.",
            incrementReason:"이번 회차는 연속 성공과 정체 판정에서 제외합니다."};
        }
        const currentExerciseResult =
          currentSession
            ? findSessionExercise(
                currentSession,
                exercise,
                exerciseIndex
              )
            : null;

        const autoregApi = window.JYMLog.autoregProgression;
        if (exercise?.autoregRule && autoregApi?.evaluateExercise) {
          return autoregApi.evaluateExercise({
            exercise,
            exerciseIndex,
            state,
            sessions,
            currentExerciseResult,
            currentSession,
            currentSessionSaved: Boolean(currentExerciseResult),
            currentSessionId: currentSession?.id || null
          });
        }

        if (
          exercise?.setMode === "per-set" &&
          Array.isArray(exercise?.setPlans) &&
          exercise.setPlans.length > 0
        ) {
          return buildPerSetRecommendation({
            exercise,
            exerciseIndex,
            state,
            sessions,
            historyAvailable,
            currentExerciseResult,
            currentSessionSaved:
              Boolean(currentExerciseResult),
            currentSessionId: currentSession?.id || null
          });
        }

        if (exercise.progressionPolicy?.recommendationMode === "adaptive") {
          if (recommend && currentSession && state?.completed) {
            return recommend(exercise, exerciseIndex, currentSession.id);
          }
          return {
            action: "skip", exerciseIndex, exerciseName: exercise.name, currentSessionSaved: false,
            text: formatTarget(buildExerciseModel(exercise, exerciseIndex).target),
            reason: "완료 기록이 확인되면 다시 계산합니다.",
            incrementReason: "자동 추천 · 저장 기록 확인 필요"
          };
        }

        return buildRecommendation({
          exercise,
          exerciseIndex,
          state,
          sessions,
          historyAvailable,
          currentExerciseResult,
          currentSessionSaved:
            Boolean(currentExerciseResult)
        });
      }
    );
  }

  async function loadRecommendations({
    exercises = [],
    state,
    maxSessions = 50
  }) {
    const historyApi =
      window.JYMLog.history;

    if (!historyApi?.loadRecentWorkoutSessions) {
      return buildRecommendations({
        exercises,
        state,
        sessions: [],
        historyAvailable: false,
        currentSession: null
      });
    }

    try {
      const adaptive = exercises.some(ex => ex.progressionPolicy?.recommendationMode === "adaptive");
      const {sessions, recommend} = adaptive
        ? await historyApi.loadRecommendationHistory(maxSessions)
        : {sessions: await historyApi.loadRecentWorkoutSessions(maxSessions)};

      return buildRecommendations({
        exercises,
        state,
        sessions,
        historyAvailable: true,
        recommend,
        currentSession:
          findCurrentSession(
            sessions,
            state
          )
      });
    } catch (error) {
      console.warn(
        "[JYM Log] 이전 운동 기록을 불러오지 못해 루틴 전체를 보수적으로 추천합니다.",
        error
      );

      return buildRecommendations({
        exercises,
        state,
        sessions: [],
        historyAvailable: false,
        currentSession: null
      });
    }
  }

  async function loadRecommendation({
    exercise,
    exerciseIndex = 0,
    state,
    maxSessions = 50
  }) {
    const recommendations =
      await loadRecommendations({
        exercises: [exercise],
        state,
        maxSessions
      });

    return recommendations[0] || null;
  }

  window.JYMLog.progressionEngine =
    Object.freeze({
      requiredConsecutiveSuccesses:
        LEGACY_REQUIRED_SUCCESSES,
      buildRecommendation,
      buildRecommendations,
      recoveryReview,
      loadRecommendation,
      loadRecommendations
    });
})();

