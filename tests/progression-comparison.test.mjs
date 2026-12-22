import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { compareSession } from "../js/progression-comparison.js";

const app = {};
const ctx = vm.createContext({window:{JYMLog:app}});
for (const file of ["exercise-catalog", "progression-policy", "progression-engine"]) {
  vm.runInContext(readFileSync(new URL("../js/" + file + ".js", import.meta.url), "utf8"), ctx);
}
const policy = app.progressionPolicy;
const exercise = policy.normalizeRoutineExercise({
  id:"bench", name:"벤치프레스", equipment:"barbell", incrementKind:"plates", increment:5,
  weight:80, sets:2, min:8, max:8,
  progressionPolicy:{strategy:"load", requiredSuccesses:2}
}, {routineId:"main"});
function session(t, reps = 9, ex = exercise) {
  return { id:String(t), userId:"u", routineId:"main", completedAtMillis:t, startedAtMillis:t-1,
    exercises:[{ ...ex, exerciseId:ex.id, progressionSnapshot:policy.createSnapshot(ex),
      sets:[8,reps].map(r=>({weight:ex.weight,reps:r,done:true,kind:"work"})) }] };
}
function compare(sessions, ex=exercise) {
  return compareSession({userId:"u", sessionId:"20", exercise:ex, sessions, app});
}
test("같은 저장 자료로 신구 증량을 비교하고 원본을 보존",()=>{
  const rows=[session(10), session(20)];
  const before=JSON.stringify(rows);
  const {legacy,candidate}=compare(rows);
  assert.equal(legacy.nextWeight,85);
  assert.equal(candidate.nextWeight,85);
  assert.equal(JSON.stringify(rows),before);
});
test("목표만 달성하면 기존 엔진과 초과 달성 규칙이 다름",()=>{
  const {legacy,candidate}=compare([session(20,8),session(10,8)]);
  assert.equal(legacy.nextWeight,85);
  assert.equal(candidate.reason,"repeat");
});
test("미분류 과거 세트는 기존 결과만 반환",()=>{
  const s=session(20);
  delete s.exercises[0].sets[0].kind;
  const r=compare([s]);
  assert.ok(r.legacy);
  assert.equal(r.candidate.reason,"unclassified-sets");
});
test("다른 계정, 중복 충돌, 미저장, 중단 검사",()=>{
  assert.equal(compare([{...session(20),userId:"other"}]).candidate.reason,"account-mismatch");
  assert.equal(compare([session(20),session(20,7)]).candidate.reason,"conflict");
  assert.equal(compare([session(10)]).candidate.reason,"missing-session");
  assert.equal(compare([{...session(20),stopReason:"pain"}]).candidate.reason,"stopped");
});
test("미래 기록, 동일 세션 중복, 장비 변경 이전 기록은 연속 성공에서 제외",()=>{
  const changed=session(10);
  changed.exercises[0].progressionSnapshot.incrementKind="direct";
  const result=compare([session(20),session(20),session(30),changed,session(5)]);
  assert.equal(result.candidate.streak,1);
  assert.equal(result.legacy.successStreak,1);
  assert.equal(compare([session(20)],{...exercise,increment:2.5}).candidate.reason,"target-changed");
});
test("수동·단계형은 기존 방식 유지",()=>{
  for(const strategy of ["manual","stage"]){
    const ex=policy.normalizeRoutineExercise({...exercise, progressionPolicy:{strategy,
      stages:[{setTargets:[8,8]},{setTargets:[9,9]}]}},{routineId:"main"});
    const r=compare([session(20,9,ex)],ex);
    assert.equal(r.candidate.reason,"legacy-policy");
    assert.ok(r.legacy);
  }
});
