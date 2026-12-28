export const DEFAULT_GYM_ENV_SETTINGS = Object.freeze({
  wakeLock: true,
  restSound: true,
  restVibrate: true
});

export const REST_VIBRATION_PATTERN = Object.freeze([160, 80, 160]);
const REST_CHIME_NOTES = Object.freeze([
  Object.freeze({ freq: 1046.5, start: 0, duration: 0.14 }),
  Object.freeze({ freq: 1318.5, start: 0.13, duration: 0.14 }),
  Object.freeze({ freq: 1568.0, start: 0.26, duration: 0.18 })
]);

function defaultStorageKey() {
  if (typeof window === "undefined") {
    return "jym-log:gym-environment:guest";
  }
  const baseKey = window.JYMLog?.config?.storageKey || "jym-log";
  const userId = window.JYMLog?.storage?.activeUserId || "guest";
  return `${baseKey}:gym-environment:${userId}`;
}

function normalizeSettings(raw) {
  return {
    wakeLock: typeof raw?.wakeLock === "boolean" ? raw.wakeLock : DEFAULT_GYM_ENV_SETTINGS.wakeLock,
    restSound: typeof raw?.restSound === "boolean" ? raw.restSound : DEFAULT_GYM_ENV_SETTINGS.restSound,
    restVibrate: typeof raw?.restVibrate === "boolean" ? raw.restVibrate : DEFAULT_GYM_ENV_SETTINGS.restVibrate
  };
}

export function isWakeLockSupported(nav = typeof navigator !== "undefined" ? navigator : null) {
  return Boolean(nav?.wakeLock && typeof nav.wakeLock.request === "function");
}

export function isVibrationSupported(nav = typeof navigator !== "undefined" ? navigator : null) {
  return Boolean(nav && typeof nav.vibrate === "function");
}

export function createGymEnvironmentController(deps = {}) {
  const getNav = () => deps.navigator !== undefined
    ? deps.navigator
    : (typeof navigator !== "undefined" ? navigator : null);
  const getDoc = () => deps.document !== undefined
    ? deps.document
    : (typeof document !== "undefined" ? document : null);
  const getWin = () => deps.window !== undefined
    ? deps.window
    : (typeof window !== "undefined" ? window : null);
  const getStorage = () => {
    if (deps.localStorage !== undefined) return deps.localStorage;
    const win = getWin();
    try {
      return win?.localStorage || null;
    } catch {
      return null;
    }
  };
  const getKey = () => (typeof deps.getStorageKey === "function" ? deps.getStorageKey() : defaultStorageKey());
  const getAudioCtor = () => {
    if (deps.AudioContext !== undefined) return deps.AudioContext;
    const win = getWin();
    return win?.AudioContext || win?.webkitAudioContext || null;
  };

  let workoutScreenActive = false;
  let wakeLockSentinel = null;
  let acquiringPromise = null;
  let audioContext = null;
  let lifecycleBound = false;
  let settingsBound = false;

  function loadGymEnvSettings() {
    const storage = getStorage();
    if (!storage) {
      return { ...DEFAULT_GYM_ENV_SETTINGS };
    }
    try {
      const raw = storage.getItem(getKey());
      if (!raw) return { ...DEFAULT_GYM_ENV_SETTINGS };
      return normalizeSettings(JSON.parse(raw));
    } catch {
      return { ...DEFAULT_GYM_ENV_SETTINGS };
    }
  }

  function saveGymEnvSettings(partial = {}) {
    const merged = normalizeSettings({
      ...loadGymEnvSettings(),
      ...(partial || {})
    });
    const storage = getStorage();
    if (storage) {
      try {
        storage.setItem(getKey(), JSON.stringify(merged));
      } catch {
        // 저장 실패 시 메모리 반환값으로 안전 폴백
      }
    }
    return merged;
  }

  function getSettings() {
    return loadGymEnvSettings();
  }

  function isWakeLockActive() {
    return Boolean(wakeLockSentinel && wakeLockSentinel.released !== true);
  }

  async function releaseWakeLock() {
    const sentinel = wakeLockSentinel;
    wakeLockSentinel = null;
    if (!sentinel) {
      return false;
    }
    try {
      if (typeof sentinel.release === "function" && sentinel.released !== true) {
        await sentinel.release();
      }
      return true;
    } catch {
      return false;
    }
  }

  async function acquireWakeLock() {
    const nav = getNav();
    const doc = getDoc();
    if (!isWakeLockSupported(nav)) {
      return false;
    }
    if (doc && doc.visibilityState && doc.visibilityState !== "visible") {
      return false;
    }
    if (isWakeLockActive()) {
      return true;
    }
    if (acquiringPromise) {
      return acquiringPromise;
    }

    acquiringPromise = (async () => {
      try {
        const sentinel = await nav.wakeLock.request("screen");
        if (!sentinel) return false;
        // 요청 도중 화면을 떠났거나 설정이 꺼졌으면 즉시 해제
        if (!workoutScreenActive || !loadGymEnvSettings().wakeLock) {
          try {
            await sentinel.release?.();
          } catch {
            // 해제 오류 무시
          }
          return false;
        }
        wakeLockSentinel = sentinel;
        sentinel.addEventListener?.("release", () => {
          if (wakeLockSentinel === sentinel) {
            wakeLockSentinel = null;
            syncSettingsUI();
          }
        });
        syncSettingsUI();
        return true;
      } catch {
        wakeLockSentinel = null;
        return false;
      } finally {
        acquiringPromise = null;
      }
    })();

    return acquiringPromise;
  }

  async function setWorkoutScreenActive(isActive) {
    workoutScreenActive = Boolean(isActive);
    const settings = loadGymEnvSettings();
    if (workoutScreenActive && settings.wakeLock) {
      const acquired = await acquireWakeLock();
      syncSettingsUI();
      return acquired;
    }
    await releaseWakeLock();
    syncSettingsUI();
    return false;
  }

  async function handleVisibilityChange() {
    const doc = getDoc();
    if (!doc || doc.visibilityState !== "visible") {
      return false;
    }
    if (workoutScreenActive && loadGymEnvSettings().wakeLock) {
      return acquireWakeLock();
    }
    return false;
  }

  function getWakeLockStatus() {
    const nav = getNav();
    const settings = loadGymEnvSettings();
    return {
      supported: isWakeLockSupported(nav),
      enabled: settings.wakeLock,
      active: isWakeLockActive()
    };
  }

  function unlockAudioContext() {
    const AudioCtor = getAudioCtor();
    if (!AudioCtor) {
      return null;
    }
    try {
      if (!audioContext) {
        audioContext = new AudioCtor();
      }
      if (audioContext.state === "suspended" && typeof audioContext.resume === "function") {
        const resumed = audioContext.resume();
        if (resumed && typeof resumed.catch === "function") {
          resumed.catch(() => {});
        }
      }
      return audioContext;
    } catch {
      return null;
    }
  }

  function playRestFinishSound({ force = false } = {}) {
    if (!force && !loadGymEnvSettings().restSound) {
      return false;
    }
    const ctx = unlockAudioContext();
    if (!ctx || typeof ctx.createOscillator !== "function" || typeof ctx.createGain !== "function") {
      return false;
    }
    try {
      const now = Number(ctx.currentTime) || 0;
      for (const note of REST_CHIME_NOTES) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(note.freq, now + note.start);
        gain.gain.setValueAtTime(0.0001, now + note.start);
        gain.gain.linearRampToValueAtTime(0.16, now + note.start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + note.start);
        osc.stop(now + note.start + note.duration + 0.02);
      }
      return true;
    } catch {
      return false;
    }
  }

  function triggerRestVibration({ force = false } = {}) {
    if (!force && !loadGymEnvSettings().restVibrate) {
      return false;
    }
    const nav = getNav();
    if (!isVibrationSupported(nav)) {
      return false;
    }
    try {
      nav.vibrate([...REST_VIBRATION_PATTERN]);
      return true;
    } catch {
      return false;
    }
  }

  function notifyRestFinished() {
    const soundPlayed = playRestFinishSound();
    const vibrated = triggerRestVibration();
    return { soundPlayed, vibrated };
  }

  function syncSettingsUI() {
    const doc = getDoc();
    if (!doc) return;
    const settings = loadGymEnvSettings();
    const nav = getNav();
    const wakeSupported = isWakeLockSupported(nav);
    const vibSupported = isVibrationSupported(nav);

    const wakeToggle = doc.getElementById("gymEnvWakeLockToggle");
    const soundToggle = doc.getElementById("gymEnvRestSoundToggle");
    const vibToggle = doc.getElementById("gymEnvRestVibrateToggle");
    const wakeStatus = doc.getElementById("gymEnvWakeLockStatus");
    const vibStatus = doc.getElementById("gymEnvVibrateStatus");

    if (wakeToggle) {
      wakeToggle.checked = settings.wakeLock;
      wakeToggle.disabled = !wakeSupported;
    }
    if (soundToggle) {
      soundToggle.checked = settings.restSound;
    }
    if (vibToggle) {
      vibToggle.checked = settings.restVibrate;
      vibToggle.disabled = !vibSupported;
    }
    if (wakeStatus) {
      wakeStatus.textContent = wakeSupported
        ? (isWakeLockActive() ? "현재 화면 켜짐 유지 중" : "운동 진행 화면에서 자동 활성화됩니다.")
        : "이 브라우저에서는 화면 꺼짐 방지를 지원하지 않습니다.";
    }
    if (vibStatus) {
      vibStatus.textContent = vibSupported
        ? "휴식 종료 시 짧은 진동으로 알립니다."
        : "이 기기·브라우저에서는 진동을 지원하지 않습니다.";
    }
  }

  function bindLifecycleListeners() {
    const doc = getDoc();
    if (!doc || lifecycleBound) return;
    lifecycleBound = true;
    doc.addEventListener?.("visibilitychange", () => {
      handleVisibilityChange();
    });
    const unlockOnce = () => {
      unlockAudioContext();
    };
    doc.addEventListener?.("pointerdown", unlockOnce, { passive: true });
    doc.addEventListener?.("keydown", unlockOnce, { passive: true });
  }

  function bindSettingsUI() {
    const doc = getDoc();
    if (!doc) return;
    syncSettingsUI();
    if (settingsBound) return;

    const wakeToggle = doc.getElementById("gymEnvWakeLockToggle");
    const soundToggle = doc.getElementById("gymEnvRestSoundToggle");
    const vibToggle = doc.getElementById("gymEnvRestVibrateToggle");
    const previewBtn = doc.getElementById("gymEnvPreviewSoundBtn");
    const soundStatus = doc.getElementById("gymEnvSoundStatus");

    if (!wakeToggle && !soundToggle && !vibToggle && !previewBtn) {
      return;
    }
    settingsBound = true;

    wakeToggle?.addEventListener("change", () => {
      const enabled = Boolean(wakeToggle.checked);
      saveGymEnvSettings({ wakeLock: enabled });
      if (enabled && workoutScreenActive) {
        acquireWakeLock();
      } else if (!enabled) {
        releaseWakeLock();
      }
      syncSettingsUI();
    });

    soundToggle?.addEventListener("change", () => {
      const enabled = Boolean(soundToggle.checked);
      saveGymEnvSettings({ restSound: enabled });
      if (enabled) {
        unlockAudioContext();
      }
      syncSettingsUI();
    });

    vibToggle?.addEventListener("change", () => {
      const enabled = Boolean(vibToggle.checked);
      saveGymEnvSettings({ restVibrate: enabled });
      if (enabled) {
        triggerRestVibration({ force: true });
      }
      syncSettingsUI();
    });

    previewBtn?.addEventListener("click", () => {
      unlockAudioContext();
      const played = playRestFinishSound({ force: true });
      if (soundStatus) {
        soundStatus.textContent = played
          ? "휴식 종료 알림음을 재생했습니다."
          : "이 환경에서는 오디오 재생이 지원되지 않습니다.";
      }
      if (typeof deps.onToast === "function") {
        deps.onToast(played ? "휴식 종료 알림음을 재생했습니다." : "오디오 재생을 지원하지 않는 환경입니다.");
      }
    });
  }

  return Object.freeze({
    loadGymEnvSettings,
    saveGymEnvSettings,
    getSettings,
    isWakeLockSupported: () => isWakeLockSupported(getNav()),
    isVibrationSupported: () => isVibrationSupported(getNav()),
    getWakeLockStatus,
    setWorkoutScreenActive,
    acquireWakeLock,
    releaseWakeLock,
    handleVisibilityChange,
    unlockAudioContext,
    playRestFinishSound,
    triggerRestVibration,
    notifyRestFinished,
    syncSettingsUI,
    bindLifecycleListeners,
    bindSettingsUI
  });
}

const defaultController = createGymEnvironmentController();

export const loadGymEnvSettings = defaultController.loadGymEnvSettings;
export const saveGymEnvSettings = defaultController.saveGymEnvSettings;
export const getSettings = defaultController.getSettings;
export const getWakeLockStatus = defaultController.getWakeLockStatus;
export const setWorkoutScreenActive = defaultController.setWorkoutScreenActive;
export const acquireWakeLock = defaultController.acquireWakeLock;
export const releaseWakeLock = defaultController.releaseWakeLock;
export const handleVisibilityChange = defaultController.handleVisibilityChange;
export const unlockAudioContext = defaultController.unlockAudioContext;
export const playRestFinishSound = defaultController.playRestFinishSound;
export const triggerRestVibration = defaultController.triggerRestVibration;
export const notifyRestFinished = defaultController.notifyRestFinished;
export const syncSettingsUI = defaultController.syncSettingsUI;
export const bindSettingsUI = defaultController.bindSettingsUI;

if (typeof window !== "undefined") {
  window.JYMLog = window.JYMLog || {};
  window.JYMLog.gymEnvironment = defaultController;
  defaultController.bindLifecycleListeners();
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        defaultController.bindSettingsUI();
      }, { once: true });
    } else {
      defaultController.bindSettingsUI();
    }
  }
}
