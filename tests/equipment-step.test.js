const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const app = { workout: { exercises: [] } };
const elements = new Map();
const document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, {
      value: "", closest() { return null; },
      setCustomValidity(message) { this.error = message; }
    });
    return elements.get(id);
  }
};
const ctx = vm.createContext({ window: { JYMLog: app }, document });
vm.runInContext(read("js/progression-policy.js"), ctx);
const policy = app.progressionPolicy;
vm.runInContext(read("js/routine-ui.js").replace("window.JYMLog.routineUI = {",
  "window.JYMLog.routineUI = { loadIncrement, updateIncrementPreview,"), ctx);

test("장비별 입력 단위와 실제 추천 중량", () => {
  for (const [kind, unit, weight, next] of [
    ["plates", 2.5, 80, 85], ["plates", 1.25, 80, 82.5],
    ["dumbbell", 2.5, 30, 32.5], ["cable", 6, 30, 36],
    ["machine", 10, 60, 70], ["direct", 0.25, 15, 15.25]
  ]) {
    const increment = policy.equipmentStep(kind, unit);
    const exercise = { id: "e", name: "테스트", weight, increment, incrementKind: kind,
      min: 5, max: 5, sets: 2, progressionPolicy: {strategy: "load", requiredSuccesses: 1} };
    assert.equal(policy.getTransition({
      exercise, policy: exercise.progressionPolicy, success: true
    }).nextWeight, next);
    assert.equal(policy.createSnapshot(exercise).incrementKind, kind);
    document.getElementById("exerciseWeightInput").value = String(weight);
    app.routineUI.loadIncrement(exercise);
    assert.equal(Number(document.getElementById("exerciseIncrementInput").value), unit);
    assert.equal(Number(document.getElementById("exerciseTotalIncrement").value), increment);
    assert.ok(document.getElementById("exerciseIncrementPreview").textContent.endsWith(next + "kg"));
  }
});
test("기존 바벨 운동의 총 간격은 원판 한 장으로 재해석하지 않음", () => {
  app.routineUI.loadIncrement({equipment: "barbell", increment: 2.5});
  assert.equal(document.getElementById("exerciseIncrementKind").value, "direct");
  assert.equal(Number(document.getElementById("exerciseTotalIncrement").value), 2.5);
  document.getElementById("exerciseIncrementKind").value = "plates";
  app.routineUI.updateIncrementPreview();
  assert.equal(Number(document.getElementById("exerciseTotalIncrement").value), 5);
  app.routineUI.loadIncrement();
  assert.equal(document.getElementById("exerciseIncrementKind").value, "direct");
});
test("잘못된 간격과 양쪽 합계 상한 검사", () => {
  for (const value of [0, -1, NaN, Infinity, 0.001, 50.01])
    assert.equal(policy.equipmentStep("plates", value), null);
  assert.equal(policy.equipmentStep("plates", 50), 100);
  assert.equal(policy.equipmentStep("other", 5), null);
});

test("목록의 정렬과 중복 제거, 소수점 간격, 미등록 중량 및 상한", () => {
  const options = policy.weightOptions("25, 17.5 20 17.5，10.15",10.15);
  assert.deepEqual([...options.values],[10.15,17.5,20,25]);
  assert.equal(options.step,7.35);
  for (const input of ["", "5 5","5 0","5 1001","5 2.001","5 1e1", [5, true], [5,Infinity]]) {
    assert.ok(policy.weightOptions(input,5).error);
  }
  assert.ok(policy.weightOptions("10 15",12).error);
  const exercise = {id:"d", weight:20, incrementKind:"list",availableWeights:[17.5,20,25],
    increment:2.5,min:5,max:5,sets:2,progressionPolicy:{strategy:"load",requiredSuccesses:1}};
  const advance = weight => policy.getTransition({exercise:{...exercise,weight},success:true});
  assert.equal(advance(17.5).nextWeight,20);
  assert.equal(advance(20).nextWeight,25);
  assert.equal(advance(25).action,"at-limit");
  assert.equal(advance(23).nextWeight,23);
  assert.equal(policy.createSnapshot({...exercise,weight:25}).increment,0);
});
