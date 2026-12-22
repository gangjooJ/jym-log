// Offline reference model. Receives one user's single exercise history, newest first.
// The caller must supply immutable target snapshots and deduplicate storage revisions.
const positiveInt = n => Number.isSafeInteger(n) && n > 0;
const cents = n => typeof n === "number" && positiveInt(Math.round(n * 100)) &&
  Math.round(n * 100) / 100 === n ? Math.round(n * 100) : null;
const id = value => typeof value === "string" && value.trim().length > 0;

function evaluate(row, plan) {
  if (!Array.isArray(row.sets) || row.sets.some(s => !["work", "warmup"].includes(s?.kind)))
    return "invalid";
  const work = row.sets.filter(s => s.kind === "work");
  if (work.length > plan.sets) return "invalid";
  if (work.length < plan.sets || work.some(s => s.done !== true)) return "incomplete";
  if (work.some(s => s.weight !== plan.weight || !positiveInt(s.reps))) return "invalid";
  const rir = work.at(-1).rir;
  if (rir != null && (!Number.isInteger(rir) || rir < 0 || rir > 4)) return "invalid";
  if (work.some(s => s.reps < plan.min)) return "miss";
  if (rir === 0) return "limit";
  if (plan.mode === "range" && work.some(s => s.reps < plan.max)) return "build";
  if (plan.mode === "fixed" && work.at(-1).reps <= plan.min) return "repeat";
  return "pass";
}

export function preview(plan, rows) {
  const result = (action, reason, detail = {}) => ({ action, reason, ...detail });
  const skip = reason => result("skip", reason);
  if (plan?.mode === "manual") return skip("manual");
  const weights = plan?.availableWeights;
  let atLimit = false;
  if (weights !== undefined) {
    if (!Array.isArray(weights) || weights.length < 2 || weights.length > 500 ||
        weights.some((w,i) => !cents(w) || w > 1000 || (i && w <= weights[i-1]))) return skip("invalid-plan");
    const index = weights.indexOf(plan.weight);
    if (index < 0) return skip("invalid-plan");
    atLimit = index === weights.length - 1;
    const expected = atLimit ? 0 : (cents(weights[index+1]) - cents(plan.weight)) / 100;
    if (plan.step !== expected) return skip("invalid-plan");
  }
  if (!id(plan?.key) || !["range", "fixed"].includes(plan.mode) ||
      !positiveInt(plan.sets) || !positiveInt(plan.min) || !positiveInt(plan.max) ||
      (plan.mode === "fixed" ? plan.min !== plan.max : plan.min >= plan.max) ||
      !cents(plan.weight) || (!atLimit && !cents(plan.step))) return skip("invalid-plan");
  const confirmations = plan.requiredSuccesses ?? 2;
  if (!positiveInt(confirmations) || confirmations > 10) return skip("invalid-plan");
  if (!Array.isArray(rows) || !rows.length) return skip("missing-history");

  const seen = new Map();
  let previousTime = Infinity;
  const unique = [];
  for (const row of rows) {
    if (!id(row?.sessionId) || !positiveInt(row.time) || !id(row.key)) return skip("invalid-row");
    if (seen.has(row.sessionId)) {
      if (seen.get(row.sessionId) !== JSON.stringify(row)) return skip("conflict");
      continue;
    }
    if (row.time >= previousTime) return skip("order");
    previousTime = row.time;
    seen.set(row.sessionId, JSON.stringify(row));
    unique.push(row);
  }

  let streak = 0;
  let first;
  for (const row of unique) {
    if (row.key !== plan.key) {
      if (!first) return skip("target-changed");
      break;
    }
    if (row.stopReason) {
      if (!first) return skip("stopped");
      break;
    }
    const state = evaluate(row, plan);
    first ??= state;
    if (state !== first || !["pass", "miss"].includes(state)) break;
    streak++;
  }
  if (["invalid", "incomplete"].includes(first)) return skip(first);
  if (first === "miss") return result(streak >= 3 ? "review" : "hold", "below-min", { streak });
  if (first === "build") {
    const targets = rows[0].sets.filter(s => s.kind === "work").map(s => Math.min(s.reps, plan.max));
    targets[targets.findIndex(r => r < plan.max)]++;
    return result("add-rep", "within-range", { targets });
  }
  if (first !== "pass") return result("hold", first);
  if (streak < confirmations) return result("hold", "confirm", { streak });
  if (atLimit) return result("hold", "at-limit", { streak });
  const load = cents(plan.weight);
  const step = cents(plan.step);
  if (!Number.isSafeInteger(load + step) || step > Math.floor(load / 10))
    return result("review", "large-step", { streak });
  return result("increase", "confirmed", {
    streak, nextWeight: (load + step) / 100, repsPerSet: plan.min
  });
}
