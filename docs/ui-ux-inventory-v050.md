# JYM Log v0.5.0 UI/UX 전수 명세 및 화면 흐름 분석

> 분석 기준: `main` 브랜치 `v0.5.0` (`index.html`, `js/app.js`, `js/layer-manager.js`, 모든 `js/*-ui.js`, `js/pwa-update.js`, `js/history.js`, `js/analysis.js`, `js/routines.js`, `js/workout.js`, 주요 `css/*.css`)  
> 작성 목적: `v0.6.0` 진행 전 전체 UI/UX 구조 재정비 및 개선 우선순위 도출  
> 비고: 앱 코드는 수정하지 않은 읽기 전용 전수 분석 문서입니다.

---

## ① 전체 정보 구조(IA) 및 화면 계층표

### 1.1 인증 및 앱 셸

| 구분 | 화면·요소명 | DOM ID | 진입 조건 / 트리거 | 상단 헤더 (`#headerSub` / `#navBackBtn` / `#syncStatus` / `#resetBtn`) | 하단 탭 (`#bottomNav`) | 닫기 / 복귀 대상 |
|---|---|---|---|---|---|---|
| 인증 | 로그인 화면 | `#authScreen` | 미로그인 상태 또는 로그아웃 후 (`#mainApp.hidden`) | 없음 | 없음 | Google 로그인 성공 시 `#mainApp` (`#screen-home`) |
| 셸 | 메인 앱 컨테이너 | `#mainApp` | 로그인 완료 (`auth.currentUser` 활성) | 상단 고정 `.topbar` 표시 | 화면별 토글 | 로그아웃 시 `#authScreen` |

### 1.2 최상위 5개 탭 (`TOP_LEVEL_TABS`)

하단 탭 클릭 또는 좌우 스와이프(가장자리 24px 보호, 수평 ≥ 56px, `|dx| > |dy| * 1.4`)로 상호 전환됩니다.

| 탭 순서 | 화면명 | DOM ID | 진입 조건 / 트리거 | `#headerSub` / `#navBackBtn` | `#bottomNav` | 닫기 / 복귀 대상 |
|---:|---|---|---|---|---|---|
| 1 | 오늘 (홈) | `#screen-home` | 앱 최초 진입, 하단 `오늘` 탭, 완료 후 `오늘 화면으로` | `오늘의 운동` / 숨김 | 노출 (`home` active) | 루트 화면 |
| 2 | 기록 | `#screen-history` | 하단 `기록` 탭, 상세 화면 `‹ 기록으로 돌아가기` | `운동 기록` / 숨김 | 노출 (`history` active) | 브라우저/탭 전환 |
| 3 | 분석 | `#screen-analysis` | 하단 `분석` 탭 | `진행 분석` / 숨김 | 노출 (`analysis` active) | 브라우저/탭 전환 |
| 4 | 루틴 | `#screen-routine` | 하단 `루틴` 탭, 운동 화면 `운동 유지하고 루틴 관리` | `루틴 관리` / 숨김 | 노출 (`routine` active) | 브라우저/탭 전환 |
| 5 | 설정 | `#screen-settings` | 하단 `설정` 탭 | `설정` / 숨김 | 노출 (`settings` active) | 브라우저/탭 전환 |

### 1.3 하위 4개 화면 (`VALID_SCREENS` 중 하단 탭 숨김)

| 화면명 | DOM ID | 진입 조건 / 트리거 | `#headerSub` / `#navBackBtn` | `#bottomNav` | 닫기 / 복귀 대상 |
|---|---|---|---|---|---|
| 최근 흐름 상세 | `#screen-insights` | 홈 `#openHomeInsightsBtn` (`data-nav="insights"`) | `최근 흐름` / 노출 | 숨김 | `#navBackBtn` / 엣지 스와이프 → 직전 화면(`#screen-home`) |
| 운동 진행 | `#screen-workout` | 홈 `#startWorkoutBtn` (`운동 시작하기` / `운동 이어하기`) | `운동 진행` / 노출 | 숨김 | 이탈 시 `#leaveWorkoutModal` 보호 후 `#screen-home` / 완료 시 `#screen-summary` (`historyMode: "replace"`) |
| 운동 완료 요약 | `#screen-summary` | `#fatigueModal` → `#confirmFinishBtn` 완료 후 | `운동 완료` / 노출 | 숨김 | `오늘 화면으로`(`data-nav="home"`, `replace`) → `#screen-home` |
| 운동 기록 상세 | `#screen-session-detail` | 기록 탭 `.history-card-button[data-session-id]` 클릭 | `운동 기록 상세` / 노출 | 숨김 | `#sessionDetailBackBtn` 또는 `#navBackBtn` → `#screen-history` |

### 1.4 모달 · 바텀시트 · 다이얼로그 (총 10종)

`js/layer-manager.js`는 **동시에 1개의 레이어만 허용**합니다(`activeLayerId`가 있으면 다른 `open()`은 `jym-log:layer-blocked`로 차단). 단, `#exerciseGuideDialog`만 네이티브 `<dialog>`로 별도 관리됩니다.

| 구분 | 레이어명 | DOM ID (`data-layer`) | CSS 유형 / 관리 주체 | 진입 트리거 | 배경 클릭 / ESC 닫기 | 닫기 / 복귀 대상 |
|---|---|---|---|---|---|---|
| 바텀시트 | 피로도·완료 확인 | `#fatigueModal` (`fatigue`) | `.modal` / `layerManager` | `#screen-workout` → `#finishWorkoutBtn` | 허용 / 허용 | `#screen-workout` 또는 완료 후 `#screen-summary` |
| 확인 모달 | 운동 화면 이탈 확인 | `#leaveWorkoutModal` (`leave-workout`) | `.navigation-modal` / `layerManager` | 운동 중 `#navBackBtn`·뒤로가기·타 탭 이동 | 허용 / 허용 | `#stayWorkoutBtn`(유지) / `#leaveWorkoutBtn`(이탈) / `#cancelFromLeaveBtn` → `#cancelWorkoutModal` |
| 경고 모달 | 이번 운동 취소 확인 | `#cancelWorkoutModal` (`cancel-workout`) | `.navigation-modal` / `layerManager` | `#cancelWorkoutBtn` 또는 `#leaveWorkoutModal` 내 `#cancelFromLeaveBtn` | 허용 / 허용 | `#keepWorkoutBtn`(유지) / `#confirmCancelWorkoutBtn` → 초기화 후 `#screen-home` |
| 경고 모달 | 완료 세트 삭제 확인 | `#confirmSetDeleteModal` (`confirm-set-delete`) | `.navigation-modal` / `layerManager` | 완료 상태 세트 행의 `삭제` 버튼 | 허용 / 허용 | `#cancelSetDeleteBtn`(유지) / `#confirmSetDeleteBtn`(삭제 후 `#screen-workout`) |
| 편집 시트 | 오늘 운동 구성 | `#sessionPlanModal` (`session-plan`) | `.navigation-modal` / `layerManager` | `#openSessionPlanBtn`, `#openSessionPlanFromEmptyBtn` | 허용 / 허용 | `#closeSessionPlanBtn` → `#screen-workout` (교체/추가 시 닫고 `#sessionExercisePickerModal` 전환) |
| 편집 시트 | 종목 교체/추가 선택 | `#sessionExercisePickerModal` (`session-exercise-picker`) | `.navigation-modal` / `layerManager` | `#sessionPlanModal` 내 `교체` 또는 `#addSessionExerciseBtn` | 허용 / 허용 | `#cancelSessionPickerBtn` / `#confirmSessionPickerBtn` → `#sessionPlanModal` 또는 `#screen-workout` |
| 대형 시트 | 운동 종목 편집기 | `#exerciseEditorModal` (`exercise-editor`) | `.exercise-editor-modal` / `layerManager` | 루틴 탭 카드 클릭(편집) 또는 `#addExerciseBtn`(추가) | 허용(`!busy`) / 허용 | `#closeExerciseEditorBtn`, `#cancelExerciseEditorBtn`, 저장·삭제 → `#screen-routine` |
| 비교 모달 | 동기화 충돌 해결 | `#syncConflictModal` (`sync-conflict`) | `.sync-conflict-modal` / `layerManager` | 기기·클라우드 동시 수정 충돌 감지 시 | 불가 / 불가(명시적 선택 또는 닫기 버튼) | `#closeSyncConflictBtn`, `#useCloudConflictBtn`, `#useLocalConflictBtn` → 기존 화면 |
| 복구 모달 | 전역 실행 오류 복구 | `#appErrorModal` (`app-error`) | `.app-error-modal` / `layerManager` | `error` / `unhandledrejection` 감지 시 | 확인 기반 | `#continueAfterErrorBtn`, `#reloadAppAfterErrorBtn` |
| 네이티브 | 3D 운동 가이드 | `#exerciseGuideDialog` | `<dialog>` / 브라우저 네이티브 | `#workoutGuide`, 루틴 카드 가이드 버튼 | 네이티브 ESC / `#closeExerciseGuide` | 호출 화면 (`#screen-workout` / `#screen-routine`) |

### 1.5 토스트 · 고정 배너 · 인라인 알림

| 구분 | 이름 | DOM ID | 노출 위치 / 조건 | 주요 액션 |
|---|---|---|---|---|
| 토스트 | 전역 알림 토스트 | `#toast` | 하단 중앙 고정 (`show` 클래스 1.9초 유지) | 자동 사라짐 |
| 상단 배너 | 미전송 완료 세션 재시도 | `#pendingSessionBanner` | `main` 최상단 (`pending-session:{uid}` 큐 존재 시) | `#retrySaveSessionBtn` |
| 상단 배너 | 기존 루틴 반영 재시도 | `#pendingRoutineUpdateBanner` | `main` 최상단 (완료 후 원본 루틴 반영 실패/충돌 시) | `#retryRoutineUpdateBtn`, `#dismissRoutineUpdateBtn` |
| 동적 배너 | PWA 새 버전 업데이트 | `#pwaUpdateBanner` | `js/pwa-update.js` 동적 삽입 (`waitingWorker` 존재 시) | `나중에`, `업데이트 적용` |
| 플로팅 | 휴식 타이머 카드 | `#timerCard` | `#screen-workout` 내 (세트 완료 시 자동 시작) | `#add30Btn` (+30초), `#stopTimerBtn` |
| 인라인 | 운동 중 루틴 편집 안내 | `#workoutRoutineNotice` | `#screen-routine` 상단 (운동 진행 중일 때만 노출) | `#resumeCurrentWorkout` (`운동 이어하기`) |
| 인라인 | 세션 프로그램/디로딩 배너 | `#sessionProgramBanner` | `#screen-session-detail` 상단 (`programContext` 존재 시) | 읽기 전용 (디로딩 시 보호 안내 포함) |

---

## ② 화면별 기능·컴포넌트 상세 명세

### 2.1 `#authScreen` (인증)
- 로고(`jym-logo.svg`), eyebrow(`JYM Log`), 타이틀(`#authTitle`), 안내 문구, `#googleLoginBtn`(초기 `disabled` → 초기화 후 활성화), 상태 메시지(`#authMessage`), 정책 문구.
- 조건부 상태: 미로그인 / 확인 중 / 로그인 오류(`popup-closed`, `popup-blocked`, `network-request-failed` 등).

### 2.2 `#screen-home` (오늘)
- 상단 날짜(`#todayLabel`) + 슬로건 `<h1>오늘도 한 세트씩 앞으로 갑니다.</h1>`.
- **히어로 카드 (`.hero`)**:
  - 상태 필: `#homeScheduleStatus`, `#homeScheduleName`.
  - 오늘만 다른 루틴 변경 블록: `#todayRoutineOverrideSelect`, `#applyTodayRoutineOverrideBtn`, `#clearTodayRoutineOverrideBtn`, `#todayRoutineOverrideMessage`.
  - 활성 루틴 요약: `#homeRoutineName`, `#homeRoutineDescription`(디로딩 시 `· 디로딩 적용` 표기).
  - 3단 통계(`.hero-stats`): `#homeRoutineSets`(디로딩 시 축소 세트 수 반영), **예상 시간 `65분` (하드코딩)**, `#homeRoutineGoal` + `#homeRoutineGoalLabel`.
  - 주요 CTA: `#startWorkoutBtn` (`운동 시작하기` ↔ 운동 진행 중 `운동 이어하기`).
- **프로그램 진행 카드 (`#homeProgramCard`, 조건부)**:
  - 단일 루틴 모드(`activeProgram === null`)에서는 `hidden`.
  - 활성 프로그램 시: 프로그램명, 사이클/주차/일차(`W{w}/{total} · {dayLabel}`), 블록 유형 배지(`.program-block-badge`), 다음 운동명 + 진행률 바(`progressbar`), 디로딩 배너(`.program-deload-banner`), `다음 일차 루틴 열기`(현재 활성 루틴과 다를 때만 노출), `디로딩 전환`/`수동 디로딩 해제` 버튼.
- **오늘의 구성 (`#homeExerciseList`)**: 활성 루틴 운동 목록 요약(순번·이름·목표 중량/세트×반복).
- **최근 흐름 (`#homeInsightsGrid`)**: 최근 4주 운동 횟수(`#homeRecentWorkoutCount`)·볼륨(`#homeRecentVolume`) + `#homeInsightsMessage` + `#openHomeInsightsBtn` (`data-nav="insights"`).

### 2.3 `#screen-insights` (최근 흐름 상세)
- 기간 선택 토글(`#insightsPeriodControl`: `4주` / `8주` / `12주`).
- 요약 카드 3행: 최근 운동일, 평균 운동 시간, 기간 운동 수, 기간 볼륨, 주당 평균 운동/볼륨.
- 이전 기간 비교 카드(`#insightsCountChangePercent`, `#insightsVolumeChangePercent`), 최고 운동 주차 카드(`#insightsBestWeek`).
- 주차별 막대 차트 2종: `#insightsWeeklyCountChart`, `#insightsWeeklyVolumeChart`.
- `#refreshInsightsBtn` (`최근 흐름 다시 계산`), 상태 문구(`#insightsDetailMessage`).

### 2.4 `#screen-workout` (운동 진행)
- 헤더: `#workoutStep`(`운동 1 / 5`), `#workoutTitle`, `#workoutEntryStatusBadge`(부분 교체 보존 시 노출), `#elapsed`(경과 시간), `#workoutGuide`(3D 가이드 지원 종목일 때만 노출).
- 진행률 바(`#workoutProgress`) + 툴바(`#workoutPlanStatus` — 디로딩 시 `.is-deload` 강조, `#openSessionPlanBtn`).
- **전체 건너뜀 빈 상태 (`#workoutAllSkippedEmpty`, 조건부)**: 모든 종목 `skipped` 시 노출 + `#openSessionPlanFromEmptyBtn`.
- 목표 박스(`#workoutTargetBox`: `#targetText`, `#incrementText`), 직전 수행 박스(`#workoutPreviousBox`: `#previousText`).
- 세트 기록 영역: `#workoutGoal`, `#toggleSetOptions`(`세트 유형 · RIR` 펼침 토글), `#setOptionsHelp`, `#setList`(세트 행 `.set-row-wrap` — 드래그 손잡이 `⋮⋮`, 세트 번호, 중량/반복 입력, 완료 버튼, 펼침 시 `kind`/`rir`/`maxEffort`/`▲`/`삭제`/`▼`, `per-set` 목표/연동 배지).
- 하단 액션 스택(5단): `#addSessionSetBtn` → `#prevExerciseBtn`/`#nextExerciseBtn` → `#finishWorkoutBtn` → `#manageWorkoutRoutines` → `#cancelWorkoutBtn`.
- 플로팅 `#timerCard`: `#timerTime`, `#add30Btn`, `#stopTimerBtn`.

### 2.5 `#screen-summary` (운동 완료 요약)
- 완료 히어로: `#summaryRoutineName`, `#summaryDuration`.
- 요약 지표: `#summarySets`, `#summaryVolume`.
- **다음 운동 추천 카드 (`#progressionRecommendation`)**:
  - `#recommendTitle`, `#recommendText`, `#recommendReason1`, `#recommendReason2`. (전체 디로딩 시 `디로딩 세션 보호` 전용 문구)
  - 선택 일괄 적용 바(`#recommendationBatchArea`): `#recommendationSelectAll`, `#recommendationBatchSummary`, `#applySelectedRecommendationsBtn`, `#recommendationBatchMessage`.
  - 종목별 추천 리스트(`#recommendationList`): 개별 적용/취소, `per-set` 탑/백오프 변경 요약 및 백오프 미달 A안 안내, 디로딩 검토 패널(`.recovery-review`), 과거 기록 재생 패널(`<details class="replay-panel">`).
- 복귀 CTA: `오늘 화면으로` (`data-nav="home"`).

### 2.6 `#screen-history` (기록)
- 슬로건 `<h1>쌓인 기록이 다음 운동을 만듭니다.</h1>`.
- 주간 캘린더: `#historyMonthLabel`, `#historyWeekRange`, `#historyPrevWeekBtn` / `#historyTodayBtn` / `#historyNextWeekBtn`, `#historyCalendar`(7일 셀: `today`, `has-session`).
- 증량 진행 이력: `#progressionHistorySummary`, `#progressionHistoryList`(종목별 연속 성공 점, 목표 변경 내역 — 디로딩 세션 제외), `#progressionHistoryMessage`.
- 최근 세션: `#historySessionCount`, `#historySessionList` (**`sessions.slice(0, 3)` 최근 3건 고정 제한**). 각 카드에 `완료`/`디로딩` 태그, `programContext` 배지 행(`.history-program-row`), 일정 비교 행(`.history-schedule-line`), 시간/세트/볼륨 메타.
- 빈 상태: 완료 기록 없을 시 안내 카드.

### 2.7 `#screen-session-detail` (운동 기록 상세)
- 상단 복귀 버튼 `#sessionDetailBackBtn`, 제목(`#sessionDetailTitle`), 일시(`#sessionDetailDate`).
- **프로그램/디로딩 배너 (`#sessionProgramBanner`, 조건부)**: `programContext` 존재 시만 노출.
- 4단 요약 통계: `#sessionDetailDuration`, `#sessionDetailSets`, `#sessionDetailVolume`, `#sessionDetailFatigue`.
- 일정 비교 카드(`#sessionScheduleCard`, `data-status` = `legacy` / `matched` / `override` / `different` 등).
- 운동 상세 목록(`#sessionDetailExerciseList`):
  - 종목 상태 배지(`건너뜀`, `부분 교체`, `대체`, `추가`).
  - 세트 행: 세트 번호 + 역할 배지(`.set-role-badge.is-warmup|is-top|is-backoff|is-work`), 중량×반복, 메타(`최대 반복 평가`, `RIR 0~4+`, `목표 {weight}kg × {reps}회 · RIR`), 완료/미완료 상태.

### 2.8 `#screen-analysis` (분석)
- 슬로건 `<h1>숫자는 적게, 변화는 선명하게.</h1>`.
- 이번 주 요약: `#analysisWeekRange`, `#analysisSessionCount`, `#analysisWeeklySets`, `#analysisWeeklyVolume`.
- 종목 선택 카드(`#exerciseAnalysisControl`): `#analysisExerciseSelector`.
- 종목 상세 성과 카드(`#analysisBenchCard`):
  - `#analysisExerciseName`, `#analysisPrBadge`(`pr` / `steady` / `empty` / `deload`).
  - 2×2 지표: 최고 중량(`#analysisTopWeight`), 추정 1RM(`#analysisEstimatedOneRm`), 세션 볼륨(`#analysisExerciseVolume`), 완료 세션 수(`#analysisExerciseSessionCount`).
  - 지표 선택(`#analysisMetricSelector`: `estimatedOneRm` / `topWeight` / `volume`) + 막대 차트(`#analysisBars` — 최대 8포인트, PR 강조 `.is-pr`, 디로딩 `.is-deload` 및 `(디)` 라벨).
  - 상태 안내(`#analysisState`: 디로딩 구분 표시 및 워밍업 제외 안내 포함).

### 2.9 `#screen-routine` (루틴)
- 슬로건 `<h1>규칙은 유연하게, 운동은 일관되게.</h1>`.
- **루틴 라이브러리 (`#routineLibrary`)**:
  - 조건부 `#workoutRoutineNotice`(운동 중일 때만 노출 + `#resumeCurrentWorkout`).
  - `#routineSelector`, `#createRoutineBtn`, `#duplicateRoutineBtn`, `#deleteRoutineBtn`, `#routineLibraryMessage`.
- **프로그램·주기화 패널 (`#programPanel`)**:
  - 활성 프로그램 있을 시: 상단 관리 카드(진행률 바, `#programWeekSelect`, `#programDaySelect`, 디로딩 배너, `디로딩 전환`, `단일 루틴 모드`, `프로그램 삭제`).
  - 접힘 `<details>` (`프로그램 · 주기화 템플릿 (3종)`): 템플릿 카드 3종 원탭 생성 버튼(`data-template-id`) + 비활성 저장 프로그램 목록(`활성화`).
- **주간 운동 일정 (`.routine-schedule-card`)**: `#routineScheduleGrid`(월~일 셀렉트), `#saveRoutineScheduleBtn`, `#routineScheduleMessage`.
- **루틴 메타 편집 (`#routineInfoForm`)**: `#routineNameInput`, `#routineDescriptionInput`, `#saveRoutineInfoBtn`, `#routineEditorMessage`.
- **운동 목록 (`#routineList`)**: 순서 변경(화살표/드래그), 가이드 버튼, 클릭 시 `#exerciseEditorModal` 오픈. 하단 `#addExerciseBtn`.

### 2.10 `#screen-settings` (설정)
- 제목 `<h1>내 운동 방식에 맞게 조정합니다.</h1>`.
- **계정**: 아바타/이름/이메일, 닉네임 편집(`#nicknameInput`, `#saveNicknameBtn`), `#logoutBtn`.
- **화면 테마 (`#themeOptions`)**: `system` / `light` / `dark` 라디오 3종.
- **운동 환경 (`.settings-list`)**: 중량 단위(`kg` 고정) + **더미 `.switch` 3종**(기본 휴식 알림, 화면 꺼짐 방지, 오프라인 우선 저장 — 토글 클래스만 변경, 저장/동작 연결 없음).
- **데이터 관리**: `#exportBackupBtn`, `#selectBackupFileBtn` + 숨김 `#backupFileInput`, `#backupInspection`, `#restoreBackupBtn`, `#backupMessage`.
- **동기화 진단 (`<details id="syncDiagnosticsDetails">`)**: 13개 진단 항목 + `#refreshSyncDiagnosticsBtn`, `#copySyncDiagnosticsBtn`.
- **앱 자가진단 (`<details id="appHealthDetails">`)**: `#runAppHealthBtn`, `#copyAppHealthBtn`, `#appHealthResults`.
- **릴리스 후보 준비 (`<details id="releaseReadinessDetails">`)**: **`v0.4.0` 하드코딩**, 21개 수동 체크리스트, `#runReleaseHealthBtn`, `#exportReleaseReportBtn`, `#resetReleaseChecklistBtn`.
- **앱 정보**: `#settingsAppName`, `#settingsVersion`, `#settingsUpdated`.
- **프로토타입**: `#installInfoBtn`(토스트 안내만 출력).

### 2.11 주요 모달/시트 내부 요소 요약
- **`#exerciseEditorModal`**: 종목 카탈로그 패널(검색·부위/장비 필터·전체/즐겨찾기/최근 탭·결과 리스트·기존 이름 추천 배너 `#exerciseTemplateSuggestion`), 이름/장비/부위, 목적/진행 방식/추천 모드(`legacy`/`adaptive`), 중량·세트·최소/최대 반복·휴식(모두 숫자 스크러버), 증량 기준(`direct`/`plates`/`dumbbell`/`cable`/`machine`/`list` + 미리보기 `<output>`), 필요 연속 성공 수, 반복 단계 편집기(`#exerciseStageEditor`, `stage`일 때만), **세트별 목표 편집기(`#exerciseSetPlansSection`: `uniform`/`per-set`, 프리셋 3종, `planned`/`actual` 연동 기준, 행 리스트 `#exerciseSetPlanList`, `#addSetPlanRowBtn`)**, 삭제/취소/저장 버튼.
- **`#sessionPlanModal` / `#sessionExercisePickerModal`**: 오늘 구성 목록(순서 이동·건너뛰기/복원·교체·삭제) 및 검색/장비 필터/직접 입력/이력 안내(`#sessionPickerHistoryNotice`)/중량·세트·반복 입력.
- **`#fatigueModal`**: 피로도 1~5(`#scoreRow`), 완료 세트 요약(`#fatigueCompletionSummary`), 중단 사유(`#workoutStopReason`), 조건부 `#routineApplyPolicyBox`(`modified === true`일 때만 — `today-only` 기본 vs `update-routine` 미리보기 `#routineUpdatePreviewList`), `#confirmFinishBtn`.
- **`#syncConflictModal`**: 이 기기 vs 클라우드 비교 카드 2개, 경고 안내, `#useCloudConflictBtn` / `#useLocalConflictBtn`.
- **`#appErrorModal`**: 오류 요약, `<details>` 스택 트레이스, 계속 사용 / 오류 정보 복사 / 앱 다시 불러오기.

---

## ③ 화면·기능 간 이동 흐름 (User Flow & Mermaid 다이어그램)

### 3.1 전체 화면·모달 이동 맵

```mermaid
flowchart TD
  AUTH["#authScreen (로그인)"] -->|"Google 로그인 성공"| HOME["#screen-home (오늘)"]

  subgraph TABS["최상위 5개 탭 (클릭 · 좌우 스와이프)"]
    HOME <--> HISTORY["#screen-history (기록)"]
    HISTORY <--> ANALYSIS["#screen-analysis (분석)"]
    ANALYSIS <--> ROUTINE["#screen-routine (루틴)"]
    ROUTINE <--> SETTINGS["#screen-settings (설정)"]
  end

  HOME -->|"최근 흐름 자세히 보기"| INSIGHTS["#screen-insights (최근 흐름)"]
  INSIGHTS -->|"뒤로가기"| HOME

  HOME -->|"운동 시작 / 이어하기"| WORKOUT["#screen-workout (운동 진행)"]
  WORKOUT -->|"이탈/뒤로가기"| LEAVE["#leaveWorkoutModal"]
  LEAVE -->|"나가기"| HOME
  LEAVE -->|"이번 운동 취소"| CANCEL["#cancelWorkoutModal"]
  WORKOUT -->|"이번 운동 취소"| CANCEL
  CANCEL -->|"취소 확정"| HOME

  WORKOUT -->|"오늘 운동 구성"| SPLAN["#sessionPlanModal"]
  SPLAN -->|"교체 / 추가"| SPICKER["#sessionExercisePickerModal"]
  SPICKER -->|"적용/취소"| WORKOUT

  WORKOUT -->|"완료 세트 삭제"| DELSET["#confirmSetDeleteModal"]
  DELSET -->|"확정/유지"| WORKOUT

  WORKOUT -->|"3D 가이드"| GUIDE["#exerciseGuideDialog"]
  WORKOUT -->|"운동 유지하고 루틴 관리"| ROUTINE
  ROUTINE -->|"운동 이어하기"| WORKOUT

  WORKOUT -->|"운동 완료하기"| FATIGUE["#fatigueModal"]
  FATIGUE -->|"기록 저장하고 완료"| SUMMARY["#screen-summary (운동 완료)"]
  SUMMARY -->|"오늘 화면으로 (replace)"| HOME

  HISTORY -->|"세션 카드 클릭"| DETAIL["#screen-session-detail (기록 상세)"]
  DETAIL -->|"기록으로 돌아가기"| HISTORY

  ROUTINE -->|"종목 편집 / 추가"| EDITOR["#exerciseEditorModal"]
  EDITOR -->|"저장/닫기"| ROUTINE
  ROUTINE -->|"가이드 버튼"| GUIDE

  SETTINGS -->|"로그아웃"| AUTH
  APP["전역 런타임"] -.->|"충돌 감지"| CONFLICT["#syncConflictModal"]
  APP -.->|"예외 감지"| ERROR["#appErrorModal"]
```

### 3.2 핵심 사용자 여정 5가지 (Depth 추적)

> 표기: `D{화면깊이} / L{레이어깊이}`

1. **앱 실행 → 운동 시작 → 종목 교체/세트 수정 → 완료·증량 적용 → 홈 복귀**
   - 앱 실행 `#screen-home` (`D0/L0`) → `#startWorkoutBtn` → `#screen-workout` (`D1/L0`)
   - `#openSessionPlanBtn` → `#sessionPlanModal` (`D1/L1`) → `교체` → `#sessionExercisePickerModal` (`D1/L1` ※ `sessionPlanModal` 닫고 교체 오픈) → `#confirmSessionPickerBtn` → `#screen-workout` (`D1/L0`)
   - 세트 중량/반복 수정 또는 `#addSessionSetBtn` / 완료 세트 `삭제` → `#confirmSetDeleteModal` (`D1/L1`) → `#screen-workout` (`D1/L0`)
   - `#finishWorkoutBtn` → `#fatigueModal` (`D1/L1`) → `#confirmFinishBtn` → `#screen-summary` (`D1/L0`, `replace`) → 추천 적용 클릭 → `오늘 화면으로` → `#screen-home` (`D0/L0`, `replace`)
   - **최대 Depth**: 화면 `D1`, 레이어 `L1` (체감 모달 전환 `2단계`)

2. **루틴 탭 → 새 루틴/종목 생성 및 `per-set` 설정 → 저장 → 운동 반영**
   - `#screen-home` (`D0/L0`) → 하단 `루틴` 탭 → `#screen-routine` (`D0/L0`)
   - `#createRoutineBtn` → `window.prompt` (네이티브) → 루틴 전환 (`D0/L0`)
   - `#addExerciseBtn` → `#exerciseEditorModal` (`D0/L1`) → 카탈로그 선택 → `#exerciseSetModeInput = "per-set"` → 프리셋/세트별 편집 → `#saveExerciseEditorBtn` → `#screen-routine` (`D0/L0`)
   - 하단 `오늘` 탭 → `#screen-home` (`D0/L0`) → `#startWorkoutBtn` → `#screen-workout` (`D1/L0`)
   - **최대 Depth**: 화면 `D1`, 레이어 `L1` (단, `window.prompt` 포함 + 520줄 초대형 시트 내부 스크롤 과다)

3. **프로그램 템플릿 생성 → 홈 연동 → 수동 디로딩 전환 → 완료 후 다음 일차 전진**
   - `#screen-routine` (`D0/L0`) → `#programPanel details summary` 펼침 → 템플릿 `이 템플릿으로 시작` → Day 1 루틴 생성 및 활성화 (`D0/L0`)
   - 하단 `오늘` 탭 → `#screen-home` (`D0/L0`, `#homeProgramCard` 노출)
   - `#homeProgramCard` 내 `디로딩 전환` 클릭 (`D0/L0`, 수동 디로딩 배너 및 축소 세트/중량 미리보기 반영)
   - `#startWorkoutBtn` → `#screen-workout` (`D1/L0`, 디로딩 스냅샷·배지 표시) → 세트 완료 → `#finishWorkoutBtn` → `#fatigueModal` (`D1/L1`) → `#confirmFinishBtn` → `#screen-summary` (`D1/L0`, `디로딩 세션 보호`) → `오늘 화면으로` → `#screen-home` (`D0/L0`, Day 2 및 `1/16` 진행률 자동 반영)
   - **최대 Depth**: 화면 `D1`, 레이어 `L1`

4. **기록 탭 → 세션 상세 확인 → 분석 탭에서 추이 확인**
   - 하단 `기록` 탭 → `#screen-history` (`D0/L0`) → 최근 세션 카드 클릭 → `#screen-session-detail` (`D1/L0`, `#bottomNav` 숨김)
   - `#sessionDetailBackBtn` → `#screen-history` (`D0/L0`) → 하단 `분석` 탭 → `#screen-analysis` (`D0/L0`) → `#analysisExerciseSelector` / `#analysisMetricSelector` 변경
   - **참고**: 상세 화면에서 `#bottomNav`가 숨겨져 있어 분석 탭으로 바로 점프할 수 없음(반드시 기록 탭 경유 필요).

5. **설정 탭 → 로그인/계정 전환, 백업·복원, PWA 업데이트**
   - 미로그인 `#authScreen` → `#googleLoginBtn` → `#mainApp` (`#screen-home`)
   - 하단 `설정` 탭 → `#screen-settings` (`D0/L0`)
   - 계정 전환: `#logoutBtn` → `window.confirm` → `#authScreen` → 다른 Google 계정 로그인
   - 백업/복원: `#exportBackupBtn` (파일 다운로드) / `#selectBackupFileBtn` → `#backupInspection` → `#restoreBackupBtn` → `window.confirm` → `window.prompt("복원")` → 자동 안전 백업 + 배치 복원 + 페이지 리로드
   - PWA 업데이트: 상단/하단 동적 `#pwaUpdateBanner` → `업데이트 적용` → `SKIP_WAITING` → 자동 리로드

---

## ④ 상태·데이터 연계 매트릭스

| 발생 화면 · 액션 | 저장소 / 이벤트 | 영향받는 화면 및 UI 변화 |
|---|---|---|
| 운동 완료 (`오늘 운동에만 반영`) | `workoutSessions/{id}` (`schemaVersion: 1`), `pending-session:{uid}` 선큐잉, `jym-log:workout-session-saved` | `#screen-summary`(추천 계산), `#screen-history`(최근 3건·캘린더·이력), `#screen-analysis`(주간 요약·차트), `#homeInsightsGrid`(최근 4주 지표). 원본 루틴 미변경 |
| 운동 완료 (`기존 루틴에도 반영`) | 위 항목 + `routines/{id}` (`partial-replaced` 정리, 충돌 시 `routine/conflict` 차단) | 위 화면 전체 + `#screen-routine`(수정된 구성 반영), `#screen-home`(다음 운동 구성/세트 수 갱신), 실패 시 `#pendingRoutineUpdateBanner` |
| 완료 요약에서 증량 추천 적용 | `routines/{id}` (`weight`, `setPlans`, `lastRecommendationSession`, `progressionState`) | `#screen-summary`(적용 완료 표시), `#screen-routine`(목표 중량·`per-set` 백오프/워밍업 갱신), `#screen-home`(다음 목표 중량 표시) |
| 프로그램 템플릿 생성 | `routines/{id}` × N + `routinePreferences.programs`·`activeProgramId` + `jym-log:program-state:{uid}`, `jym-log:program-changed` | `#screen-routine`(`#programPanel`, `#routineSelector`), `#screen-home`(`#homeProgramCard`, Day 1 활성 루틴), `#screen-workout`(다음 시작 시 `programContext` 스냅샷) |
| 수동 디로딩 전환 / 계획 디로딩 주차 진입 | `routinePreferences.programs[].manualDeload` / `currentWeek` | `#screen-home`(디로딩 배너·감량 중량/축소 세트 미리보기), `#screen-workout`(스냅샷 자동 감량·축소 및 배지), `#screen-summary`(`디로딩 세션 보호`), `#screen-history`(`디로딩` 태그·배너), `#screen-analysis`(`디로딩` 배지/막대, PR 및 직전 비교 제외), `#progressionHistoryList`(스트릭 오염 방지) |
| 프로그램 세션 완료 | `advanceProgramAfterSession()` → 다음 Day/Week 또는 다음 사이클 롤오버 | `#homeProgramCard`(진행률·다음 일차), `#screen-routine`(다음 일차 활성 루틴 전환), `#screen-home`(다음 운동 구성 자동 전환) |
| 오늘만 다른 루틴 변경 | `routineSchedule.overrides[YYYY-MM-DD]` | `#screen-home`(`#homeScheduleStatus`, `#homeRoutineName`), `#screen-workout`(시작 시 오버라이드 컨텍스트 복사), `#screen-session-detail`(`#sessionScheduleCard`) |
| 주간 운동 일정 저장 | `routineSchedule.week` | `#screen-home`(앱 오픈 시 요일 기반 루틴 자동 선택/배지), `#screen-session-detail`(당일 예정 대비 실제 비교) |
| 백업 복원 완료 | 배치 Firestore 덮어쓰기 + LocalStorage 전체 갱신 + `location.reload()` | 전 화면 초기화 후 복원 데이터로 재로드 (`jym-log:active-routine:{uid}`, `jym-log:program-state:{uid}` 동기 갱신) |
| 계정 전환 / 로그아웃 | `authTransitionSeq` 가드, `stopWorkoutSync()`, `deactivateUser()`, `jym-log:user-signed-out` | `#authScreen` 전환, 다른 계정 LocalStorage·프로그램·충돌 캐시 노출 차단 |
| 동기화 충돌 해결 | `currentWorkout` 덮어쓰기 또는 로컬 삭제 (`sync-conflict:{uid}`) | `#screen-workout`(선택된 상태 복원), `#syncStatus` 헤더 배지, `#syncDiagnosticsDetails` |

---

## ⑤ UI/UX 개선 후보 진단 (코드 기반 객관적 점검)

### P0 (즉시 정리 권장 — 신뢰도·혼란 직결)

1. **프로토타입·개발자 전용 UI가 실사용 화면에 노출**
   - 근거: 상단 헤더 `#resetBtn`(모든 화면 노출, `window.confirm("프로토타입 기록을 초기화할까요?")`), 설정 탭 `.switch` 3종(`index.html:1590–1635`, 클래스만 토글되고 실제 설정 저장·알림·WakeLock·오프라인 동작 미연결), 설정 탭 `릴리스 후보 준비`(`index.html:1990–2016`, `v0.4.0` 하드코딩), 홈 히어로 예상 시간 `65분` 하드코딩(`index.html:297`).
   - 영향: 사용자가 실제 작동하는 설정으로 오해하거나, 실수로 상단 `↻` 버튼을 눌러 진행 중인 운동이 초기화될 위험이 큼.

2. **모바일 16px 미만 `<select>` 존재 (iOS Safari 자동 줌 위험)**
   - 근거: `css/exercise-analysis.css:29` (`font-size: 13px`), `css/exercise-analysis.css:132` (`font-size: 11px`).
   - 영향: `AGENTS.md` 모바일 우선 원칙(입력창 최소 16px) 위반. iPhone에서 분석 화면 셀렉트 탭 시 화면이 강제 확대됨.

### P1 (핵심 사용성 개선 — `v0.6.0` 병행 추천)

3. **홈 히어로 카드 정보 과밀(360px 기준) 및 루틴 결정 경로 4중 분산**
   - 근거: `#screen-home` `.hero` 안에 일정 상태 필 2개 + `오늘만 다른 루틴` 셀렉트/적용/해제 컨트롤 + 루틴명/설명 + 3단 통계 + CTA가 모두 들어 있고, 바로 아래 `#homeProgramCard`까지 겹침.
   - 영향: 사용자가 현재 운동을 결정하는 우선순위(오늘만 변경 vs 주간 일정 vs 프로그램 vs 수동 루틴 선택)를 한눈에 파악하기 어렵고 360px 첫 화면이 길어짐.

4. **운동 진행 화면(`#screen-workout`) 하단 5단 버튼 스택의 위계 분산**
   - 근거: `index.html:717–725`에 `+ 세트 추가` → `이전/다음 운동` → `운동 완료하기` → `운동 유지하고 루틴 관리` → `이번 운동 취소`가 모두 수직 적재됨.
   - 영향: 주요 CTA(`운동 완료하기`) 주변에 보조/위험 액션이 밀집해 한 손 엄지 조작 시 오터치 가능성이 있음.

5. **모달 → 모달 전환과 초대형 단일 편집 시트 (`#exerciseEditorModal`)**
   - 근거: `#sessionPlanModal` → `#sessionExercisePickerModal` (`layerManager`가 단일 레이어만 허용해 닫고 다시 여는 구조), `#leaveWorkoutModal` → `#cancelWorkoutModal`, `#exerciseEditorModal`이 약 520줄의 단일 수직 폼(`index.html:2389–2912`).
   - 영향: 모바일 키보드 오픈 시 탐색 피로도가 높음. 기본 설정(종목·중량·세트·반복)과 고급 설정(증량 기준·반복 단계·`per-set`)을 탭/아코디언으로 분리할 필요가 있음.

6. **기록 탭 최근 세션 3건 고정 제한 (`sessions.slice(0, 3)`)과 캘린더 단절**
   - 근거: `js/history-ui.js:404`. 주간 달력(`#historyCalendar`)에서 날짜를 눌러도 해당 날짜 기록으로 필터링/이동하지 않으며, 4번째 이전 기록에 접근할 수 있는 `"전체 보기"`/`"더 보기"` 경로가 없음.
   - 영향: `v0.6.0` 주간 리포트/성장 추세 도입 시 사용자가 과거 기록을 직접 열람하기 어려운 병목이 됨.

### P2 (일관성·완성도 개선)

7. **확인 대화상자 패턴 불일치 및 모달 시스템/CSS 파편화**
   - 근거: `js/` 내 `window.confirm`/`window.prompt`/`window.alert` 15곳 잔존(`routine-ui.js`, `restore.js`, `auth.js`, `workout-ui.js`, `app.js`, `release-readiness.js`) + 모달 CSS 클래스 5종(`.modal`, `.navigation-modal`, `.exercise-editor-modal`, `.sync-conflict-modal`, `.app-error-modal`) + 네이티브 `<dialog id="exerciseGuideDialog">` 이원화.
   - 영향: 인앱 환경/WebView에서 확인창 차단 가능성 및 시각·접근성(포커스 트랩/닫기 규칙) 불일치.

8. **설정 탭 초장문 스크롤 구조 & 탭 간 상단 슬로건 `<h1>` 위계**
   - 근거: `#screen-settings`에 10개 섹션(계정·테마·운동 환경·데이터 관리·동기화 진단·자가진단·릴리스 준비·앱 정보·프로토타입)이 모두 단일 세로 목록으로 배치됨. 또한 진단/개발자 도구가 일반 사용자 설정과 같은 레벨에 노출됨.
   - 개선 방향: 일반 설정과 `고급 / 진단 도구` 그룹을 분리하고, `#screen-session-detail`에서 분석 탭으로 바로 이동할 수 있는 단축 동선을 검토할 수 있음.

9. **중복 진입점 정리 필요**
   - 근거: `이번 운동 취소`가 `#screen-workout` 하단과 `#leaveWorkoutModal` 내부 양쪽에 존재하고, 프로그램 `디로딩 전환`이 `#homeProgramCard`와 `#programPanel` 양쪽에 존재함(편의성이 있으나, 상태 설명 문구와 버튼 스타일 위계를 통일할 필요 있음).

10. **용어 표기 일관성**
    - 근거: `디로딩` vs `디로드`, `클라우드` vs `테스트 저장소`(샌드박스 치환), `고정 반복형` vs `중량 증가형 · 고정 반복`, `본세트` vs `작업 세트` 등이 화면·모달 간 혼용됨.
