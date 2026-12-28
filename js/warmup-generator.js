export const WARMUP_PRESETS = Object.freeze({
  standard: Object.freeze({
    id: "standard",
    label: "표준",
    shortLabel: "표준",
    description: "빈 봉 → 50% → 70% → 85% (3~4단계)",
    includeEmptyBar: true,
    stages: Object.freeze([
      Object.freeze({ percent: 50, reps: 8 }),
      Object.freeze({ percent: 70, reps: 5 }),
      Object.freeze({ percent: 85, reps: 3 })
    ])
  }),
  quick: Object.freeze({
    id: "quick",
    label: "빠른",
    shortLabel: "빠른",
    description: "55% → 80% (2단계)",
    includeEmptyBar: false,
    stages: Object.freeze([
      Object.freeze({ percent: 55, reps: 8 }),
      Object.freeze({ percent: 80, reps: 4 })
    ])
  }),
  heavy: Object.freeze({
    id: "heavy",
    label: "고중량",
    shortLabel: "고중량",
    description: "빈 봉 → 50% → 70% → 82.5% → 90% (4~5단계)",
    includeEmptyBar: true,
    stages: Object.freeze([
      Object.freeze({ percent: 50, reps: 6 }),
      Object.freeze({ percent: 70, reps: 4 }),
      Object.freeze({ percent: 82.5, reps: 2 }),
      Object.freeze({ percent: 90, reps: 1 })
    ])
  })
});

const NON_BARBELL_EQUIPMENTS = new Set([
  "dumbbell",
  "cable",
  "machine",
  "bodyweight"
]);

const BARBELL_NAME_PATTERN = /바벨|벤치프레스|스쿼트|데드리프트|오버헤드|밀리터리/;

function round2(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

function toCents(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

function snapWeight(rawWeight, { step = 2.5, incrementKind, availableWeights } = {}) {
  const numeric = Math.max(0, Number(rawWeight) || 0);
  const targetCents = Math.round(Math.min(1000, numeric) * 100);

  if (incrementKind === "list" && Array.isArray(availableWeights) && availableWeights.length >= 2) {
    const sorted = [...new Set(
      availableWeights
        .map(Number)
        .filter((v) => Number.isFinite(v) && v > 0 && v <= 1000)
    )].sort((a, b) => a - b);

    if (sorted.length > 0) {
      let best = sorted[0];
      let bestDiff = Math.abs(Math.round(best * 100) - targetCents);
      for (let i = 1; i < sorted.length; i += 1) {
        const candidate = sorted[i];
        const diff = Math.abs(Math.round(candidate * 100) - targetCents);
        // 동거리 시 낮은 중량 우선
        if (diff < bestDiff) {
          best = candidate;
          bestDiff = diff;
        }
      }
      return round2(best);
    }
  }

  const rawStep = Number(step);
  const safeStep = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : 2.5;
  const stepCents = Math.max(1, Math.round(safeStep * 100));
  const snappedCents = Math.round(targetCents / stepCents) * stepCents;
  return round2(Math.min(100000, Math.max(0, snappedCents)) / 100);
}

export function resolveReferenceWorkingWeight(exercise = {}, sets = []) {
  const list = Array.isArray(sets) ? sets : [];
  const topSet = list.find((s) => s?.kind === "top" && Number(s?.weight) > 0);
  if (topSet) {
    return round2(Number(topSet.weight));
  }
  const firstWorkSet = list.find((s) => s?.kind !== "warmup" && Number(s?.weight) > 0);
  if (firstWorkSet) {
    return round2(Number(firstWorkSet.weight));
  }
  const fallback = Number(exercise?.weight);
  return Number.isFinite(fallback) && fallback > 0 ? round2(fallback) : 0;
}

export function inferDefaultBarWeight(exercise = {}, preferredBarWeight = 20) {
  const equipment = String(exercise?.equipment || "").trim().toLowerCase();
  if (NON_BARBELL_EQUIPMENTS.has(equipment)) {
    return 0;
  }
  const fallbackBar = Number.isFinite(Number(preferredBarWeight)) && Number(preferredBarWeight) > 0
    ? round2(Number(preferredBarWeight))
    : 20;
  if (equipment === "barbell") {
    return fallbackBar;
  }
  const name = String(exercise?.name || "");
  if (BARBELL_NAME_PATTERN.test(name)) {
    return fallbackBar;
  }
  return 0;
}

export function generateWarmupSets({
  workingWeight,
  presetId = "standard",
  equipment,
  barWeight,
  step,
  incrementKind,
  availableWeights,
  exercise
} = {}) {
  const preset = Object.hasOwn(WARMUP_PRESETS, presetId)
    ? WARMUP_PRESETS[presetId]
    : WARMUP_PRESETS.standard;

  const safeWorking = round2(Math.max(0, Number(workingWeight) || 0));
  const resolvedEquipment = equipment ?? exercise?.equipment ?? "barbell";
  const resolvedIncrementKind = incrementKind ?? exercise?.incrementKind;
  const resolvedAvailableWeights = availableWeights ?? exercise?.availableWeights;
  const rawStep = Number(step ?? exercise?.increment);
  const resolvedStep = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : 2.5;

  const resolvedBarWeight = barWeight !== undefined && barWeight !== null && barWeight !== ""
    ? round2(Math.max(0, Number(barWeight) || 0))
    : inferDefaultBarWeight({ ...(exercise || {}), equipment: resolvedEquipment }, 20);

  if (safeWorking <= 0) {
    return {
      presetId: preset.id,
      workingWeight: safeWorking,
      barWeight: resolvedBarWeight,
      step: resolvedStep,
      sets: [],
      emptyReason: "작업 중량을 입력하면 워밍업 세트를 계산해요."
    };
  }

  const workingCents = toCents(safeWorking);
  const barCents = toCents(resolvedBarWeight);
  const snapOptions = {
    step: resolvedStep,
    incrementKind: resolvedIncrementKind,
    availableWeights: resolvedAvailableWeights
  };

  const candidates = [];

  if (preset.includeEmptyBar && resolvedBarWeight > 0 && workingCents > barCents) {
    candidates.push({
      weight: resolvedBarWeight,
      reps: 10,
      kind: "warmup",
      rir: null,
      done: false,
      label: "빈 봉",
      percent: null
    });
  }

  for (const stage of preset.stages) {
    const rawWeight = safeWorking * (stage.percent / 100);
    let snapped = snapWeight(rawWeight, snapOptions);
    if (resolvedBarWeight > 0 && snapped < resolvedBarWeight) {
      snapped = resolvedBarWeight;
    }
    const snappedCents = toCents(snapped);
    if (snappedCents <= 0 || snappedCents >= workingCents) {
      continue;
    }
    candidates.push({
      weight: snapped,
      reps: stage.reps,
      kind: "warmup",
      rir: null,
      done: false,
      label: `${stage.percent}%`,
      percent: stage.percent
    });
  }

  // 오름차순 유지 및 중복 중량 자동 축약·제거 (먼저 추가된 빈 봉/낮은 비율 단계 우선 보존)
  const sets = [];
  let prevCents = -1;
  for (const candidate of candidates) {
    const currentCents = toCents(candidate.weight);
    if (currentCents <= prevCents) {
      continue;
    }
    sets.push(candidate);
    prevCents = currentCents;
  }

  const emptyReason = sets.length === 0
    ? (resolvedBarWeight > 0 && workingCents <= barCents
        ? `기준 중량이 빈 봉(${resolvedBarWeight}kg) 이하라 추가 워밍업이 필요 없어요.`
        : "기준 중량이 너무 가벼워 추가 워밍업 세트를 생성하지 않았어요.")
    : null;

  return {
    presetId: preset.id,
    workingWeight: safeWorking,
    barWeight: resolvedBarWeight,
    step: resolvedStep,
    sets,
    emptyReason
  };
}

export const WARMUP_CUSTOM_STORAGE_KEY = "jym-log:custom-warmups:v1";

export function normalizeWarmupExerciseKey(exercise = {}) {
  const raw = String(exercise?.templateId || exercise?.name || exercise?.id || "").trim();
  if (!raw) return "";
  return raw.replace(/\s+/g, " ").toLowerCase();
}

export function normalizeCustomWarmupSteps(steps = []) {
  if (!Array.isArray(steps)) return [];
  const out = [];
  for (const item of steps.slice(0, 10)) {
    if (!item || typeof item !== "object") continue;
    const rawW = Number(item.weight);
    const weight = Number.isFinite(rawW) ? round2(Math.min(1000, Math.max(0, rawW))) : 0;
    const rawR = Number(item.reps);
    const reps = Number.isFinite(rawR) ? Math.min(100, Math.max(1, Math.round(rawR))) : 5;
    const label = String(item.label || "커스텀").trim().slice(0, 24) || "커스텀";
    out.push({
      weight,
      reps,
      kind: "warmup",
      rir: null,
      done: false,
      label,
      percent: null
    });
  }
  return out;
}

function readCustomWarmupMap(storage) {
  try {
    const store = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    if (!store) return {};
    const raw = store.getItem(WARMUP_CUSTOM_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeCustomWarmupMap(map, storage) {
  try {
    const store = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    if (!store) return false;
    store.setItem(WARMUP_CUSTOM_STORAGE_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function getCustomWarmupSteps(exercise = {}, storage) {
  const key = normalizeWarmupExerciseKey(exercise);
  if (!key) return null;
  const map = readCustomWarmupMap(storage);
  if (!Object.hasOwn(map, key) || !Array.isArray(map[key])) return null;
  const normalized = normalizeCustomWarmupSteps(map[key]);
  return normalized.length > 0 ? normalized : null;
}

export function saveCustomWarmupSteps(exercise = {}, steps = [], storage) {
  const key = normalizeWarmupExerciseKey(exercise);
  if (!key) return [];
  const normalized = normalizeCustomWarmupSteps(steps);
  const map = readCustomWarmupMap(storage);
  if (normalized.length === 0) {
    delete map[key];
  } else {
    map[key] = normalized.map(({ weight, reps, label }) => ({ weight, reps, label }));
  }
  writeCustomWarmupMap(map, storage);
  return normalized;
}

export function clearCustomWarmupSteps(exercise = {}, storage) {
  const key = normalizeWarmupExerciseKey(exercise);
  if (!key) return false;
  const map = readCustomWarmupMap(storage);
  if (!Object.hasOwn(map, key)) return false;
  delete map[key];
  return writeCustomWarmupMap(map, storage);
}

const warmupGeneratorApi = Object.freeze({
  WARMUP_PRESETS,
  WARMUP_CUSTOM_STORAGE_KEY,
  resolveReferenceWorkingWeight,
  inferDefaultBarWeight,
  generateWarmupSets,
  normalizeWarmupExerciseKey,
  normalizeCustomWarmupSteps,
  getCustomWarmupSteps,
  saveCustomWarmupSteps,
  clearCustomWarmupSteps
});

if (typeof window !== "undefined") {
  window.JYMLog = window.JYMLog || {};
  window.JYMLog.warmupGenerator = warmupGeneratorApi;
}
