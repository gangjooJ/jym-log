# JYM Log Firebase 데이터 모델

## 1. 문서 목적

이 문서는 JYM Log가 Firebase Authentication과 Cloud Firestore에서 사용하는 데이터 구조를 기록한다.

다음 상황에서 기준 문서로 사용한다.

- 새로운 기능 추가
- Firestore 보안 규칙 검토
- 데이터 동기화 오류 확인
- 스키마 변경과 마이그레이션
- 사용자 데이터 삭제 기능 구현
- 다중 루틴과 주간 일정 기능 확장

---

## 2. 전체 구조

```text
Firebase Authentication
└─ 사용자 UID

users/{uid}
├─ 사용자 프로필 필드
│
├─ appData
│  ├─ currentWorkout
│  │  └─ 진행 중인 운동 상태
│  ├─ routinePreferences
│  │  └─ 활성 루틴 ID
│  └─ routineSchedule
│     └─ 주간 일정과 날짜별 오늘만 변경
│
├─ routines
│  └─ {routineId}
│     └─ 사용자 운동 루틴
│
└─ workoutSessions
   ├─ session-{startedAtMillis}
   ├─ session-{startedAtMillis}
   └─ ...
```

모든 사용자 데이터는 Firebase Authentication에서 발급한 UID를 기준으로 구분한다.

---

## 3. 사용자 프로필

### 경로

```text
users/{uid}
```

### 목적

Google 로그인 사용자 정보와 JYM Log 전용 닉네임을 저장한다.

### 필드

| 필드 | 형식 | 필수 | 설명 |
|---|---|---:|---|
| `uid` | string | O | Firebase Authentication 사용자 UID |
| `displayName` | string | O | Google 계정 표시 이름 |
| `nickname` | string | O | JYM Log에서 사용할 사용자 닉네임 |
| `email` | string | O | Google 로그인 이메일 |
| `photoURL` | string |  | Google 프로필 이미지 URL |
| `provider` | string | O | 로그인 제공자. 현재 `google.com` |
| `createdAt` | timestamp | O | 프로필 최초 생성 시각 |
| `updatedAt` | timestamp | O | 프로필 최근 갱신 시각 |

### 예시

```javascript
{
  uid: "firebase-user-uid",
  displayName: "Google 사용자 이름",
  nickname: "JYM 사용자",
  email: "user@example.com",
  photoURL: "https://...",
  provider: "google.com",
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### 변경 규칙

- 문서 ID와 `uid` 필드는 같은 값을 사용한다.
- 사용자는 자신의 프로필만 읽고 수정할 수 있다.
- 닉네임은 2~20자로 제한한다.
- `uid`는 프로필 생성 이후 다른 값으로 바꿀 수 없다.

---

## 4. 진행 중인 운동 상태

### 경로

```text
users/{uid}/appData/currentWorkout
```

### 목적

현재 진행 중이거나 마지막으로 입력한 운동 상태를 PC와 모바일에서 공유한다.

### 최상위 필드

| 필드 | 형식 | 필수 | 설명 |
|---|---|---:|---|
| `userId` | string | O | 데이터 소유 사용자 UID |
| `schemaVersion` | number | O | 현재 스키마 버전. 현재 `1` |
| `state` | map | O | 현재 운동 상태 |
| `updatedAt` | timestamp | O | Firestore 서버 저장 시각 |
| `clientUpdatedAt` | number | O | 기기에서 현재 운동 상태가 마지막으로 변경된 시각의 밀리초 값 |
| `revision` | number | O | Firestore에 정상 저장될 때마다 1씩 증가하는 상태 버전 |
| `lastDeviceId` | string | O | 마지막으로 클라우드 상태를 저장한 브라우저·PWA 식별자 |

### `state` 필드

| 필드 | 형식 | 설명 |
|---|---|---|
| `activeExercise` | number | 현재 표시 중인 운동 순서 |
| `started` | boolean | 운동 시작 여부 |
| `startedAt` | number 또는 null | 운동 시작 시각의 밀리초 값 |
| `completedAt` | number 또는 null | 운동 완료 시각의 밀리초 값 |
| `sets` | map | 세트별 중량·반복·완료 상태 |
| `fatigue` | number | 사용자가 선택한 피로도 1~5 |
| `completed` | boolean | 운동 완료 여부 |
| `updatedAt` | number | 로컬 운동 상태가 마지막으로 변경된 시각의 밀리초 값 |
| `scheduledDate` | string 또는 null | 운동 시작 시점의 앱 기준 날짜 `YYYY-MM-DD` |
| `scheduleSource` | string | `weekly`, `override`, `rest`, `manual` 중 일정 출처 |
| `scheduledType` | string | 주간 일정 항목의 종류 |
| `scheduledRoutineId` | string 또는 null | 주간 일정에 지정된 루틴 ID |
| `scheduledRoutineName` | string 또는 null | 주간 일정에 지정된 루틴 이름 |
| `overrideRoutineId` | string 또는 null | 오늘만 변경한 루틴 ID |
| `overrideRoutineName` | string 또는 null | 오늘만 변경한 루틴 이름 |

### 세트 키 형식

```text
{exerciseIndex}-{setIndex}
```

예시:

```text
0-0
0-1
1-0
```

### 세트 데이터 예시

```javascript
{
  weight: 80,
  reps: 5,
  done: true
}
```

### 전체 예시

```javascript
{
  userId: "firebase-user-uid",
  schemaVersion: 1,

  state: {
    activeExercise: 0,
    started: true,
    startedAt: 1784012400000,
    completedAt: null,

    sets: {
      "0-0": {
        weight: 80,
        reps: 5,
        done: true
      },

      "0-1": {
        weight: 80,
        reps: 5,
        done: false
      }
    },

    fatigue: 3,
    completed: false
  },

  updatedAt: Timestamp
}
```

### 현재 동기화 정책

```text
운동 상태 변경
→ state.updatedAt 갱신
→ 사용자별 LocalStorage 즉시 저장
→ 미전송 동기화 큐 별도 저장
→ 온라인이면 Firestore 업로드
→ 성공하면 미전송 큐 삭제
```

---

## 5. 사용자 운동 루틴

### 경로

```text
users/{uid}/routines/{routineId}
```

### 루틴 필드

| 필드 | 형식 | 필수 | 설명 |
|---|---|---:|---|
| `id` | string | O | 루틴 문서 ID |
| `userId` | string | O | 루틴 소유 사용자 UID |
| `schemaVersion` | number | O | 현재 스키마 버전. 현재 `1` |
| `name` | string | O | 사용자에게 표시할 루틴 이름 |
| `code` | string | O | 루틴 내부 식별 코드 |
| `description` | string | O | 루틴 설명 |
| `isActive` | boolean | O | 현재 활성 루틴 여부 |
| `exercises` | array | O | 운동 설정 배열 |
| `createdAt` | timestamp | O | 최초 생성 시각 |
| `updatedAt` | timestamp | O | 최근 수정 시각 |

### 운동 객체

| 필드 | 형식 | 필수 | 설명 |
|---|---|---:|---|
| `id` | string | O | 운동 고유 식별자 |
| `order` | number | O | 루틴 안의 표시 순서 |
| `name` | string | O | 운동 이름 |
| `icon` | string | O | 운동 카드 아이콘 문자 |
| `type` | string | O | `고정 반복형` 또는 `반복 범위형` |
| `weight` | number | O | 기본 목표 중량 |
| `sets` | number | O | 목표 세트 수 |
| `min` | number | O | 최소 반복 수 |
| `max` | number | O | 최대 반복 수 |
| `rest` | number | O | 세트 간 휴식 시간(초) |
| `increment` | number | O | 목표 중량 증량 단위 |
| `previous` | string |  | 이전 기록 안내 문구 |

### 운동 객체 예시

```javascript
{
  id: "exercise-bench-press",
  order: 0,
  name: "벤치프레스",
  icon: "B",
  type: "고정 반복형",
  weight: 80,
  sets: 5,
  min: 5,
  max: 5,
  rest: 180,
  increment: 2.5,
  previous: "80kg · 5 / 5 / 5 / 5 / 4"
}
```

### 입력 제한

| 항목 | 제한 |
|---|---|
| 루틴 이름 | 2~30자 |
| 루틴 설명 | 최대 60자 |
| 루틴당 운동 | 1~30개 |
| 운동 이름 | 2~30자 |
| 중량 | 0~1000kg |
| 세트 수 | 1~20세트 |
| 반복 수 | 1~100회 |
| 휴식 시간 | 0~1800초 |
| 증량 단위 | 0 초과, 100kg 이하 |

### 순서 변경

운동 배열의 위치와 각 운동의 `order` 값을 함께 갱신한다.

```text
첫 번째 운동 order: 0
두 번째 운동 order: 1
세 번째 운동 order: 2
```

화살표 또는 드래그 순서 변경이 끝난 후 Firestore에는 재정렬된 배열 전체를 저장한다.

### 활성 루틴 설정

```text
users/{uid}/appData/routinePreferences
```

| 필드 | 형식 | 설명 |
|---|---|---|
| `userId` | string | 사용자 UID |
| `schemaVersion` | number | 현재 스키마 버전. 현재 `1` |
| `activeRoutineId` | string | 마지막으로 선택한 활성 루틴 ID |
| `updatedAt` | timestamp | 최근 변경 시각 |

### 주간 일정과 오늘만 변경

```text
users/{uid}/appData/routineSchedule
```

| 필드 | 형식 | 설명 |
|---|---|---|
| `userId` | string | 사용자 UID |
| `schemaVersion` | number | 현재 스키마 버전. 현재 `1` |
| `week` | map | 월요일부터 일요일까지의 루틴·휴식·직접 선택 설정 |
| `overrides` | map | `YYYY-MM-DD` 키로 저장한 오늘만 루틴 변경 |
| `updatedAt` | timestamp | 최근 변경 시각 |

주간 일정과 오늘만 변경은 운동 시작 시 현재 운동 상태에 복사된다. 이후 일정이나 루틴 이름을 바꿔도 완료 세션의 당시 계획을 유지한다.

---

## 6. 완료 운동 세션

### 경로

```text
users/{uid}/workoutSessions/{sessionId}
```

### 세션 ID

```text
session-{startedAtMillis}
```

운동 시작 시각을 문서 ID로 사용한다.

예시:

```text
session-1784012400000
```

동일한 운동 완료 요청이 재실행돼도 같은 문서 ID를 사용하므로 새로운 중복 문서 대신 기존 문서를 갱신한다.

### 세션 필드

| 필드 | 형식 | 설명 |
|---|---|---|
| `userId` | string | 사용자 UID |
| `schemaVersion` | number | 현재 스키마 버전 |
| `routineId` | string | 운동에 사용한 루틴 ID |
| `routineName` | string | 완료 당시 루틴 이름 |
| `routineCode` | string | 완료 당시 루틴 코드 |
| `scheduledDate` | string 또는 null | 운동 시작 당시 앱 기준 날짜 |
| `scheduleSource` | string | 일정 출처 |
| `scheduledType` | string | 주간 일정 항목 종류 |
| `scheduledRoutineId` | string 또는 null | 예정 루틴 ID |
| `scheduledRoutineName` | string 또는 null | 예정 루틴 이름 |
| `overrideRoutineId` | string 또는 null | 오늘만 변경 루틴 ID |
| `overrideRoutineName` | string 또는 null | 오늘만 변경 루틴 이름 |
| `startedAt` | timestamp | 운동 시작 시각 |
| `completedAt` | timestamp | 운동 완료 시각 |
| `startedAtMillis` | number | 시작 시각 밀리초 |
| `completedAtMillis` | number | 완료 시각 밀리초 |
| `durationSeconds` | number | 전체 운동 시간(초) |
| `completedSets` | number | 완료 처리한 세트 수 |
| `totalVolume` | number | 완료 세트의 중량 × 반복 합계 |
| `fatigue` | number | 운동 후 피로도 1~5 |
| `benchPressSuccess` | boolean | 현재 벤치프레스 성공 판정 |
| `exercises` | array | 완료 당시 운동과 세트 스냅샷 |
| `savedAt` | timestamp | Firestore 저장 시각 |

### 완료 운동의 운동 객체

```javascript
{
  exerciseId: "exercise-bench-press",
  exerciseIndex: 0,
  order: 0,
  name: "벤치프레스",
  type: "고정 반복형",

  target: {
    weight: 80,
    sets: 5,
    minReps: 5,
    maxReps: 5
  },

  sets: [
    {
      setNumber: 1,
      weight: 80,
      reps: 5,
      done: true
    }
  ]
}
```

### 스냅샷 원칙

완료 세션은 루틴 문서를 참조만 하지 않고 완료 당시의 운동 정보를 복사해 저장한다.

따라서 사용자가 나중에:

- 운동 이름을 변경하거나
- 운동을 삭제하거나
- 목표 중량을 수정하거나
- 운동 순서를 변경해도

과거 완료 세션의 기록은 변경되지 않는다.

---

## 7. LocalStorage 구조

### 기본 키

```text
jym-log-prototype-state
```

### 사용자 전용 키

```text
jym-log-prototype-state:user:{uid}
```

### 기존 데이터 이전 소유자

```text
jym-log-prototype-state:migration-owner
```

기존 로그인 전 기록은 최초로 로그인한 사용자 계정에 한 번만 귀속한다.

### 기기 식별자

```text
jym-log-prototype-state:device-id
```

각 브라우저 또는 설치형 PWA를 구분하기 위한 영구 식별자다.

동일한 계정으로 PC와 모바일에서 로그인해도 각 기기는 서로 다른 `deviceId`를 가진다.

### 동기화 충돌 백업

```text
jym-log-prototype-state:sync-conflict:{uid}
```

PC와 모바일이 같은 클라우드 revision을 기준으로 각각 운동 상태를 수정한 경우 로컬과 클라우드 상태를 별도로 보관한다.

충돌 백업에는 다음 정보가 포함된다.

- 로컬 운동 상태
- 클라우드 운동 상태
- 로컬 수정 시각
- 클라우드 수정 시각
- 로컬 기준 revision
- 현재 클라우드 revision
- 로컬 기기 ID
- 클라우드 기기 ID
- 충돌 감지 시각

---

## 8. 보안 원칙

- 모든 사용자 데이터 경로는 `users/{uid}` 아래에 둔다.
- 로그인하지 않은 사용자의 Firestore 접근은 허용하지 않는다.
- 로그인 사용자는 자신의 UID 경로만 읽고 수정할 수 있다.
- 클라이언트가 저장하는 `userId`와 경로의 `{uid}`는 같아야 한다.
- `schemaVersion`이 현재 지원 버전과 일치해야 한다.
- 부모 문서 규칙과 하위 컬렉션 규칙을 각각 명시한다.
- 관리자용 비밀 키와 서비스 계정 키는 브라우저 코드에 넣지 않는다.

실제 규칙 원본은 저장소 루트의 다음 파일에서 관리한다.

```text
firestore.rules
```

---

## 9. 스키마 버전

현재 데이터 스키마 버전:

```text
1
```

적용 경로:

```text
appData/currentWorkout
appData/routinePreferences
appData/routineSchedule
routines/{routineId}
workoutSessions/{sessionId}
```

데이터 구조가 변경될 때 기존 필드의 의미를 조용히 바꾸지 않는다.

권장 변경 절차:

```text
1. 새로운 구조 설계
2. schemaVersion 증가
3. 이전 버전 읽기 호환 코드 작성
4. 데이터 마이그레이션
5. 보안 규칙 갱신
6. PC·Android 회귀 테스트
7. 기존 호환 코드 제거 여부 결정
```

---

## 10. 현재 알려진 제한 사항

- 벤치프레스 분석이 일부 운동 이름과 첫 번째 운동 위치에 의존한다.
- 계정 삭제 시 하위 컬렉션 자동 삭제 기능이 없다.
- iOS 실기기 동기화 검증이 완료되지 않았다.

---

## 11. 로컬 복구 큐 및 향후 확장 방향

### 미전송 완료 세션 로컬 복구 큐 (`v0.4.1 dev.1`)

완료 운동 세션(`users/{uid}/workoutSessions/{sessionId}`)을 Firestore에 쓰기 직전에 사용자별 LocalStorage에 임시 보관해, 네트워크 장애나 앱 종료 이후에도 기록 유실 없이 자동·수동 재전송한다.

- **저장 키**: `{storageKey}:pending-session:{uid}`
- **구조** (`schemaVersion: 1`):
  ```javascript
  {
    schemaVersion: 1,
    userId: "firebase-user-uid",
    sessions: {
      "session-{startedAtMillis}": {
        sessionId: "session-{startedAtMillis}",
        queuedAt: 1784012500000,
        payload: { /* Timestamp/serverTimestamp 제외 직렬화 완료 세션 스냅샷 */ }
      }
    }
  }
  ```
- **수명주기**: `saveCompletedWorkoutSession()` 직전 upsert → Firestore 저장 성공 및 계정 일치 확인 후 해당 `sessionId` 삭제(마지막 항목이면 키 삭제). 앱 재실행(`user-state-ready`), `online`, `visibilitychange`(복귀) 시 자동 재전송하며 실패 시 상단 재시도 배너로 수동 재시도를 제공한다.

### `v0.4.1 dev.2` — `sessionPlan` (오늘 운동 단일 기준 스냅샷)

- **최상위 호환**: `firestore.rules` 및 기존 백업/복원 호환을 위해 `currentWorkout`과 `workoutSessions`의 최상위 `schemaVersion`은 `1`을 유지한다.
- **`currentWorkout.state.sessionPlan`** (`schemaVersion: 1`, 옵셔널):
  - `sourceRoutineId`, `baseRoutineUpdatedAtMillis`, `baseRoutineFingerprint` (다른 기기 원본 수정 감지용)
  - `modified` (오늘 변경 여부 — 종료 시 저장 정책 UI 표시 기준)
  - `programContext` (`null`, 향후 `v0.5.0` 프로그램·주차·디로드 확장 슬롯)
  - `entries[]`:
    - `entryId`, `order`, `origin`(`planned` | `replaced` | `added`), `status`(`active` | `skipped` | `partial-replaced`), `originExerciseId`, `replacedFromEntryId`, `plannedTotalSets`
    - `exercise`: 원본 루틴과 분리된 정규화 운동 스냅샷
    - `sets[]`: `{ setId, order, weight, reps, kind, rir, done, target: { weight, minReps, maxReps, rir }, progression: null }`
- **`workoutSessions/{sessionId}.exercises[]`** 확장 필드 (옵셔널): `entryId`, `origin`, `status`, `originExerciseId`, `replacedFromEntryId`, `sets[].setId`. `status === "skipped"` 항목은 `completedSets`·`totalVolume` 집계에서 제외한다.
- **하위 호환**: `sessionPlan`이 없는 기존 `v0.4.0` / `dev.1` 데이터는 `ensureSessionPlan()`이 `workout.exercises`와 `state.sets["{exIdx}-{setIdx}"]`로부터 자동 정규화해 완료 세트를 보존한다. 변경 시마다 `state.sets`·`state.activeExercise`가 파생 동기화된다.
- **원본 루틴 반영 규칙**: 기본값은 `오늘 운동에만 반영`. `기존 루틴에도 반영` 선택 시 `partial-replaced` 부모와 대체 자식을 1개 대체 종목(`plannedTotalSets` 복원, 완료 표시/당일 수행값 미복사)으로 정리하며, `skipped` 항목은 자동 삭제하지 않고 유지한다. 원본 수정 시각/핑거프린트가 다르면 `routine/conflict`로 덮어쓰기를 차단한다.

### `v0.4.1 dev.3 → v0.5.0` 확장 경계

- **`v0.4.1 dev.3`**: `entry.sets[]`(`setId` 기반)에서 세트 추가·삭제·순서 변경을 구현한다.
- **`v0.5.0` 묶음 1 (구현)**:
  - **최상위 `schemaVersion: 1` 유지**: 프로덕션 `firestore.rules`의 `request.resource.data.schemaVersion == 1` 제약을 변경 없이 통과하도록 루틴·진행 중 상태·완료 세션의 최상위 `schemaVersion`은 `1`을 그대로 유지하고, `setMode`·`setPlans`를 옵셔널 필드로 확장한다.
  - **루틴 종목 확장 (`routines/{routineId}.exercises[]`)**:
    - `setMode`: `"uniform"`(기본, v0.4.x 호환) | `"per-set"`
    - `setPlans[]` (`setMode === "per-set"`일 때만 존재):
      - `{ planSetId, kind: "warmup"|"top"|"backoff"|"work", progressionRole: "driver"|"follow"|"independent"|"excluded", targetWeight, minReps, maxReps, targetRir: null|0..4, link: null|{ sourceSetId, mode: "percent"|"offset", value, basis: "planned"|"actual" } }`
    - 대표 요약 필드(`weight`, `sets`, `min`, `max`)는 기존 화면·집계 호환성을 위해 항상 동기 유지한다.
  - **진행 중 `sessionPlan.entries[].sets[]` 확장**: `planSetId`, `targetWeight`, `minReps`, `maxReps`, `targetRir`, `progressionRole`, `link`, `manualWeightOverride`.
  - **완료 세션 `workoutSessions/{sessionId}.exercises[]` 확장**: `progressionSnapshot.setMode`, `progressionSnapshot.setPlans[]`, 세트별 `planSetId`·`progressionRole`·`targetWeight`·`minReps`·`maxReps`·`targetRir`·`link` 보존.
  - **정책**: 워밍업 세트는 판정 제외(`excluded`)하되 탑세트 비율 연동(50%/75%)으로 목표 중량이 함께 재계산되며, 백오프 연동 기준은 `planned`(기본) 및 `actual`(실시간, 미완료·미수정 세트만) 모두 지원한다. 탑세트 성공·백오프 일부 미달 시 탑세트 증량 추천과 백오프 미달 참고 안내(A안)를 함께 제공한다.
- **`v0.5.0` 묶음 2 (프로그램·주기화·디로딩)**:
  - **최상위 `schemaVersion: 1` 유지**: 프로덕션 `firestore.rules`를 수정하지 않고 모든 기존 문서(`currentWorkout`, `routinePreferences`, `routines/{id}`, `workoutSessions/{id}`)의 최상위 `schemaVersion: 1`을 유지한다.
  - **`users/{uid}/appData/routinePreferences` 확장 (옵셔널)**:
    - `activeProgramId`: `string | null` (단일 루틴 모드일 때 `null`)
    - `programs[]`: 각 프로그램 객체 `{ schemaVersion: 1, id, name, templateId, blockType: "powerbuilding"|"strength"|"hypertrophy"|"deload", totalWeeks, currentWeek, currentDayIndex, cycleCount, deloadWeeks[], manualDeload, deloadConfig: { mode: "intensity"|"volume"|"both", intensityReductionPct, volumeReductionSets }, days: [{ dayIndex, label, routineId, routineName }], completedSlots: [{ weekIndex, dayIndex, sessionId, completedAtMillis }], createdAtMillis, updatedAtMillis }`
  - **LocalStorage 보조 캐시**: `jym-log:program-state:{uid}` (`{ schemaVersion: 1, activeProgramId, programs }`).
  - **`programContext` 스냅샷 (옵셔널, 단일 루틴은 `null`)**:
    - `routines/{routineId}.programContext`, `currentWorkout.state.sessionPlan.programContext`, `workoutSessions/{sessionId}.programContext`에 `{ programId, programName, templateId, blockType, baseBlockType, weekIndex, totalWeeks, dayIndex, dayLabel, totalDays, isDeload, deloadSource: "scheduled"|"manual"|null, deloadConfig }`를 저장한다.
  - **디로딩 보호 정책**: `isDeload === true`이면 운동 시작 시 오늘 `sessionPlan` 스냅샷에만 강도(-10~-15%, 장비 단위 스냅) 및/또는 볼륨(세트 수 축소, 최소 1개 작업 세트 유지) 완화를 적용하고 원본 루틴은 보존한다. 디로딩 세션은 `progression-engine.js` 및 `progression-comparison.js`에서 증량·연속 성공/실패 판정에서 제외된다.
  - **하위 호환**: `programs`나 `programContext`가 없는 v0.4.x 데이터·백업 파일은 단일 루틴(`programContext: null`)으로 그대로 동작하며 복원 시에도 유실되지 않는다.

---

## 12. 추가 확장 후보

- Firebase Emulator 기반 보안 규칙 자동 테스트
- 계정 삭제 시 하위 컬렉션 일괄 삭제
- 스키마 버전별 자동 마이그레이션
- 오래된 날짜별 오늘만 변경 데이터 정리 정책
