// Shared with the existing exercise trend. Use the recorded units.
export function calculateEstimatedOneRm(weight, reps) {
  const normalizedWeight = Math.max(0, Number(weight) || 0);

  const normalizedReps = Math.max(0, Number(reps) || 0);

  if (normalizedWeight <= 0 || normalizedReps <= 0) {
    return 0;
  }

  if (normalizedReps === 1) {
    return normalizedWeight;
  }

  return Math.round(normalizedWeight * (1 + Math.min(normalizedReps, 30) / 30) * 10) / 10;
}

// Only called with consecutive, validated, same-target work sets, newest first.
// No assessment changes the underlying progression decision.
export function summarizePerformance({ rows, targets, weight }) {
  const points = rows.map((row) => {
    const reps = row.sets.map((s) => s.reps);
    const best = Math.max(...reps);
    return {
      total: reps.reduce((a, b) => a + b, 0),
      best,
      rir: row.sets.at(-1).rir,
      missed: reps.some((n, i) => n < targets[i]),
      estimate: best <= 10 ? calculateEstimatedOneRm(weight, best) : null,
    };
  });
  const latest = points[0],
    previous = points[1];
  const delta =
    latest.estimate != null && previous?.estimate != null
      ? Math.round(10 * (latest.estimate - previous.estimate)) / 10
      : null;
  const plateau =
    points.length === 3 &&
    points.every((p, i) => {
      if (!p.missed) return false;
      const older = points[i + 1];
      if (!older) return true;
      return (
        p.total <= older.total &&
        p.best <= older.best &&
        !(p.rir != null && older.rir != null && p.rir > older.rir)
      );
    });
  const last = rows[0].sets.at(-1);
  const assessed = last.maxEffort === true && last.kind === "work" && last.rir === 0;
  return {
    estimate: latest.estimate,
    delta,
    assessment: assessed
      ? { target: targets.at(-1), actual: last.reps, difference: last.reps - targets.at(-1) }
      : null,
    plateau,
    totals: points.map(p=>p.total).reverse(),
    fatigue: rows.slice(0,2).map(r=>r.fatigue).reverse(),
    highFatigue: plateau && rows.slice(0, 2).every((row) => [4, 5].includes(row.fatigue)),
    window: plateau ? rows.map((row) => row.time).join("/") : null,
  };
}
