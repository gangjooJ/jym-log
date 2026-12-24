(() => {
  "use strict";

  if (typeof window !== "undefined") {
    window.JYMLog = window.JYMLog || {};
  }

  const METRIC_LABELS = Object.freeze({
    estimatedOneRm: "추정 1RM",
    topWeight: "최고 중량",
    volume: "볼륨",
    workingVolume: "볼륨"
  });

  const VOLUME_STATUS_META = Object.freeze({
    low: Object.freeze({ key: "low", label: "부족" }),
    optimal: Object.freeze({ key: "optimal", label: "적정" }),
    high: Object.freeze({ key: "high", label: "고볼륨" })
  });

  const CHART_WIDTH = 320;
  const CHART_HEIGHT = 180;
  const CHART_PADDING = Object.freeze({
    top: 18,
    right: 16,
    bottom: 28,
    left: 44
  });

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function round1(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0;
    return Math.round(num * 10) / 10;
  }

  function round2(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0;
    return Math.round(num * 100) / 100;
  }

  function defaultFormatDate(timestampMillis) {
    const ms = Number(timestampMillis);
    if (!Number.isFinite(ms) || ms <= 0) return "";
    const date = new Date(ms);
    return `${date.getMonth() + 1}. ${date.getDate()}.`;
  }

  function formatDurationMinutes(seconds) {
    if (
      seconds === null ||
      seconds === undefined ||
      !Number.isFinite(Number(seconds)) ||
      Number(seconds) <= 0
    ) {
      return "—";
    }
    const sec = Number(seconds);
    if (sec < 60) {
      return "1분 미만";
    }
    return `${Math.round(sec / 60)}분`;
  }

  function formatPeriodDelta(change, kind) {
    if (
      !change ||
      change.previous === null ||
      change.previous === undefined ||
      Number(change.previous) === 0 ||
      change.delta === null ||
      change.delta === undefined ||
      !Number.isFinite(Number(change.delta))
    ) {
      return { text: "비교 기준 없음", trend: "neutral" };
    }

    const delta = Number(change.delta);
    if (kind === "duration") {
      const deltaMin = Math.round(delta / 60);
      if (deltaMin === 0) {
        return { text: "직전과 동일", trend: "neutral" };
      }
      const sign = deltaMin > 0 ? "+" : "";
      return {
        text: `${sign}${deltaMin}분`,
        trend: deltaMin > 0 ? "up" : "down"
      };
    }

    if (delta === 0) {
      return { text: "직전과 동일", trend: "neutral" };
    }

    const sign = delta > 0 ? "+" : "";
    const hasPct =
      change.ratePct !== null &&
      change.ratePct !== undefined &&
      Number.isFinite(Number(change.ratePct));
    const roundedPct = hasPct ? Math.round(Number(change.ratePct)) : null;
    const pctText =
      roundedPct !== null
        ? ` (${roundedPct > 0 ? "+" : ""}${roundedPct}%)`
        : "";
    const trend = delta > 0 ? "up" : "down";

    if (kind === "sessions") {
      return { text: `${sign}${round1(delta)}회${pctText}`, trend };
    }

    if (kind === "sets") {
      return { text: `${sign}${round1(delta)}세트${pctText}`, trend };
    }

    if (kind === "volume") {
      if (Math.abs(delta) >= 10000) {
        const tons = Math.round(delta / 100) / 10;
        return { text: `${sign}${tons}t${pctText}`, trend };
      }
      return {
        text: `${sign}${Math.round(delta).toLocaleString()}kg${pctText}`,
        trend
      };
    }

    return { text: `${sign}${round1(delta)}${pctText}`, trend };
  }

  function formatTrendChange(change, metricKey) {
    if (
      !change ||
      change.delta === null ||
      change.delta === undefined ||
      !Number.isFinite(Number(change.delta)) ||
      change.start === null ||
      change.start === undefined
    ) {
      return { text: "비교 기준 부족", trend: "neutral" };
    }

    const delta = Number(change.delta);
    if (delta === 0) {
      return { text: "변화 없음 (0%)", trend: "neutral" };
    }

    const sign = delta > 0 ? "+" : "";
    const isVolume =
      metricKey === "volume" || metricKey === "workingVolume";
    const valueText = isVolume
      ? `${sign}${Math.round(delta).toLocaleString()}kg`
      : `${sign}${round1(delta)}kg`;
    const hasPct =
      change.ratePct !== null &&
      change.ratePct !== undefined &&
      Number.isFinite(Number(change.ratePct));
    const pctText = hasPct
      ? ` (${Number(change.ratePct) > 0 ? "+" : ""}${round1(change.ratePct)}%)`
      : "";

    return {
      text: `${valueText}${pctText}`,
      trend: delta > 0 ? "up" : "down"
    };
  }

  function getVolumeStatusMeta(status) {
    if (status && Object.prototype.hasOwnProperty.call(VOLUME_STATUS_META, status)) {
      return VOLUME_STATUS_META[status];
    }
    return VOLUME_STATUS_META.low;
  }

  function getMetricLabel(metricKey) {
    return METRIC_LABELS[metricKey] || METRIC_LABELS.estimatedOneRm;
  }

  function getMetricValue(point, metricKey) {
    if (!point || typeof point !== "object") return 0;
    if (metricKey === "topWeight") {
      return Math.max(0, Number(point.topWeight) || 0);
    }
    if (metricKey === "volume" || metricKey === "workingVolume") {
      return Math.max(0, Number(point.workingVolume ?? point.volume) || 0);
    }
    return Math.max(0, Number(point.estimatedOneRm) || 0);
  }

  function formatMetricValue(value, metricKey) {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) {
      return "기록 없음";
    }
    if (metricKey === "volume" || metricKey === "workingVolume") {
      return `${Math.round(num).toLocaleString()}kg`;
    }
    return `${round1(num)}kg`;
  }

  function formatAxisTick(value, metricKey) {
    const num = Number(value);
    if (!Number.isFinite(num)) return "0";
    const isVolume = metricKey === "volume" || metricKey === "workingVolume";
    if (isVolume && Math.abs(num) >= 1000) {
      const k = Math.round(num / 100) / 10;
      return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
    }
    if (isVolume) {
      return String(Math.round(num));
    }
    const rounded = round1(num);
    return rounded % 1 === 0 ? String(Math.round(rounded)) : String(rounded);
  }

  function pickXLabelIndices(count, maxLabels = 5) {
    if (count <= 0) return [];
    if (count <= maxLabels) {
      return Array.from({ length: count }, (_, i) => i);
    }
    const indices = [0];
    const step = (count - 1) / (maxLabels - 1);
    for (let i = 1; i < maxLabels - 1; i += 1) {
      indices.push(Math.round(i * step));
    }
    indices.push(count - 1);
    return [...new Set(indices)].sort((a, b) => a - b);
  }

  function buildTrendChartModel(points, metricKey, selectedIndex = null, options = {}) {
    const list = Array.isArray(points) ? points : [];
    if (list.length === 0) {
      return { empty: true };
    }

    const formatDate =
      typeof options.formatDate === "function"
        ? options.formatDate
        : defaultFormatDate;

    const plotW = CHART_WIDTH - CHART_PADDING.left - CHART_PADDING.right;
    const plotH = CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom;
    const baselineY = CHART_PADDING.top + plotH;

    const values = list.map((point) => getMetricValue(point, metricKey));
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);

    let yMin;
    let yMax;
    if (maxVal === minVal) {
      const pad = Math.max(1, maxVal * 0.1);
      yMin = Math.max(0, round1(minVal - pad));
      yMax = round1(maxVal + pad);
      if (yMax <= yMin) yMax = yMin + 2;
    } else {
      const span = maxVal - minVal;
      const pad = span * 0.15;
      yMin = Math.max(0, round1(minVal - pad));
      yMax = round1(maxVal + pad);
    }

    const ySpan = Math.max(0.001, yMax - yMin);
    const mapY = (val) => {
      const ratio = (val - yMin) / ySpan;
      const clamped = Math.max(0, Math.min(1, ratio));
      return round2(CHART_PADDING.top + (1 - clamped) * plotH);
    };

    const rawMid = (yMin + yMax) / 2;
    const yTicks = [
      { value: yMax, y: CHART_PADDING.top, label: formatAxisTick(yMax, metricKey) },
      { value: rawMid, y: round2(CHART_PADDING.top + plotH / 2), label: formatAxisTick(rawMid, metricKey) },
      { value: yMin, y: baselineY, label: formatAxisTick(yMin, metricKey) }
    ];

    const coords = list.map((point, index) => {
      const value = values[index];
      const x =
        list.length === 1
          ? round2(CHART_PADDING.left + plotW / 2)
          : round2(CHART_PADDING.left + (index / (list.length - 1)) * plotW);
      const y =
        list.length === 1
          ? round2(CHART_PADDING.top + plotH * 0.45)
          : mapY(value);
      return {
        index,
        x,
        y,
        value,
        dateText: formatDate(point.completedAtMillis),
        isDeload: Boolean(point.isDeload),
        isPr: Boolean(point.isPr),
        point
      };
    });

    const segments = [];
    for (let i = 0; i < coords.length - 1; i += 1) {
      const a = coords[i];
      const b = coords[i + 1];
      segments.push({
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        isDeloadSegment: Boolean(a.isDeload || b.isDeload)
      });
    }

    let areaPath = "";
    if (coords.length >= 2) {
      const lineOps = coords
        .map((c, idx) => `${idx === 0 ? "M" : "L"}${c.x},${c.y}`)
        .join(" ");
      areaPath = `${lineOps} L${coords[coords.length - 1].x},${baselineY} L${coords[0].x},${baselineY} Z`;
    }

    const labelIndices = pickXLabelIndices(coords.length, 5);
    const xLabels = labelIndices.map((idx) => {
      const c = coords[idx];
      let anchor = "middle";
      if (coords.length >= 2) {
        if (idx === 0) anchor = "start";
        else if (idx === coords.length - 1) anchor = "end";
      }
      return {
        index: idx,
        x: c.x,
        y: CHART_HEIGHT - 8,
        anchor,
        text: c.dateText
      };
    });

    const hasExplicitIndex =
      selectedIndex !== null &&
      selectedIndex !== undefined &&
      Number.isInteger(Number(selectedIndex));
    const activeIndex = hasExplicitIndex
      ? Math.max(0, Math.min(coords.length - 1, Number(selectedIndex)))
      : coords.length - 1;

    return {
      empty: false,
      width: CHART_WIDTH,
      height: CHART_HEIGHT,
      padding: CHART_PADDING,
      baselineY,
      metricKey,
      metricLabel: getMetricLabel(metricKey),
      yTicks,
      coords,
      segments,
      areaPath,
      xLabels,
      activeIndex,
      hasDeload: coords.some((c) => c.isDeload),
      hasPr: coords.some((c) => c.isPr)
    };
  }

  function renderTrendChartSvg(model) {
    if (!model || model.empty) {
      return "";
    }

    const { width, height, padding, baselineY, metricKey, metricLabel, yTicks, coords, segments, areaPath, xLabels, activeIndex } = model;
    const gridRight = width - padding.right;

    const gridMarkup = yTicks
      .map(
        (tick) =>
          `<line class="analysis-trend-grid" x1="${padding.left}" y1="${tick.y}" x2="${gridRight}" y2="${tick.y}" />` +
          `<text class="analysis-trend-axis" x="${padding.left - 7}" y="${tick.y + 3}" text-anchor="end">${escapeHtml(tick.label)}</text>`
      )
      .join("");

    const areaMarkup = areaPath
      ? `<path class="analysis-trend-area" d="${areaPath}" fill="url(#analysisTrendAreaGrad)" />`
      : "";

    const linesMarkup = segments
      .map((seg) =>
        seg.isDeloadSegment
          ? `<line class="analysis-trend-line is-deload" x1="${seg.x1}" y1="${seg.y1}" x2="${seg.x2}" y2="${seg.y2}" stroke-dasharray="4 3" />`
          : `<line class="analysis-trend-line" x1="${seg.x1}" y1="${seg.y1}" x2="${seg.x2}" y2="${seg.y2}" />`
      )
      .join("");

    const activeCoord = coords[activeIndex] || coords[coords.length - 1];
    const crosshairMarkup = activeCoord
      ? `<line class="analysis-trend-crosshair" x1="${activeCoord.x}" y1="${padding.top}" x2="${activeCoord.x}" y2="${baselineY}" stroke-dasharray="3 3" />`
      : "";

    const pointsMarkup = coords
      .map((c) => {
        const isSelected = c.index === activeIndex;
        const classes = ["analysis-trend-point"];
        if (c.isDeload) classes.push("is-deload");
        if (c.isPr) classes.push("is-pr");
        if (isSelected) classes.push("is-selected");

        const formattedVal = formatMetricValue(c.value, metricKey);
        const tag = c.isDeload ? ", 디로딩" : c.isPr ? ", PR" : "";
        const ariaLabel = `${c.dateText} ${metricLabel} ${formattedVal}${tag}`;

        const halo = isSelected
          ? `<circle class="analysis-trend-halo" cx="${c.x}" cy="${c.y}" r="8" />`
          : "";

        let marker;
        if (c.isDeload) {
          const d = isSelected ? 5 : 4;
          const pts = `${c.x},${c.y - d} ${c.x + d},${c.y} ${c.x},${c.y + d} ${c.x - d},${c.y}`;
          marker = `<polygon class="analysis-trend-marker is-deload" points="${pts}" />`;
        } else {
          const r = c.isPr ? (isSelected ? 5 : 4.2) : isSelected ? 4.5 : 3.5;
          marker = `<circle class="analysis-trend-marker${c.isPr ? " is-pr" : ""}" cx="${c.x}" cy="${c.y}" r="${r}" />`;
        }

        return (
          `<g class="${classes.join(" ")}" role="button" tabindex="0" data-point-index="${c.index}" aria-label="${escapeHtml(ariaLabel)}" aria-pressed="${String(isSelected)}">` +
          `<circle class="analysis-trend-hit" cx="${c.x}" cy="${c.y}" r="14" />` +
          halo +
          marker +
          `</g>`
        );
      })
      .join("");

    const xLabelsMarkup = xLabels
      .map(
        (label) =>
          `<text class="analysis-trend-axis" x="${label.x}" y="${label.y}" text-anchor="${label.anchor}">${escapeHtml(label.text)}</text>`
      )
      .join("");

    const ariaChartLabel = `${metricLabel} 추세 그래프 (${coords.length}회 세션)`;

    return (
      `<svg class="analysis-trend-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(ariaChartLabel)}" preserveAspectRatio="xMidYMid meet">` +
      `<defs>` +
      `<linearGradient id="analysisTrendAreaGrad" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0%" stop-color="var(--accent)" stop-opacity="0.22" />` +
      `<stop offset="100%" stop-color="var(--accent)" stop-opacity="0.01" />` +
      `</linearGradient>` +
      `</defs>` +
      gridMarkup +
      areaMarkup +
      linesMarkup +
      crosshairMarkup +
      pointsMarkup +
      xLabelsMarkup +
      `</svg>`
    );
  }

  function formatPointTooltip(point, metricKey, formatDateFn) {
    if (!point || typeof point !== "object") {
      return {
        dateText: "—",
        metricLabel: getMetricLabel(metricKey),
        valueText: "기록 없음",
        topSetText: "세트 정보 없음",
        isDeload: false,
        isPr: false
      };
    }

    const fmtDate =
      typeof formatDateFn === "function" ? formatDateFn : defaultFormatDate;
    const dateText = fmtDate(point.completedAtMillis) || point.dateKey || "—";
    const value = getMetricValue(point, metricKey);
    const valueText = formatMetricValue(value, metricKey);

    let topSetText = "세트 정보 없음";
    if (point.topSet && Number(point.topSet.weight) > 0 && Number(point.topSet.reps) > 0) {
      topSetText = `${point.topSet.weight}kg × ${point.topSet.reps}회`;
      if (
        point.topSet.rir !== null &&
        point.topSet.rir !== undefined &&
        Number.isFinite(Number(point.topSet.rir))
      ) {
        topSetText += ` · RIR ${point.topSet.rir}`;
      }
    }

    return {
      dateText,
      metricLabel: getMetricLabel(metricKey),
      valueText,
      topSetText,
      isDeload: Boolean(point.isDeload),
      isPr: Boolean(point.isPr)
    };
  }

  const api = Object.freeze({
    escapeHtml,
    formatDurationMinutes,
    formatPeriodDelta,
    formatTrendChange,
    getVolumeStatusMeta,
    getMetricLabel,
    getMetricValue,
    formatMetricValue,
    buildTrendChartModel,
    renderTrendChartSvg,
    formatPointTooltip
  });

  if (typeof window !== "undefined") {
    window.JYMLog.analysisCharts = api;
  }
})();
