const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const policySource = fs.readFileSync(
  path.join(__dirname, "..", "js", "progression-policy.js"),
  "utf8"
);

let routinesSource = fs.readFileSync(
  path.join(__dirname, "..", "js", "routines.js"),
  "utf8"
);

routinesSource = routinesSource
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*"[^"]+";\s*/g, "")
  .replace(/export\s*\{[\s\S]*?\};\s*$/g, "");

const savedDocuments = [];
const storage = new Map();
const routinePath = "users/user-1/routines/main";
const preferencePath = "users/user-1/appData/routinePreferences";
const workoutExercises = [];
const workout = {
  exercises: workoutExercises,
  state: {
    started: false,
    completed: false
  },
  replaceExercises(nextExercises) {
    workoutExercises.splice(
      0,
      workoutExercises.length,
      ...JSON.parse(JSON.stringify(nextExercises))
    );
  },
  resetWorkout() {
    this.state = {
      started: false,
      completed: false
    };
  },
  saveState() {}
};

const routineData = {
  userId: "user-1",
  schemaVersion: 1,
  name: "단계 루틴",
  code: "stage-routine",
  description: "반복 단계 테스트",
  isActive: true,
  exercises: [
    {
      id: "bench-press",
      routineId: "main",
      routineExerciseId: "main::bench-press",
      order: 0,
      name: "벤치프레스",
      type: "반복 단계형",
      weight: 80,
      sets: 3,
      min: 5,
      max: 6,
      rest: 180,
      increment: 2.5,
      progressionPolicy: {
        strategy: "stage",
        requiredSuccesses: 1,
        stages: [
          {
            id: "stage-1",
            label: "1단계",
            setTargets: [5, 5, 5]
          },
          {
            id: "stage-2",
            label: "2단계",
            setTargets: [6, 6, 6]
          }
        ],
        resetStageIndex: 0
      },
      progressionState: {
        currentStageIndex: 0,
        successStreak: 0,
        failureStreak: 0
      }
    }
  ]
};

class CustomEvent {
  constructor(type, options = {}) {
    this.type = type;
    this.detail = options.detail;
  }
}

const context = {
  window: {
    JYMLog: {
      workout
    },
    dispatchEvent() {},
    crypto: {
      randomUUID() {
        return "test-id";
      }
    }
  },
  console,
  CustomEvent,
  db: {},
  localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value))
  },
  collection(database, ...segments) {
    return segments.join("/");
  },
  async getDocs(collectionRef) {
    return { docs: [await context.getDoc(collectionRef + "/main")] };
  },
  doc(database, ...segments) {
    return segments.join("/");
  },
  async getDoc(documentRef) {
    if (documentRef === preferencePath) {
      return { exists: () => false };
    }
    assert.equal(documentRef, routinePath);
    return {
      exists() {
        return true;
      },
      id: "main",
      data() {
        return JSON.parse(JSON.stringify(routineData));
      }
    };
  },
  serverTimestamp() {
    return "server-time";
  },
  async setDoc(documentRef, payload, options) {
    savedDocuments.push({
      documentRef,
      payload: JSON.parse(JSON.stringify(payload)),
      options
    });
  }
};

vm.createContext(context);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, "..", "js", "exercise-catalog.js"), "utf8"),
  context
);
vm.runInContext(policySource, context);
vm.runInContext(routinesSource, context);

(async () => {
  const routines = context.window.JYMLog.routines;

  await routines.ensureActiveRoutine("user-1");
  assert.equal(savedDocuments.length, 1);
  assert.equal(savedDocuments[0].documentRef, preferencePath);
  assert.equal(savedDocuments[0].payload.activeRoutineId, "main");

  await assert.rejects(
    routines.applyActiveRoutineProgressionTransition(
      0,
      {
        action: "increase",
        routineExerciseId: "main::bench-press",
        currentWeight: 80,
        nextWeight: 82.5,
        currentStageIndex: 0,
        nextStageIndex: 0
      }
    ),
    /현재 반복 단계에서는 중량을 증가할 수 없습니다/
  );

  const advanced =
    await routines.applyActiveRoutineProgressionTransition(
      0,
      {
        action: "advance-stage",
        routineExerciseId: "main::bench-press",
        currentWeight: 80,
        nextWeight: 80,
        currentStageIndex: 0,
        nextStageIndex: 1
      }
    );

  assert.equal(
    advanced.progressionState.currentStageIndex,
    1
  );
  assert.deepEqual(
    Array.from(advanced.successSetTargets),
    [6, 6, 6]
  );
  assert.equal(advanced.weight, 80);

  const increased =
    await routines.applyActiveRoutineProgressionTransition(
      0,
      {
        action: "increase",
        routineExerciseId: "main::bench-press",
        currentWeight: 80,
        nextWeight: 82.5,
        currentStageIndex: 1,
        nextStageIndex: 0
      }
    );

  assert.equal(increased.weight, 82.5);
  assert.equal(
    increased.progressionState.currentStageIndex,
    0
  );
  assert.deepEqual(
    Array.from(increased.successSetTargets),
    [5, 5, 5]
  );
  assert.deepEqual(
    savedDocuments.slice(1).map(entry => entry.documentRef),
    [routinePath, routinePath]
  );

  const configured =
    await routines.updateActiveRoutineExercise(
      0,
      {
        name: "벤치프레스",
        type: "반복 단계형",
        progressionStrategy: "stage",
        requiredSuccesses: 1,
        progressionStages: [
          { setTargets: [5, 5, 5] },
          { setTargets: [6, 6, 6] },
          { setTargets: [10, 9, 7] }
        ],
        weight: 70,
        sets: 3,
        min: 5,
        max: 10,
        rest: 180,
        goal: "powerbuilding",
        incrementKind: "plates",
        incrementUnit: 2.5
      }
    );

  assert.equal(
    configured.progressionPolicy.strategy,
    "stage"
  );
  assert.equal(
    configured.progressionPolicy.stages.length,
    3
  );
  assert.deepEqual(
    Array.from(
      configured.progressionPolicy
        .stages[2].setTargets
    ),
    [10, 9, 7]
  );
  assert.equal(configured.goal, "powerbuilding");
  assert.equal(savedDocuments.at(-1).payload.exercises[0].goal, "powerbuilding");
  assert.equal(configured.incrementKind, "plates");
  assert.equal(configured.increment, 5);
  assert.equal(savedDocuments.at(-1).payload.exercises[0].increment, 5);
  assert.equal(savedDocuments.at(-1).payload.exercises[0].incrementKind, "plates");
  assert.equal(configured.sets, 3);
  assert.equal(configured.min, 5);
  assert.equal(configured.max, 5);
  assert.equal(
    configured.progressionState.currentStageIndex,
    0
  );

  const manual =
    await routines.updateActiveRoutineExercise(
      0,
      {
        name: "벤치프레스",
        type: "수동 관리형",
        progressionStrategy: "manual",
        requiredSuccesses: 1,
        progressionStages: [],
        weight: 70,
        sets: 3,
        min: 8,
        max: 12,
        rest: 180,
        increment: 5
      }
    );

  assert.equal(
    manual.progressionPolicy.strategy,
    "manual"
  );
  assert.equal(
    manual.progressionPolicy.enabled,
    false
  );
  assert.equal(manual.min, 8);
  assert.equal(manual.max, 12);

  const policy = context.window.JYMLog.progressionPolicy;
  const draft = {name:"벤치프레스", weight:80, sets:3, min:8, max:12,
    progressionStrategy:"rep-range", recommendationMode:"adaptive", requiredSuccesses:2,
    rest:120, increment:5};
  const adaptive = await routines.updateActiveRoutineExercise(0, draft);
  assert.equal(adaptive.progressionPolicy.recommendationMode, "adaptive");
  const rep = {action:"add-rep", currentWeight:80, nextWeight:80, sessionId:"s1",
    routineExerciseId:adaptive.routineExerciseId, nextSetTargets:[12,12,10],
    recommendationKey:policy.recommendationKey(adaptive)};
  await assert.rejects(routines.applyActiveRoutineProgressionTransition(0, {...rep, nextSetTargets:[13,12,10]}));
  const raised = await routines.applyActiveRoutineProgressionTransition(0,rep);
  assert.deepEqual([...raised.setTargets],[12,12,10]);
  assert.equal(raised.min,8);
  await assert.rejects(routines.applyActiveRoutineProgressionTransition(0,rep));
  const increase = {...rep, action:"increase", nextWeight:85,
    recommendationKey:policy.recommendationKey(raised)};
  await assert.rejects(routines.applyActiveRoutineProgressionTransition(0,increase));
  const reset = await routines.applyActiveRoutineProgressionTransition(0,{...increase,sessionId:"s2"});
  assert.equal(reset.weight,85);
  assert.deepEqual([...reset.setTargets],[8,8,8]);
  const changed = await routines.updateActiveRoutineExercise(0,{...draft,increment:2.5});
  await assert.rejects(routines.applyActiveRoutineProgressionTransition(0,{...rep,sessionId:"s3"}));
  assert.equal(changed.increment,2.5);
  const listed = {...draft,incrementKind:"list",availableWeights:"87.5 80 82.5 80"};
  await assert.rejects(routines.updateActiveRoutineExercise(0,{...listed,weight:81}));
  const first=await routines.updateActiveRoutineExercise(0,listed);
  assert.deepEqual([...savedDocuments.at(-1).payload.exercises[0].availableWeights],[80,82.5,87.5]);
  const apply=(ex,nextWeight,sessionId)=>routines.applyActiveRoutineProgressionTransition(0,{
    ...increase,sessionId,currentWeight:ex.weight,nextWeight,recommendationKey:policy.recommendationKey(ex)});
  await assert.rejects(apply(first,87.5,"s4"));
  const second=await apply(first,82.5,"s4");
  assert.equal(second.increment,5);
  const cap=await apply(second,87.5,"s5");
  assert.equal(cap.increment,0);
  await assert.rejects(apply(cap,90,"s6"));
  const fixed=await routines.updateActiveRoutineExercise(0,draft);
  assert.equal(fixed.availableWeights,undefined);
  console.log(
    "progression-routine-transition tests passed"
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
