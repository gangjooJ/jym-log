import { compareSession } from "./progression-comparison.js";

// Reconstruct the prescription from the session, never from today's routine.
function prescription(item) {
  const s = item?.progressionSnapshot;
  const t = s?.target;
  if (!t || !Array.isArray(t.inputSetTargets) || !s.policy || !item.exerciseId) return null;
  return {
    id: item.exerciseId,
    name: item.name,
    equipment: item.equipment,
    templateId: item.templateId,
    routineId: s.routineId,
    routineExerciseId: item.routineExerciseId,
    goal: s.goal,
    increment: s.increment,
    incrementKind: s.incrementKind,
    availableWeights: s.availableWeights,
    weight: t.weight,
    sets: t.setCount,
    min: t.minReps,
    max: t.maxReps,
    plannedReps: t.inputSetTargets,
    progressionPolicy: s.policy,
    progressionState: s.state,
  };
}

function observed(next, item, weight, targets) {
  if (!next || next.stopReason || !Array.isArray(next.exercises)) return null;
  const matches = next.exercises.filter((e) => e?.routineExerciseId === item.routineExerciseId);
  if (matches.length !== 1) return null;
  const x = matches[0],
    t = x.progressionSnapshot?.target;
  if (
    x.stopReason ||
    x.exerciseId !== item.exerciseId ||
    x.equipment !== item.equipment ||
    t?.weight !== weight ||
    JSON.stringify(t.inputSetTargets) !== JSON.stringify(targets) ||
    !Array.isArray(x.sets) ||
    x.sets.length !== targets.length ||
    x.sets.some(
      (s) =>
        s?.kind !== "work" ||
        s.done !== true ||
        s.weight !== weight ||
        !Number.isSafeInteger(s.reps) ||
        s.reps <= 0,
    )
  )
    return null;
  return x.sets.every((s, i) => s.reps >= targets[i]);
}

export function replayProgression({ app, userId, sessions }) {
  if (!userId || !Array.isArray(sessions) || sessions.some((s) => s?.userId !== userId))
    throw Error("계정을 확인할 수 없습니다.");
  const groups = new Map(),
    seen = new Map();
  let invalid = 0;
  for (const s of sessions) {
    if (
      !s.id ||
      !s.routineId ||
      !Number.isSafeInteger(s.completedAtMillis) ||
      s.completedAtMillis <= 0 ||
      !Array.isArray(s.exercises)
    ) {
      invalid++;
      continue;
    }
    const prev = seen.get(s.id);
    if (prev && JSON.stringify(prev) !== JSON.stringify(s))
      throw Error("중복 기록이 일치하지 않습니다.");
    seen.set(s.id, s);
  }
  const ordered = [...seen.values()].sort((a, b) => a.completedAtMillis - b.completedAtMillis);
  for (const [i, s] of ordered.entries()) {
    for (const item of s.exercises) {
      if (!item?.routineExerciseId) {
        invalid++;
        continue;
      }
      const key = JSON.stringify([s.routineId, item.routineExerciseId, item.equipment]);
      if (!groups.has(key))
        groups.set(key, {
          name: item.name || "운동",
          equipment: item.equipment,
          total: 0,
          valid: 0,
          same: 0,
          followed: 0,
          achieved: 0,
        });
      const g = groups.get(key);
      g.total++;
      const ex = prescription(item);
      if (
        !ex ||
        [ordered[i - 1], ordered[i + 1]].some(
          (other) => other?.completedAtMillis === s.completedAtMillis,
        )
      )
        continue;
      // The immediately following workout is inspected only after scoring.
      const { candidate: c, legacy: l } = compareSession({
        app,
        userId,
        sessionId: s.id,
        exercise: ex,
        sessions: ordered.slice(0, i + 1),
      });
      if (!l || c.action === "skip") continue;
      g.valid++;
      const weight = c.nextWeight ?? ex.weight;
      const targets =
        c.action === "increase" ? ex.plannedReps.map(() => c.repsPerSet) : (c.targets ?? ex.plannedReps);
      if (weight === l.nextWeight && JSON.stringify(targets) === JSON.stringify(l.nextSetTargets))
        g.same++;
      if (c.action === "review") continue;
      const next = ordered
        .slice(i + 1)
        .find(
          (r) =>
            r.routineId === s.routineId &&
            r.exercises.some((e) => e?.routineExerciseId === item.routineExerciseId),
        );
      if (next && ordered.filter((r) => r.completedAtMillis === next.completedAtMillis).length > 1)
        continue;
      const ok = observed(next, item, weight, targets);
      if (ok !== null) {
        g.followed++;
        if (ok) g.achieved++;
      }
    }
  }
  return { sessions: ordered.length, invalid, groups: [...groups.values()] };
}

export function reportText(report) {
  const percent = (n, d) =>
    d ? Math.round((n * 100) / d) + "% (" + n + "/" + d + ")" : "비교 자료 없음";
  const labels = window.JYMLog.exerciseCatalog;
  return [
    `최근 ${report.sessions}회 · 식별 불가 ${report.invalid}건`,
    ...report.groups.map((g) =>
      [
        g.name + " · " + (labels?.getEquipmentLabel(g.equipment) || "기타"),
        "판정 가능 " + percent(g.valid, g.total) + " · 제외 " + (g.total - g.valid) + "건",
        "기존 목표와 일치 " + percent(g.same, g.valid),
        "같은 목표로 진행한 다음 회차 달성 " + percent(g.achieved, g.followed),
      ].join("\n"),
    ),
    "각 회차 당시 기록으로 계산했습니다. 다음 회차는 달성 여부 확인에만 사용합니다.",
  ].join("\n\n");
}
