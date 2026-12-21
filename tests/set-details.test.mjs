import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { compareSession } from "../js/progression-comparison.js";

const source = name => readFileSync(new URL("../js/" + name + ".js", import.meta.url), "utf8");
function fixture() {
  const app = { storage: {
    load: value => value,
    save: value => { app.saved = structuredClone(value); return true; }
  }};
  const context = vm.createContext({window: {JYMLog: app}, console});
  for (const module of ["exercise-catalog", "progression-policy", "workout", "progression-engine", "progression-history"])
    vm.runInContext(source(module), context);
  return app;
}

test("새 세트의 기본값과 RIR 0, 미입력, 잘못된 입력 구분", () => {
  const app = fixture();
  const w = app.workout;
  const first = w.getSet(0, 0);
  assert.equal(first.kind, "work");
  assert.equal(first.rir, null);
  w.updateSetDetail(0, 0, "kind", "top");
  w.updateSetDetail(0, 0, "rir", 0);
  assert.equal(app.saved.sets["0-0"].rir, 0);
  for (const value of [-1, 1.2, 5, NaN, "0", false])
    assert.throws(() => w.updateSetDetail(0, 0, "rir", value));
  assert.throws(() => w.updateSetDetail(0, 0, "kind", "arbitrary"));
  assert.throws(() => w.updateSetDetail(0, 5, "kind", "work"));
  assert.equal(first.rir, 0);
  w.updateSetDetail(0, 0, "rir", null);
  assert.equal(first.rir, null);
  assert.equal(first.kind, "top");
  assert.equal(first.done, false);
});

test("기존 운동 상태를 복원해도 미분류 세트를 본세트로 덮어쓰지 않음", () => {
  const w = fixture().workout;
  const old = {weight:80,reps:5,done:true};
  w.replaceState({sets:{"0-0":old}},false);
  assert.equal(w.getSet(0,0).kind, undefined);
  assert.equal(w.exercises[0].goal, "unspecified");
  w.updateSetDetail(0,0,"rir",4);
  assert.equal(w.getSet(0,0).done, true);
  assert.equal(w.getSet(0,0).kind, undefined);
});

test("단일 목표에서 워밍업·탑세트·백오프 혼합은 판정 보류", () => {
  const app = fixture();
  const exercise = app.workout.exercises[0];
  const snapshot = app.progressionPolicy.createSnapshot(exercise);
  for (const kind of ["warmup","top","backoff"]) {
    const sets = Array.from({length:5}, (_,i) => ({kind:i ? "work" : kind, weight:80,reps:6,done:true}));
    const session = {id:"s",userId:"u",routineId:"main",startedAtMillis:1,completedAtMillis:2,
      exercises:[{exerciseId:exercise.id, routineExerciseId:exercise.routineExerciseId,
        equipment:exercise.equipment, progressionSnapshot:snapshot, sets}]};
    const {legacy,candidate} = compareSession({userId:"u",sessionId:"s",exercise,app,sessions:[session]});
    assert.equal(candidate.reason,"mixed-kinds");
    assert.equal(legacy.action,"maintain");
    assert.equal(legacy.nextWeight,80);
    const history = app.progressionHistory.buildExerciseHistory({exercise,sessions:[session]});
    assert.equal(history.state,"mixed");
    assert.equal(history.latestSuccess,null);
    const other = compareSession({userId:"u",sessionId:"s",exercise:{...exercise,goal:"strength"},
      app,sessions:[session]});
    assert.equal(other.candidate.reason,"target-changed");
  }
});

test("백업 직렬화와 복원 변환에서 목적, 세트 유형 및 RIR 보존", () => {
  const backup = source("backup");
  const restore = source("restore");
  const codec = vm.runInNewContext(
    backup.slice(backup.indexOf("function serializeValue"), backup.indexOf("async function readDocument")) +
    restore.slice(restore.indexOf("function isRecord"), restore.indexOf("function createEntryMap")) +
    "({serializeValue,deserializeValue})");
  const data = {goal:"hypertrophy",incrementKind:"list",availableWeights:[75,80,82.5,90],sets:[
    {kind:"warmup",rir:null}, {kind:"top",rir:0}, {kind:"backoff",rir:4},
    {kind:"work",rir:2}, {weight:80,reps:8,done:true}
  ]};
  const stored = JSON.stringify(codec.serializeValue(data));
  assert.deepEqual(structuredClone(codec.deserializeValue(JSON.parse(stored))),data);
});

test("마지막 본세트만 최대 반복을 지정하며 RIR·중량 변경 시 지정 해제",()=>{
  const w=fixture().workout;
  w.exercises[0].progressionPolicy.recommendationMode="adaptive";
  const last=w.exercises[0].sets-1;
  const mark=()=>w.updateSetDetail(0,last,"maxEffort",true);
  const set=w.getSet(0,last);
  assert.throws(mark);
  w.updateSetDetail(0,0,"rir",0);
  assert.throws(()=>w.updateSetDetail(0,0,"maxEffort",true));
  w.updateSetDetail(0,last,"rir",0);mark();
  assert.equal(set.maxEffort,true);
  w.updateSetDetail(0,last,"rir",1);
  assert.equal(set.maxEffort,undefined);
  w.updateSetDetail(0,last,"rir",0);mark();
  w.updateSet(0,last,"weight",85);
  assert.equal(set.maxEffort,undefined);
  w.updateSetDetail(0,last,"kind","top");
  assert.throws(mark);
});
