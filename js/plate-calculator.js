export const BAR_PRESETS = Object.freeze([
  Object.freeze({ id: "standard-20", label: "표준 바벨", shortLabel: "표준 20kg", weight: 20 }),
  Object.freeze({ id: "womens-15", label: "경량·여성 바벨", shortLabel: "경량 15kg", weight: 15 }),
  Object.freeze({ id: "ez-10", label: "EZ바", shortLabel: "EZ 10kg", weight: 10 }),
  Object.freeze({ id: "none-0", label: "머신·플레이트 로드", shortLabel: "봉 없음 0kg", weight: 0 })
]);

export const DEFAULT_PLATES = Object.freeze([25, 20, 15, 10, 5, 2.5, 1.25]);

export const PLATE_VISUAL_META = Object.freeze({
  25: Object.freeze({ color: "#dc2626", heightRatio: 1.0, widthPx: 18, label: "25" }),
  20: Object.freeze({ color: "#2563eb", heightRatio: 0.96, widthPx: 16, label: "20" }),
  15: Object.freeze({ color: "#d97706", heightRatio: 0.88, widthPx: 14, label: "15" }),
  10: Object.freeze({ color: "#059669", heightRatio: 0.78, widthPx: 13, label: "10" }),
  5: Object.freeze({ color: "#475569", heightRatio: 0.64, widthPx: 11, label: "5" }),
  2.5: Object.freeze({ color: "#4f46e5", heightRatio: 0.52, widthPx: 9, label: "2.5" }),
  1.25: Object.freeze({ color: "#64748b", heightRatio: 0.42, widthPx: 8, label: "1.25" })
});

const FALLBACK_VISUAL_META = Object.freeze({
  color: "#64748b",
  heightRatio: 0.56,
  widthPx: 10
});

function toCents(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

function fromCents(cents) {
  return Math.round(cents) / 100;
}

function round2(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

function formatWeight(value) {
  const rounded = round2(value);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function normalizeAvailablePlates(availablePlates) {
  const source = Array.isArray(availablePlates) ? availablePlates : DEFAULT_PLATES;
  const uniqueCents = new Set();
  for (const item of source) {
    const cents = toCents(item);
    if (cents > 0 && cents <= 10000) {
      uniqueCents.add(cents);
    }
  }
  return [...uniqueCents].sort((a, b) => b - a);
}

function decomposeGreedy(targetPerSideCents, sortedPlatesCents) {
  let remainingCents = Math.max(0, Math.round(targetPerSideCents));
  let usedCents = 0;
  const perSidePlates = [];
  const expandedPerSide = [];

  for (const plateCents of sortedPlatesCents) {
    if (remainingCents < plateCents) continue;
    const count = Math.floor(remainingCents / plateCents);
    if (count <= 0) continue;
    const weight = fromCents(plateCents);
    perSidePlates.push({ weight, count });
    for (let i = 0; i < count; i += 1) {
      expandedPerSide.push(weight);
    }
    const added = plateCents * count;
    usedCents += added;
    remainingCents -= added;
  }

  return {
    perSidePlates,
    expandedPerSide,
    usedCents,
    remainingCents
  };
}

export function getPlateVisualMeta(weight) {
  const key = formatWeight(weight);
  const preset = PLATE_VISUAL_META[key];
  if (preset) return preset;
  return {
    ...FALLBACK_VISUAL_META,
    label: key
  };
}

export function formatPlateBadges(perSidePlates) {
  if (!Array.isArray(perSidePlates) || perSidePlates.length === 0) {
    return "빈 봉 (원판 없음)";
  }
  return perSidePlates
    .map((item) => `${formatWeight(item.weight)}kg × ${item.count}`)
    .join(" · ");
}

export function calculateBarbellPlates({
  targetWeight,
  barWeight = 20,
  availablePlates = DEFAULT_PLATES
} = {}) {
  const safeTargetCents = Math.min(100000, Math.max(0, toCents(targetWeight)));
  const safeBarCents = Math.min(10000, Math.max(0, toCents(barWeight)));
  const safeTarget = fromCents(safeTargetCents);
  const safeBar = fromCents(safeBarCents);
  const platesCents = normalizeAvailablePlates(availablePlates);
  const normalizedAvailable = platesCents.map(fromCents);

  if (safeTargetCents < safeBarCents) {
    const diff = round2(fromCents(safeBarCents - safeTargetCents));
    return {
      status: "below-bar",
      exact: false,
      targetWeight: safeTarget,
      barWeight: safeBar,
      availablePlates: normalizedAvailable,
      perSidePlates: [],
      expandedPerSide: [],
      perSideWeight: 0,
      achievedWeight: safeBar,
      signedDiff: diff,
      absDiff: diff,
      remainingWeight: 0,
      nearestAlternative: null,
      badgeText: "빈 봉 (원판 없음)",
      message: `목표 중량이 봉 무게(${formatWeight(safeBar)}kg)보다 가볍습니다. 최소 ${formatWeight(safeBar)}kg (+${formatWeight(diff)}kg)부터 설정할 수 있어요.`
    };
  }

  if (safeTargetCents === safeBarCents) {
    return {
      status: "exact",
      exact: true,
      targetWeight: safeTarget,
      barWeight: safeBar,
      availablePlates: normalizedAvailable,
      perSidePlates: [],
      expandedPerSide: [],
      perSideWeight: 0,
      achievedWeight: safeBar,
      signedDiff: 0,
      absDiff: 0,
      remainingWeight: 0,
      nearestAlternative: null,
      badgeText: "빈 봉 (원판 없음)",
      message: safeBar > 0
        ? `빈 봉(${formatWeight(safeBar)}kg)만 사용하면 됩니다.`
        : "추가할 원판이 없습니다 (0kg)."
    };
  }

  if (platesCents.length === 0) {
    const signedDiff = round2(fromCents(safeBarCents - safeTargetCents));
    return {
      status: "no-plates",
      exact: false,
      targetWeight: safeTarget,
      barWeight: safeBar,
      availablePlates: [],
      perSidePlates: [],
      expandedPerSide: [],
      perSideWeight: 0,
      achievedWeight: safeBar,
      signedDiff,
      absDiff: round2(Math.abs(signedDiff)),
      remainingWeight: round2(fromCents(safeTargetCents - safeBarCents)),
      nearestAlternative: null,
      badgeText: "빈 봉 (원판 없음)",
      message: `사용 가능한 원판이 선택되지 않아 봉 무게(${formatWeight(safeBar)}kg, ${formatWeight(signedDiff)}kg)만 표시됩니다.`
    };
  }

  const neededPerSideCents = Math.round((safeTargetCents - safeBarCents) / 2);
  const floorCandidate = decomposeGreedy(neededPerSideCents, platesCents);
  const floorTotalCents = safeBarCents + floorCandidate.usedCents * 2;

  if (floorTotalCents === safeTargetCents) {
    return {
      status: "exact",
      exact: true,
      targetWeight: safeTarget,
      barWeight: safeBar,
      availablePlates: normalizedAvailable,
      perSidePlates: floorCandidate.perSidePlates,
      expandedPerSide: floorCandidate.expandedPerSide,
      perSideWeight: round2(fromCents(floorCandidate.usedCents)),
      achievedWeight: fromCents(floorTotalCents),
      signedDiff: 0,
      absDiff: 0,
      remainingWeight: 0,
      nearestAlternative: null,
      badgeText: formatPlateBadges(floorCandidate.perSidePlates),
      message: `한쪽에 ${formatWeight(fromCents(floorCandidate.usedCents))}kg씩 꽂으면 정확히 ${formatWeight(safeTarget)}kg입니다.`
    };
  }

  const smallestPlateCents = platesCents[platesCents.length - 1];
  const ceilTargetPerSideCents = floorCandidate.usedCents + smallestPlateCents;
  const ceilCandidate = decomposeGreedy(ceilTargetPerSideCents, platesCents);
  const ceilTotalCents = safeBarCents + ceilCandidate.usedCents * 2;

  const floorDiffCents = Math.abs(floorTotalCents - safeTargetCents);
  const ceilDiffCents = Math.abs(ceilTotalCents - safeTargetCents);

  // 동거리일 때는 안전을 위해 더 가벼운(floor) 조합 우선
  const pickCeil = ceilDiffCents < floorDiffCents;
  const chosen = pickCeil ? ceilCandidate : floorCandidate;
  const chosenTotalCents = pickCeil ? ceilTotalCents : floorTotalCents;
  const altTotalCents = pickCeil ? floorTotalCents : ceilTotalCents;

  const achievedWeight = fromCents(chosenTotalCents);
  const signedDiff = round2(fromCents(chosenTotalCents - safeTargetCents));
  const absDiff = round2(Math.abs(signedDiff));
  const altSignedDiff = round2(fromCents(altTotalCents - safeTargetCents));
  const signLabel = signedDiff > 0 ? `+${formatWeight(signedDiff)}` : `${formatWeight(signedDiff)}`;
  const altSignLabel = altSignedDiff > 0 ? `+${formatWeight(altSignedDiff)}` : `${formatWeight(altSignedDiff)}`;

  return {
    status: "approximate",
    exact: false,
    targetWeight: safeTarget,
    barWeight: safeBar,
    availablePlates: normalizedAvailable,
    perSidePlates: chosen.perSidePlates,
    expandedPerSide: chosen.expandedPerSide,
    perSideWeight: round2(fromCents(chosen.usedCents)),
    achievedWeight,
    signedDiff,
    absDiff,
    remainingWeight: round2(fromCents(safeTargetCents - floorTotalCents)),
    nearestAlternative: {
      achievedWeight: fromCents(altTotalCents),
      signedDiff: altSignedDiff
    },
    badgeText: formatPlateBadges(chosen.perSidePlates),
    message: `정확히 맞출 수 없어 가장 가까운 ${formatWeight(achievedWeight)}kg(${signLabel}kg)로 계산했어요. 대안: ${formatWeight(fromCents(altTotalCents))}kg(${altSignLabel}kg)`
  };
}

function getPreferencesStorageKey() {
  if (typeof window === "undefined") {
    return "jym-log:plate-calculator:guest";
  }
  const baseKey = window.JYMLog?.config?.storageKey || "jym-log";
  const userId = window.JYMLog?.storage?.activeUserId || "guest";
  return `${baseKey}:plate-calculator:${userId}`;
}

export function loadPlatePreferences() {
  const defaults = {
    barWeight: 20,
    availablePlates: [...DEFAULT_PLATES]
  };
  if (typeof window === "undefined" || !window.localStorage) {
    return defaults;
  }
  try {
    const raw = window.localStorage.getItem(getPreferencesStorageKey());
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const barNum = Number(parsed?.barWeight);
    const validBars = BAR_PRESETS.map((p) => p.weight);
    const barWeight = validBars.includes(barNum) ? barNum : 20;
    const plates = Array.isArray(parsed?.availablePlates)
      ? normalizeAvailablePlates(parsed.availablePlates).map((c) => fromCents(c))
      : [...DEFAULT_PLATES];
    return {
      barWeight,
      availablePlates: plates
    };
  } catch {
    return defaults;
  }
}

export function savePlatePreferences({ barWeight, availablePlates } = {}) {
  const validBars = BAR_PRESETS.map((p) => p.weight);
  const barNum = Number(barWeight);
  const normalized = {
    barWeight: validBars.includes(barNum) ? barNum : 20,
    availablePlates: Array.isArray(availablePlates)
      ? normalizeAvailablePlates(availablePlates).map((c) => fromCents(c))
      : [...DEFAULT_PLATES]
  };
  if (typeof window === "undefined" || !window.localStorage) {
    return normalized;
  }
  try {
    window.localStorage.setItem(getPreferencesStorageKey(), JSON.stringify(normalized));
  } catch {
    // 저장 공간 제한 등 예외는 무시하고 메모리 값 반환
  }
  return normalized;
}

const plateCalculatorApi = Object.freeze({
  BAR_PRESETS,
  DEFAULT_PLATES,
  PLATE_VISUAL_META,
  getPlateVisualMeta,
  formatPlateBadges,
  calculateBarbellPlates,
  loadPlatePreferences,
  savePlatePreferences
});

if (typeof window !== "undefined") {
  window.JYMLog = window.JYMLog || {};
  window.JYMLog.plateCalculator = plateCalculatorApi;
}
