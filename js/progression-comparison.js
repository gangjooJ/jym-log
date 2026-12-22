import { summarizePerformance } from "./performance.js";
import { preview } from "./progression-preview.js";

const validId = value => typeof value === "string" && value.trim().length > 0;
const time = value => Number.isSafeInteger(value) && value > 0;
const skip = reason => ({ action: "skip", reason });

function planFrom(snapshot, equipment) {
  const { target, policy, routineId, routineExerciseId, exerciseId,
    increment, incrementKind = "direct" } = snapshot;
  const mode = { load: "fixed", "rep-range": "range" }[policy.strategy];
  const plan = {
    mode, weight: target.weight, sets: target.setCount,
    min: target.minReps, max: target.maxReps,
    ...(incrementKind === "list" ? {availableWeights:snapshot.availableWeights} : {}),
    step: increment, requiredSuccesses: policy.requiredSuccesses
  };
  plan.key = JSON.stringify(["dev.4", policy.recommendationMode ?? "legacy", snapshot.goal ?? "unspecified", routineId, routineExerciseId, exerciseId,
    equipment, incrementKind, policy.schemaVersion, policy.enabled, plan,
    target.successSetTargets, target.inputSetTargets]);
  return plan;
}

// Only compare saved, matching instances. Never infer work sets from legacy defaults.
export function compareSession({ userId, sessionId, exercise, sessions, app, truncated = false }) {
  const decline = reason => ({ legacy: null, candidate: skip(reason), truncated });
  if (!validId(userId) || !validId(sessionId) || !validId(exercise?.routineId) ||
      !validId(exercise.routineExerciseId)) return decline("missing-identity");
  if (!Array.isArray(sessions)) return decline("history-unavailable");
  const unique = new Map();
  for (const s of sessions) {
    if (s?.userId !== userId) return decline("account-mismatch");
    if (!validId(s.id)) return decline("invalid-session");
    if (unique.has(s.id) && JSON.stringify(unique.get(s.id)) !== JSON.stringify(s))
      return decline("conflict");
    unique.set(s.id, s);
  }
  const current = unique.get(sessionId);
  if (!current || current.routineId !== exercise.routineId ||
      !time(current.startedAtMillis) || !time(current.completedAtMillis))
    return decline("missing-session");
  if (current.programContext?.isDeload === true || current.isDeload === true) {
    return decline("deload");
  }
  const live = app.progressionPolicy.createSnapshot(exercise, { routineId: exercise.routineId });
  const plan = planFrom(live, exercise.equipment);
  const selected = [];
  const rows = [];
  const ordered = [...unique.values()].filter(s => s.routineId === exercise.routineId)
    .sort((a, b) => b.completedAtMillis - a.completedAtMillis);
  for (const session of ordered) {
    if (!time(session.completedAtMillis)) return decline("invalid-time");
    if (session.completedAtMillis > current.completedAtMillis) continue;
    if (session !== current && (session.programContext?.isDeload === true || session.isDeload === true)) continue;
    if (!Array.isArray(session.exercises)) return decline("invalid-session");
    const matches = session.exercises.filter(e => e?.routineExerciseId === exercise.routineExerciseId);
    if (!matches.length) {
      if (session === current) return decline("missing-exercise");
      continue;
    }
    if (matches.length !== 1) return decline("ambiguous-exercise");
    const item = matches[0];
    const snap = item.progressionSnapshot;
    if (!snap?.policy || !snap.target || snap.routineId !== session.routineId ||
        snap.routineExerciseId !== item.routineExerciseId || snap.exerciseId !== item.exerciseId ||
        !Array.isArray(item.sets)) return decline("invalid-snapshot");
    if (rows.at(-1)?.time === session.completedAtMillis) return decline("ambiguous-time");
    const key = planFrom(snap, item.equipment).key;
    if (key !== plan.key) {
      if (session === current) return decline("target-changed");
      break;
    }
    selected.push({ ...session, exercises: [item] });
    rows.push({ key, sessionId: session.id, time: session.completedAtMillis, fatigue:session.fatigue,
      sets: item.sets, stopReason: item.stopReason || session.stopReason });
  }
  if (selected[0]?.id !== sessionId) return decline("missing-session");
  const legacy = app.progressionEngine.buildRecommendation({
    exercise, exerciseIndex: exercise.order ?? 0,
    currentExerciseResult: selected[0].exercises[0], currentSessionSaved: true,
    state: { startedAt: current.startedAtMillis }, sessions: selected.slice(1)
  });
  let candidate;
  if (!plan.mode || !live.policy.enabled) candidate = skip("legacy-policy");
  else if (rows[0].sets.some(set => !set?.kind)) candidate = skip("unclassified-sets");
  else if (rows[0].sets.some(set => set.kind !== "work")) candidate = skip("mixed-kinds");
  else candidate = preview(plan, rows);

  // Check actual repetitions before adding one. The proposed extra rep can
  // otherwise conceal a miss on that set if a later set beat its target.
  const targets = live.target.inputSetTargets;
  if (candidate.action === "add-rep" && rows[0].sets.some((s,i) => s.reps < targets[i])) {
    candidate = {action:"hold", reason:"keep-reps"};
  }
  // Only expose consecutive, comparable work sets, with no session or user IDs.
  const evidence = [];
  if (candidate.action !== "skip") {
    for (const row of rows.slice(0,3)) {
      if (row.stopReason || row.sets.length !== plan.sets ||
          row.sets.some(s => s?.kind !== "work" || s.done !== true || s.weight !== plan.weight ||
            !Number.isSafeInteger(s.reps) || s.reps < 1)) break;
      const rir = row.sets.at(-1).rir;
      if (rir != null && (!Number.isInteger(rir) || rir < 0 || rir > 4)) break;
      evidence.push({reps:row.sets.map(s => s.reps), rir:rir ?? null});
    }
  }
  const performance = evidence.length ? summarizePerformance({
    rows:rows.slice(0,evidence.length), targets, weight:plan.weight
  }) : null;
  return { legacy, candidate, truncated, evidence, performance };
}

// Only an explicitly selected policy may propose a change. No writes here.
export function adaptiveRecommendation({app, userId, exercise, exerciseIndex, sessions, sessionId}) {
  const api = app.progressionPolicy;
  const snap = api.createSnapshot(exercise);
  const target = snap.target;
  const weight = target.weight;
  const current = target.inputSetTargets;
  const {candidate, evidence, performance} = compareSession({app, userId, exercise, sessions, sessionId});
  let {action, reason} = candidate;
  let nextWeight = weight;
  let next = current;
  if (exercise.lastRecommendationSession === sessionId && sessionId) {
    action = "hold";
    reason = "applied";
  } else if (action === "increase") {
    if (candidate.nextWeight > 1000) {
      action = "review";
      reason = "weight-limit";
    } else {
      nextWeight = candidate.nextWeight;
      next = current.map(() => candidate.repsPerSet);
    }
  } else if (action === "add-rep") {
    if (candidate.targets.some((n,i) => n < current[i]) ||
        candidate.targets.every((n,i) => n === current[i])) {
      action = "hold";
      reason = "keep-reps";
    } else next = candidate.targets;
  }
  const messages = {
    "at-limit": "목록의 최고 중량입니다. 목표를 유지하거나 장비 목록을 수정해 주세요.",
    "invalid-plan": "목표 중량과 장비 설정을 확인해 주세요.",
    "applied": "이 회차의 추천을 이미 적용했습니다.",
    "target-changed": "기록 당시와 루틴 설정이 달라 현재 목표를 유지합니다.",
    "mixed-kinds": "워밍업·탑세트·백오프가 포함되어 일괄 증량을 보류합니다.",
    "unclassified-sets": "세트 유형을 확인할 수 없어 추천을 보류합니다.",
    "incomplete": "미완료 세트가 있어 이번 회차는 판정에서 제외했습니다.",
    "invalid": "작업 세트의 중량이나 반복 기록을 확인해 주세요.",
    "stopped": "중단한 기록은 증량 판정에서 제외했습니다.",
    "deload": "디로딩 세션은 연속 성공·실패 판정과 목표 변경에서 제외됩니다.",
    "below-min": action === "review" ? "3회 이상 연속 미달했습니다. 목표와 회복 상태를 확인해 주세요." : "목표 반복 수에 미달해 같은 목표로 재도전합니다.",
    "limit": "마지막 작업 세트의 RIR이 0이라 현재 목표를 유지합니다.",
    "repeat": "전 세트 목표 달성과 마지막 세트 1회 이상 초과 기록이 필요합니다.",
    "keep-reps": "현재 세트별 목표를 먼저 달성해 주세요.",
    "within-range": "상한에 도달하지 않은 첫 작업 세트에 1회를 더합니다.",
    "confirm": "연속 달성 " + candidate.streak + "/" + snap.policy.requiredSuccesses + "회입니다.",
    "confirmed": "동일 목표에서 " + candidate.streak + "회 연속 증량 조건을 충족했습니다.",
    "large-step": "기구의 다음 간격이 " + (100 * snap.increment / weight).toFixed(1) + "%로 10%를 초과합니다. 더 작은 단위가 가능한지 확인해 주세요.",
    "weight-limit": "다음 중량이 앱의 입력 상한을 넘습니다."
  };
  return {
    exerciseIndex, exerciseName: exercise.name, exerciseId: exercise.id, templateId:exercise.templateId,
    routineExerciseId: exercise.routineExerciseId, sessionId,
    recommendationKey: api.recommendationKey(exercise),
    currentSessionSaved: Boolean(sessionId) && action !== "skip",
    currentWeight: weight, nextWeight, currentSetTargets: current, nextSetTargets: next,
    currentStageIndex: target.stageIndex, nextStageIndex: target.stageIndex,
    performance: reason === "applied" ? null : performance,
    action, reasonCode: reason, evidence: reason === "applied" ? [] : evidence,
    text: nextWeight + "kg · " + next.join(" / ") + "회",
    reason: messages[reason] ?? "저장된 기록을 확인할 수 없어 추천을 보류합니다.",
    incrementReason: "자동 추천 · " + (target.strategy === "load" ? "고정 반복형" : "반복 범위형") +
      (snap.incrementKind === "list" ? " · 중량 목록" + (snap.increment ? " 다음 " + (Math.round((weight+snap.increment)*100)/100) + "kg" : "") :
        " · 조절 간격 " + snap.increment + "kg")
  };
}
