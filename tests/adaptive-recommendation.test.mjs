import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { adaptiveRecommendation } from "../js/progression-comparison.js";

const app = {};
const ctx = vm.createContext({window:{JYMLog:app}});
for (const file of ["exercise-catalog", "progression-policy", "progression-engine"]) {
  vm.runInContext(readFileSync(new URL("../js/" + file + ".js", import.meta.url), "utf8"), ctx);
}
const policy = app.progressionPolicy;
function makeExercise(strategy = "load", extra = {}) {
  return policy.normalizeRoutineExercise({
    id:"bench", name:"벤치프레스", equipment:"barbell", incrementKind:"plates", increment:5,
    weight:80, sets:2, min:8, max:strategy === "load" ? 8 : 12,
    progressionPolicy:{strategy, recommendationMode:"adaptive", requiredSuccesses:2}, ...extra
  }, {routineId:"main"});
}
function session(ex, t, reps=[8,9], rir=null) {
  return { id:String(t), userId:"u", routineId:"main", completedAtMillis:t, startedAtMillis:t-1,
    exercises:[{exerciseId:ex.id, routineExerciseId:ex.routineExerciseId,
      equipment:ex.equipment, progressionSnapshot:policy.createSnapshot(ex),
      sets:reps.map(r=>({weight:ex.weight,reps:r,done:true,kind:"work",rir})) }] };
}
const run = (exercise,...sessions) => adaptiveRecommendation({
  app, userId:"u", sessionId:"20", exercise, exerciseIndex:0, sessions
});
test("기존 루틴 기본값과 단계·수동 방식 보호",()=>{
  assert.equal(policy.normalizeRoutineExercise({}).progressionPolicy.recommendationMode,"legacy");
  for(const s of ["manual","stage"]) assert.equal(makeExercise(s).progressionPolicy.recommendationMode,"legacy");
});
test("선택한 고정형만 초과 달성 적용, 기존 방식 이력과 구분",()=>{
  const e=makeExercise();
  const old=session(e,10);
  delete old.exercises[0].progressionSnapshot.policy.recommendationMode;
  assert.equal(run(e, session(e,20), old).action, "hold");
  assert.equal(run(e, session(e,20,[8,8]),session(e,10)).action, "hold");
  const result=run(e,session(e,20),session(e,10));
  assert.equal(result.action,"increase");
  assert.equal(result.nextWeight,85);
  assert.equal(result.recommendationKey,policy.recommendationKey(e));
  assert.equal(run(e,session(e,20,[8,9],0),session(e,10)).reasonCode,"limit");
});
test("이중 점진법 입력 목표와 상한 분리, 목표 후퇴 방지",()=>{
  const e=makeExercise("rep-range");
  const r=run(e,session(e,20,[12,10]));
  assert.equal(r.action,"add-rep");
  assert.deepEqual(r.nextSetTargets,[12,11]);
  const updated=makeExercise("rep-range",{plannedReps:r.nextSetTargets});
  assert.equal(updated.min,8);
  assert.deepEqual([...updated.successSetTargets],[12,12]);
  assert.equal(run(updated,session(updated,20,[10,9])).action,"hold");
  const reset=run(updated,session(updated,20,[12,12]),session(updated,10,[12,12]));
  assert.equal(reset.nextWeight,85);
  assert.deepEqual([...reset.nextSetTargets],[8,8]);
});
test("과도한 간격과 완료 기록 미확인 시 적용 차단",()=>{
  const e=makeExercise("load",{weight:40});
  const r=run(e,session(e,20),session(e,10));
  assert.equal(r.action,"review");
  assert.equal(r.nextWeight,40);
  assert.equal(run(e).action,"skip");
  const [fallback]=app.progressionEngine.buildRecommendations({exercises:[e],state:{}});
  assert.equal(fallback.action,"skip");
});

test("한 세트 미달을 다른 세트 초과 달성으로 상쇄하지 않음",()=>{
  const e=makeExercise("rep-range",{plannedReps:[10,10]});
  const r=run(e,session(e,20,[9,11]));
  assert.equal(r.action,"hold");
  assert.equal(r.reasonCode,"keep-reps");
  assert.deepEqual([...r.nextSetTargets],[10,10]);
  assert.deepEqual(run(e,session(e,20,[10,11])).nextSetTargets,[11,11]);
});
test("동일 목표 최근 수행만 표시하고 RIR 0과 미입력을 구분",()=>{
  const e=makeExercise();
  const r=run(e,session(e,20,[8,9],0),session(e,16),session(e,12,[8,8],4),session(e,8));
  assert.deepEqual(r.evidence,[{reps:[8,9],rir:0},{reps:[8,9],rir:null},{reps:[8,8],rir:4}]);
  const mixed=session(e,16);
  mixed.exercises[0].sets[0].kind="warmup";
  assert.equal(run(e,session(e,20),mixed,session(e,8)).evidence.length,1);
  const changed=session(e,16);
  changed.exercises[0].equipment="machine";
  assert.equal(run(e,session(e,20),changed).evidence.length,1);
  const foreign=session(e,20);
  foreign.userId="foreign";
  assert.equal(run(e,foreign).evidence,undefined);
});

test("최대 반복 평가 명시 + 마지막 RIR 0에만 목표 차이를 표시하고 자동 증량하지 않음",()=>{
  const ex=makeExercise();
  const current=session(ex,20,[8,10],0);
  const last=current.exercises[0].sets.at(-1);
  const prior=session(ex,10,[8,9]);
  assert.equal(run(ex,current,prior).performance.assessment,null);
  last.maxEffort=true;
  const r=run(ex,current,prior);
  assert.deepEqual(r.performance.assessment,{actual:10,target:8,difference:2});
  assert.equal(r.performance.estimate,106.7);
  assert.equal(r.performance.delta,2.7);
  assert.equal(r.nextWeight,80);
  assert.equal(r.reasonCode,"limit");
  last.rir=1;
  assert.equal(run(ex,current,prior).performance.assessment,null);
  last.rir=0;
  last.reps=11;
  assert.equal(run(ex,current,prior).performance.estimate,null);
  last.reps=6;
  assert.equal(run(ex,current,prior).performance.assessment.difference,-2);
  current.stopReason="pain";
  assert.equal(run(ex,current,prior).performance,null);
});
test("정체 신호에서 수행 개선·목표 변경·중단·미완료·기록 부족 제외",()=>{
  const ex=makeExercise();
  const a=session(ex,20,[7,7],1), b=session(ex,15,[8,7],1), c=session(ex,10,[8,7],1);
  assert.ok(run(ex,a,b,c).performance.plateau);
  assert.equal(run(ex,a,b).performance.plateau,false);
  for(const changed of [session(ex,20,[8,7],2), session(ex,20,[9,7],1),session(ex,20,[8,8],1)]){
    assert.equal(run(ex,changed,b,c).performance.plateau,false);
  }
  for(const change of [s=>s.stopReason="pain",s=>s.exercises[0].equipment="cable",s=>s.exercises[0].sets[1].done=false]){
    const previous=structuredClone(b);change(previous);
    assert.equal(run(ex,a,previous,c).performance.plateau,false);
  }
});
test("같은 세 회차의 서로 다른 두 종목 정체와 최근 피로도 4 이상 두 번이 겹쳐야 디로딩 검토",()=>{
  const review=app.progressionEngine.recoveryReview;
  const signal=(id,score=4,t=15)=>{
    const e=makeExercise("load",{id});
    const sessions=[20,t,10].map((time,i)=>({...session(e,time,[7,6]),fatigue:i===0?score:5}));
    return run(e,...sessions);
  };
  const a=signal("bench"),b=signal("squat");
  assert.equal(review([a]),null);
  assert.equal(review([a,a]),null);
  assert.equal(review([a,signal("squat",3)]),null);
  assert.equal(review([a,signal("squat",null)]),null);
  assert.equal(review([a,signal("squat",5,13)]),null);
  assert.equal(review([a,b]).count,2);
  assert.equal(a.nextWeight,80);
});

test("목록의 인접 중량만 추천하고 간격 변경과 최고 중량을 구분",()=>{
  const make=(availableWeights,strategy="load")=>makeExercise(strategy,{incrementKind:"list",availableWeights});
  const ex=make([75,80,82.5,90]);
  assert.equal(run(ex,session(ex,20),session(ex,10)).nextWeight,82.5);
  const changed=make([75,80,82.5,95]);
  assert.equal(run(changed,session(changed,20),session(ex,10)).action,"hold");
  assert.notEqual(policy.recommendationKey(changed),policy.recommendationKey(ex));
  const gap=make([80,90]);
  assert.equal(run(gap,session(gap,20),session(gap,10)).reasonCode,"large-step");
  const cap=make([70,80]);
  assert.equal(run(cap,session(cap,20),session(cap,10)).reasonCode,"at-limit");
  const range=make([70,80],"rep-range");
  assert.equal(run(range,session(range,20,[9,9])).action,"add-rep");
});

import {replayProgression} from "../js/progression-replay.js";
test("이력 재생은 당시 목표로만 계산하고 실제 다음 목표가 같을 때만 달성률을 집계",()=>{
  const ex=makeExercise();
  const rows=[session(ex,10),session(ex,20)];
  const replay=sessions=>replayProgression({app,userId:"u",sessions}).groups[0];
  const first=replay(rows);
  assert.equal(first.valid,2);
  assert.equal(first.followed,1);
  assert.equal(first.achieved,1);
  const later=makeExercise("load",{weight:85});
  const future=session(later,30,[7,7]);
  const after=replay([future,...rows]);
  assert.equal(after.followed,2);
  assert.equal(after.achieved,1);
  assert.equal(replay([...rows,session(ex,30)]).followed,1);
  assert.deepEqual(replay([...rows,rows[0]]),first);
  assert.throws(()=>replay([...rows,{...future,userId:"other"}]));
  assert.throws(()=>replay([...rows,{...rows[0],fatigue:4}]));
  assert.equal(replay([{...rows[0],stopReason:"pain"}]).valid,0);
  const missing=session(ex,10);
  delete missing.exercises[0].progressionSnapshot;
  assert.equal(replay([missing]).valid,0);
});
test("운동 중단 시 기존 방식과 자동 추천을 모두 보류",()=>{
  const exercises=[makeExercise(),makeExercise("manual")];
  const result=app.progressionEngine.buildRecommendations({exercises,state:{completed:true,stopReason:"pain"}});
  assert.equal(result.length,2);
  assert.ok(result.every(x=>x.reasonCode==="stopped" && x.action==="skip"));
});
