# JYM Log 프로젝트 작업 규칙 (AGENTS.md)

이 문서는 `jym-log` 저장소의 모든 개발·문서화·테스트·배포 작업에서 반드시 따라야 하는 프로젝트 규칙을 정의한다.

---

## 1. 프로젝트 개요 및 구조

- **앱 성격**: 모바일 중심 운동 기록 PWA (바닐라 HTML/CSS/JS, 별도 번들러 없이 정적 파일 제공, GitHub Pages 배포)
- **현재 정식 버전**: `v0.4.0` (`js/config.js`, `sw.js`)
- **다음 개발 대상**: `v0.4.1` (운동 중 종목·세트 변경 및 실사용 안정화) → `v0.5.0` (세트별 독립 증량, 프로그램·주기화)
- **백엔드 및 저장소**: Firebase Authentication (Google OAuth), Cloud Firestore (`users/{uid}/...`), 사용자 UID별 LocalStorage

### 주요 디렉터리 및 파일

```text
jym-log/
├─ index.html                  # 메인 PWA 진입점
├─ mobile-test.html            # 모바일 샘플/회귀 확인용 페이지
├─ manifest.webmanifest        # PWA 매니페스트
├─ sw.js                       # 서비스 워커 (앱 셸 캐시 및 오프라인 복구)
├─ firestore.rules             # Firestore 보안 규칙
├─ CHANGELOG.md                # 버전별 변경 이력
├─ css/                        # 화면·컴포넌트별 스타일시트
├─ js/                         # 도메인 로직, UI, 동기화, 백업/복원, 증량 엔진
├─ labs/anatomy/               # 3D 운동 가이드 모듈 (Three.js)
├─ docs/                       # 제품 로드맵, 데이터 모델, 증량 명세, 점검표
├─ tests/                      # Node 기반 단위·통합 테스트 (`node --test`)
├─ tools/                      # Playwright 모바일/샌드박스/PWA/뷰어 스모크 테스트 및 빌드 스크립트
└─ .github/workflows/          # CI 자동 회귀 검사 (`mobile-smoke.yml`)
```

### 주요 기준 문서

- 제품 로드맵 및 단계별 완료 기준: `docs/product-roadmap.md`
- Firebase/LocalStorage 데이터 모델: `docs/firebase-data-model.md`
- 증량 알고리즘 및 추천 명세: `docs/progression-v040.md`, `docs/algorithm/README.md`
- 모바일 자동 검증 및 샌드박스 안내: `docs/mobile/README.md`
- 수동/릴리스 점검표: `docs/manual-test-checklist.md`, `docs/release-checklist.md`

---

## 2. 필수 작업 규칙

### 규칙 1. 브랜치 전략

1. **모든 작업은 최신 `main` 브랜치에서 새 브랜치를 분기해 진행한다.**
   - 예: `feat/v0.4.1-dev1`, `fix/workout-timer-resume`, `docs/update-data-model`
2. `main` 브랜치에서 직접 코드를 수정하거나 커밋하지 않는다.
3. 커밋은 기능 단위로 유지하며 기존 메시지 규칙(`feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`)을 따른다.

### 규칙 2. 표준 작업 순서

모든 기능 개발 및 구조 변경 작업은 반드시 아래 5단계를 순서대로 따른다. **소단계별 설계 승인·개별 PR은 생략하고 기능 묶음 단위로 설계·구현·자동 테스트를 일괄 진행한다(단, `main` 병합·PR 머지·정식 배포 전 승인 요청 규칙은 유지한다).**

1. **기능 기획 및 명세**
   - 대상 단계(`docs/product-roadmap.md`)의 사용자 시나리오, 예외 상황, 완료 기준을 명확히 정의한다.
   - 증량 규칙이나 핵심 동작 변경 시 관련 명세 문서(`docs/`)를 함께 갱신한다.
2. **데이터 구조 설계**
   - LocalStorage, Firestore, JSON 백업/복원 스키마와 `schemaVersion`, 하위 호환성, 동기화 충돌 처리 방식을 먼저 설계한다.
   - 변경 사항은 `docs/firebase-data-model.md`에 반영한다.
3. **개발**
   - 모바일 우선 원칙을 준수한다 (입력창 글자 크기 최소 16px, 주요 터치 대상 최소 44px, `safe-area-inset`, Pointer Events, Android Chrome 및 iOS Safari 호환성).
   - 정적 자산 변경 시 `index.html`, `sw.js`의 캐시 목록 및 버전 쿼리 정합성을 점검한다.
4. **자동 테스트**
   - 기존 테스트와 신규 기능/회귀 테스트를 실행하고, 모바일 뷰포트 기준 콘솔 에러가 없는지 검증한다.
5. **모바일 테스트 배포**
   - 정식 배포 전, 독립 테스트 환경(예: `tools/build_sandbox.py` 기반 테스트 빌드, `mobile-test.html`, 테스트 브랜치 프리뷰 등)을 통해 모바일 환경에서 실사용 검증을 수행한다.

### 규칙 3. 코드 수정 후 검증 기준

1. **기존 자동 테스트 실행**: 코드 수정 후 반드시 기존 테스트 스위트를 실행해 회귀가 없음을 확인한다.
   - 단위·통합 테스트:
     ```sh
     node --test
     ```
   - 모바일 뷰포트 자동 검증 (Chromium 360×800 / 412×915, WebKit 375×812 / 390×844):
     ```sh
     python tools/mobile_smoke.py --engine chromium
     python tools/sandbox_smoke.py --engine chromium
     ```
     - WebKit 및 관련 모듈 변경 시 추가 실행:
       ```sh
       python tools/mobile_smoke.py --engine webkit
       python tools/sandbox_smoke.py --engine webkit
       python tools/viewer_smoke.py --engine chromium
       python tools/pwa_smoke.py
       ```
2. **모바일 뷰포트 콘솔 에러 0건 검증**:
   - 모바일 뷰포트(360~412px)에서 페이지 로드 및 핵심 시나리오 실행 시 `console.error`, 처리되지 않은 `pageerror`, `unhandledrejection`이 발생하지 않아야 한다.
   - 모바일 화면의 가로 넘침(horizontal overflow)과 입력 요소 잘림이 없는지 함께 확인한다.
3. **미검증 항목 명시**: 환경 제약으로 실행하지 못한 항목(예: 실기기 iOS/Android, 실제 Google 로그인 및 Firebase 다중 기기 동기화 등)은 작업 보고 시 명확히 구분해 기록한다.

### 규칙 4. 승인 필수 작업 (자동 실행 절대 금지)

아래 작업은 **어떠한 경우에도 자동으로 실행하지 않는다.** 실행 전 변경 요약, 테스트 결과, 미검증 항목을 사용자에게 보고하고 **명시적 승인을 받은 뒤에만** 진행한다.

- `main` 브랜치로의 병합 (`git merge`, `git push origin main` 등)
- Pull Request 머지 (`gh pr merge` 등)
- 정식 서비스 배포 (GitHub Pages 프로덕션 반영, 프로덕션 `firestore.rules` 배포, 정식 릴리스 태그 생성 등)

### 규칙 5. v0.4.1 데이터 구조 설계 원칙 (v0.5.0 확장 대비)

`v0.4.1`의 운동 중 변경(종목·세트 추가/교체/삭제/건너뛰기/순서 변경) 데이터 구조를 설계할 때, 향후 **`v0.5.0`의 세트별 독립 증량 및 프로그램 스키마 확장**이 자연스럽게 이어지도록 아래 원칙을 따른다.

1. **계획(Plan)과 수행(Execution) 분리**
   - 원본 루틴/프로그램 계획과 오늘 진행 중인 운동 스냅샷(`currentWorkout`)·완료 수행 기록(`workoutSessions`)을 명확히 분리한다.
   - 운동 중 변경의 기본 저장 정책은 "오늘 운동에만 반영"이며, 원본 루틴 반영 시에도 완료 상태나 당일 수행값은 계획으로 복사하지 않는다.
2. **배열 인덱스 의존 제거 및 안정적 식별자(ID) 사용**
   - 기존 `{exerciseIndex}-{setIndex}` 키 방식은 종목·세트 삽입/삭제/순서 변경 시 데이터 꼬임을 유발할 수 있다.
   - 종목 항목과 각 세트에 안정적인 고유 식별자(예: `entryId` / `exerciseId`, `setId`)를 부여해 순서 변경·교체·삭제 후에도 완료 세트와 메타데이터가 정확히 유지되도록 설계한다.
3. **세트별 독립 속성 및 증량 확장성 확보**
   - 각 세트 데이터는 `weight`, `reps`, `done` 외에 `setType`(워밍업·본세트·탑세트·백오프 등), `rir`를 유지하며, 향후 `v0.5.0`에서 세트별 목표(`targetWeight`, `targetReps`, `targetRir`), 증량 판정 참여 여부, 메인-백오프 연동 규칙(`linkedTo`, 비율/고정 감량 등)을 무리 없이 추가할 수 있는 구조로 설계한다.
   - 종목 단위 단일 목표(`weight`, `sets`, `min`, `max`)에 과도하게 결합된 로직은 세트 단위 배열/메타데이터로 확장 가능한 경계를 둔다.
4. **프로그램·주차(Week)·주기화 스키마 확장 여지**
   - 루틴·진행 중 상태·완료 세션 스냅샷은 향후 `programId`, `weekIndex`, `dayIndex`, `blockType`, `deload` 등 다주간 프로그램 메타데이터를 추가할 수 있도록 `schemaVersion`과 확장 가능한 필드 구조를 유지한다.
5. **하위 호환성 및 백업/복원 보존**
   - `v0.4.0` 이하의 기존 LocalStorage, Firestore 문서, JSON 백업 파일을 데이터 유실 없이 읽고 정규화(마이그레이션)할 수 있어야 한다.
   - 데이터 구조 변경 시 `js/backup.js`, `js/restore.js`, `js/storage.js`, `js/sync.js`, `js/sessions.js` 간 일관성을 함께 검증한다.
