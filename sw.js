const CACHE_NAME = "jym-log-v0.7.1";

const APP_SHELL = [
  "./",
  "./index.html",
  "./mobile-test.html",
  "./js/mobile-sample.js",

  "./css/style.css?v=v053",
  "./css/custom-select.css?v=v053",
  "./css/app-shell.css?v=v040",
  "./css/progression.css",
  "./css/progression-history.css",
  "./css/progression-editor.css",
  "./css/routine-schedule.css?v=v040",
  "./css/sync-diagnostics.css?v=v040",
  "./css/error-recovery.css?v=v040",
  "./css/app-health.css?v=v040",
  "./css/app-dialog.css?v=v051",
  "./css/home-insights.css?v=v060",
  "./css/exercise-analysis.css?v=v060",
  "./css/exercise-catalog.css?v=v040",
  "./css/numeric-scrubber.css?v=v040",
  "./css/program-periodization.css?v=v050",
  "./css/reorder-motion.css?v=v053",
  "./css/plate-warmup.css?v=v071",
  "./css/memo-gym-env.css?v=v070",
  "./css/autoreg-preset.css?v=v071",
  "./css/modal-system.css?v=v053",

  "./js/config.js?v=v071",
  "./js/layer-manager.js?v=v053",
  "./js/reorder-motion.js?v=v053",
  "./js/app-dialog.js?v=v051",
  "./js/error-recovery.js?v=v040",
  "./js/theme.js?v=v040",
  "./js/viewport.js?v=v040",
  "./js/firebase-client.js",
  "./js/profile.js",
  "./js/routines.js?v=v040",
  "./js/sync.js?v=v040",
  "./js/progression-history.js",
  "./js/history-ui.js",
  "./js/analysis-charts.js",
  "./js/analysis-ui.js?v=v060",
  "./js/sync-conflict-ui.js?v=v040",
  "./js/sessions.js",
  "./js/history.js",
  "./js/analysis.js?v=v060",
  "./js/analytics-engine.js",
  "./js/plate-calculator.js?v=v070",
  "./js/warmup-generator.js?v=v071",
  "./js/gym-environment.js?v=v070",
  "./js/auth.js?v=v060",
  "./js/home-insights.js?v=v060",
  "./js/backup.js?v=v040",
  "./js/restore.js?v=v060",
  "./js/sync-diagnostics.js?v=v040",
  "./js/app-health.js?v=v060",
  "./js/storage.js",
  "./js/exercise-catalog.js?v=v040",
  "./js/exercise-library-preferences.js?v=v040",
  "./js/exercise-catalog-ui.js?v=v053",
  "./js/numeric-scrubber.js?v=v040",
  "./js/custom-select.js?v=v053",
  "./js/progression-policy.js",
  "./js/autoreg-progression.js?v=v071",
  "./js/program-periodization.js?v=v050",
  "./js/program-presets.js?v=v071",
  "./js/workout.js?v=v071",
  "./js/progression-engine.js",
  "./js/progression-comparison.js",
  "./js/performance.js",
  "./js/progression-replay.js",
  "./js/progression-preview.js",
  "./js/workout-ui.js?v=v071",
  "./js/routine-ui.js?v=v071",
  "./js/routine-schedule.js?v=v071",
  "./js/routine-override.js",
  "./js/app.js?v=v070",
  "./js/pwa-update.js?v=v040",
  "./js/accessibility.js?v=v040",

  "./css/exercise-guide.css",
  "./js/exercise-guides.js",
  "./js/exercise-guide-ui.js",
  "./js/exercise-catalog.js",
  "./labs/anatomy/index.html",
  "./labs/anatomy/three.min.js",
  "./labs/anatomy/joint.js",
  "./labs/anatomy/grip.js",
  "./labs/anatomy/surface.js",
  "./labs/anatomy/athlete.js",
  "./labs/anatomy/viewer.js",
  "./manifest.webmanifest",

  "./assets/jym-mark.svg",
  "./assets/jym-mark-white.svg",
  "./assets/jym-logo.svg",
  "./assets/jym-logo-white.svg",
  "./assets/jym-app-icon.svg",

  "./icon-192.png",
  "./icon-512.png"
];

/**
 * 서비스 워커 설치
 *
 * 앱 실행에 필요한 기본 파일을 미리 캐시에 저장합니다.
 */
self.addEventListener(
  "install",
  (event) => {
    event.waitUntil(
      caches
        .open(CACHE_NAME)
        .then(
          (cache) =>
            cache.addAll(APP_SHELL.map(path => new Request(path, {cache:"reload"})))
        )
    );
  }
);

/**
 * 사용자가 업데이트를 선택했을 때만
 * 대기 중인 서비스 워커를 활성화합니다.
 */
self.addEventListener(
  "message",
  (event) => {
    if (
      event.data?.type !==
      "SKIP_WAITING"
    ) {
      return;
    }

    event.waitUntil(
      self.skipWaiting()
    );
  }
);

/**
 * 서비스 워커 활성화
 *
 * 현재 버전을 제외한 과거 캐시를 삭제합니다.
 */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((cacheName) => /^jym-log-v\d+\./.test(cacheName) && cacheName !== CACHE_NAME)
            .map((cacheName) => caches.delete(cacheName))
        );
      })
      .then(() => self.clients.claim())
  );
});

/**
 * 파일 요청 처리
 *
 * 1. 네트워크에서 최신 파일 요청
 * 2. 성공하면 캐시도 갱신
 * 3. 네트워크 실패 시 기존 캐시 사용
 */
self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const requestUrl = new URL(request.url);

  // JYM Log와 같은 출처의 파일만 캐시합니다.
  if (requestUrl.origin !== self.location.origin || !requestUrl.href.startsWith(self.registration.scope)) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (
          !networkResponse ||
          networkResponse.status !== 200 ||
          networkResponse.type !== "basic"
        ) {
          return networkResponse;
        }

        const responseCopy = networkResponse.clone();

        event.waitUntil(
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, responseCopy))
        );

        return networkResponse;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedResponse = await cache.match(request);

        if (cachedResponse) {
          return cachedResponse;
        }

        // 오프라인 상태에서 화면 주소를 열었을 때
        // 캐시된 기본 화면을 대신 반환합니다.
        if (request.mode === "navigate" && request.destination !== "iframe") {
          return (await cache.match("./index.html")) || Response.error();
        }

        return Response.error();
      })
  );
});
